<?php
declare(strict_types=1);

// Included by the verified transfer handler or a manual rebuild only.
if (PHP_SAPI !== 'cli' && !defined('PAPERLIGHT_EVENT')) {
    http_response_code(404);
    exit;
}

// Both the balance and each token ID fit in the collection's range. Reject
// oversized ABI words before converting to a native integer.
function inventoryNumber($word): int {
    ensure(is_string($word) && preg_match('/^0x0{60}[0-9a-fA-F]{4}$/D', $word));
    $value = hexdec(substr($word, -4));
    ensure($value <= 10000);
    return $value;
}

// The caller selects a fresh finalized Ethereum block. Enumerate every index
// even at the same balance, since one sale can coincide with a purchase.
function discoverHoldings(string $address, string $block, string $digest): array {
    $address = strtolower($address);
    ensure(preg_match('/^0x[0-9a-f]{40}$/D', $address) && $address !== '0x' . str_repeat('0', 40)
        && hash_equals($digest, hash('sha256', $address)));
    ensure(preg_match('/^0x[1-9a-f][0-9a-f]{0,13}$/D', $block));
    $owner = str_repeat('0', 24) . substr($address, 2);
    $call = static fn(string $data) => ['eth_call', [['to' => CONTRACT, 'data' => $data], $block]];

    $balance = rpc([$call('0x70a08231' . $owner)]); // balanceOf(address)
    ensure(count($balance) === 1);
    $count = inventoryNumber($balance[0]);
    $ids = [];
    for ($start = 0; $start < $count; $start += 10) {
        $calls = [];
        for ($i = $start; $i < min($start + 10, $count); ++$i) {
            // tokenOfOwnerByIndex(address,uint256)
            $calls[] = $call('0x2f745c59' . $owner . sprintf('%064x', $i));
        }
        $rows = rpc($calls);
        ensure(count($rows) === count($calls));
        foreach ($rows as $row) {
            $id = inventoryNumber($row);
            ensure(!isset($ids[$id]));
            $ids[$id] = (string)$id;
        }
    }
    ksort($ids, SORT_NUMERIC);
    $ids = array_values($ids);
    ensure(count($ids) === $count && owned($ids, $block, $digest) === $ids);
    return $ids;
}
