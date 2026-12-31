<?php
declare(strict_types=1);
namespace PaperlightGuest;

use DateTimeImmutable;
use InvalidArgumentException;
use PDO;
use RuntimeException;
use Throwable;

require_once __DIR__.'/guest-chain.php';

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
            CREATE TABLE IF NOT EXISTS frame_orders (
                id TEXT PRIMARY KEY, slot INTEGER NOT NULL CHECK(slot>=0), value TEXT NOT NULL
            );
            CREATE TABLE IF NOT EXISTS frame_ranks (
                id TEXT PRIMARY KEY, rarity INTEGER NOT NULL CHECK(rarity BETWEEN 1 AND 10000)
            );
            CREATE INDEX IF NOT EXISTS frame_positions ON frame_orders(slot);
            CREATE INDEX IF NOT EXISTS frame_expiry ON orders(expires);
            CREATE TABLE IF NOT EXISTS prints (number TEXT PRIMARY KEY, jpeg BLOB);
            CREATE TABLE IF NOT EXISTS originals (id TEXT PRIMARY KEY, digest TEXT NOT NULL);
            CREATE TABLE IF NOT EXISTS submissions (hash TEXT, id TEXT, since INTEGER, retry INTEGER, PRIMARY KEY(hash,id));
            CREATE TABLE IF NOT EXISTS prompts (id TEXT PRIMARY KEY, nonce TEXT, until INTEGER);
            CREATE TABLE IF NOT EXISTS limits (name TEXT PRIMARY KEY, until INTEGER, hits INTEGER)");
        // The prior player had no fixed positions. Preserve its paid dates and
        // assign each existing display a distinct free frame without rewriting
        // the old order or receipt. Old pending references retain the side fee.
        $now = ($this->clock)();
        $unassigned = 'SELECT id,starts,expires FROM orders WHERE expires>? AND hash IS NOT NULL
            AND id NOT IN (SELECT id FROM frame_orders) ORDER BY starts,id';
        if ($this->query($unassigned.' LIMIT 1', [$now])->fetchColumn()) {
            $this->atomic(function () use ($unassigned,$now) {
                $rows = $this->query($unassigned,[$now])->fetchAll(PDO::FETCH_ASSOC);
                foreach ($rows as $row) {
                    $used = $this->query('SELECT slot FROM frame_orders JOIN orders USING(id)
                        WHERE starts<? AND expires>?',[$row['expires'],$row['starts']])->fetchAll(PDO::FETCH_COLUMN);
                    $slot = 6;
                    foreach ([2,3,4,1,5,0] as $preferred) {
                        if (!in_array($preferred,$used,true)) { $slot = $preferred; break; }
                    }
                    // Preserve any legacy overflow. These positions cannot be sold.
                    while (in_array($slot,$used,true)) ++$slot;
                    $this->query('INSERT INTO frame_orders VALUES(?,?,?)',[$row['id'],$slot,Chain::frameValue(2)]);
                }
            });
        }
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

    private static function days(int $next, int $now): int {
        return intdiv(max(0,$next-$now)+86399,86400);
    }

    // One SQLite snapshot. Only current exhibits are public. A future
    // booking contributes an anonymous wait and no wallet, image or ID.
    private function schedule(int $now): array {
        $entries = [];
        $slots = [];
        for ($i=0; $i<6; ++$i) {
            $slots[] = ['slot'=>$i,'value'=>Chain::frameValue($i),'ahead'=>0,
                'queued'=>0,'nextStart'=>$now,'days'=>0];
        }
        $rows = $this->query('SELECT orders.id,number,starts,expires,slot,rarity FROM orders
            JOIN frame_orders USING(id) LEFT JOIN frame_ranks USING(id) WHERE expires>? ORDER BY starts,id',[$now]);
        while ($row = $rows->fetch(PDO::FETCH_ASSOC)) {
            $i = $row['slot'];
            if ($row['rarity'] === null) unset($row['rarity']);
            if ($row['starts'] <= $now) $entries[] = $row;
            if (!isset($slots[$i])) continue;
            ++$slots[$i]['ahead'];
            if ($row['starts'] > $now) ++$slots[$i]['queued'];
            $next = max($slots[$i]['nextStart'],$row['expires']);
            $slots[$i]['nextStart'] = $next;
            $slots[$i]['days'] = self::days($next,$now);
        }
        return ['now'=>$now,'entries'=>$entries,'slots'=>$slots];
    }

    public function feed(): array {
        return $this->schedule(($this->clock)());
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
        $row = $this->query('SELECT orders.*,slot,value FROM orders LEFT JOIN frame_orders USING(id)
            WHERE orders.id=?',[$id])->fetch(PDO::FETCH_ASSOC);
        if (!$row) throw new InvalidArgumentException('No matching reservation. Check your transaction hash.');
        $row['slot'] ??= 2;
        $row['value'] ??= Chain::frameValue(2);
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
    public function prepare(string $number, string $payer, string $jpeg, int $slot, ?string $digest=null, ?int $rank=null): array {
        $value = Chain::frameValue($slot);
        $this->check($number,$payer);
        $head = $this->chain->head();
        return $this->atomic(function () use ($number,$payer,$jpeg,$head,$slot,$value,$digest,$rank) {
            $this->available($number);
            $id = $this->query('SELECT orders.id FROM orders JOIN frame_orders USING(id)
                WHERE number=? AND payer=? AND recipient=? AND slot=? AND value=? AND hash IS NULL',
                [$number,$payer,$this->recipient,$slot,$value])->fetchColumn();
            if (!$id) {
                $id = bin2hex(random_bytes(16));
                $this->query('INSERT INTO orders(id,number,payer,recipient,afterBlock,created) VALUES(?,?,?,?,?,?)',
                    [$id,$number,$payer,$this->recipient,$head,($this->clock)()]);
                $this->query('INSERT INTO frame_orders VALUES(?,?,?)',[$id,$slot,$value]);
            }
            if ($digest !== null) {
                $this->query('INSERT OR IGNORE INTO originals VALUES(?,?)',[$id,$digest]);
                if ($this->query('SELECT 1 FROM originals JOIN orders USING(id)
                    WHERE number=? AND hash IS NULL AND digest<>?',[$number,$digest])->fetchColumn())
                    throw new InvalidArgumentException('The original has changed. Please contact the gallery.');
            }
            if ($rank !== null) $this->query('INSERT OR REPLACE INTO frame_ranks VALUES(?,?)',[$id,$rank]);
            $stmt = $this->db->prepare('INSERT OR REPLACE INTO prints(number,jpeg) VALUES(?,?)');
            $stmt->bindValue(1,$number);
            $stmt->bindValue(2,$jpeg,PDO::PARAM_LOB);
            $stmt->execute();
            return $this->terms($this->load($id));
        });
    }

    private function terms(array $row): array {
        $now = ($this->clock)();
        $quote = $this->schedule($now)['slots'][$row['slot']];
        if ($row['value'] !== $quote['value']) throw new InvalidArgumentException('This price has changed.');
        return array_intersect_key($row,array_flip(['id','number','payer','recipient','data']))
            + ['chainId'=>'0x1','now'=>$now] + $quote;
    }

    public function preflight(string $id): array {
        $row = $this->load($id);
        if ($row['hash'] || $row['recipient'] !== $this->recipient)
            throw new InvalidArgumentException('This reservation has closed.');
        $this->check($row['number'],$row['payer']);
        $this->checkPending($row,($this->clock)());
        return $this->terms($row);
    }

    private function checkPending(array $row, int $now): void {
        if ($this->query('SELECT 1 FROM submissions JOIN orders USING(id)
            WHERE number=? AND payer=? AND since>?',[$row['number'],$row['payer'],$now-3600])->fetchColumn())
            throw new InvalidArgumentException('A transfer is being checked. Use Check payment before trying again.');
    }

    public function reserve(string $id): array {
        $terms = $this->preflight($id);
        return $this->atomic(function () use ($id,$terms) {
            $now = ($this->clock)();
            $this->available($terms['number']);
            $this->checkPending($terms,$now);
            $this->query('DELETE FROM prompts WHERE until<=?',[$now]);
            if ($this->query('SELECT 1 FROM prompts JOIN orders USING(id) WHERE number=? AND payer=?',
                [$terms['number'],$terms['payer']])->fetchColumn())
                throw new InvalidArgumentException('A payment window for this bear is already open. Check MetaMask Activity.');
            $nonce = bin2hex(random_bytes(16));
            if (!$this->query('INSERT OR IGNORE INTO prompts VALUES(?,?,?)',[$id,$nonce,$now+900])->rowCount())
                throw new InvalidArgumentException('A payment window for this bear is already open. Check MetaMask Activity.');
            return $this->terms($this->load($id))+['nonce'=>$nonce];
        });
    }

    public function cancel(string $id, string $nonce): void {
        $this->query('DELETE FROM prompts WHERE id=? AND nonce=?',[$id,$nonce]);
    }

    private function receipt(array $row, string $hash): array {
        if ($row['hash'] !== $hash) return ['status'=>'invalid'];
        $now = ($this->clock)();
        $ahead = $row['starts']>$now ? (int)$this->query('SELECT COUNT(*) FROM orders
            JOIN frame_orders USING(id) WHERE slot=? AND expires>? AND starts<?',
            [$row['slot'],$now,$row['starts']])->fetchColumn() : 0;
        return ['status'=>$row['expires']<=$now?'expired':($row['starts']>$now?'scheduled':'active'),
            'number'=>$row['number'],'starts'=>$row['starts'],'expires'=>$row['expires'],
            'slot'=>$row['slot'],'ahead'=>$ahead,'days'=>self::days($row['starts'],$now),'now'=>$now];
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
            // Confirmation order, never an unpaid quote, allocates each turn.
            // BEGIN IMMEDIATE serializes the expiry read and both writes.
            // A pre-upgrade payment has no frame row and keeps its 0.01 fee.
            $this->query('INSERT OR IGNORE INTO frame_orders VALUES(?,?,?)',[$id,$row['slot'],$row['value']]);
            $tail = $this->query('SELECT MAX(expires) FROM orders
                JOIN frame_orders USING(id) WHERE slot=? OR number=?',[$row['slot'],$row['number']])->fetchColumn();
            $start = max(($this->clock)(),(int)$tail);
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
            $this->query('DELETE FROM orders WHERE hash IS NULL AND created<?
                AND id NOT IN (SELECT id FROM submissions) AND id NOT IN (SELECT id FROM prompts)',[$now-90*86400]);
            $this->query('DELETE FROM frame_ranks WHERE id NOT IN (SELECT id FROM orders)');
            $this->query('DELETE FROM frame_orders WHERE id NOT IN (SELECT id FROM orders)');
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
