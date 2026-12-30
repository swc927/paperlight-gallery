<?php
declare(strict_types=1);

// Offline Ethereum fixtures. No keys, addresses from the gallery or network calls.
require_once __DIR__ . '/../deploy/transfer-proof.php';
define('CONTRACT', '0x' . str_repeat('1', 40));
function check(bool $ok): void {
    if (!$ok) throw new LogicException('Transfer proof test failed');
}
function ensure($ok): void {
    if (!$ok) throw new RuntimeException('Bad provider data');
}
function rpc(array $calls): array {
    global $requests, $response;
    $requests = $calls;
    return $response;
}
function rejected(callable $operation): void {
    try {
        $operation();
    } catch (RuntimeException $e) {
        return;
    }
    check(false);
}

$address = '0x' . str_repeat('Ab', 20);
$topic = '0x' . str_repeat('0', 24) . str_repeat('ab', 20);
$elsewhere = '0x' . str_repeat('0', 24) . str_repeat('c', 40);
$tx = '0x' . str_repeat('2', 64);
$block = '0x' . str_repeat('3', 64);
$exampleId = sprintf('0x%064x', 1234);
$position = ['transactionHash' => $tx, 'blockNumber' => '0x64', 'blockHash' => $block, 'transactionIndex' => '0x0'];
$row = $position + ['topics' => [TRANSFER_TOPIC, $topic, $elsewhere, $exampleId], 'address' => CONTRACT,
    'removed' => false, 'logIndex' => '0x1', 'data' => '0x'];
$incoming = $row;
$incoming['topics'] = [TRANSFER_TOPIC, $elsewhere, $topic, $exampleId];
$self = $row;
$self['topics'][2] = $topic;
$receipt = $position + ['status' => '0x1','logs' => [(object)$row]];
$response = ['0x1', (object)$receipt];
$prove = fn() => transferProof($tx, $address, 99);
check($prove() === 100);
check($requests === [['eth_chainId', []], ['eth_getTransactionReceipt', [$tx]]]);
check(transferProof($tx, $address, 100) === null);
foreach ([$incoming, $self] as $log) {
    $response = ['0x1', (object)(['logs' => [(object)$log]] + $receipt)];
    check($prove() === 100);
}
foreach ([['logs' => []], ['status' => '0x0']] as $change) {
    $response = ['0x1', (object)($change + $receipt)];
    check($prove() === null);
}
foreach ([['address' => '0x' . str_repeat('4', 40)], ['topics' => []],
    ['topics' => [TRANSFER_TOPIC, $elsewhere, $elsewhere, $exampleId]],
    ['topics' => [$block, $topic, $elsewhere, $exampleId]]] as $change) {
    $response = ['0x1', (object)(['logs' => [(object)($change + $row)]] + $receipt)];
    check($prove() === null);
}
foreach ([['transactionHash' => $block], ['blockHash' => $tx], ['blockNumber' => '0x65'],
    ['transactionIndex' => '0x1'], ['removed' => true], ['logIndex' => '0x00'], ['data' => '0x1234'],
    ['topics' => [TRANSFER_TOPIC, $topic, $elsewhere]],
    ['topics' => [TRANSFER_TOPIC, $topic, $block, $exampleId]],
    ['topics' => [TRANSFER_TOPIC, $topic, $elsewhere, sprintf('0x%064x', 10001)]]] as $change) {
    $response = ['0x1', (object)(['logs' => [(object)$row, (object)($change + $row)]] + $receipt)];
    rejected($prove);
}
foreach ([['status' => '0x2'], ['transactionHash' => $block], ['blockNumber' => '0x064'],
          ['blockHash' => '0x0'], ['transactionIndex' => null], ['logs' => false]] as $change) {
    $response = ['0x1', (object)($change + $receipt)];
    rejected($prove);
}
$response = ['0x1', null];
rejected($prove);
$response = ['0x5', (object)$receipt];
rejected($prove);
rejected(fn() => transferProof($tx . "\n", $address, 99));
rejected(fn() => transferProof($tx, '0x' . str_repeat('0', 40), 99));

$response = ['0x1', [(object)$row, (object)$self], [(object)$self, (object)$incoming]];
$signals = fn() => transferSignals($address, 100, 100 + TRANSFER_WINDOW - 1);
check($signals() === [$tx]);
$range = ['address' => CONTRACT, 'fromBlock' => '0x64', 'toBlock' => '0x1fa3'];
check($requests === [
    ['eth_chainId', []],
    ['eth_getLogs', [$range + ['topics' => [TRANSFER_TOPIC, $topic]]]],
    ['eth_getLogs', [$range + ['topics' => [TRANSFER_TOPIC, null, $topic]]]],
]);
$response = ['0x1', [], []];
check($signals() === []);
$later = '0x' . str_repeat('9', 64);
$next = (object)(['transactionHash' => $later, 'blockNumber' => '0x68'] + $row);
$response = ['0x1', [$next, (object)$self], [(object)$self]];
check(transferSignals($address, 100, 104, $heights) === [$tx, $later]);
check($heights === [$tx => 100, $later => 104]);
$response = ['0x1', [(object)$self], [(object)(['blockNumber' => '0x65'] + $self)]];
rejected($signals);
$response = ['0x1', [], []];
check(transferSignals($address, 100, 100, $heights) === [] && $heights === []);
rejected(fn() => transferSignals($address, 1, TRANSFER_WINDOW + 1));
rejected(fn() => transferSignals($address, 2, 1));
foreach ([['0x5', [], []], ['0x1', false, []], ['0x1', [], [(object)$row]],
    ['0x1', [(object)$incoming], []], ['0x1', [(object)(['blockNumber' => '0x63'] + $row)], []],
    ['0x1', [(object)(['removed' => true] + $row)], []]] as $response) {
    rejected($signals);
}
echo "Transfer receipt, ownership directions, duplicate, malformed and catch-up checks passed.\n";
