<?php
declare(strict_types=1);
namespace GalleryStats;

use PDO;
use Throwable;

// Install a digest of a local random read-only pass in the deployment copy only.
const REPORT_DIGEST = 'REPORT_DIGEST_PLACEHOLDER';
const LIMITS = ['seconds'=>86400, 'art'=>9999, 'salon'=>9999, 'interest'=>9999, 'lounge'=>9999];
const DAY = 86400;
function day(int $now): int { return intdiv($now+28800, DAY); }

function store(string $path): PDO {
    $db = new PDO('sqlite:'.$path, null, null, [PDO::ATTR_ERRMODE=>PDO::ERRMODE_EXCEPTION]);
    $db->exec('PRAGMA busy_timeout=1200');
    $db->exec('CREATE TABLE IF NOT EXISTS plays (
      page TEXT PRIMARY KEY, player TEXT NOT NULL, day INTEGER NOT NULL,
      opened INTEGER NOT NULL, touched INTEGER NOT NULL,
      seconds INTEGER NOT NULL, art INTEGER NOT NULL, salon INTEGER NOT NULL,
      interest INTEGER NOT NULL, lounge INTEGER NOT NULL)');
    $db->exec('CREATE INDEX IF NOT EXISTS recent ON plays(touched)');
    $db->exec('CREATE INDEX IF NOT EXISTS admissions ON plays(opened)');
    $db->exec('CREATE INDEX IF NOT EXISTS waiting ON plays(touched) WHERE seconds<5');
    $db->exec('CREATE INDEX IF NOT EXISTS qualified ON plays(day,player) WHERE seconds>=5');
    $db->exec('CREATE TABLE IF NOT EXISTS audience (
      day INTEGER NOT NULL, metric TEXT NOT NULL, bucket TEXT NOT NULL,
      players INTEGER NOT NULL, PRIMARY KEY(day,metric,bucket)) WITHOUT ROWID');
    return $db;
}

function valid($p): bool {
    if (!is_array($p) || count($p)!==7) return false;
    foreach (['id','page'] as $k)
        if (!is_string($p[$k]??null) || !preg_match('/^[0-9a-f]{32}$/D',$p[$k])) return false;
    foreach (LIMITS as $key=>$limit)
        if (!is_int($p[$key]??null) || $p[$key]<0 || $p[$key]>$limit) return false;
    return true;
}

function expire(PDO $db, int $now): void {
    $db->prepare('DELETE FROM audience WHERE day<?')->execute([day($now)-29]);
    $db->prepare('DELETE FROM plays WHERE touched < ?')->execute([$now-30*DAY]);
    $db->prepare('DELETE FROM plays WHERE seconds<5 AND touched < ?')
        ->execute([$now-600]);
}

// Only a server-provided variable is eligible. Ignore forwarded headers, browser
// locale and timezone. No new identifier or location data goes into plays.
function networkCountry(array $server): string {
    foreach (['GEOIP_COUNTRY_CODE','GEOIP_COUNTRY_CODE_V6'] as $key) {
        $code=$server[$key]??'';
        if (is_string($code) && preg_match('/^[A-Z]{2}$/D',$code) &&
            !in_array($code,['AP','EU','XX','ZZ'],true)) return $code;
    }
    return 'unknown';
}

const DEVICES=['phone'=>'Phone','tablet'=>'Tablet','desktop'=>'Desktop or laptop'];
const LANGUAGES=['en'=>'English','zh-Hans'=>'Chinese · Simplified','zh-Hant'=>'Chinese · Traditional'];
function categories(array $server): array {
    $device=$server['HTTP_X_GALLERY_DEVICE']??'';
    $gallery=$server['HTTP_X_GALLERY_LANGUAGE']??'';
    $browser=$server['HTTP_X_GALLERY_BROWSER_LANGUAGE']??'';
    return [
        'country'=>networkCountry($server),
        'device'=>is_string($device) && isset(DEVICES[$device]) ? $device : 'unknown',
        'gallery'=>is_string($gallery) && isset(LANGUAGES[$gallery]) ? $gallery : 'unknown',
        'browser'=>is_string($browser) && preg_match('/^[a-z]{2}$/D',$browser) ? $browser : 'unknown',
    ];
}

// Called just before the first qualifying update to a page, inside the same
// write lock. A second tab or retry cannot increment the same player's totals.
function countAudience(PDO $db,int $date,string $person,array $server): void {
    $q=$db->prepare('SELECT 1 FROM plays WHERE day=? AND player=? AND seconds>=5 LIMIT 1');
    $q->execute([$date,$person]);
    if ($q->fetchColumn()) return;
    $inc=$db->prepare('INSERT INTO audience (day,metric,bucket,players) VALUES (?,?,?,1)
        ON CONFLICT(day,metric,bucket) DO UPDATE SET players=players+1');
    foreach (categories($server) as $metric=>$bucket) $inc->execute([$date,$metric,$bucket]);
}

// One write transaction. The initial signal never counts as a player. Later signals
// must represent plausible elapsed time. Replaying a cumulative count cannot add it twice.
function update(PDO $db,array $p,int $now,array $server=[]): int {
    if (!valid($p)) return 400;
    $date=day($now);
    $key=hash('sha256',$date.'-'.$p['page']);
    $person=hash('sha256',$date.'-'.$p['id']);
    $db->exec('BEGIN IMMEDIATE');
    try {
        $q=$db->prepare('SELECT * FROM plays WHERE page=?');
        $q->execute([$key]);
        $old=$q->fetch(PDO::FETCH_ASSOC);
        if (!$old) {
            if ($p['seconds']>0) return 409;
            $limit=$db->prepare('SELECT COUNT(*) FROM plays WHERE opened>=?');
            $limit->execute([$now-60]);
            if ($limit->fetchColumn()>=180 || $db->query('SELECT COUNT(*) FROM plays')->fetchColumn()>=150000) return 429;
            $db->prepare('INSERT INTO plays VALUES (?,?,?,?,?,0,0,0,0,0)')->execute([$key,$person,$date,$now,$now]);
        } else {
            if ($person!==$old['player'] || $p['seconds']>$now-$old['opened']+1 ||
                ($p['seconds']>=5 && $now-$old['opened']<5)) return 409;
            if ($p['seconds']<=$old['seconds']) return 204;
            foreach (['art','salon','interest','lounge'] as $keyName)
                if ($p[$keyName]<$old[$keyName] || $p[$keyName]>4*$p['seconds']+4) return 400;
            if ($old['seconds']<5 && $p['seconds']>=5) countAudience($db,$date,$person,$server);
            $db->prepare('UPDATE plays SET touched=?,seconds=?,art=?,salon=?,interest=?,lounge=? WHERE page=?')
                ->execute([$now,$p['seconds'],$p['art'],$p['salon'],$p['interest'],$p['lounge'],$key]);
        }
        $db->exec('COMMIT');
        $committed=true;
        return 204;
    } finally {
        // SQLite manual BEGIN is independent of PDO::inTransaction().
        if (!isset($committed)) $db->exec('ROLLBACK');
    }
}
function summary(PDO $db,int $now): array {
    $today=day($now);
    $days=[];
    $q=$db->prepare('SELECT day, COUNT(DISTINCT player) players, COUNT(*) visits,
        SUM(seconds) seconds, SUM(art) art, SUM(salon) salon, SUM(interest) interest, SUM(lounge) lounge,
        COUNT(DISTINCT CASE WHEN interest>0 THEN player END) interested
        FROM plays WHERE seconds>=5 AND day>=? GROUP BY day');
    $q->execute([$today-29]);
    foreach($q->fetchAll(PDO::FETCH_ASSOC) as $row) $days[$row['day']]=$row;
    $q=$db->prepare('SELECT COUNT(DISTINCT player) FROM plays WHERE seconds>=5 AND touched>=?');
    $q->execute([$now-60]);
    return [(int)$q->fetchColumn(),$days];
}

function duration(int $s): string {
    return $s>=3600 ? intdiv($s,3600).'h '.intdiv($s%3600,60).'m' : intdiv($s,60).'m '.($s%60).'s';
}
function audience(PDO $db,int $today,int $span): array {
    $q=$db->prepare('SELECT metric,bucket,SUM(players) n FROM audience
        WHERE day BETWEEN ? AND ? GROUP BY metric,bucket ORDER BY n DESC,bucket');
    $q->execute([$today-$span+1,$today]);
    $counts=[];
    foreach ($q as $r) $counts[$r['metric']][$r['bucket']]=(int)$r['n'];
    return $counts;
}

function label(string $metric,string $bucket): string {
    if ($bucket==='unknown') return 'Unknown';
    if ($metric==='device') return DEVICES[$bucket]??'Unknown';
    if ($metric==='gallery') return LANGUAGES[$bucket]??'Unknown';
    if (class_exists(\Locale::class)) {
        $name=$metric==='country' ? \Locale::getDisplayRegion('und-'.$bucket,'en')
            : \Locale::getDisplayLanguage($bucket,'en');
        if ($name) return $name;
    }
    return strtoupper($bucket);
}

function bars(string $metric,array $counts,int $total): void {
    foreach ($counts as $bucket=>$n):
        $percent=round(100*$n/$total,1); ?>
        <div class="entry<?=$bucket==='unknown'?' missing':''?>">
            <div><?=htmlspecialchars(label($metric,$bucket),ENT_QUOTES,'UTF-8')?></div>
            <b><?=number_format($n)?></b><span><?=$percent==0?'&lt;0.1':$percent?>%</span>
            <div class="track"><div style="width:<?=$percent?>%"></div></div>
        </div>
    <?php endforeach;
}

function panel(int $span,int $players,array $counts): void {
    $total=array_sum($counts['country']??[]);
    $prior=$players-$total;
    $metrics=['country'=>'Network country','device'=>'Device type','gallery'=>'Gallery language','browser'=>'Browser language'];
?>
<div class="panel" id="period-<?=$span?>">
<p><?=number_format($total)?> <?=$span===1?'players today':'daily players summed over '.$span.' days'?> with audience data.
<?php if ($prior>0): ?><?=number_format($prior)?> before the update, excluded from the percentages.<?php endif ?></p>
<?php if ($total): ?><div class="cards">
<?php foreach ($metrics as $key=>$title):
    $items=$counts[$key]??[]; ?>
    <article><h3><?=$title?></h3>
    <?php bars($key,array_slice($items,0,5,true),$total);
    if (count($items)>5): ?>
        <details><summary>Show <?=count($items)-5?> more</summary>
            <?php bars($key,array_slice($items,5,null,true),$total); ?>
        </details>
    <?php endif ?></article>
<?php endforeach ?></div>
<?php else: ?><div class="empty">Country, device type and language charts appear after the first five seconds of active play.</div><?php endif ?>
</div>
<?php
}

function dashboard(PDO $db,int $now): void {
    $today=day($now);
    $periods=[1=>'Today',7=>'7 days',30=>'30 days'];
    $geo=networkCountry($_SERVER)!=='unknown';
    $db->beginTransaction();
    [$active,$days]=summary($db,$now);
    foreach ($periods as $span=>$name) $counts[$span]=audience($db,$today,$span);
    $db->commit();
    $row=$days[$today]??[];
    $players=$row['players']??0;
    $peak=max([1,...array_column(array_filter($days,fn($r)=>$r['day']>$today-7),'players')]);
    $tiles=[
        ['Playing now',$active,'Seen in the last minute'],
        ['Players today',$players,($row['visits']??0).' qualifying visits'],
        ['Active time',duration($row['seconds']??0),$players ? duration((int)round($row['seconds']/$players)).' per player':'Waiting for first visit'],
        ['Artwork opens',$row['art']??0,'Gallery and VVIP prints'],
        ['VVIP entries',$row['salon']??0,'Inside the salon'],
        ['Exhibit interest',$row['interested']??0,($row['interest']??0).' booking panel opens'],
        ['Lounge actions',$row['lounge']??0,'Seats and drinks']
    ];
    header('Content-Type: text/html; charset=utf-8');
?>
<!doctype html><html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1"><title>PhantaBear · Player report</title>
<style>
*{box-sizing:border-box}body{background:#faf5ed;color:#321c30;font:16px/1.5 system-ui;margin:0}
main{margin:auto;max-width:1060px;padding:clamp(18px,4vw,50px)}header{background:linear-gradient(120deg,#27142b,#623149);color:#fff5e7}
h1,h2,strong{font-family:Georgia,serif;font-weight:500}h1{font-size:clamp(36px,6vw,60px);line-height:1;margin:18px 0}h2{margin:30px 0 10px}
small{color:#ffdaa6;letter-spacing:.18em}header p{margin:0;color:#f3dfe1}
section{display:grid;grid-template-columns:repeat(auto-fit,minmax(198px,1fr));gap:12px}
article{background:white;border:1px solid #ebdfd1;border-radius:16px;padding:18px}strong{display:block;font-size:36px}
article:first-child{background:#215450;color:white}article:first-child span{color:#dcf5e8}
article span,footer,p{font-size:14px;color:#674e5f}footer{margin:24px 0}
figure{margin:0;display:flex;gap:3%;min-height:170px;align-items:end;border-bottom:1px solid #d3bfae;padding:12px 12px 4px;background:#fff;border-radius:16px}
figure div{flex:1;text-align:center;font-size:14px}i{display:block;background:#ca955a;border-radius:6px 6px 0 0;margin:5px auto;max-width:44px}
div:last-child i{background:#215450}aside{overflow:auto;border-radius:14px}table{font-size:14px;width:100%;background:white;border-collapse:collapse;text-align:right}
td,th{padding:10px;border-bottom:1px solid #eadfd5;white-space:nowrap}th,td:first-child{background:#f1e6d9}td:first-child,th:first-child{text-align:left;position:sticky;left:0}
@media(max-width:510px){section{grid-template-columns:1fr 1fr}article{padding:12px;font-size:14px}strong{font-size:27px}figure{gap:2%}article span{font-size:12px}}
.mix{margin:0;border:0;padding:0;min-width:0}
.mix input,.mix legend{position:absolute;opacity:0;pointer-events:none;width:1px;height:1px}
.mix label{display:inline-block;background:#efdfcd;color:#483044;cursor:pointer;font-size:14px;border-radius:30px;padding:9px 15px;font-weight:600}
.mix :checked+label{background:#321c30;color:#fff3e3}
.mix :focus-visible+label{outline:3px solid #215450;outline-offset:3px}
.panel{display:none}
#range-1:checked~#period-1,#range-7:checked~#period-7,#range-30:checked~#period-30{display:block}
.cards{display:grid;grid-template-columns:1fr 1fr;gap:12px;align-items:start}
.cards article,.empty{background:#fff;color:#321c30;min-width:0}
.empty{padding:18px;border:1px dashed #d3bfae;border-radius:16px}
.cards article span,.geo{color:#674e5f}
.cards h3{font-size:16px;margin:0}
.entry{font-size:14px;display:grid;grid-template-columns:minmax(0,1fr) auto 58px;gap:4px 6px;margin-top:13px;font-variant-numeric:tabular-nums;overflow-wrap:anywhere}
.entry span{text-align:right}
.track{grid-column:1/-1;border-radius:4px;background:#f5eee6}
.track div{min-width:2px;border-radius:4px;height:7px;background:#215450}
.missing .track div{background:#a99891}
.cards summary{margin-top:16px;color:#215450;font-size:14px;cursor:pointer}
.geo{font-size:12px}
@media(max-width:660px){.cards{grid-template-columns:100%}.mix label{padding:10px 12px;font-size:13px}}
</style></head>
<body><header><main><small>PHANTABEAR &nbsp; / &nbsp; PRIVATE</small><h1>Gallery players</h1>
<p><?=gmdate('j M Y · H:i:s',$now+28800)?> Singapore time · Reopen your shortcut to refresh</p></main></header>
<main><section><?php foreach($tiles as [$name,$value,$note]): ?>
<article><?=$name?><strong><?=$value?></strong><span><?=$note?></span></article>
<?php endforeach ?></section>
<h2>Daily players</h2><figure aria-label="Estimated active browsers by Singapore day"><?php for($d=$today-6;$d<=$today;$d++):
    $count=$days[$d]['players']??0; ?>
<div><?=$count?><i style="height:<?=max(2,round(114*$count/$peak))?>px"></i><?=gmdate('D',$d*DAY)?></div>
<?php endfor ?></figure>
<h2>Player mix</h2>
<fieldset class="mix"><legend>Reporting period</legend>
<?php foreach ($periods as $span=>$name): ?>
<input type="radio" name="period" id="range-<?=$span?>" aria-controls="period-<?=$span?>" <?=$span===1?'checked':''?>><label for="range-<?=$span?>"><?=$name?></label>
<?php endforeach;
foreach ($periods as $span=>$name) {
    $window=array_filter($days,fn($r)=>$r['day']>$today-$span && $r['day']<=$today);
    panel($span,array_sum(array_column($window,'players')),$counts[$span]);
} ?>
</fieldset>
<p>Each browser counts once per Singapore day, at its first qualifying visit. The same browser can count again on another day.
Country and device type are estimates. A VPN may change the country. Unknown means a reading was unavailable.</p>
<p class="geo" data-geoip="<?=$geo?'available':'unavailable'?>">Country lookup for this report request <?=$geo?'succeeded':'was unavailable'?>. Opening the report does not count as a visit.</p>
<h2>Last 30 days</h2><aside><table>
<thead><tr><th>SGT date</th><th>Players</th><th>Visits</th><th>Active time</th><th>Art opens</th><th>VVIP entries</th><th>Exhibit opens</th><th>Lounge</th></tr></thead>
<tbody><?php for($d=$today;$d>=$today-29;$d--): if (!isset($days[$d]) && $d!==$today) continue; $r=$days[$d]??[]; ?>
<tr><td><?=gmdate('d M',$d*DAY)?></td><td><?=$r['players']??0?></td><td><?=$r['visits']??0?></td><td><?=duration($r['seconds']??0)?></td>
<td><?=$r['art']??0?></td><td><?=$r['salon']??0?></td><td><?=$r['interest']??0?></td><td><?=$r['lounge']??0?></td></tr>
<?php endfor ?></tbody></table></aside>
<footer>One daily player is one browser on one site address with game input and at least five seconds of active play.
Repeat visits can count more than once when storage is unavailable. Hidden and idle time is excluded after a 30-second inactivity allowance.
Automated browsers, privacy choices and blocked requests affect these estimates. Exhibit interest measures opening the booking panel, never a payment.
Days with no recorded play have no table row. No traffic before installation is included.</footer></main></body></html>
<?php
}

function handle(): int {
    if (($_SERVER['REQUEST_METHOD']??'')!=='POST' || !empty($_SERVER['QUERY_STRING'])) return 404;
    if ((int)($_SERVER['CONTENT_LENGTH']??0)>512) return 413;
    $type=strtolower(trim(explode(';',$_SERVER['CONTENT_TYPE']??'')[0]));
    $report=$type==='application/x-www-form-urlencoded';
    if ($report) {
        $pass=$_POST['report']??'';
        if (!is_string($pass) || !preg_match('/^[a-f0-9]{64}$/D',$pass) ||
            !hash_equals(REPORT_DIGEST,hash('sha256',$pass))) return 403;
    } else {
        $host=$_SERVER['HTTP_HOST']??'';
        if (!in_array($host,['phantabear.com','www.phantabear.com'],true) ||
            ($_SERVER['HTTP_ORIGIN']??'')!=='https://'.$host ||
            ($_SERVER['HTTP_X_GALLERY']??'')!=='Play' || $type!=='application/json' ||
            preg_match('/bot|crawler|spider|headless|preview|lighthouse|monitor/i',$_SERVER['HTTP_USER_AGENT']??'')) return 403;
        $p=json_decode((string)file_get_contents('php://input',false,null,0,513),true,4);
        if (!valid($p)) return 400;
    }
    $now=time();
    $db=store(dirname(__DIR__).'/.phanta-players.sqlite');
    if ($report||$p['seconds']===0) expire($db,$now);
    if (!$report) return update($db,$p,$now,$_SERVER);
    dashboard($db,$now);
    return 200;
}

if (PHP_SAPI!=='cli') {
    ini_set('display_errors','0');
    umask(0077);
    header('Cache-Control: private, no-store');
    header('Referrer-Policy: no-referrer');
    header('X-Frame-Options: DENY');
    header('X-Content-Type-Options: nosniff');
    header("Content-Security-Policy: default-src 'none'; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'");
    header('X-Robots-Tag: noindex, nofollow');
    try { http_response_code(handle()); }
    catch (Throwable $e) { http_response_code(503); }
}
