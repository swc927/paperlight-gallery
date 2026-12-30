<?php
declare(strict_types=1);
namespace PaperlightGuest;

use DateTimeImmutable;
use InvalidArgumentException;
use PDO;
use RuntimeException;
use Throwable;

function monthEnd(int $start): int {
    $utc = new DateTimeImmutable('@'.$start);
    $next = $utc->modify('first day of next month');
    return $next->setDate((int)$next->format('Y'), (int)$next->format('m'),
        min((int)$utc->format('j'), (int)$next->format('t')))->getTimestamp();
}

final class Salon {
    private PDO $db;
    private object $chain;
    private string $recipient;
    private $clock;

    public function __construct(string $dir, object $chain, string $recipient, ?callable $clock=null) {
        if (!preg_match('/^0x[a-fA-F0-9]{40}$/D', $recipient)) throw new RuntimeException();
        $this->recipient = $recipient;
        $this->chain = $chain;
        $this->clock = $clock ?? 'time';
        if (!is_dir($dir) && !@mkdir($dir, 0700) && !is_dir($dir)) throw new RuntimeException();
        $this->db = new PDO('sqlite:'.$dir.'/room.sqlite', null, null, [PDO::ATTR_ERRMODE=>PDO::ERRMODE_EXCEPTION]);
        $this->db->exec("PRAGMA busy_timeout=5000;
            CREATE TABLE IF NOT EXISTS orders (
                id TEXT PRIMARY KEY, number TEXT, payer TEXT, recipient TEXT, afterBlock INTEGER,
                created INTEGER, hash TEXT UNIQUE, starts INTEGER, expires INTEGER
            );
            CREATE INDEX IF NOT EXISTS frames ON orders(number, expires);
            CREATE TABLE IF NOT EXISTS prints (number TEXT PRIMARY KEY, jpeg BLOB);
            CREATE TABLE IF NOT EXISTS originals (id TEXT PRIMARY KEY, digest TEXT NOT NULL);
            CREATE TABLE IF NOT EXISTS submissions (hash TEXT, id TEXT, since INTEGER, retry INTEGER, PRIMARY KEY(hash,id));
            CREATE TABLE IF NOT EXISTS prompts (id TEXT PRIMARY KEY, nonce TEXT, until INTEGER);
            CREATE TABLE IF NOT EXISTS limits (name TEXT PRIMARY KEY, until INTEGER, hits INTEGER)");
    }

    private function query(string $sql, array $args=[]): \PDOStatement {
        $stmt = $this->db->prepare($sql);
        $stmt->execute($args);
        return $stmt;
    }

    private function atomic(callable $fn) {
        $this->db->exec('BEGIN IMMEDIATE');
        try {
            $result = $fn();
            $this->db->exec('COMMIT');
            return $result;
        } catch (Throwable $e) {
            $this->db->exec('ROLLBACK');
            throw $e;
        }
    }

    public function limit(string $bucket, int $max): void {
        $now = ($this->clock)();
        $this->query('DELETE FROM limits WHERE until<=?', [$now]);
        $this->query('INSERT INTO limits VALUES(?,?,1) ON CONFLICT(name) DO UPDATE SET hits=hits+1', [$bucket,$now+60]);
        if ($this->query('SELECT hits FROM limits WHERE name=?',[$bucket])->fetchColumn() > $max)
            throw new InvalidArgumentException('Please wait a minute before trying again.');
    }

    public function feed(): array {
        $now = ($this->clock)();
        $rows = $this->query('SELECT id,number,starts,expires FROM orders WHERE starts<=? AND expires>?
            ORDER BY starts DESC,id', [$now,$now])->fetchAll(PDO::FETCH_ASSOC);
        return ['now'=>$now, 'entries'=>$rows];
    }

    public function image(string $id): string {
        $now = ($this->clock)();
        return (string)$this->query('SELECT jpeg FROM prints JOIN orders USING(number)
            WHERE id=? AND starts<=? AND expires>?',[$id,$now,$now])->fetchColumn();
    }

    private function available(string $number): void {
        if (!preg_match('/^(?:0|[1-9][0-9]{0,3}|10000)$/D',$number))
            throw new InvalidArgumentException('Enter a valid PhantaBear number.');
        if ($this->query('SELECT 1 FROM orders WHERE number=? AND expires>?',[$number,($this->clock)()])->fetchColumn())
            throw new InvalidArgumentException('This bear already has a place in the salon.');
    }

    public function check(string $number, ?string $payer=null): void {
        $this->available($number);
        $owner = $this->chain->owner($number);
        if ($payer !== null && $payer !== $owner)
            throw new InvalidArgumentException('Connect the Ethereum account that owns this bear.');
        if ($payer !== null && $owner === strtolower($this->recipient))
            throw new InvalidArgumentException('Choose a guest bear. The gallery cannot pay itself.');
        if (!$this->chain->plainRecipient($this->recipient)) throw new RuntimeException();
    }

    private function load(string $id): array {
        $row = $this->query('SELECT * FROM orders WHERE id=?',[$id])->fetch(PDO::FETCH_ASSOC);
        if (!$row) throw new InvalidArgumentException('No matching reservation. Check your transaction hash.');
        $row['data'] = '0x'.bin2hex('PhantaBear #'.$row['number'].' VVIP '.$id);
        return $row;
    }

    // Only completed orders establish a reusable source. Store no original PNG.
    public function previouslyShown(string $number, string $digest): bool {
        return (bool)$this->query('SELECT 1 FROM originals JOIN orders USING(id)
            WHERE number=? AND digest=? AND hash IS NOT NULL LIMIT 1', [$number,$digest])->fetchColumn();
    }

    // Only verified artwork reaches this method. A second tab reuses
    // the same unpaid reference. No unpublished reservation can lock out a buyer.
    public function prepare(string $number, string $payer, string $jpeg, ?string $digest=null): array {
        $this->check($number,$payer);
        $head = $this->chain->head();
        return $this->atomic(function () use ($number,$payer,$jpeg,$head,$digest) {
            $this->available($number);
            $id = $this->query('SELECT id FROM orders WHERE number=? AND payer=? AND recipient=? AND hash IS NULL',
                [$number,$payer,$this->recipient])->fetchColumn();
            if (!$id) {
                $id = bin2hex(random_bytes(16));
                $this->query('INSERT INTO orders(id,number,payer,recipient,afterBlock,created) VALUES(?,?,?,?,?,?)',
                    [$id,$number,$payer,$this->recipient,$head,($this->clock)()]);
            }
            if ($digest !== null) {
                $this->query('INSERT OR IGNORE INTO originals VALUES(?,?)',[$id,$digest]);
                if ($this->query('SELECT digest FROM originals WHERE id=?',[$id])->fetchColumn()!==$digest)
                    throw new InvalidArgumentException('The original has changed. Please contact the gallery.');
            }
            $stmt = $this->db->prepare('INSERT OR REPLACE INTO prints(number,jpeg) VALUES(?,?)');
            $stmt->bindValue(1,$number);
            $stmt->bindValue(2,$jpeg,PDO::PARAM_LOB);
            $stmt->execute();
            return $this->terms($this->load($id));
        });
    }

    private function terms(array $row): array {
        return array_intersect_key($row,array_flip(['id','number','payer','recipient','data']))
            + ['chainId'=>'0x1','value'=>'0x2386f26fc10000'];
    }

    public function preflight(string $id): array {
        $row = $this->load($id);
        if ($row['hash'] || $row['recipient'] !== $this->recipient)
            throw new InvalidArgumentException('This reservation has closed.');
        $this->check($row['number'],$row['payer']);
        if ($this->query('SELECT 1 FROM submissions WHERE id=? AND since>?',[$id,($this->clock)()-3600])->fetchColumn())
            throw new InvalidArgumentException('A transfer is being checked. Use Check payment before trying again.');
        return $this->terms($row);
    }

    public function reserve(string $id): array {
        $terms = $this->preflight($id);
        return $this->atomic(function () use ($id,$terms) {
            $now = ($this->clock)();
            $this->available($terms['number']);
            $this->query('DELETE FROM prompts WHERE until<=?',[$now]);
            $nonce = bin2hex(random_bytes(16));
            if (!$this->query('INSERT OR IGNORE INTO prompts VALUES(?,?,?)',[$id,$nonce,$now+900])->rowCount())
                throw new InvalidArgumentException('A payment window for this bear is already open. Check MetaMask Activity.');
            return $terms+['nonce'=>$nonce];
        });
    }

    public function cancel(string $id, string $nonce): void {
        $this->query('DELETE FROM prompts WHERE id=? AND nonce=?',[$id,$nonce]);
    }

    private function receipt(array $row, string $hash): array {
        if ($row['hash'] !== $hash) return ['status'=>'invalid'];
        $now = ($this->clock)();
        return ['status'=>$row['expires']<=$now?'expired':($row['starts']>$now?'scheduled':'active'),
            'number'=>$row['number'],'starts'=>$row['starts'],'expires'=>$row['expires']];
    }

    public function verify(string $id, string $hash): array {
        $hash = strtolower($hash);
        if (!preg_match('/^0x[a-f0-9]{64}$/D',$hash)) throw new InvalidArgumentException('Enter the transaction hash from MetaMask.');
        if ($id === '') {
            $id = $this->chain->reference($hash);
            if ($id === null) return ['status'=>'pending'];
        }
        $row = $this->load($id);
        if ($row['hash']) return $this->receipt($row,$hash);
        // Queue before the first RPC call. A closed browser or a transient RPC
        // error cannot lose a submitted hash. There is no wallet interaction here.
        $now = ($this->clock)();
        $this->query('INSERT OR IGNORE INTO submissions VALUES(?,?,?,?)',[$hash,$id,$now,$now+45]);
        $result = $this->chain->verify($row,$hash);
        if (in_array($result['status'],['pending','confirming'],true)) {
            $this->query('UPDATE submissions SET retry=? WHERE hash=? AND id=?',[$now+45,$hash,$id]);
            return ['status'=>$result['status']];
        }
        return $this->atomic(function () use ($id,$hash,$result) {
            $this->query('DELETE FROM submissions WHERE hash=? AND id=?',[$hash,$id]);
            $row = $this->load($id);
            if ($row['hash']) return $this->receipt($row,$hash);
            if ($result['status'] !== 'verified') return ['status'=>$result['status']];
            // If ownership changed between two valid payments, preserve both months.
            $start = max(($this->clock)(),(int)$this->query('SELECT MAX(expires) FROM orders WHERE number=?',
                [$row['number']])->fetchColumn());
            $this->query('UPDATE orders SET hash=?,starts=?,expires=? WHERE id=?',[$hash,$start,monthEnd($start),$id]);
            $this->query('DELETE FROM submissions WHERE id=?',[$id]);
            $this->query('DELETE FROM prompts WHERE id=?',[$id]);
            return $this->receipt($this->load($id),$hash);
        });
    }

    public function maintain(int $count=1): void {
        $now = ($this->clock)();
        $this->atomic(function () use ($now) {
            $this->query('DELETE FROM prompts WHERE until<=?',[$now]);
            $this->query('DELETE FROM submissions WHERE since<?',[$now-7*86400]);
            $this->query('DELETE FROM orders WHERE hash IS NULL AND created<? AND id NOT IN (SELECT id FROM submissions)',[$now-90*86400]);
            $this->query('DELETE FROM originals WHERE id NOT IN (SELECT id FROM orders)');
            $this->query('DELETE FROM prints WHERE number NOT IN (SELECT number FROM orders WHERE hash IS NULL OR expires>?)',[$now]);
        });
        for ($i=0;$i<$count;$i++) {
            $job = $this->atomic(function () use ($now) {
                $row = $this->query('SELECT * FROM submissions WHERE retry<=? ORDER BY retry LIMIT 1',[$now])->fetch(PDO::FETCH_ASSOC);
                if ($row) $this->query('UPDATE submissions SET retry=? WHERE hash=? AND id=?',[$now+100,$row['hash'],$row['id']]);
                return $row;
            });
            if (!$job) break;
            try { $this->verify($job['id'],$job['hash']); } catch (Throwable $ignored) {}
        }
    }
}
