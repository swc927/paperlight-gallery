<?php
declare(strict_types=1);

namespace PaperlightGuest;

use InvalidArgumentException;
use RuntimeException;

// Compare the exact OpenSea original with a supplied file or its saved digest.
// Only the server may decide which digests belong to an earlier submission.
function originalInfo(string $number): array {
    return GuestArt::original($number);
}

function validateArtwork(string $number, string $png, ?int &$rank=null): string {
    if (!GuestArt::size($png)) throw new InvalidArgumentException('Choose the original square PNG.');
    $source = originalInfo($number);
    $rank = $source['rank'];
    return GuestArt::printFromUpload($png, $source);
}

final class GuestArt {
    private const CONTRACT = '0x67d9417c9c3c250f61a83c7e8658dac487b56b09';
    public const MAX_BYTES = 8388608;

    private static function download(string $url, string $mime): string {
        if (!function_exists('curl_init')) throw new RuntimeException('Artwork checks unavailable.');
        $body = '';
        $ch = curl_init($url);
        curl_setopt_array($ch, [
            CURLOPT_USERAGENT => 'Paperlight gallery check',
            CURLOPT_HTTPHEADER => ['Accept: ' . $mime],
            CURLOPT_FOLLOWLOCATION => false, CURLOPT_ENCODING => '',
            CURLOPT_CONNECTTIMEOUT => 4, CURLOPT_TIMEOUT => 12,
            CURLOPT_MAXFILESIZE => self::MAX_BYTES,
            CURLOPT_WRITEFUNCTION => static function ($curl, string $chunk) use (&$body): int {
                if (strlen($body) + strlen($chunk) > self::MAX_BYTES) return 0;
                $body .= $chunk;
                return strlen($chunk);
            },
        ]);
        if (!curl_exec($ch) || curl_getinfo($ch, CURLINFO_RESPONSE_CODE) !== 200 ||
            curl_getinfo($ch, CURLINFO_EFFECTIVE_URL) !== $url ||
            strtolower(trim(explode(';', (string)curl_getinfo($ch, CURLINFO_CONTENT_TYPE))[0])) !== $mime ||
            $body === '') {
            throw new RuntimeException('Could not verify the original artwork.');
        }
        return $body;
    }

    public static function original(string $number, bool $withFile=false): array {
        if (!preg_match('/^(?:0|[1-9][0-9]{0,3}|10000)$/D', $number)) {
            throw new InvalidArgumentException('Invalid PhantaBear number.');
        }
        $item = 'https://opensea.io/item/ethereum/' . self::CONTRACT . '/' . $number;
        $rank = null;
        $url = self::source($number, self::download($item, 'text/html'), $rank);
        $original = self::download($url, 'image/png');
        $size = self::size($original);
        if (!$size) throw new RuntimeException('The original artwork format could not be verified.');
        return ['rank' => $rank, 'url' => $url, 'sha256' => hash('sha256', $original), 'size' => $size]
            + ($withFile ? ['png'=>$original] : []);
    }

    public static function supplied(array $archive, Salon $salon, string $number, string $hash): bool {
        if (!preg_match('/^[a-f0-9]{64}$/D', $hash)) return false;
        $known = $archive[$number] ?? '';
        return (is_string($known) && hash_equals($known,$hash)) || $salon->previouslyShown($number,$hash);
    }

    public static function reuse(array $archive, Salon $salon, string $number, string $expected, ?int &$rank=null): string {
        if (!self::supplied($archive,$salon,$number,$expected)) {
            throw new InvalidArgumentException('Please supply this original PNG once.');
        }
        // Never fetch from a URL supplied by the browser. Recheck the token and
        // original at checkout, including any change since the number lookup.
        $source = self::original($number,true);
        if (!hash_equals($expected,$source['sha256'])) {
            throw new InvalidArgumentException('The original changed. Check the bear again before paying.');
        }
        $rank = $source['rank'];
        return self::printFromUpload($source['png'],$source);
    }

    // Read only the item JSON. Recommendations, thumbnails and redirects are
    // ineligible. If OpenSea changes its page format, decline before checkout.
    public static function source(string $number, string $html, ?int &$rank=null): string {
        $rank = null;
        $ranks = [];
        $address = self::CONTRACT;
        $url = null;
        $offset = 0;
        while (preg_match('/\.next\(("[^\n]+?")\)\)/', $html, $match, PREG_OFFSET_CAPTURE, $offset)) {
            $offset = $match[0][1] + strlen($match[0][0]);
            $payload = json_decode($match[1][0], true, 8);
            if (!is_string($payload)) continue;
            $row = json_decode($payload, true, 48)['value']['data']['itemByIdentifier'] ?? null;
            if (!is_array($row) || ($row['tokenId'] ?? null) !== $number ||
                ($row['chain']['identifier'] ?? null) !== 'ethereum' ||
                ($row['collection']['slug'] ?? null) !== 'phantabear' ||
                ($row['standard'] ?? null) !== 'ERC721' ||
                !is_string($row['contractAddress'] ?? null) || strtolower($row['contractAddress']) !== $address ||
                !isset($row['originalImageUrl'])) continue;
            $next = $row['originalImageUrl'];
            if (!is_string($next) ||
                !preg_match("~^https://raw2[.]seadn[.]io/ethereum/$address/[0-9a-fA-F]{32}[.]png$~D", $next) ||
                ($url !== null && $url !== $next)) {
                throw new RuntimeException('Unverified original artwork location.');
            }
            // Optional attribution only, from this same verified item.
            // Neither the client nor a related listing can supply a rank.
            $n = $row['rarity']['rank'] ?? null;
            if (is_int($n) && $n >= 1 && $n <= 10000 && ($row['rarity']['totalSupply'] ?? null) === 10000) {
                $ranks[$n] = true;
            }
            $url = $next;
        }
        if ($url === null) throw new RuntimeException('No verified original PNG found.');
        if (count($ranks) === 1) $rank = array_key_first($ranks);
        return $url;
    }

    // Read only the fixed header before authentication. Never decode arbitrary
    // uploaded pixels, ancillary chunks or animation data with an image library.
    public static function size(string $png): int {
        if (strlen($png) > self::MAX_BYTES || strlen($png) < 57 ||
            substr($png, 0, 16) !== "\x89PNG\r\n\x1a\n\0\0\0\rIHDR" ||
            substr($png, -12) !== "\0\0\0\0IEND\xaeB\x60\x82") return 0;
        $dims = unpack('Nwidth/Nheight', $png, 16);
        $width = $dims['width'];
        return $width === $dims['height'] && $width <= 5656 ? $width : 0;
    }

    public static function printFromUpload(string $png, array $original): string {
        $size = self::size($png);
        if (!$size || $size !== $original['size'] || !hash_equals($original['sha256'], hash('sha256', $png))) {
            throw new InvalidArgumentException('Choose the unchanged original PNG for this PhantaBear.');
        }
        if (!function_exists('imagecreatefromstring') || !function_exists('imagejpeg') ||
            !(imagetypes() & IMG_PNG) || !(imagetypes() & IMG_JPG)) {
            throw new RuntimeException('PNG and JPEG support is required.');
        }
        $side = min(1600, $size);
        $source = @imagecreatefromstring($png);
        if (!$source) throw new RuntimeException('Could not read the verified PNG.');
        $print = imagecreatetruecolor($side, $side);
        if (!$print || !imagefill($print, 0, 0, 0xffffff) ||
            !imagecopyresampled($print, $source, 0, 0, 0, 0, $side, $side, $size, $size)) {
            throw new RuntimeException('Could not prepare the print.');
        }
        unset($source);
        ob_start();
        try {
            $ok = imagejpeg($print, null, 91);
            $bytes = ob_get_contents();
        } finally {
            ob_end_clean();
        }
        if (!$ok || !$bytes || substr($bytes, -2) !== "\xff\xd9") {
            throw new RuntimeException('Could not encode the print.');
        }
        return $bytes;
    }
}
