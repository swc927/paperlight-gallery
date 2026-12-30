<?php
declare(strict_types=1);

// Photo gallery only. This job never adds downloaded data to a game build,
// the guest source whitelist, a wallet operation or a Git repository.
if (PHP_SAPI !== 'cli' && !defined('PAPERLIGHT_EVENT')) {
    http_response_code(404);
    exit;
}

use PaperlightGuest\GuestArt;

require_once __DIR__ . '/guest-art.php';

function privateSave(string $directory, string $name, string $bytes): void {
    $tmp = tempnam($directory, '.collect-');
    ensure($tmp);
    try {
        ensure(realpath(dirname($tmp)) === realpath($directory));
        ensure(chmod($tmp, 0600) && file_put_contents($tmp, $bytes) === strlen($bytes) &&
            hash_equals(hash('sha256', $bytes), hash_file('sha256', $tmp)) &&
            rename($tmp, $directory . '/' . $name));
    } finally {
        if (is_file($tmp)) unlink($tmp);
    }
}

// Bootstrap from an ownerOf response matching the existing private digest.
// Persist the public account outside public_html so a later empty collection
// can recover even after every originally exhibited token has changed hands.
function collectorAddress(string $directory, array $ids, string $block, string $digest): string {
    ensure(!is_link($directory) && (is_dir($directory) || mkdir($directory, 0700)));
    $path = $directory . '/account';
    if (is_file($path)) {
        $address = file_get_contents($path, false, null, 0, 43);
        ensure(is_string($address) && hash_equals($digest, hash('sha256', $address)));
        return $address;
    }
    $address = null;
    foreach (array_chunk($ids, 10) as $chunk) {
        owned($chunk, $block, $digest, $address);
        if ($address !== null) {
            privateSave($directory, 'account', $address);
            return $address;
        }
    }
    throw new RuntimeException('No matching collector found for initial setup.');
}

// Detect incomplete downloads and damaged files before publishing the link.
function validOriginal(string $png, string $hash, int $size): bool {
    if (!$size || GuestArt::size($png) !== $size || !hash_equals($hash, hash('sha256', $png))) return false;
    $pixels = false;
    for ($p = 8, $end = strlen($png); $p < $end; $p += 12 + $n) {
        if ($end - $p < 12) return false;
        $n = unpack('N', $png, $p)[1];
        if ($n > $end - $p - 12) return false;
        $type = substr($png, $p + 4, 4);
        if ($type === 'acTL' || ($type === 'IHDR' && $p !== 8) ||
            hash('crc32b', substr($png, $p + 4, $n + 4), true) !== substr($png, $p + 8 + $n, 4)) return false;
        if ($type === 'IDAT' && $n > 0) $pixels = true;
        if ($type === 'IEND') return $pixels && $p + 12 === $end;
    }
    return false;
}

function photoArrivals(string $directory, array $numbers, array $previous, callable $download,
                       int $cycle, int $budget = 5): array {
    $old = array_column($previous, null, 'number');
    $retained = array_intersect(array_column($previous, 'number'), $numbers);
    $order = array_merge(array_diff($numbers, $retained), $retained);
    $rows = $pending = [];
    foreach ($order as $number) {
        $item = $old[$number] ?? null;
        $hash = $item['sha256'] ?? null;
        if ($hash !== null) {
            $path = $directory . '/' . $hash . '.png';
            if (is_file($path) && !is_link($path) && filesize($path) <= GuestArt::MAX_BYTES &&
                hash_file('sha256', $path) === $hash) {
                $rows[] = $item;
                continue;
            }
        }
        $pending[] = count($rows);
        $rows[] = ['number' => $number, 'sha256' => null, 'size' => 0];
    }
    // Rotate a long retry queue so unavailable originals cannot crowd out later arrivals.
    $deadline = microtime(true) + 45;
    $count = count($pending);
    for ($i = 0; $i < min($count, $budget) && microtime(true) < $deadline; ++$i) {
        $slot = $pending[($cycle + $i) % $count];
        $number = $rows[$slot]['number'];
        try {
            $original = $download($number);
            ensure(validOriginal($original['png'], $original['sha256'], $original['size']));
            privateSave($directory, $original['sha256'] . '.png', $original['png']);
            $rows[$slot] = ['number' => $number, 'sha256' => $original['sha256'], 'size' => $original['size']];
            unset($original);
        } catch (Throwable $error) {
            // Publish the verified item link immediately and retry its image next run.
            fwrite(STDERR, "Photo pending for #$number.\n");
        }
    }
    return $rows;
}
