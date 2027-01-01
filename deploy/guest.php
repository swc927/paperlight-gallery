<?php
declare(strict_types=1);
namespace PaperlightGuest;

use InvalidArgumentException;
use Throwable;

ini_set('display_errors','0');
umask(0077);
define('PAPERLIGHT_SALON',true);
header('Content-Type: application/json; charset=utf-8');
header('X-Content-Type-Options: nosniff');
header('X-Frame-Options: DENY');
header('Referrer-Policy: no-referrer');
header('Cache-Control: no-store, private');
header("Content-Security-Policy: default-src 'none'; frame-ancestors 'none'");
function reply(array $data,int $code=200): void {
    http_response_code($code);
    echo json_encode($data,JSON_UNESCAPED_SLASHES|JSON_THROW_ON_ERROR);
    exit;
}
function field(array $source,string $name): string {
    $value = $source[$name] ?? '';
    if (!is_string($value) || strlen($value)>128) throw new InvalidArgumentException('Invalid field.');
    return $value;
}
try {
    require_once __DIR__.'/guest-chain.php';
    require_once __DIR__.'/guest-store.php';
    require_once __DIR__.'/guest-art.php';
    $recipient = require __DIR__.'/guest-config.php';
    $salon = new Salon(dirname(__DIR__).'/.guest-room',new Chain(),$recipient);
    if (PHP_SAPI==='cli') {
        $salon->maintain(5);
        exit;
    }
    $host = strtolower($_SERVER['HTTP_HOST'] ?? '');
    $origin = $_SERVER['HTTP_ORIGIN'] ?? '';
    $method = $_SERVER['REQUEST_METHOD'] ?? '';
    if (!in_array($host,['phantabear.com','www.phantabear.com'],true) ||
        ($_SERVER['HTTPS'] ?? '')!=='on') reply([],403);
    $action = field($_GET,'action');
    $read = in_array($action,['feed','image','check'],true);
    if ($read && $method==='GET') {
        if ($origin==='https://swc927.github.io') header('Access-Control-Allow-Origin: https://swc927.github.io');
        header('Vary: Origin');
    } elseif ($read || $method!=='POST' || $origin!=='https://'.$host ||
        ($_SERVER['HTTP_X_GALLERY'] ?? '')!=='VVIP') reply([],403);
    // The host switch cannot authorize an unreviewed payout address.
    // Receipt recovery remains available while new transfers are disabled.
    $pinned = hash_equals('5bd43d82c9c77b149b06c49d1f2bc405f9b380b8ebee1f689aa35823e0f206ad',
        hash('sha256','phantabear.com/vvip/mainnet/recipient-v1:'.strtolower($recipient)));
    $live = $pinned && is_file(__DIR__.'/guest-live.php') && (require __DIR__.'/guest-live.php')===true;
    if ($method==='POST') {
        if (isset($_SERVER['HTTP_SEC_FETCH_SITE']) && $_SERVER['HTTP_SEC_FETCH_SITE']!=='same-origin')
            reply([],403);
        $size = $action==='prepare' ? GuestArt::MAX_BYTES + 65536 : 8192;
        if ((int)($_SERVER['CONTENT_LENGTH']??0)>$size || ($action!=='prepare' && $_FILES))
            reply(['error'=>'Request too large.'],413);
    }
    if ($action==='image') {
        $jpg = $salon->image(field($_GET,'id'));
        if (!$jpg) reply([],404);
        header('Content-Type: image/jpeg');
        echo $jpg;
        exit;
    }
    if ($action==='feed') {
        $feed = $salon->feed()+['enabled'=>$live];
        if (function_exists('fastcgi_finish_request') || function_exists('litespeed_finish_request')) {
            echo json_encode($feed, JSON_THROW_ON_ERROR);
            if (function_exists('fastcgi_finish_request')) fastcgi_finish_request();
            else litespeed_finish_request();
            try { $salon->maintain(); } catch (Throwable $ignored) {}
            exit;
        }
        reply($feed);
    }
    $client = hash('sha256',gmdate('Y-m-d-H').($_SERVER['REMOTE_ADDR'] ?? ''));
    $salon->limit($client,24);
    $salon->limit('all',240);
    if ($action==='verify') reply($salon->verify(field($_POST,'id'),field($_POST,'hash'),field($_POST,'nonce')));
    if ($action==='cancel') {
        $salon->cancel(field($_POST,'id'),field($_POST,'nonce'));
        reply([]);
    }
    if (!$live && $action!=='check')
        reply(['error'=>'New reservations are paused. You can still check an existing transfer.'],503);
    if ($action==='hold') reply($salon->hold(field($_POST,'id'),field($_POST,'nonce')));
    if ($action==='preflight') {
        if (field($_POST,'protocol')!=='3')
            reply(['error'=>'Reload the gallery for the latest payment protection. If you paid, choose Check payment.'],428);
        $salon->limit('prompt-'.$client,6);
        reply($salon->reserve(field($_POST,'id')));
    }
    $archive = is_file(__DIR__.'/guest-sources.php') ? require __DIR__.'/guest-sources.php' : [];
    if ($action==='check') {
        if (!$pinned) reply(['error'=>'Payments are paused. You can still check a previous transfer.'],503);
        $number = field($_GET,'number');
        $salon->check($number);
        $info = originalInfo($number);
        reply(['enabled'=>$live,'number'=>$number,'original'=>$info['url'],'recipient'=>$recipient,
            'size'=>$info['size'],'sha256'=>$info['sha256'],
            'automatic'=>GuestArt::supplied($archive,$salon,$number,$info['sha256'])]);
    }

    if ($action==='prepare') {
        $slot = Chain::selection(field($_POST,'slot'),field($_POST,'value'));
        $number = field($_POST,'number');
        $payer = strtolower(field($_POST,'payer'));
        if (!preg_match('/^0x[a-f0-9]{40}$/D',$payer) || field($_POST,'consent')!=='yes')
            throw new InvalidArgumentException('Confirm the account and permission to display your print.');
        $rank = null;
        $digest = field($_POST,'sourceHash');
        if ($digest !== '') {
            if ($_FILES) throw new InvalidArgumentException('Choose only one artwork source.');
            $salon->check($number,$payer);
            $print = GuestArt::reuse($archive,$salon,$number,$digest,$rank);
        } else {
            $file = $_FILES['art'] ?? [];
            if (($file['error'] ?? 1)!==UPLOAD_ERR_OK || $file['size']>GuestArt::MAX_BYTES ||
                !is_uploaded_file($file['tmp_name'])) throw new InvalidArgumentException('Upload the original PNG up to 8 MiB.');
            $salon->check($number,$payer);
            $png = file_get_contents($file['tmp_name']);
            $print = validateArtwork($number,$png,$rank);
            $digest = hash('sha256',$png);
        }
        reply($salon->prepare($number,$payer,$print,$slot,$digest,$rank));
    }
    reply([],404);
} catch (CheckoutBusy $e) {
    $retry = min(60,max(1,$e->retryAfter));
    header('Retry-After: '.$retry);
    reply(['error'=>$e->getMessage(),'retryAfter'=>$retry],409);
} catch (InvalidArgumentException $e) {
    reply(['error'=>$e->getMessage()],422);
} catch (Throwable $e) {
    reply(['error'=>'Verification is unavailable. Keep your transaction hash if you paid. Please try again later.'],503);
}
