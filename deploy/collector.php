<?php
declare(strict_types=1);
// Public artwork metadata and anonymous applause. No access to payment records.
namespace PaperlightCollect;
use RuntimeException;
const CONTRACT='0x67d9417c9c3c250f61a83c7e8658dac487b56b09';
const REACTIONS=['save','heart','star','clap'];
function listing(string $number,string $html,int $now): array {
    $offset=0;
    while(preg_match('/\.next\(("[^\n]+?")\)\)/',$html,$m,PREG_OFFSET_CAPTURE,$offset)){
        $offset=$m[1][1]+strlen($m[1][0]);
        $json=json_decode($m[1][0],true,8);
        if(!is_string($json))continue;
        $r=json_decode($json,true,48)['value']['data']['itemByIdentifier']??null;
        if(!is_array($r)||($r['tokenId']??null)!==$number||strtolower($r['contractAddress']??'')!==CONTRACT||
            ($r['collection']['slug']??null)!=='phantabear'||($r['chain']['identifier']??null)!=='ethereum'||
            ($r['standard']??null)!=='ERC721'||!array_key_exists('bestListing',$r))continue;
        if($r['bestListing']===null)return ['status'=>'none'];
        $order=$r['bestListing'];
        $token=$order['pricePerItem']['token']??null;
        $amount=$token['unit']??null;
        $currency=$token['symbol']??null;
        $expiry=strtotime($order['endTime']??'');
        if(!$expiry||$expiry<=$now||!in_array($currency,['ETH','WETH','USDC'],true)||
           !(is_int($amount)||is_float($amount))||$amount<=0||!is_finite($amount))break;
        return ['status'=>'listed','amount'=>$amount,'currency'=>$currency,'until'=>$expiry];
    }
    return ['status'=>'unknown'];
}
function originalListing(string $number):array{
    $data='';
    $ch=curl_init('https://opensea.io/item/ethereum/'.CONTRACT.'/'.$number);
    curl_setopt_array($ch,[CURLOPT_TIMEOUT=>7,CURLOPT_CONNECTTIMEOUT=>3,CURLOPT_FOLLOWLOCATION=>false,
        CURLOPT_USERAGENT=>'Paperlight gallery listing check',CURLOPT_ENCODING=>'',
        CURLOPT_WRITEFUNCTION=>static function($c,$piece)use(&$data){
            if(strlen($data)+strlen($piece)>4194304)return 0;
            $data.=$piece;return strlen($piece);
        }]);
    if(!curl_exec($ch)||curl_getinfo($ch,CURLINFO_RESPONSE_CODE)!==200)return ['status'=>'unknown'];
    return listing($number,$data,time());
}
function update(string $dir,string $id,string $action): array{
    if(is_link($dir)||(!is_dir($dir)&&!mkdir($dir,0700)&&!is_dir($dir)))throw new RuntimeException();
    $path=$dir.'/'.$id.'.json';
    $lock=fopen($dir.'/state.lock','c');
    if(!$lock||!flock($lock,LOCK_EX))throw new RuntimeException();
    $data=is_file($path)?json_decode(file_get_contents($path),true,8,JSON_THROW_ON_ERROR):
        ['counts'=>array_fill_keys(REACTIONS,0),'checked'=>0,'listing'=>['status'=>'unknown']];
    $now=time();
    $refresh=$action===''&&$now-$data['checked']>=90;
    if($refresh||$action!==''){
        // Bound the origin load, and discard hourly rate keys on rotation.
        $limits=$dir.'/limits.json';
        $l=is_file($limits)?json_decode(file_get_contents($limits),true,5,JSON_THROW_ON_ERROR):[];
        $bucket=intdiv($now,3600);
        if(($l['hour']??null)!==$bucket)$l=['hour'=>$bucket,'total'=>0];
        $key=hash('sha256',$bucket.'|'.($_SERVER['REMOTE_ADDR']??''));
        $l[$key]=1+($l[$key]??0);
        if($l[$key]>300||++$l['total']>12000)send(['error'=>'Try later'],429);
        if(file_put_contents($limits,json_encode($l))===false)throw new RuntimeException();
        if($refresh){
            $data['checked']=$now;
            $data['listing']=['status'=>'unknown'];
        }else $data['counts'][$action]++;
        save($path,$data);
    }
    flock($lock,LOCK_UN);
    if($refresh){
        try{$offer=originalListing($id);}catch(\Throwable $e){$offer=['status'=>'unknown'];}
        if(!flock($lock,LOCK_EX))throw new RuntimeException();
        $data=json_decode(file_get_contents($path),true,8,JSON_THROW_ON_ERROR);
        if($data['checked']===$now){$data['listing']=$offer;save($path,$data);}
        flock($lock,LOCK_UN);
    }
    return $data;
}
function save(string $path,array $data):void{
    $text=json_encode($data,JSON_THROW_ON_ERROR);
    if(file_put_contents($path.'.part',$text)!==strlen($text)||!rename($path.'.part',$path))throw new RuntimeException();
}
function send(array $data,int $code=200):void{
    http_response_code($code);echo json_encode($data);exit;
}
if(PHP_SAPI==='cli')return;
ini_set('display_errors','0');
umask(0077);
header('Content-Type: application/json');
header('Cache-Control: no-store');
header('X-Content-Type-Options: nosniff');
$host=strtolower($_SERVER['HTTP_HOST']??'');
$origin=$_SERVER['HTTP_ORIGIN']??'';
$verb=$_SERVER['REQUEST_METHOD']??'';
if(($_SERVER['HTTPS']??'')!=='on'||!in_array($host,['phantabear.com','www.phantabear.com'],true))send([],403);
if($verb==='GET'&&$origin==='https://swc927.github.io')header('Access-Control-Allow-Origin: https://swc927.github.io');
$action='';
if($verb==='POST'){
    $action=$_POST['react']??'';
    if($origin!=='https://'.$host||($_SERVER['HTTP_X_GALLERY']??'')!=='applause'||!in_array($action,REACTIONS,true))send([],403);
}elseif($verb!=='GET')send([],405);
$n=$_GET['number']??null;
if(!is_string($n)||!preg_match('/^(?:0|[1-9][0-9]{0,3}|10000)$/D',$n))send([],422);
try{send(update(dirname(__DIR__).'/.gallery-counts',$n,$action));}
catch(\Throwable $e){send([],503);}
