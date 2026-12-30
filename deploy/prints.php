<?php
declare(strict_types=1);
namespace PaperlightGuest;

use InvalidArgumentException;
use RuntimeException;
use Throwable;

// A stand-alone, read-only photo viewer. No game, checkout, signing or listing.
ini_set('display_errors','0');
umask(0077);
header('X-Content-Type-Options: nosniff');
header('Referrer-Policy: same-origin');
header('Cache-Control: private, no-store');
header("Content-Security-Policy: default-src 'none'; img-src data: blob:; style-src 'unsafe-inline'; script-src 'self'; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'");
const ITEM = 'https://opensea.io/item/ethereum/0x67d9417c9c3c250f61a83c7e8658dac487b56b09/';
const NUMBER = '/^(?:0|[1-9][0-9]{0,3}|10000)$/D';

function rejectLookup(int $status,string $message): void {
    http_response_code($status);
    header('Content-Type: application/json');
    echo json_encode(['error'=>$message]);
    exit;
}

function originalPhoto(): void {
    $host = strtolower($_SERVER['HTTP_HOST'] ?? '');
    if (!in_array($host,['phantabear.com','www.phantabear.com'],true) ||
        ($_SERVER['HTTPS'] ?? '')!=='on' || ($_SERVER['HTTP_ORIGIN'] ?? '')!=='https://'.$host ||
        ($_SERVER['HTTP_X_GALLERY'] ?? '')!=='photos') rejectLookup(403,'Open the photo gallery directly.');
    $number = $_POST['number'] ?? null;
    $account = $_POST['account'] ?? null;
    if (!is_string($number) || !preg_match(NUMBER,$number) || !is_string($account) ||
        !preg_match('/^0x[a-fA-F0-9]{40}$/D',$account) || $_FILES) {
        rejectLookup(422,'Check the number and select a MetaMask account.');
    }
    try {
        require_once __DIR__.'/guest-chain.php';
        require_once __DIR__.'/guest-art.php';
        require_once __DIR__.'/guest-store.php';
        define('PAPERLIGHT_SALON',true);
        $chain = new Chain();
        $limits = new Salon(dirname(__DIR__).'/.guest-room',$chain,require __DIR__.'/guest-config.php');
        $limits->limit('photo-'.hash('sha256',gmdate('Y-m-d-H').($_SERVER['REMOTE_ADDR'] ?? '')),12);
        $limits->limit('photo-all',100);
        // Account comparison gates a convenience download of public art only.
        // It cannot authenticate a payment or grant any rights in the game.
        if ($chain->owner($number) !== strtolower($account))
            rejectLookup(422,'This account does not own that PhantaBear.');
        if ($chain->owner($number,'finalized') !== strtolower($account))
            rejectLookup(409,'The transfer is still settling on Ethereum. Please check again later.');
        $original = GuestArt::original($number,true);
        header('Content-Type: image/png');
        header('Content-Disposition: inline; filename="PhantaBear-'.$number.'.png"');
        header('X-Print-Size: '.$original['size']);
        echo $original['png'];
        exit;
    } catch (InvalidArgumentException $error) {
        rejectLookup(422,$error->getMessage());
    } catch (Throwable $error) {
        rejectLookup(503,'Could not confirm this bear or its original. Check the number and try again later.');
    }
}

function publicPrints(): array {
    $snapshot = json_decode(file_get_contents(__DIR__.'/exhibit-owned.json',false,null,0,4097),true,8,JSON_THROW_ON_ERROR);
    $revision = $snapshot['revision'] ?? '';
    if (!is_string($revision) || !preg_match('/^[a-f0-9]{16}$/D',$revision) || !is_array($snapshot['visible'] ?? null))
        throw new RuntimeException();
    // Read just the manifest at the end of the installed release. No 3D library,
    // audio or full collection has to cross the network to browse one page.
    $file = __DIR__.'/index.html';
    $size = filesize($file);
    $tail = file_get_contents($file,false,null,max(0,$size-12*1024*1024),12*1024*1024);
    $marker = '<script type="application/json" id="prints">';
    $start = strpos($tail,$marker);
    if ($start===false) throw new RuntimeException();
    $start += strlen($marker);
    $end = strpos($tail,'</script>',$start);
    if ($end===false) throw new RuntimeException();
    $raw = substr($tail,$start,$end-$start);
    unset($tail);
    if (!hash_equals($revision,substr(hash('sha256',$raw),0,16))) throw new RuntimeException();
    $data = json_decode($raw,true,16,JSON_THROW_ON_ERROR);
    if ($data['series']!=='PhantaBear' || !is_array($data['items'])) throw new RuntimeException();
    $visible = [];
    foreach ($data['items'] as $item) {
        $id = $item['number'] ?? '';
        if (is_string($id) && preg_match(NUMBER,$id) && in_array($id,$snapshot['visible'],true)
            && is_string($item['image']) && str_starts_with($item['image'],'data:image/avif;base64,'))
            $visible[$id] = $item['image'];
    }
    return $visible;
}

if ($_SERVER['REQUEST_METHOD']==='POST') originalPhoto();
if (!in_array($_SERVER['REQUEST_METHOD'],['GET','HEAD'],true)) rejectLookup(405,'Open the photo view.');
$available = true;
try { $prints = publicPrints(); } catch (Throwable $error) { $prints=[]; $available=false; }
$pages = max(1,(int)ceil(count($prints)/12));
$page = min($pages,max(1,(int)($_GET['page'] ?? 1)));
$selection = array_slice($prints,12*($page-1),12,true);
$number = $_GET['number'] ?? '';
if (!is_string($number) || !preg_match(NUMBER,$number)) $number='';
?>
<!doctype html>
<html lang="en"><head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="theme-color" content="#281423"><title>PhantaBear · Paperlight photos</title>
<link rel="icon" href="data:,">
<style>
*{box-sizing:border-box}
body{margin:0;background:#fbf4e7;color:#31182a;font:500 16px/1.5 system-ui,sans-serif}
header{background:#291525;color:#ffedc6;border-bottom:3px solid #cd9860}
main,.top{width:min(1130px,92%);margin:auto}
.top,.row,nav,.lookup{display:flex;align-items:center;justify-content:space-between;gap:16px}
.top{padding:16px 0}
.brand,h1,h2,h3{font-family:Georgia,serif;font-weight:500;line-height:1.12;letter-spacing:-.035em;margin:0}
.brand{font-size:27px}
a{color:inherit;text-decoration-thickness:1px;text-underline-offset:4px}
a:focus-visible,button:focus-visible,input:focus-visible{outline:3px solid #cf8064;outline-offset:4px}
.top a,nav a,#save,button{display:inline-block;border-radius:32px;background:#ffe2ae;color:#341729;padding:12px 20px;font-size:14px;text-decoration:none;font-weight:700}
main{padding:38px 0}
h1{font-size:clamp(38px,5.5vw,68px)}
small{display:block;color:#865238;letter-spacing:.17em;text-transform:uppercase;font-weight:750;font-size:11px;margin-bottom:8px}
.lookup{margin:26px 0 36px;padding:clamp(19px,2.6vw,32px);background:#351a2b;color:#fff1da;border:1px solid #ae7546;border-radius:20px;box-shadow:0 5px 16px #45152010}
h2{font-size:30px}
p{font-size:14px;margin:8px 0 0;max-width:52ch}
form{width:min(410px,46%);flex:none}
label{font-weight:700;font-size:14px}
form .row{gap:8px;margin-top:6px}
input,button{font-family:inherit;min-height:46px;border:0}
input{min-width:0;width:100%;font-size:17px;border-radius:12px;padding:10px 14px;background:#fffaf2}
button{white-space:nowrap;cursor:pointer}
button:disabled{opacity:.7;cursor:wait}
#message{color:#ffdc99;overflow-wrap:anywhere}
#message:empty{display:none}
#result{max-width:580px;text-align:center;margin:0 auto 40px}
#original{display:block;width:100%;max-height:65vh;object-fit:contain;border-radius:16px;margin:0 auto 18px}
#save,nav a{background:#432135;color:#ffedc6}
#save{margin:16px 12px 0 0}
.grid{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:24px 20px;margin:20px 0 34px}
article a{display:block;text-decoration:none}
article img{width:100%;display:block;aspect-ratio:1;border-radius:10px;box-shadow:0 5px 12px #45152016}
h3{font-size:clamp(17px,2.1vw,23px);margin-top:11px}
h3 span{float:right;color:#825b38;font:500 15px system-ui}
nav{justify-content:center;flex-wrap:wrap;font-size:14px}
footer{margin:36px auto 0;border-top:1px solid #bf9d83;padding-top:18px;font-size:14px}
@media(max-width:820px){.lookup{display:block}form{width:100%;margin-top:20px}.grid{grid-template-columns:repeat(3,minmax(0,1fr))}}
@media(max-width:560px){.grid{grid-template-columns:repeat(2,minmax(0,1fr));gap:20px 12px}.brand{font-size:22px}main{padding-top:23px}.top a,nav a,button{padding-inline:14px}.row h2{font-size:24px}.lookup{margin:20px 0 26px}nav{gap:9px}}
@media(max-width:365px){form .row{display:grid;grid-template-columns:1fr}.top a,nav a{font-size:12px}}
</style>
<script defer src="/prints.js"></script>
</head><body>
<header><div class="top"><span class="brand">Paperlight</span><a href="/">Enter 3D gallery →</a></div></header>
<main>
<small>PhantaBear &nbsp; · &nbsp; Photo collection</small>
<h1>Collectors’ prints</h1>
<section class="lookup" aria-label="Find my original">
<div><h2>Find your original</h2>
<p>Enter any PhantaBear number. We’ll check the selected MetaMask account against Ethereum and show the original OpenSea PNG.</p>
<p>Free to view. No signatures or payments. This lookup won’t list the bear in the 3D gallery.</p></div>
<form id="find">
<label for="number">PhantaBear number</label>
<div class="row"><input id="number" name="number" required inputmode="numeric" pattern="[0-9]{1,5}" maxlength="5" value="<?=$number?>" placeholder="Enter number">
<button id="lookup" type="submit" disabled>Check MetaMask</button></div>
<p id="message" role="status"></p>
<noscript>Enable JavaScript for wallet lookup. You can still browse the collection below.</noscript>
</form></section>
<section id="result" hidden>
<img id="original" alt=""><h2 id="name"></h2><p id="dimensions"></p>
<a id="save">Save original PNG</a><a id="market" target="_blank" rel="noopener noreferrer">View on OpenSea ↗</a>
</section>
<section id="collection">
<div class="row"><h2>On display</h2><span><?=count($prints)?> prints</span></div>
<p>Choose a print to see it on OpenSea.</p>
<?php if (!$available): ?><p>The collection is updating. Try again in a moment.</p><?php endif; ?>
<div class="grid">
<?php foreach($selection as $id=>$image): ?>
<article><a href="<?=ITEM.$id?>" target="_blank" rel="noopener noreferrer">
<img alt="" src="<?=htmlspecialchars($image,ENT_QUOTES,'UTF-8')?>" loading="lazy">
<h3>PhantaBear #<?=$id?> <span>↗</span></h3></a></article>
<?php endforeach; ?>
</div>
<nav aria-label="Photo pages">
<?php if ($page>1): ?><a href="?page=<?=$page-1?>">← Previous</a><?php endif; ?>
<span><?=$page?> / <?=$pages?></span>
<?php if ($page<$pages): ?><a href="?page=<?=$page+1?>">Next →</a><?php endif; ?>
</nav>
</section>
<footer>For a lighter visit, bookmark this page. <a href="https://swc927.github.io/paperlight-gallery/">Open the backup 3D gallery ↗</a></footer>
</main></body></html>
