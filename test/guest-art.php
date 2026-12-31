<?php
declare(strict_types=1);

// Standalone PHP checks with synthetic artwork. No network access or wallet.
if (PHP_SAPI !== 'cli') exit;
require __DIR__ . '/../deploy/guest-art.php';
use PaperlightGuest\GuestArt;
use function PaperlightGuest\{originalInfo, validateArtwork};

function demand(bool $ok, string $message): void {
    if (!$ok) throw new RuntimeException($message);
}

function rejects(string $class, callable $action): void {
    try {
        $action();
    } catch (Throwable $error) {
        if ($error instanceof $class) return;
        throw $error;
    }
    throw new RuntimeException('Expected rejection');
}

function message(array $item): string {
    $record = ['value' => ['data' => ['itemByIdentifier' => $item]]];
    return '.next(' . json_encode(json_encode($record, JSON_THROW_ON_ERROR), JSON_THROW_ON_ERROR) . '))';
}

function mockPNG(int $side): string {
    $canvas = imagecreate($side, $side);
    imagecolorallocate($canvas, 221, 155, 82);
    imagefilledrectangle($canvas, 0, 0, $side - 1, intdiv($side, 3), imagecolorallocate($canvas, 42, 66, 110));
    ob_start();
    imagepng($canvas);
    return ob_get_clean();
}

preg_match('~/item/ethereum/(0x[a-f0-9]{40})/~', file_get_contents(__DIR__ . '/../src/opensea.js'), $match);
$contract = $match[1];
$url = 'https://raw2.seadn.io/ethereum/' . $contract . '/' . str_repeat('a', 32) . '.png';
$sample = [
    'tokenId' => '23', 'chain' => ['identifier' => 'ethereum'], 'standard' => 'ERC721',
    'contractAddress' => $contract, 'collection' => ['slug' => 'phantabear'],
    'originalImageUrl' => $url, 'imageUrl' => 'https://example.invalid/preview.png',
];
$html = message(['tokenId' => '23']) . message($sample) . message(['tokenId' => '24']);
demand(GuestArt::source('23', $html) === $url, 'Original source mismatch');
$rank = null;
$ranked = $sample + ['rarity'=>['rank'=>92,'totalSupply'=>10000]];
GuestArt::source('23', message($ranked), $rank);
demand($rank === 92, 'Display the verified item rank');
GuestArt::source('23', message(['tokenId'=>'24'] + $ranked) . $html, $rank);
demand($rank === null, 'Never display the rank of another token');
GuestArt::source('23', message($ranked) . message(['rarity'=>['rank'=>1,'totalSupply'=>10000]]+$sample), $rank);
demand($rank === null, 'Never guess a conflicting rank');
foreach (['', '023', '10001', '-1', "23\n", '23/extra'] as $invalid) {
    rejects(InvalidArgumentException::class, fn() => originalInfo($invalid));
}
foreach ([
    ['tokenId' => '24'], ['contractAddress' => 'other'], ['chain' => ['identifier' => 'other']],
    ['collection' => ['slug' => 'other']], ['standard' => 'ERC1155'], ['originalImageUrl' => null],
    ['originalImageUrl' => str_replace('raw2.seadn.io', 'example.invalid', $url)],
    ['originalImageUrl' => $url . '?w=1000'], ['originalImageUrl' => $url . '/extra'],
    ['originalImageUrl' => str_replace($contract, 'other', $url)],
] as $wrong) {
    $bad = message($wrong + $sample);
    rejects(RuntimeException::class, fn() => GuestArt::source('23', $bad));
}
$conflict = message(['originalImageUrl' => str_replace(str_repeat('a', 32), str_repeat('b', 32), $url)] + $sample);
rejects(RuntimeException::class, fn() => GuestArt::source('23', $html . $conflict));
echo "PASS item, contract, chain, collection, original PNG URL and ambiguous records\n";

foreach ([500, 1600, 4724] as $side) {
    $png = mockPNG($side);
    $info = ['size' => $side, 'sha256' => hash('sha256', $png)];
    $jpeg = GuestArt::printFromUpload($png, $info);
    $dims = getimagesizefromstring($jpeg);
    demand($dims[2] === IMAGETYPE_JPEG && $dims[0] === $dims[1] && $dims[0] === min(1600, $side),
           'Unexpected JPEG dimensions');
    $wrong = $png;
    $wrong[41] = chr(ord($png[41]) ^ 1);
    rejects(InvalidArgumentException::class, fn() => GuestArt::printFromUpload($wrong, $info));
    echo "PASS $side px upload, JPEG sizing and single-byte mismatch\n";
}
foreach (['', 'invalid', $jpeg, $png . 'extra', substr($png, 0, -1),
          substr_replace($png, pack('N', 15), 16, 4),
          substr_replace($png, pack('NN', 5657, 5657), 16, 8),
          substr_replace($png, str_repeat('A', GuestArt::MAX_BYTES), 40, 0)] as $bad) {
    rejects(InvalidArgumentException::class, fn() => validateArtwork('23', $bad));
}
echo "PASS invalid, truncated, oversized, non-square or appended upload rejected\n";
