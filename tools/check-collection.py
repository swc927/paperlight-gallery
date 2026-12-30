#!/usr/bin/env python3
"""Compare the gallery with a finalized Ethereum snapshot. No wallet or signing required."""

import argparse
from http.client import HTTPException
import json
import os
from pathlib import Path
import re
import sys
from tempfile import NamedTemporaryFile
from urllib.request import Request, urlopen

ROOT = Path(__file__).resolve().parents[1]
RPC = 'https://ethereum-rpc.publicnode.com'
SITE = 'https://phantabear.com/'
# Share the exact contract with the game's item links, never with downloaded metadata.
CONTRACT = re.search(r'/item/ethereum/(0x[a-f0-9]{40})/', (ROOT / 'src/opensea.js').read_text())[1]
MAX_HTML = 48 * 1024 * 1024


class CheckFailed(ValueError):
    pass


def require(valid, message):
    if not valid:
        raise CheckFailed(message)


def download(url, limit, data=None):
    req = Request(url, data=data, headers={'User-Agent': 'Paperlight gallery check',
                                          'Content-Type': 'application/json'})
    with urlopen(req, timeout=60) as response:
        require(response.status == 200 and response.url == url, 'Unexpected HTTP response')
        raw = response.read(limit + 1)
        require(len(raw) <= limit, 'Response too large')
        return raw


def gallery_ids(raw):
    tag = b'<script type="application/json" id="prints">'
    require(raw.count(tag) == 1, 'Expected a single gallery manifest')
    start = raw.index(tag) + len(tag)
    end = raw.find(b'</script>', start)
    require(end > start, 'Incomplete gallery manifest')
    data = json.loads(raw[start:end])
    require(isinstance(data, dict) and data.get('series') == 'PhantaBear', 'Wrong collection')
    rows = data.get('items')
    require(isinstance(rows, list) and rows, 'Missing print data')
    numbers = set()
    for item in rows:
        text = item.get('number') if isinstance(item, dict) else None
        require(isinstance(text, str) and re.fullmatch(r'0|[1-9][0-9]{0,3}|10000', text),
                'Invalid gallery number')
        numbers.add(int(text))
    require(len(numbers) == len(rows), 'Duplicate gallery numbers')
    return numbers


def rpc(calls):
    payload = [{'jsonrpc': '2.0', 'method': method, 'params': params, 'id': i}
               for i, (method, params) in enumerate(calls, 1)]
    rows = json.loads(download(RPC, 1024 * 1024, json.dumps(payload).encode()))
    require(isinstance(rows, list) and len(rows) == len(calls), 'Incomplete Ethereum response')
    results = {}
    for row in rows:
        key = row.get('id') if isinstance(row, dict) else None
        require(type(key) is int and 1 <= key <= len(calls) and key not in results and
                row.get('jsonrpc') == '2.0' and 'error' not in row and row.get('result') is not None,
                'Invalid or failed Ethereum request')
        results[key] = row['result']
    return [results[i] for i in range(1, len(calls) + 1)]


def validate_owner(owner):
    require(re.fullmatch('0x[0-9a-fA-F]{40}', owner) and int(owner, 16), 'Invalid owner address')


def snapshot(owner):
    validate_owner(owner)
    chain, block = rpc([('eth_chainId', []), ('eth_getBlockByNumber', ['finalized', False])])
    require(chain == '0x1' and isinstance(block, dict), 'Expected Ethereum mainnet')
    number = block.get('number')
    require(isinstance(number, str) and re.fullmatch('0x[1-9a-f][0-9a-f]{0,15}', number),
            'Invalid finalized block')
    address = owner[2:].lower().zfill(64)

    def read(selectors):
        calls = [('eth_call', [{'to': CONTRACT, 'data': '0x' + data}, number]) for data in selectors]
        words = rpc(calls)
        require(all(isinstance(w, str) and re.fullmatch('0x[0-9a-fA-F]{64}', w) for w in words),
                'Malformed ERC-721 result')
        return [int(w, 16) for w in words]

    # ERC-721 balanceOf and tokenOfOwnerByIndex, pinned to the same finalized block.
    count, = read(['70a08231' + address])
    require(count <= 10000, 'Unexpected PhantaBear balance')
    owned = set()
    for start in range(0, count, 10):
        owned.update(read(['2f745c59' + address + format(i, '064x')
                           for i in range(start, min(start + 10, count))]))
    require(len(owned) == count and all(n <= 10000 for n in owned), 'Duplicate or invalid holdings')
    return int(number, 16), owned


def external(path):
    require(not path.is_symlink(), 'Use a direct path')
    path = path.resolve()
    require(ROOT not in path.parents and path != ROOT, 'Keep owner and output files outside the repository')
    return path


def save_ids(path, numbers):
    with NamedTemporaryFile('w', dir=path.parent, delete=False) as temp:
        try:
            json.dump([str(n) for n in sorted(numbers)], temp)
            temp.write('\n')
            temp.close()
            os.replace(temp.name, path)
        finally:
            Path(temp.name).unlink(missing_ok=True)


def track(path, owned):
    previous = json.loads(path.read_text())
    require(isinstance(previous, list) and
            all(isinstance(n, str) and re.fullmatch(r'0|[1-9][0-9]{0,3}|10000', n) for n in previous)
            and len(set(previous)) == len(previous), 'Invalid prior watch file')
    before = set(map(int, previous))
    if owned != before:
        save_ids(path, owned)
    return sorted(owned - before), sorted(before - owned)


def main():
    parser = argparse.ArgumentParser(description=__doc__, epilog=(
        'Sends the public address to Ethereum PublicNode for read-only ERC-721 calls. '
        'Never supply a private key or seed phrase.'))
    source = parser.add_mutually_exclusive_group(required=True)
    source.add_argument('--owner-file', type=Path, help='Private text file outside this checkout')
    source.add_argument('--owner-env', metavar='NAME', help='Environment variable containing the address')
    parser.add_argument('--gallery', type=Path, help='Local player HTML instead of ' + SITE)
    parser.add_argument('--output', type=Path, help='Write verified decimal IDs outside this checkout')
    parser.add_argument('--watch', type=Path, help='Report changes since an earlier --output file, then update it')
    args = parser.parse_args()
    owner_file = external(args.owner_file) if args.owner_file else None
    owner = owner_file.read_text().strip() if owner_file else os.environ.get(args.owner_env, '').strip()
    out = external(args.output) if args.output else None
    if out:
        require(out != owner_file and (not args.gallery or out != args.gallery.resolve()),
                'Use a separate output file')
    validate_owner(owner)
    if args.watch:
        state = external(args.watch)
        require(state != owner_file and not out and not args.gallery, 'Use a separate watch file')
        block, owned = snapshot(owner)
        new, gone = track(state, owned)
        print(f'Finalized Ethereum block {block} | Held {len(owned)}')
        print('Arrivals:', new)
        print('Departures:', gone)
        return
    if args.gallery:
        require(args.gallery.stat().st_size <= MAX_HTML, 'Player too large')
        raw = args.gallery.read_bytes()
    else:
        raw = download(SITE, MAX_HTML)
    gallery = gallery_ids(raw)
    block, owned = snapshot(owner)
    if out:
        save_ids(out, owned)
    print(f'Finalized Ethereum block {block} | Held {len(owned)} | Approved artwork {len(gallery)}')
    print('Held only:', sorted(owned - gallery))
    print('Approved only:', sorted(gallery - owned))


if __name__ == '__main__':
    try:
        main()
    except (OSError, HTTPException, ValueError, EOFError) as error:
        # A provider error may contain the request. Never echo raw responses or input addresses.
        print(str(error) if isinstance(error, CheckFailed) else 'Unable to read the complete collection',
              file=sys.stderr)
        sys.exit(1)
