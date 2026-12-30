<?php
// Hostinger scheduled task. Install beside the public index.html, outside the Git checkout.
if (PHP_SAPI !== 'cli') {
    http_response_code(404);
    exit;
}

const RELEASE_URL = 'https://raw.githubusercontent.com/swc927/paperlight-gallery/gh-pages/index.html';
const RELEASE_PRINT_HASH = '5e836d2e6f0d2f9eea719ffda30830819bac4eb886ae21c951764d22e97fb63c';
const LIMIT = 48 * 1024 * 1024;

function validateGallery(string $html): void {
    $marker = '<script type="application/json" id="prints">';
    $start = strpos($html, $marker);
    $end = $start === false ? false : strpos($html, '</script>', $start);
    if ($end === false || substr_count($html, $marker) !== 1 || strpos($html, '<!DOCTYPE html>') !== 0 ||
        substr(rtrim(substr($html, -128)), -14) !== '</body></html>' ||
        strpos($html, 'Jay Chou Fan Gallery') === false ||
        strpos($html, 'FAN EXHIBITION') === false ||
        strpos($html, 'PRIVATE EXHIBITION') !== false ||
        strpos($html, 'local-soundtrack') !== false || strpos($html, '<?') !== false) {
        throw new RuntimeException('Incomplete or non-public gallery');
    }
    // Same approved collection as pages-edition.mjs. Never run downloaded code here.
    $start += strlen($marker);
    if (hash('sha256', substr($html, $start, $end - $start)) !== RELEASE_PRINT_HASH) {
        throw new RuntimeException('Unreviewed print data');
    }
}

function installReviewed(string $tmp, string $index, string $html): void {
    // Serialize collection changes with the hourly job. Never execute the downloaded file.
    if (!defined('PAPERLIGHT_SYNC')) define('PAPERLIGHT_SYNC', true);
    require_once __DIR__ . '/holdings.php';
    ensure(PRINT_HASH === RELEASE_PRINT_HASH);
    $holdingsLock = fopen(__DIR__ . '/holdings.php', 'r');
    ensure($holdingsLock && flock($holdingsLock, LOCK_EX | LOCK_NB));
    try {
        $prior = is_file(CACHE_FILE) ? readCache() : null;
        // Seed full inventory once on a legacy host, even if the art has not changed.
        if (!isset($prior['arrivals']) || $prior['revision'] !== substr(PRINT_HASH, 0, 16)) {
            refresh(require __DIR__ . '/collector-key.php', $html);
        }
        ensure(rename($tmp, $index));
    } finally {
        fclose($holdingsLock);
    }
}

function syncGallery(): void {
    $index = __DIR__ . '/index.html';
    $state = __DIR__ . '/.gallery-etag';
    $tag = is_file($state) && is_file($index) ? trim(file_get_contents($state)) : '';
    $headers = preg_match('/^"[a-f0-9]{64}"$/D', $tag) ? ["If-None-Match: $tag"] : [];
    $newTag = '';
    $html = '';
    $request = curl_init(RELEASE_URL);
    curl_setopt_array($request, [
        CURLOPT_USERAGENT => 'Paperlight-gallery-sync',
        CURLOPT_HTTPHEADER => $headers,
        CURLOPT_CONNECTTIMEOUT => 10,
        CURLOPT_TIMEOUT => 80,
        CURLOPT_MAXFILESIZE => LIMIT,
        CURLOPT_HEADERFUNCTION => static function ($client, $line) use (&$newTag) {
            if (stripos($line, 'etag:') === 0) $newTag = trim(substr($line, 5));
            return strlen($line);
        },
        CURLOPT_WRITEFUNCTION => static function ($client, $chunk) use (&$html) {
            if (strlen($html) + strlen($chunk) > LIMIT) return 0;
            $html .= $chunk;
            return strlen($chunk);
        },
    ]);
    if (!curl_exec($request)) throw new RuntimeException('Gallery download failed');
    $status = curl_getinfo($request, CURLINFO_HTTP_CODE);
    if ($status === 304 && $headers) return;
    if ($status !== 200 || !preg_match('/^"[a-f0-9]{64}"$/D', $newTag)) {
        throw new RuntimeException('Unexpected GitHub response ' . $status);
    }
    validateGallery($html);
    $digest = hash('sha256', $html);
    if (!is_file($index) || hash_file('sha256', $index) !== $digest) {
        $tmp = tempnam(__DIR__, '.new-gallery-');
        if (!$tmp || dirname($tmp) !== __DIR__) throw new RuntimeException('No staging space');
        try {
            if (file_put_contents($tmp, $html) !== strlen($html) ||
                hash_file('sha256', $tmp) !== $digest || !chmod($tmp, 0644)) {
                throw new RuntimeException('Cannot publish verified page');
            }
            installReviewed($tmp, $index, $html);
        } finally {
            if (is_file($tmp)) unlink($tmp);
        }
        echo "Published $digest\n";
    }
    // Only acknowledge a version once it is safely installed.
    if (file_put_contents($state, $newTag, LOCK_EX) !== strlen($newTag)) {
        throw new RuntimeException('Unable to save the public ETag');
    }
}

$lock = fopen(__FILE__, 'r');
if (!$lock || !flock($lock, LOCK_EX | LOCK_NB)) exit(1);
try {
    syncGallery();
} catch (Throwable $e) {
    fwrite(STDERR, $e->getMessage() . "\n");
    exit(1);
}
