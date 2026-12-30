<?php
declare(strict_types=1);

// No wallet, chain or network. Exercise the CLI photo cache in an isolated directory.
require_once __DIR__ . '/../deploy/arrivals.php';
function ensure($ok): void {
    if (!$ok) throw new RuntimeException('Invalid photo');
}
function owned(array $ids, string $block, string $digest, ?string &$account = null): void {
    global $owner, $lookups;
    ++$lookups;
    if (in_array('12', $ids, true) && hash('sha256', $owner) === $digest) $account = $owner;
}
function check(bool $ok): void {
    if (!$ok) throw new LogicException('Photo test failed');
}
$directory = sys_get_temp_dir() . '/gallery-photos-' . bin2hex(random_bytes(8));
$owner = '0x' . str_repeat('a', 40);
$lookups = 0;
$digest = hash('sha256', $owner);
try {
    check(collectorAddress($directory, array_map('strval', range(1, 12)), '0x1', $digest) === $owner);
    check(collectorAddress($directory, [], '0x2', $digest) === $owner && $lookups === 2);
    try {
        collectorAddress($directory, [], '0x2', str_repeat('0', 64));
        check(false);
    } catch (RuntimeException $e) {}
    $calls = [];
    $mock = static function(string $id) use (&$calls): array {
        $calls[] = $id;
        $image = imagecreatetruecolor((int)$id, (int)$id);
        ob_start();
        imagepng($image);
        $png = ob_get_clean();
        return ['png' => $png, 'sha256' => hash('sha256', $png), 'size' => (int)$id];
    };
    $bad = $mock('3')['png'];
    $bad[30] = chr(ord($bad[30]) ^ 1);
    check(!validOriginal($bad, hash('sha256', $bad), 3));
    $calls = [];
    $rows = photoArrivals($directory, ['1','2','3'], [], $mock, 0, 2);
    check($calls === ['1','2'] && array_column($rows, 'size') === [1,2,0]);
    $calls = [];
    $next = photoArrivals($directory, ['2','3','4'], $rows, $mock, 1, 1);
    check($calls === ['3'] && array_column($next, 'number') === ['4','2','3']);
    check(array_column($next, 'size') === [0,2,3]);
    $calls = [];
    file_put_contents($directory . '/' . $next[1]['sha256'] . '.png', 'damaged');
    $fixed = photoArrivals($directory, ['2','3','4'], $next, $mock, 0);
    check($calls === ['4','2'] && array_column($fixed, 'size') === [4,2,3]);
    $calls = [];
    check(photoArrivals($directory, ['2','3','4'], $fixed, $mock, 2) === $fixed && !$calls);
    check(photoArrivals($directory, [], $fixed, $mock, 0) === []);
    echo "Collector bootstrap, PNG, retry, sale, queue, reuse and repair passed.\n";
} finally {
    foreach (glob($directory . '/*') as $path) unlink($path);
    rmdir($directory);
}
