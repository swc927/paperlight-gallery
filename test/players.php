<?php
declare(strict_types=1);
namespace GalleryStats;
use PDO;
require __DIR__.'/../deploy/players.php';
function check(bool $ok):void{if(!$ok)throw new \RuntimeException('Failed check at '.debug_backtrace()[0]['line']);}
$db=store(':memory:');
$t=1900000000;
$one=['id'=>str_repeat('a',32),'page'=>str_repeat('b',32),'seconds'=>0,'art'=>0,'salon'=>0,'interest'=>0,'lounge'=>0];
function after(array $v,int $s):array{return array_replace($v,['seconds'=>$s,'art'=>2,'salon'=>1,'interest'=>1,'lounge'=>3]);}
check(update($db,$one+['wallet'=>'unexpected'],$t)===400);
check(update($db,array_replace($one,['art'=>-1]),$t)===400);
check(update($db,after($one,6),$t)===409);
check(update($db,$one,$t)===204);
check(update($db,after($one,5),$t+3)===409);
check(update($db,after($one,4),$t+4)===204);
check(summary($db,$t+4)===[0,[]]);
check(update($db,after($one,6),$t+6)===204);
check(update($db,after($one,6),$t+7)===204);
check(update($db,after($one,5),$t+8)===204);
check(update($db,array_replace(after($one,8),['id'=>str_repeat('c',32)]),$t+8)===409);
check(update($db,after($one,51),$t+8)===409);
check(update($db,array_replace(after($one,8),['art'=>400]),$t+8)===400);
$again=array_replace($one,['page'=>str_repeat('c',32)]);
check(update($db,$again,$t+12)===204);
check(update($db,after($again,20),$t+32)===204);
[$online,$rows]=summary($db,$t+32);
$row=$rows[day($t)];
check($online===1 && $row['players']===1 && $row['visits']===2 && $row['seconds']===26);
check($row['salon']===2 && $row['art']===4 && $row['interest']===2 && $row['interested']===1 && $row['lounge']===6);
check(summary($db,$t+100)[0]===0);
$another=array_replace($one,['page'=>str_repeat('d',32),'id'=>str_repeat('e',32)]);
check(update($db,$another,$t+100)===204);
check(update($db,after($another,30),$t+130)===204);
check(summary($db,$t+130)[1][day($t)]['players']===2);
check(update($db,after($another,30),$t+DAY)===409);
ob_start();dashboard($db,$t+130);$doc=ob_get_clean();
check(str_contains($doc,'Players today<strong>2')&&!str_contains($doc,$one['id']));
expire($db,$t+32*DAY);
check($db->query('SELECT COUNT(*) FROM plays')->fetchColumn()===0);
for ($i=0;$i<181;$i++){
    $code=update($db,array_replace($one,['page'=>sprintf('%032x',$i)]),$t);
    check($code===($i===180?429:204));
}
expire($db,$t+601);
check($db->query('SELECT COUNT(*) FROM plays')->fetchColumn()===0);
check(audience($db,day($t+32*DAY),30)===[]);
$host=['GEOIP_COUNTRY_CODE'=>'SG','HTTP_X_GALLERY_DEVICE'=>'phone',
    'HTTP_X_GALLERY_LANGUAGE'=>'zh-Hant','HTTP_X_GALLERY_BROWSER_LANGUAGE'=>'ms'];
$elsewhere=array_replace($host,['GEOIP_COUNTRY_CODE'=>'MY','HTTP_X_GALLERY_DEVICE'=>'tablet']);
$noGeo=['HTTP_GEOIP_COUNTRY_CODE'=>'AU','HTTP_CF_IPCOUNTRY'=>'GB','HTTP_X_FORWARDED_FOR'=>'test',
    'HTTP_X_GALLERY_LANGUAGE'=>'<input>','HTTP_X_GALLERY_BROWSER_LANGUAGE'=>'ms-MY','HTTP_X_GALLERY_DEVICE'=>'model'];
check(array_unique(array_values(categories($noGeo)))===['unknown']);
check(networkCountry(['GEOIP_COUNTRY_CODE'=>'A1','GEOIP_COUNTRY_CODE_V6'=>'HK'])==='HK');
check(networkCountry(['GEOIP_COUNTRY_CODE'=>'ZZ'])==='unknown');
check(update($db,$one,$t,$host)===204);
check(update($db,$again,$t+1,$elsewhere)===204);
check(update($db,after($one,4),$t+4,$host)===204);
check(audience($db,day($t),1)===[]);
check(update($db,after($one,5),$t+5,$host)===204);
check(update($db,after($one,5),$t+7,$elsewhere)===204);
check(update($db,after($one,10),$t+10,$elsewhere)===204);
check(update($db,after($again,12),$t+14,$elsewhere)===204);
$counts=audience($db,day($t),1);
foreach(categories($host) as $metric=>$bucket) check($counts[$metric]===[$bucket=>1]);
check(update($db,$another,$t+60,$noGeo)===204);
check(update($db,after($another,7),$t+67,$noGeo)===204);
foreach(categories($host) as $metric=>$bucket){
    $parts=audience($db,day($t),1)[$metric];
    check($parts['unknown']===1 && $parts[$bucket]===1 && count($parts)===2);
}
check(update($db,$one,$t+DAY,$elsewhere)===204);
check(update($db,after($one,8),$t+DAY+8,$elsewhere)===204);
check(audience($db,day($t)+1,1)['country']===['MY'=>1]);
check(array_sum(audience($db,day($t)+1,7)['country'])===3);
check(array_sum(audience($db,day($t)+7,7)['country'])===1);
check(audience($db,day($t)+31,30)===[]);
check($db->query('SELECT * FROM audience')->fetch(PDO::FETCH_ASSOC)!==false);
check(array_column($db->query('PRAGMA table_info(audience)')->fetchAll(PDO::FETCH_ASSOC),'name')
    ===['day','metric','bucket','players']);
$_SERVER=$host;
ob_start();dashboard($db,$t+DAY+30);$report=ob_get_clean();
check(str_contains($report,'data-geoip="available"') && str_contains($report,'Chinese · Traditional'));
check(str_contains($report,'Tablet') && str_contains($report,'Unknown'));
check(!str_contains($report,'ms-MY') && !str_contains($report,$one['page']));
$db->exec('DELETE FROM audience'); // simulate a report installed over the legacy plays table
check(update($db,$again,$t+DAY+40,$elsewhere)===204);
check(update($db,after($again,8),$t+DAY+48,$elsewhere)===204);
check(audience($db,day($t)+1,1)===[]);
$_SERVER=$noGeo;
ob_start();dashboard($db,$t+DAY+60);$legacy=ob_get_clean();
check(str_contains($legacy,'1 before the update') && str_contains($legacy,'data-geoip="unavailable"'));
echo "PASS one aggregate per qualifying player-day, network-only country, device, both languages and legacy coverage\n";
echo "PASS active time, delayed qualification, duplicates, day boundary, retention, counts, limits and report privacy\n";
