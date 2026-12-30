<?php
declare(strict_types=1);

namespace PaperlightGuest;

use InvalidArgumentException;
use RuntimeException;

// Only the caller's upload can become a print. The public original is used for
// an exact byte comparison, never as display content or a fallback upload.
function originalInfo(string $number): array {
    return GuestArt::original($number);
}

function validateArtwork(string $number, string $png): string {
    if (!GuestArt::size($png)) throw new InvalidArgumentException('Choose the original square PNG.');
    return GuestArt::printFromUpload($png, originalInfo($number));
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

    public static function original(string $number): array {
        if (!preg_match('/^(?:0|[1-9][0-9]{0,3}|10000)$/D', $number)) {
            throw new InvalidArgumentException('Invalid PhantaBear number.');
        }
        $item = 'https://opensea.io/item/ethereum/' . self::CONTRACT . '/' . $number;
        $url = self::source($number, self::download($item, 'text/html'));
        $original = self::download($url, 'image/png');
        $size = self::size($original);
        if (!$size) throw new RuntimeException('The original artwork format could not be verified.');
        return ['url' => $url, 'sha256' => hash('sha256', $original), 'size' => $size];
    }

    // Read only the item JSON. Recommendations, thumbnails and redirects are
    // ineligible. If OpenSea changes its page format, decline before checkout.
    public static function source(string $number, string $html): string {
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
            $url = $next;
        }
        if ($url === null) throw new RuntimeException('No verified original PNG found.');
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
        $side = min(1024, $size);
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
