<?php
declare(strict_types=1);

// Notifications are hints. Only finalized Ethereum ownership can change what
// visitors see. A browser can supply a transaction hash or report a visit,
// never an address, token list, image, block height or URL.
ini_set('display_errors', '0');
define('PAPERLIGHT_EVENT', true);
require_once __DIR__ . '/holdings.php';
require_once __DIR__ . '/transfer-proof.php';

function eventReply(int $status, array $result = []): void {
    http_response_code($status);
    if ($status !== 204) echo json_encode((object)$result, JSON_THROW_ON_ERROR);
    exit;
}

function eventRequest(string $raw, bool $browser, string $account, string $directory): array {
    if (!$browser) {
        $path = $directory . '/hook-key';
        $signature = $_SERVER['HTTP_X_ALCHEMY_SIGNATURE'] ?? '';
        if (!is_file($path) || is_link($path) || !preg_match('/^[a-f0-9]{64}$/D', $signature))
            throw new InvalidArgumentException();
        $key = trim((string)file_get_contents($path, false, null, 0, 512));
        if (strlen($key) < 16 || !hash_equals(hash_hmac('sha256', $raw, $key), $signature))
            throw new InvalidArgumentException();
    }
    $body = json_decode($raw, true, 16, JSON_THROW_ON_ERROR);
    if ($browser) {
        if ($body === ['visit' => true]) return ['visit' => true];
        if (!is_array($body) || array_keys($body) !== ['transactionHash'] ||
            !is_string($body['transactionHash']) || !preg_match('/^0x[0-9a-fA-F]{64}$/D', $body['transactionHash']))
            throw new InvalidArgumentException();
        return ['tx' => transferHash($body['transactionHash'])];
    }

    // Alchemy NFT Activity subscription, with signing key outside public_html.
    // Coalesce a batch into one authoritative catch-up for the entire account.
    $event = $body['event'] ?? null;
    if (($body['type'] ?? '') !== 'NFT_ACTIVITY' || ($event['network'] ?? '') !== 'ETH_MAINNET' ||
        !is_array($event['activity'] ?? null)) throw new InvalidArgumentException();
    foreach ($event['activity'] as $item) {
        if (strtolower($item['contractAddress'] ?? '') === CONTRACT &&
            (strtolower($item['fromAddress'] ?? '') === $account || strtolower($item['toAddress'] ?? '') === $account))
            return ['tx' => transferHash($item['hash'] ?? null)];
    }
    return [];
}

function eventHeights(int $after): array {
    [$chain, $final, $latest] = rpc([['eth_chainId', []],
        ['eth_getBlockByNumber', ['finalized', false]], ['eth_blockNumber', []]]);
    $height = transferHeight($final->number ?? null);
    $tip = transferHeight($latest);
    $age = time() - transferHeight($final->timestamp ?? null);
    ensure($chain === '0x1' && $height >= $after && $height <= $tip && $age >= -60 && $age <= 3600);
    return [$height, $tip];
}

// Called under the same lock as deployment. Keep the log cursor separate from
// the last exhibit change so ordinary visits never reset rooms or show a prompt.
function reconcileEvents(string $account, array $request, array $snapshot, array &$state): array {
    $after = max($snapshot['block'], $state['cursor'] ?? 0);
    $pending = $state['pending'] ?? 0;
    $previous = $snapshot['block'];
    $response = ['block' => $previous, 'changed' => false, 'pending' => $pending];
    if (isset($request['tx'])) {
        $height = transferProof($request['tx'], $account, $after);
        if ($height === null) return $response;
    }
    [$final, $tip] = eventHeights($after);
    // An indexer may return a new receipt before its log index has caught up.
    if (isset($height)) $tip = max($tip, $height);
    $recover = $tip - $after > TRANSFER_WINDOW;
    $matches = [];
    $start = $recover ? $final + 1 : $after + 1;
    if ($start <= $tip) transferSignals($account, $start, $tip, $matches);
    $blocks = array_values($matches);
    if (isset($height)) $blocks[] = $height;
    if ($pending > $after) $blocks[] = $pending;
    $future = array_filter($blocks, static fn($n) => $n > $final);
    $pending = $future ? min($future) : 0;
    $due = $recover || count($future) !== count($blocks);
    $missing = in_array(null, array_column($snapshot['arrivals'] ?? [], 'sha256'), true);
    // A later visit retries unresolved originals. No timer or periodic task.
    if ($due || ($missing && time() - ($state['photoAttempt'] ?? 0) >= 60)) {
        refresh(hash('sha256', $account), null, $final);
        $snapshot = readCache();
        $state['photoAttempt'] = time();
    }
    $state['cursor'] = max($snapshot['block'], $final);
    $state['pending'] = $pending > $state['cursor'] ? $pending : 0;
    return ['block' => $snapshot['block'], 'changed' => $snapshot['block'] !== $previous,
        'pending' => $state['pending']];
}

if (PHP_SAPI === 'cli') return;
header('Content-Type: application/json');
header('Cache-Control: private, no-store');
header('X-Content-Type-Options: nosniff');
header('Vary: Origin');
$origin = $_SERVER['HTTP_ORIGIN'] ?? '';
$browser = in_array($origin, ['https://phantabear.com','https://www.phantabear.com','https://swc927.github.io'], true);
if ($browser) {
    header('Access-Control-Allow-Origin: ' . $origin);
    header('Access-Control-Allow-Methods: POST');
    header('Access-Control-Allow-Headers: Content-Type, X-Gallery');
    if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') eventReply(204);
    if (($_SERVER['HTTP_X_GALLERY'] ?? '') !== 'events') eventReply(403);
} elseif ($origin !== '') eventReply(403);
if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    header('Allow: POST, OPTIONS');
    eventReply(405);
}
if (strtolower(trim(explode(';', $_SERVER['CONTENT_TYPE'] ?? '')[0])) !== 'application/json') eventReply(415);
$limit = $browser ? 256 : 524288;
if ((int)($_SERVER['CONTENT_LENGTH'] ?? 0) > $limit) eventReply(413);
$directory = dirname(__DIR__) . '/.collector-photos';
try {
    $raw = file_get_contents('php://input', false, null, 0, $limit + 1);
    if (!$raw || strlen($raw) > $limit) eventReply(400);
    $account = file_get_contents($directory . '/account', false, null, 0, 43);
    ensure(is_string($account) && transferAccount($account));
    $request = eventRequest($raw, $browser, $account, $directory);
    if (!$request) eventReply(200);
} catch (InvalidArgumentException | JsonException $error) {
    eventReply(403);
} catch (Throwable $error) {
    eventReply(503);
}

try {
    $lock = fopen(__DIR__ . '/holdings.php', 'r');
    ensure($lock);
    // Another tab may already be checking this transfer. Give it a short
    // chance to finish, then read its committed result under the same lock.
    // This waits only on a local file lock and never repeats an RPC call.
    $until = microtime(true) + 5;
    while (!flock($lock, LOCK_EX | LOCK_NB)) {
        ensure(microtime(true) < $until);
        usleep(80000);
    }
    $snapshot = readCache();
    $file = $directory . '/events.json';
    $state = is_file($file) ? json_decode(file_get_contents($file), true, 8, JSON_THROW_ON_ERROR) : [];
    $now = time();
    // Coalesce simultaneous gallery opens and duplicate notifications across
    // viewers. Bound anonymous RPC requests without retaining client addresses.
    if ($browser) {
        $last = $state['visit'] ?? 0;
        if (isset($request['visit']) && $now - $last < (empty($state['pending']) ? 8 : 2))
            eventReply(200, ['block' => $snapshot['block'], 'pending' => $state['pending'] ?? 0, 'changed' => false]);
        if (isset($request['tx']) && $request['tx'] === ($state['lastTx'] ?? '') &&
            $now - ($state['lastAt'] ?? 0) < 8)
            eventReply(200, ['block' => $snapshot['block'], 'pending' => $state['pending'] ?? 0, 'changed' => false]);
        $minute = intdiv($now, 60);
        if (($state['minute'] ?? -1) !== $minute) {
            $state['minute'] = $minute;
            $state['calls'] = 0;
        }
        if (++$state['calls'] > 24) eventReply(429);
        privateSave($directory, 'events.json', json_encode($state, JSON_THROW_ON_ERROR));
    }
    $result = reconcileEvents($account, $request, $snapshot, $state);
    if (isset($request['visit'])) $state['visit'] = $now;
    else {
        $state['lastTx'] = $request['tx'];
        $state['lastAt'] = $now;
    }
    privateSave($directory, 'events.json', json_encode($state, JSON_THROW_ON_ERROR));
    // Request redelivery while a provider event is still awaiting finality.
    if (!$browser && $result['pending']) eventReply(503);
    eventReply(200, $result);
} catch (Throwable $error) {
    // Never return upstream responses, addresses, filesystem paths or keys.
    eventReply(503);
}
