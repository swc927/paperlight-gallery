<?php
// Only the hourly CLI job contacts Ethereum. Browsers read an atomic, public-only snapshot.
ini_set('display_errors', '0');
const PRINT_HASH = '5e836d2e6f0d2f9eea719ffda30830819bac4eb886ae21c951764d22e97fb63c';
// The preceding public snapshot remains readable while the new HTML is staged.
const PRIOR_REVISION = '27e6c5360ca48ed5';
const CONTRACT = '0x67d9417c9c3c250f61a83c7e8658dac487b56b09';
const CACHE_FILE = __DIR__ . '/exhibit-owned.json';
// Check the public response without loading the entire game for each visitor.
// The CLI verifies this order against the pinned print manifest before each update.
const APPROVED = '258,316,331,720,955,975,1081,1154,1199,1233,1317,1391,1398,1587,1596,1663,1664,1700,1768,1848,' .
    '1981,2353,2403,2559,2815,2966,3020,3035,3385,3488,3563,3765,3980,4221,4261,4304,4355,4386,4632,4653,' .
    '4704,4733,4843,4900,5215,5252,5441,5506,5580,5798,5801,5912,5922,6020,6044,6758,6834,6976,7059,7161,' .
    '7195,7216,7261,7515,7643,7737,7900,7927,7952,8049,8369,8387,8515,8524,8574,8587,8673,8734,8869,9007,' .
    '9220,9221,9372,9432,9510,9546,9625,9699,9728,9814,525,3606,9483';

function ensure($ok): void {
    if (!$ok) throw new RuntimeException('Invalid snapshot');
}

function readCache(): array {
    $data = json_decode(file_get_contents(CACHE_FILE, false, null, 0, 4097), true, 8, JSON_THROW_ON_ERROR);
    ensure(array_keys($data) === ['revision', 'block', 'checked', 'visible'] &&
        in_array($data['revision'], [substr(PRINT_HASH, 0, 16), PRIOR_REVISION], true) &&
        is_int($data['block']) && $data['block'] > 0 &&
        is_int($data['checked']) && $data['checked'] > 0 && $data['checked'] <= time() + 60);
    $ids = $data['visible'];
    $allowed = explode(',', APPROVED);
    if ($data['revision'] === PRIOR_REVISION) $allowed = array_slice($allowed, 0, 90);
    ensure(is_array($ids) && $ids === array_values(array_intersect($allowed, $ids)));
    return $data;
}

if (PHP_SAPI !== 'cli') {
    header('Access-Control-Allow-Origin: https://swc927.github.io');
    header('Cache-Control: no-store');
    header('Content-Type: application/json');
    if ($_SERVER['REQUEST_METHOD'] !== 'GET') {
        header('Allow: GET');
        http_response_code(405);
        exit;
    }
    try {
        echo json_encode(readCache(), JSON_THROW_ON_ERROR);
    } catch (Throwable $error) {
        http_response_code(503);
        echo '{}';
    }
    exit;
}

function approvedIds(?string $html = null): array {
    $html ??= file_get_contents(__DIR__ . '/index.html', false, null, 0, 48 * 1024 * 1024);
    $tag = '<script type="application/json" id="prints">';
    ensure(substr_count($html, $tag) === 1);
    $start = strpos($html, $tag) + strlen($tag);
    $end = strpos($html, '</script>', $start);
    ensure($end > $start);
    $raw = substr($html, $start, $end - $start);
    ensure(hash('sha256', $raw) === PRINT_HASH);
    $ids = array_column(json_decode($raw, true, 16, JSON_THROW_ON_ERROR)['items'], 'number');
    ensure($ids === explode(',', APPROVED));
    return $ids;
}

function rpc(array $calls): array {
    $batch = [];
    foreach ($calls as [$method, $params]) {
        $batch[] = ['jsonrpc' => '2.0', 'id' => count($batch) + 1, 'method' => $method, 'params' => $params];
    }
    $ch = curl_init('https://ethereum-rpc.publicnode.com');
    curl_setopt_array($ch, [
        CURLOPT_HTTPHEADER => ['Content-Type: application/json'],
        CURLOPT_POSTFIELDS => json_encode($batch, JSON_THROW_ON_ERROR),
        CURLOPT_CONNECTTIMEOUT => 6, CURLOPT_TIMEOUT => 20, CURLOPT_MAXFILESIZE => 1048576,
        CURLOPT_RETURNTRANSFER => true,
    ]);
    $raw = curl_exec($ch);
    ensure($raw !== false && curl_getinfo($ch, CURLINFO_HTTP_CODE) === 200 && strlen($raw) <= 1048576);
    $rows = json_decode($raw, false, 24, JSON_THROW_ON_ERROR);
    ensure(is_array($rows) && count($rows) === count($calls));
    $results = [];
    foreach ($rows as $row) {
        $id = $row->id ?? null;
        ensure(is_int($id) && $id >= 1 && $id <= count($calls) && !isset($results[$id]) &&
            ($row->jsonrpc ?? '') === '2.0' && !property_exists($row, 'error') && isset($row->result));
        $results[$id] = $row->result;
    }
    ksort($results);
    return array_values($results);
}

// ERC-721 ownerOf(uint256) at one finalized block. Neither address nor digest is sent as input.
function owned(array $ids, string $block, string $digest): array {
    $visible = [];
    foreach (array_chunk($ids, 10) as $chunk) {
        $calls = [];
        foreach ($chunk as $id) {
            $query = ['to' => CONTRACT, 'data' => sprintf('0x6352211e%064x', (int)$id)];
            $calls[] = ['eth_call', [$query, $block]];
        }
        foreach (rpc($calls) as $i => $word) {
            ensure(is_string($word) && preg_match('/^0x0{24}([a-fA-F0-9]{40})$/D', $word, $m) &&
                $m[1] !== str_repeat('0', 40));
            if (hash_equals($digest, hash('sha256', '0x' . strtolower($m[1])))) $visible[] = $chunk[$i];
        }
    }
    return $visible;
}

function refresh(string $digest, ?string $candidate = null): void {
    ensure(preg_match('/^[0-9a-f]{64}$/D', $digest));
    $ids = approvedIds($candidate);
    $last = is_file(CACHE_FILE) ? readCache() : null;
    [$chain, $head] = rpc([['eth_chainId', []], ['eth_getBlockByNumber', ['finalized', false]]]);
    ensure($chain === '0x1' && is_string($head->number ?? null) && is_string($head->timestamp ?? null));
    foreach ([$head->number, $head->timestamp] as $word) ensure(preg_match('/^0x[1-9a-f][0-9a-f]{0,13}$/D', $word));
    $block = hexdec($head->number);
    $age = time() - hexdec($head->timestamp);
    ensure($age >= -60 && $age <= 3600 && $block >= ($last['block'] ?? 0));
    $visible = owned($ids, $head->number, $digest);
    $before = $last['visible'] ?? $ids;
    $changes = array_merge(array_diff($before, $visible), array_diff($visible, $before));
    if ($changes) {
        // At the same finalized block only newly approved slots can change.
        // Any change to previously checked tokens still needs a newer block.
        if ($block === ($last['block'] ?? 0)) {
            ensure($last['revision'] === PRIOR_REVISION && !array_diff($changes, array_slice($ids, 90)));
        }
        ensure(owned($changes, $head->number, $digest) === array_values(array_intersect($changes, $visible)));
    }
    $json = json_encode(['revision' => substr(PRINT_HASH, 0, 16), 'block' => $block,
        'checked' => time(), 'visible' => $visible], JSON_THROW_ON_ERROR);
    $tmp = tempnam(__DIR__, '.exhibit-');
    ensure($tmp && dirname($tmp) === __DIR__);
    try {
        ensure(file_put_contents($tmp, $json) === strlen($json) && chmod($tmp, 0644) && rename($tmp, CACHE_FILE));
    } finally {
        if (is_file($tmp)) unlink($tmp);
    }
    echo 'Finalized block ', $block, ' | Exhibited ', count($visible), PHP_EOL;
}

// The CLI updater uses the same owner checks on a reviewed collection change.
if (defined('PAPERLIGHT_SYNC')) return;

try {
    $lock = fopen(__FILE__, 'r');
    ensure($lock && flock($lock, LOCK_EX | LOCK_NB));
    refresh($argv[1] ?? (require __DIR__ . '/collector-key.php'));
} catch (Throwable $error) {
    fwrite(STDERR, "Unable to verify all holdings. Previous snapshot retained.\n");
    exit(1);
}
