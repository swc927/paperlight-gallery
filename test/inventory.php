<?php
declare(strict_types=1);

// Run offline with php test/inventory.php. Mock only the helpers that talk
// to the provider, recording requests to verify selectors, batching and pinning.
require_once __DIR__ . '/../deploy/inventory.php';
const CONTRACT = 'test-collection';
const BLOCK = '0xabc';

function ensure($ok): void {
    if (!$ok) throw new RuntimeException('Rejected snapshot');
}
function check(bool $ok): void {
    if (!$ok) throw new LogicException('Inventory test failed');
}
function rpc(array $calls): array {
    global $batches, $requests;
    $requests[] = $calls;
    check($batches !== []);
    return array_shift($batches);
}
function owned(array $ids, string $block, string $digest): array {
    global $expectedDigest, $confirmed, $verified;
    check($block === BLOCK && $digest === $expectedDigest);
    $verified = $ids;
    return $confirmed ?? $ids;
}
function word(int $number): string {
    return sprintf('0x%064x', $number);
}
function inventoryTest(array $rows, ?array $expected, ?array $owners = null,
                       ?string $address = null, string $block = BLOCK): void {
    global $batches, $requests, $expectedDigest, $confirmed, $verified;
    $requests = [];
    $batches = $rows;
    $confirmed = $owners;
    $verified = null;
    $collector = '0x' . str_repeat('Ab', 20);
    $expectedDigest = hash('sha256', strtolower($collector));
    try {
        $ids = discoverHoldings($address ?? $collector, $block, $expectedDigest);
    } catch (RuntimeException $error) {
        check($expected === null && $batches === []);
        return;
    }
    check($ids === $expected && $verified === $ids && $batches === []);
}

$series = array_merge(range(9, 0), [10000]);
inventoryTest([[word(11)], array_map('word', array_slice($series, 0, 10)), [word(10000)]],
    array_map('strval', array_merge(range(0, 9), [10000])));
check(array_map('count', $requests) === [1, 10, 1]);
$addressWord = str_repeat('0', 24) . str_repeat('ab', 20);
foreach (array_merge(...$requests) as $n => $request) {
    $data = $n === 0 ? '0x70a08231' . $addressWord : '0x2f745c59' . $addressWord . sprintf('%064x', $n - 1);
    check($request === ['eth_call', [['to' => CONTRACT, 'data' => $data], BLOCK]]);
}
inventoryTest([[word(2)], [word(7), word(88)]], ['7', '88']);
inventoryTest([[word(2)], [word(93), word(7)]], ['7', '93']);
inventoryTest([[word(0)]], []);
inventoryTest([[word(2)], [word(7), word(88)]], null, ['7']);
inventoryTest([[word(11)], array_map('word', range(0, 9)), [word(0)]], null);
inventoryTest([[word(2)], [word(7)]], null);
inventoryTest([[]], null);
foreach (['0x1', word(10001), '0x' . str_repeat('f', 64), 123, null, word(1) . "\n"] as $bad) {
    inventoryTest([[$bad]], null);
    inventoryTest([[word(1)], [$bad]], null);
}
foreach (['', '0x' . str_repeat('0', 40), '0x' . str_repeat('1', 40), '0x' . str_repeat('a', 64)] as $bad) {
    inventoryTest([], null, null, $bad);
}
inventoryTest([], null, null, null, 'latest');
echo "Inventory tests passed.\n";
