<?php
declare(strict_types=1);
namespace GalleryStats;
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
echo "PASS active time, delayed qualification, duplicates, day boundary, retention, counts, limits and report privacy\n";
