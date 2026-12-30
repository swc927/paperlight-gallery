<?php
declare(strict_types=1);

if (PHP_SAPI !== 'cli' && !defined('PAPERLIGHT_EVENT')) {
    http_response_code(404);
    exit;
}

// ERC-721 Transfer(address,address,uint256). The collector is an indexed
// argument on the NFT contract, often not the sender of the marketplace tx.
const TRANSFER_TOPIC = '0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef';
const TRANSFER_WINDOW = 8000;

function transferAccount(string $account): string {
    ensure(preg_match('/^0x[0-9a-fA-F]{40}$/D', $account) && $account !== '0x' . str_repeat('0', 40));
    return '0x' . str_repeat('0', 24) . strtolower(substr($account, 2));
}

function transferHash($hash): string {
    ensure(is_string($hash) && preg_match('/^0x[0-9a-fA-F]{64}$/D', $hash) && $hash !== '0x' . str_repeat('0', 64));
    return strtolower($hash);
}

function transferHeight($quantity): int {
    ensure(is_string($quantity) && preg_match('/^0x[1-9a-fA-F][0-9a-fA-F]{0,13}$/D', $quantity));
    return hexdec($quantity);
}

function transferIndex($index): bool {
    return is_string($index) && preg_match('/^0x(?:0|[1-9a-fA-F][0-9a-fA-F]{0,13})$/D', $index);
}

function transferLog($entry, string $owner, ?int $direction = null): bool {
    ensure(is_object($entry) && is_string($entry->address ?? null) &&
        preg_match('/^0x[0-9a-fA-F]{40}$/D', $entry->address) &&
        transferIndex($entry->transactionIndex ?? null) && transferIndex($entry->logIndex ?? null) &&
        ($entry->removed ?? null) === false && is_array($entry->topics ?? null));
    $topics = $entry->topics;
    if (strtolower($entry->address) !== CONTRACT || !$topics) return false;
    if (transferHash($topics[0]) !== TRANSFER_TOPIC) return false;
    ensure(count($topics) === 4 && ($entry->data ?? null) === '0x' &&
        is_string($topics[3]) && preg_match('/^0x0{60}[0-9a-fA-F]{4}$/D', $topics[3]) &&
        hexdec(substr($topics[3], -4)) <= 10000);
    foreach ([1, 2] as $i) {
        ensure(is_string($topics[$i]) && preg_match('/^0x0{24}[0-9a-fA-F]{40}$/D', $topics[$i]));
    }
    if ($direction !== null) return strtolower($topics[$direction]) === $owner;
    return strtolower($topics[1]) === $owner || strtolower($topics[2]) === $owner;
}

// A public hash is only a hint. This proves a matching mined receipt, not
// finality or continuing ownership. The snapshot job rechecks both separately.
function transferProof(string $tx, string $account, int $after): ?int {
    $tx = transferHash($tx);
    $owner = transferAccount($account);
    ensure($after >= 0);
    [$chain, $receipt] = rpc([['eth_chainId', []], ['eth_getTransactionReceipt', [$tx]]]);
    ensure($chain === '0x1' && is_object($receipt) && transferHash($receipt->transactionHash ?? null) === $tx &&
        in_array($receipt->status ?? null, ['0x0','0x1'], true) && is_array($receipt->logs ?? null));
    $height = transferHeight($receipt->blockNumber ?? null);
    $blockHash = transferHash($receipt->blockHash ?? null);
    $slot = $receipt->transactionIndex ?? null;
    ensure(transferIndex($slot));
    if ($height <= $after || $receipt->status === '0x0') return null;
    $found = false;
    foreach ($receipt->logs as $log) {
        ensure(transferHash($log->transactionHash ?? null) === $tx &&
            transferHash($log->blockHash ?? null) === $blockHash &&
            ($log->blockNumber ?? null) === $receipt->blockNumber && ($log->transactionIndex ?? null) === $slot);
        if (transferLog($log, $owner)) $found = true;
    }
    return $found ? $height : null;
}

// A visit after a quiet interval can recover a missed delivery in two
// directional queries. Older gaps need full inventory, not archival log calls.
function transferSignals(string $account, int $low, int $high, ?array &$heights = null): array {
    $owner = transferAccount($account);
    ensure($low > 0 && $high >= $low && $high - $low < TRANSFER_WINDOW);
    $range = ['address' => CONTRACT, 'fromBlock' => '0x' . dechex($low), 'toBlock' => '0x' . dechex($high)];
    [$chain, $sent, $received] = rpc([
        ['eth_chainId', []],
        ['eth_getLogs', [$range + ['topics' => [TRANSFER_TOPIC, $owner]]]],
        ['eth_getLogs', [$range + ['topics' => [TRANSFER_TOPIC, null, $owner]]]],
    ]);
    ensure($chain === '0x1' && is_array($sent) && is_array($received));
    $signals = [];
    foreach ([1 => $sent, 2 => $received] as $direction => $entries) {
        foreach ($entries as $entry) {
            ensure(transferLog($entry, $owner, $direction));
            $height = transferHeight($entry->blockNumber ?? null);
            ensure($low <= $height && $height <= $high);
            transferHash($entry->blockHash ?? null);
            $tx = transferHash($entry->transactionHash ?? null);
            ensure(!isset($signals[$tx]) || $signals[$tx] === $height);
            $signals[$tx] = $height;
        }
    }
    asort($signals, SORT_NUMERIC);
    $heights = $signals;
    return array_keys($signals);
}
