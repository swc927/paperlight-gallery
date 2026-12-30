"""Offline tests for tools/check-collection.py. Run with python3 -B test/check_collection.py."""

import importlib.util
import io
import json
from pathlib import Path
from tempfile import TemporaryDirectory
import unittest
from unittest.mock import patch

script = Path(__file__).resolve().parents[1] / 'tools/check-collection.py'
spec = importlib.util.spec_from_file_location('check_collection', script)
check = importlib.util.module_from_spec(spec)
spec.loader.exec_module(check)
OWNER = '0x' + '1' * 40
BLOCK = ['0x1', {'number': '0x123'}]


def word(value):
    return '0x' + format(value, '064x')


def player(ids, series='PhantaBear'):
    data = dict(series=series, items=[dict(number=n) for n in ids])
    return ('<script type="application/json" id="prints">' + json.dumps(data) + '</script>').encode()


class CollectionCheck(unittest.TestCase):
    def test_manifest(self):
        self.assertEqual(check.gallery_ids(player(['7', '88'])), {7, 88})
        for bad in [b'', player([]), player(['1', '1']), player(['01']), player([2]),
                    player(['1'], 'Other'), player(['0']) * 2, player(['0'])[:-4]]:
            with self.assertRaises(check.CheckFailed):
                check.gallery_ids(bad)

    def test_watch_detects_swap_once_and_rejects_bad_baseline(self):
        with TemporaryDirectory() as folder:
            path = Path(folder) / 'watch.json'
            check.save_ids(path, {1, 2})
            self.assertEqual(check.track(path, {2, 3}), ([3], [1]))
            self.assertEqual(check.track(path, {2, 3}), ([], []))
            path.write_text('[1, 2]')
            with self.assertRaises(check.CheckFailed):
                check.track(path, {2, 3})
            self.assertEqual(path.read_text(), '[1, 2]')

    def test_pinned_batches(self):
        batches = [BLOCK, [word(11)], list(map(word, range(10))), [word(71)]]
        with patch.object(check, 'rpc', side_effect=batches) as rpc:
            number, held = check.snapshot(OWNER)
        self.assertEqual(number, 0x123)
        self.assertEqual(held, set(range(10)) | {71})
        self.assertEqual(rpc.call_args_list[0].args[0][1][1], ['finalized', False])
        for batch in rpc.call_args_list[1:]:
            for method, (request, block) in batch.args[0]:
                self.assertEqual((method, block, request['to']), ('eth_call', '0x123', check.CONTRACT))
                self.assertIn(OWNER[2:], request['data'])
        self.assertTrue(rpc.call_args_list[-1].args[0][0][1][0]['data'].endswith(word(10)[2:]))

    def test_reject_bad_owner_before_network(self):
        with patch.object(check, 'rpc') as rpc:
            for value in ['', '0x' + '0' * 40, '0x' + 'a' * 64, OWNER[:-1]]:
                with self.assertRaises(check.CheckFailed):
                    check.snapshot(value)
            rpc.assert_not_called()

    def test_invalid_snapshot(self):
        for bad in [[['0x2', BLOCK[1]]], [['0x1', {'number': 'latest'}]],
                    [BLOCK, ['0x2']], [BLOCK, [word(10001)]],
                    [BLOCK, [word(1)], [word(10001)]],
                    [BLOCK, [word(2)], [word(77), word(77)]]]:
            with patch.object(check, 'rpc', side_effect=bad), self.assertRaises(check.CheckFailed):
                check.snapshot(OWNER)
        with patch.object(check, 'rpc', side_effect=[BLOCK, [word(0)]]):
            self.assertEqual(check.snapshot(OWNER)[1], set())

    def test_batch_order_and_completeness(self):
        rows = [dict(id=i, jsonrpc='2.0', result=i) for i in (2, 1)]
        calls = [('eth_call', []), ('eth_call', [])]
        with patch.object(check, 'download', return_value=json.dumps(rows)):
            self.assertEqual(check.rpc(calls), [1, 2])
        for bad in [rows[:1], rows[:1] * 2, [rows[0], dict(rows[1], error='error')]]:
            with patch.object(check, 'download', return_value=json.dumps(bad)):
                with self.assertRaises(check.CheckFailed):
                    check.rpc(calls)

    def test_private_output_is_atomic(self):
        with self.assertRaises(check.CheckFailed):
            check.external(check.ROOT / 'owner.txt')
        with TemporaryDirectory() as directory:
            dest = Path(directory) / 'owned.json'
            argv = [str(script), '--owner-env', 'TEST_OWNER', '--output', str(dest)]
            with patch('sys.argv', argv), patch.dict(check.os.environ, TEST_OWNER=OWNER), \
                    patch.object(check, 'download', return_value=player(['2', '9'])), \
                    patch('sys.stdout', new_callable=io.StringIO) as log:
                with patch.object(check, 'snapshot', return_value=(123, {2, 11})):
                    check.main()
                self.assertNotIn(OWNER, log.getvalue())
                self.assertIn('Held only: [11]', log.getvalue())
                self.assertIn('Approved only: [9]', log.getvalue())
                with patch.object(check, 'snapshot', side_effect=OSError), self.assertRaises(OSError):
                    check.main()
            self.assertEqual(json.loads(dest.read_bytes()), ['2', '11'])
            self.assertEqual(dest.stat().st_mode & 0o077, 0)


if __name__ == '__main__':
    unittest.main()
