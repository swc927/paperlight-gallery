"""Test a queued gallery open without a real account, network provider or webhook."""
import fcntl
import json
import re
import shutil
import subprocess
import tempfile
import time
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from urllib.request import Request, urlopen


def main():
    source = Path(__file__).resolve().parents[1] / 'deploy'
    with tempfile.TemporaryDirectory() as tmp:
        web, private = Path(tmp, 'public_html'), Path(tmp, '.collector-photos')
        web.mkdir()
        private.mkdir()
        for name in ('holdings.php', 'transfer.php', 'transfer-proof.php', 'inventory.php',
                     'arrivals.php', 'guest-art.php'):
            shutil.copyfile(source / name, web / name)
        (private / 'account').write_text('0x' + '1' * 40)
        digest = re.search("const PRINT_HASH = '([a-f0-9]+)'", (web / 'holdings.php').read_text())[1]
        now = int(time.time())
        data = dict(revision=digest[:16], block=987, checked=now, visible=[], arrivals=[])
        (web / 'exhibit-owned.json').write_text(json.dumps(data))
        # Only the coalescing path can succeed, even on a machine with network access.
        server = subprocess.Popen(['php', '-d', 'disable_functions=curl_init', '-S', '127.0.0.1:0',
                                   '-t', str(web)], stderr=subprocess.PIPE, text=True)
        try:
            url = re.search(r'http://127\.0\.0\.1:\d+', server.stderr.readline())[0] + '/transfer.php'

            def visit():
                request = Request(url, data=b'{"visit":true}', headers={
                    'Origin': 'https://phantabear.com', 'Content-Type': 'application/json', 'X-Gallery': 'events'})
                with urlopen(request, timeout=7) as result:
                    return json.load(result)

            with ThreadPoolExecutor(max_workers=3) as pool:
                with (web / 'holdings.php').open() as lock:
                    fcntl.flock(lock, fcntl.LOCK_EX)
                    queued = [pool.submit(visit) for _ in range(3)]
                    time.sleep(0.25)
                    assert not any(job.done() for job in queued)
                    (private / 'events.json').write_text(json.dumps({'visit': int(time.time())}))
                for job in queued:
                    assert job.result() == {'block': 987, 'pending': 0, 'changed': False}
        finally:
            server.terminate()
            server.wait(timeout=5)
    print('PASS queued opens share one completed check')


if __name__ == '__main__':
    main()
