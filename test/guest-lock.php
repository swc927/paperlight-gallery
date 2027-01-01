<?php
declare(strict_types=1);
namespace PaperlightGuest\Concurrency;
use PaperlightGuest\Salon;
use PaperlightGuest\CheckoutBusy;
use RuntimeException;

if (PHP_SAPI!=='cli') exit;
require_once dirname(__DIR__).'/deploy/guest-store.php';
if (!function_exists('pcntl_fork')) {
    echo "SKIP multi-process checkout requires PHP CLI with pcntl\n";
    exit;
}

// Independent SQLite connections and synthetic chain. No wallet or network.
final class LocalChain {
    public function owner(string $n): string {return '0x'.substr(hash('sha256','owner'.$n),0,40);}
    public function plainRecipient(string $address): bool {return true;}
    public function head(): int {return 150;}
    public function verify(array $row,string $hash): array {
        usleep(random_int(1000,12000));
        return ['status'=>'verified'];
    }
}

function ensure(bool $ok): void {
    if (!$ok) throw new RuntimeException('Concurrent checkout invariant failed');
}

function connect(string $dir): Salon {
    return new Salon($dir,new LocalChain(),'0x'.str_repeat('a',40),fn()=>1800000000);
}

function race(string $dir, int $count, callable $action): void {
    $jobs = [];
    $barrier = $dir.'/go';
    for ($i=0;$i<$count;++$i) {
        $pid = pcntl_fork();
        if ($pid===-1) throw new RuntimeException('Unable to start test worker');
        if (!$pid) {
            try {
                $store = connect($dir);
                $deadline = microtime(true)+15;
                while (!is_file($barrier) && microtime(true)<$deadline) usleep(1000);
                ensure(is_file($barrier));
                $action($store,$i);
                exit(0);
            } catch (\Throwable $e) {
                fwrite(STDERR,get_class($e)." in checkout worker\n");
                exit(1);
            }
        }
        $jobs[]=$pid;
    }
    touch($barrier);
    $success = true;
    foreach ($jobs as $pid) {
        pcntl_waitpid($pid,$code);
        if (!pcntl_wifexited($code) || pcntl_wexitstatus($code)!==0) $success = false;
    }
    unlink($barrier);
    ensure($success);
}

$dir = sys_get_temp_dir().'/guest-checkout-'.bin2hex(random_bytes(12));
ensure(mkdir($dir,0700));
try {
    $orders=[];
    $store=connect($dir);
    for ($i=0;$i<24;++$i) {
        $n=(string)(1000+$i);
        $orders[]=$store->prepare($n,(new LocalChain())->owner($n),'fixture',$i%6);
    }
    unset($store);
    race($dir,count($orders),function(Salon $store,int $i) use ($dir,$orders) {
        try {
            $store->reserve($orders[$i]['id']);
            touch($dir.'/winner-'.$i);
        } catch (CheckoutBusy $e) {
            ensure($e->retryAfter===300);
            touch($dir.'/waiting-'.$i);
        }
    });
    $wins=glob($dir.'/winner-*');
    ensure(count($wins)===1 && count(glob($dir.'/waiting-*'))===23);
    $winner=$orders[(int)substr(basename($wins[0]),7)];
    ensure(connect($dir)->feed()['checkoutBusy']);
    $hash='0x'.hash('sha256','one test receipt');
    race($dir,16,function(Salon $store,int $i) use ($winner,$hash) {
        ensure($store->verify($winner['id'],$hash)['status']==='active');
    });
    $store=connect($dir);
    $feed=$store->feed();
    ensure(!$feed['checkoutBusy'] && count($feed['entries'])===1 &&
        array_sum(array_column($feed['slots'],'ahead'))===1 &&
        $feed['entries'][0]['id']===$winner['id']);
    $next=$orders[0]['id']===$winner['id']?$orders[1]:$orders[0];
    ensure($store->reserve($next['id'])['until']===1800000300);
    echo "PASS 24 buyers, six frames, one prompt, 23 wait, 16 receipt retries, one booking, next buyer admitted\n";
} finally {
    unset($store);
    foreach(glob($dir.'/*') as $file)unlink($file);
    rmdir($dir);
}
