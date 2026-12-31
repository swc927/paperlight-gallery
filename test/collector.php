<?php
declare(strict_types=1);
namespace PaperlightCollect;
require __DIR__.'/../deploy/collector.php';
function check($t){if(!$t)throw new \Exception('Check failed');}
$r=['tokenId'=>'1','contractAddress'=>CONTRACT,'chain'=>['identifier'=>'ethereum'],'collection'=>['slug'=>'phantabear'],'standard'=>'ERC721','bestListing'=>null];
$wrap=fn($r)=>'.next('.json_encode(json_encode(['value'=>['data'=>['itemByIdentifier'=>$r]]])).'))';
check(listing('1',$wrap($r),50)['status']==='none');
check(listing('2',$wrap($r),50)['status']==='unknown');
$r['bestListing']=['pricePerItem'=>['token'=>['unit'=>0.12,'symbol'=>'ETH']],'endTime'=>'2028-05-05T00:00:00Z'];
check(listing('1',$wrap($r),50)['amount']===0.12);
check(listing('1',$wrap($r),2000000000)['status']==='unknown');
$r['contractAddress']='invalid';
check(listing('1',$wrap($r),50)['status']==='unknown');
$dir=sys_get_temp_dir().'/test-collector-'.bin2hex(random_bytes(8));
try{
  check(update($dir,'1','save')['counts']['save']===1);
  check(update($dir,'1','clap')['counts']['save']===1);
  check(update($dir,'1','clap')['counts']['clap']===2);
  check(update($dir,'2','star')['counts']['clap']===0);
}finally{foreach(glob($dir.'/*') as $f)unlink($f);rmdir($dir);}
echo "PASS price type, freshness, contract, ID and per-print reaction counts\n";
