<?php
declare(strict_types=1);

// Isolate the real reconciliation and signature logic from every network call.
// Fixtures stand in only for the RPC helpers, the clock's chain height and store.
function checkEvent(bool $ok): void {
    if (!$ok) throw new LogicException('Transfer hook assertion failed.');
}
$dir = sys_get_temp_dir() . '/paperlight-hook-' . bin2hex(random_bytes(8));
mkdir($dir, 0700);
try {
    copy(__DIR__ . '/../deploy/transfer.php', $dir . '/transfer.php');
    file_put_contents($dir . '/holdings.php', <<<'STUB'
<?php
define('CONTRACT','0x'.str_repeat('1',40));
const TRANSFER_WINDOW=8000;
function ensure($ok){ if(!$ok) throw new RuntimeException('bad fixture'); }
function transferHash($hash){ensure(preg_match('/^0x[0-9a-f]{64}$/D',$hash));return $hash;}
function transferHeight($hex){return hexdec($hex);}
function rpc(array $calls){
  global $final,$tip;
  return ['0x1',(object)['number'=>dechex($final),'timestamp'=>dechex(time())],dechex($tip)];
}
function transferProof($tx,$who,$after){
  global $proof;
  return $proof > $after ? $proof : null;
}
function transferSignals($who,$from,$end,&$matches){
  global $logs;
  $matches=array_filter($logs,fn($b)=>$b>=$from && $b<=$end);
  return array_keys($matches);
}
function refresh($digest,$candidate,$minimum){
  global $published,$updates,$final,$account;
  ensure($digest===hash('sha256',$account) && $minimum===$final);
  $updates++;
  $published=['block'=>$final,'arrivals'=>[]];
}
function readCache(){global $published;return $published;}
STUB);
    file_put_contents($dir . '/transfer-proof.php', '<?php');
    require $dir . '/transfer.php';
    $account='0x'.str_repeat('2',40);
    $hash='0x'.str_repeat('a',64);
    $visit=['visit'=>true];
    $notice=['tx'=>$hash];
    $state=[];$logs=[];$proof=null;$updates=0;
    $published=['block'=>900,'arrivals'=>[]];
    $final=990;$tip=1000;
    $run=static function(array $signal) use (&$published,&$state,$account){
        return reconcileEvents($account,$signal,$published,$state);
    };
    checkEvent($run($visit)===['block'=>900,'changed'=>false,'pending'=>0]);
    checkEvent($state['cursor']===990 && $run($notice)['pending']===0);
    $proof=999;
    checkEvent($run($notice)['pending']===999 && $updates===0);
    $final=998;
    checkEvent($run($visit)['pending']===999 && $updates===0);
    $final=999;
    checkEvent($run($visit)===['block'=>999,'changed'=>true,'pending'=>0]);
    checkEvent($run($notice)['changed']===false && $updates===1);
    $logs=['sale'=>1001,'incoming'=>1002,'waiting'=>1011];
    $final=1010;$tip=1013;
    checkEvent($run($visit)===['block'=>1010,'changed'=>true,'pending'=>1011]);
    $final=1013;
    checkEvent($run($visit)===['block'=>1013,'changed'=>true,'pending'=>0]);
    $final=11000;$tip=11002;
    checkEvent($run($visit)['changed'] && $updates===4);
    $published['arrivals']=[['number'=>'2','sha256'=>null,'size'=>0]];
    checkEvent(!$run($visit)['changed']);
    $state['photoAttempt']=0;$final=11001;
    checkEvent($run($visit)['changed'] && $updates===5);
    checkEvent(eventRequest('{"visit":true}',true,$account,$dir)===$visit);
    checkEvent(eventRequest(json_encode(['transactionHash'=>$hash]),true,$account,$dir)===$notice);
    $key=bin2hex(random_bytes(24));
    file_put_contents($dir.'/hook-key',$key);
    $webhook=static function(array $event,string $owner,string $suffix='') use ($key,$dir){
        $raw=json_encode(['type'=>'NFT_ACTIVITY','event'=>$event],JSON_THROW_ON_ERROR);
        $_SERVER['HTTP_X_ALCHEMY_SIGNATURE']=hash_hmac('sha256',$raw,$key);
        return eventRequest($raw.$suffix,false,$owner,$dir);
    };
    $reject=static function(array $event,string $suffix='') use ($webhook,$account){
        try {$webhook($event,$account,$suffix);checkEvent(false);}
        catch (InvalidArgumentException $expected) {}
    };
    $other='0x'.str_repeat('3',40);
    $stranger='0x'.str_repeat('4',40);
    foreach ([[$account,$other],[$other,$account]] as [$from,$to]) {
        $parties=['fromAddress'=>$from,'toAddress'=>$to];
        $batch=['network'=>'ETH_MAINNET','activity'=>[$parties+['contractAddress'=>CONTRACT,'hash'=>$hash]]];
        $single=$parties+['log'=>['address'=>CONTRACT,'transactionHash'=>$hash,'removed'=>false]];
        foreach ([$batch,$single] as $event) {
            checkEvent($webhook($event,$account)===$notice);
            checkEvent($webhook($event,$stranger)===[]);
            $reject($event,' ');
            $reject(['network'=>'ETH_SEPOLIA']+$event);
        }
        $reject(['activity'=>$batch['activity']]);
        checkEvent($webhook($single+['network'=>'ETH_MAINNET'],$account)===$notice);
        $batch['activity'][0]['contractAddress']=$stranger;
        checkEvent($webhook($batch,$account)===[]);
        $single['log']['address']=$stranger;
        checkEvent($webhook($single,$account)===[]);
        $single['log']['address']=CONTRACT;
        $single['log']['removed']=true;
        checkEvent($webhook($single,$account)===[]);
        $batch['activity'][0]=$single+['contractAddress'=>CONTRACT,'hash'=>$hash];
        checkEvent($webhook($batch,$account)===[]);
    }
    // No visit is needed. Even after provider retries end the receiver
    // has its own authenticated, bounded continuation until finality.
    $queue=['pending'=>12000];$now=time();
    $limit=followUp($notice,$queue,[],$now);
    checkEvent($limit===$now+2100 && $queue['attempt']===1);
    checkEvent(followUp($notice,$queue,[],$now+4)===0);
    $step=['settleUntil'=>$limit,'attempt'=>1];
    $raw=json_encode($step);
    $_SERVER['HTTP_X_ALCHEMY_SIGNATURE']=hash_hmac('sha256',$raw,$key);
    checkEvent(eventRequest($raw,false,$account,$dir)===$step);
    try {eventRequest($raw,true,$account,$dir);checkEvent(false);}
    catch (InvalidArgumentException $expected) {}
    checkEvent(followUp($step,$queue,[],$now+75)===$limit && $queue['attempt']===2);
    checkEvent(followUp($step,$queue,[],$limit-42)===0);
    $queue['pending']=0;
    checkEvent(followUp($step,$queue,[],$now+150)===0 && !isset($queue['settleUntil']));
    checkEvent(followUp($notice,$queue,['arrivals'=>[['sha256'=>null]]],$now)===$limit);
    checkEvent(followUp($step,$queue,['arrivals'=>[['sha256'=>'ready']]],$now+75)===0);
    echo "PASS authenticated background finality, asset retry, duplicate and expiry\n";
    echo "PASS receipt, finality, duplicate, missed sale and purchase, long gap, photo retry and both NFT_ACTIVITY formats\n";
} finally {
    foreach (glob($dir.'/*') as $path) unlink($path);
    rmdir($dir);
}
