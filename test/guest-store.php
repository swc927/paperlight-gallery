<?php
declare(strict_types=1);

// Real disposable SQLite database, synthetic addresses and receipts. No RPC or wallet.
namespace PaperlightGuest\Test;

use InvalidArgumentException;
use LogicException;
use PaperlightGuest\Salon;
use PaperlightGuest\GuestArt;
require_once dirname(__DIR__) . '/deploy/guest-art.php';
use RuntimeException;
use Throwable;
use function PaperlightGuest\monthEnd;

if (PHP_SAPI !== 'cli') exit;
require_once dirname(__DIR__) . '/deploy/guest-store.php';

function check(bool $ok, string $label): void {
    if (!$ok) throw new LogicException($label);
}

function rejects(string $label, callable $fn, string $class = InvalidArgumentException::class): void {
    try {
        $fn();
    } catch (Throwable $error) {
        if ($error instanceof $class) return;
        throw $error;
    }
    throw new LogicException($label);
}

final class FakeChain {
    public string $owner;
    public bool $plain = true;
    public ?string $finalOwner = null;
    public array $payments = [];
    public int $calls = 0;

    public function head(): int { return 500; }
    public function owner(string $number, string $tag='latest'): string {
        return $tag==='finalized' ? ($this->finalOwner ?? $this->owner) : $this->owner;
    }
    public function plainRecipient(string $address): bool { return $this->plain; }
    public function reference(string $hash): ?string { return $this->payments[$hash]['id'] ?? null; }

    public function payment(array $terms, string $status = 'verified'): string {
        $hash = '0x' . hash('sha256', 'fixture-' . count($this->payments));
        $this->payments[$hash] = $terms + ['status' => $status];
        return $hash;
    }

    public function verify(array $row, string $hash): array {
        ++$this->calls;
        check($row['afterBlock'] === 500, 'Prepared head must survive the database round trip');
        $tx = $this->payments[$hash] ?? null;
        if (!$tx) return ['status' => 'pending'];
        if ($tx['status'] === 'offline') throw new RuntimeException('Simulated provider outage');
        foreach (['id', 'number', 'payer', 'recipient', 'data', 'value', 'slot'] as $key) {
            if ($row[$key] !== $tx[$key]) return ['status' => 'invalid'];
        }
        if ($tx['status']==='observed') return ['status'=>'pending','observed'=>true];
        return ['status' => $tx['status']];
    }
}

// Test in a non-UTC server timezone, including a DST transition and both February lengths.
date_default_timezone_set('America/New_York');
foreach ([
    '2027-01-31' => '2027-02-28', '2028-01-31' => '2028-02-29',
    '2028-02-29' => '2028-03-29', '2028-03-31' => '2028-04-30',
    '2028-12-31' => '2029-01-31',
] as $from => $to) {
    check(monthEnd(strtotime("$from 00:12:34 UTC")) === strtotime("$to 00:12:34 UTC"), "UTC month from $from");
}
echo "PASS UTC calendar month clamping and rollover\n";

$dir = sys_get_temp_dir() . '/salon-test-' . bin2hex(random_bytes(12));
if (!mkdir($dir, 0700)) throw new RuntimeException('Cannot create temporary test directory');
try {
    $now = strtotime('2028-01-31 18:00:00 UTC');
    $clock = static function () use (&$now): int { return $now; };
    $chain = new FakeChain();
    $owner = $chain->owner = '0x' . str_repeat('a1', 20);
    $buyer = '0x' . str_repeat('b2', 20);
    $recipient = '0x' . str_repeat('c3', 20);
    $a = new Salon($dir, $chain, $recipient, $clock);
    $b = new Salon($dir, $chain, $recipient, $clock);
    $jpeg = "fixture\0jpeg";
    rejects('Invalid token', fn() => $a->prepare('0258', $owner, $jpeg, 2));
    rejects('Wrong owner', fn() => $a->prepare('258', $buyer, $jpeg, 2));
    $chain->finalOwner = $buyer;
    rejects('Unsettled ownership',fn()=> $a->prepare('258',$owner,$jpeg,2));
    $chain->finalOwner = null;
    $chain->owner = $recipient;
    rejects('Self payment', fn() => $a->prepare('258', $recipient, $jpeg, 2));
    $chain->owner = $owner;
    $chain->plain = false;
    rejects('Recipient with code', fn() => $a->prepare('258', $owner, $jpeg, 2), RuntimeException::class);
    $chain->plain = true;
    $digest = hash('sha256','synthetic original');
    check(GuestArt::supplied(['258'=>$digest],$a,'258',$digest), 'Trusted archive match');
    check(!GuestArt::supplied(['259'=>$digest],$a,'258',$digest), 'Wrong token');
    check(!GuestArt::supplied(['258'=>$digest],$a,'258',hash('sha256','other')), 'Changed source');
    rejects('Cannot reuse an unapproved hash', fn()=>GuestArt::reuse([],$a,'258',$digest));
    $order = $a->prepare('258', $owner, $jpeg, 2, $digest);
    check(!GuestArt::supplied([],$a,'258',$digest), 'No reuse before finality');
    rejects('Cannot silently replace prepared artwork', fn()=>$b->prepare('258',$owner,'invalid',2,hash('sha256','other')));
    $id = $order['id'];
    check($order['chainId'] === '0x1' && $order['value'] === '0x' . dechex(10 ** 16)
        && $order['recipient'] === $recipient && $order['payer'] === $owner
        && $order['data'] === '0x' . bin2hex("PhantaBear #258 VVIP $id"), 'Mainnet order terms');
    check($b->prepare('258', $owner, $jpeg, 2) === $order, 'Second tab reuses the same order');
    check($a->feed()['entries'] === [] && $a->image($id) === '', 'Unpaid art is hidden');
    $chain->owner = $buyer;
    rejects('Stale owner before payment', fn() => $b->preflight($id));
    $chain->owner = $owner;
    check($a->preflight($id) === $order, 'Preflight binds original terms');
    rejects('Malformed hash', fn() => $a->verify($id, '0x1234'));
    $foreign = $chain->payment(['payer' => $buyer] + $order);
    check($a->verify($id, $foreign)['status'] === 'invalid', 'Incorrect sender');
    $failed = $chain->payment($order, 'failed');
    check($a->verify($id, $failed)['status'] === 'failed' && !$a->feed()['entries'], 'Failed payment');
    echo "PASS ownership, recipient, sender, terms, second tab and failed payments\n";

    $first = $chain->payment($order, 'pending');
    check($a->verify($id, $first)['status'] === 'pending', 'Awaiting first block');
    rejects('Duplicate payment while pending', fn() => $b->preflight($id));
    $calls = $chain->calls;
    $b->maintain();
    check($chain->calls === $calls, 'Respect retry delay');
    $now += 60;
    $chain->payments[$first]['status'] = 'confirming';
    $b->maintain();
    check($chain->calls === $calls + 1 && !$a->feed()['entries'], 'No activation before finality');
    $now += 60;
    $chain->payments[$first]['status'] = 'verified';
    $b->maintain();
    check(array_column($a->feed()['entries'], 'id') === [$id], 'Maintenance activates without browser polling');
    $receipt = $a->verify($id, $first);
    $end = strtotime('2028-02-29 18:02:00 UTC');
    check($receipt === ['status'=>'active', 'number'=>'258', 'starts'=>$now, 'expires'=>$end,
        'slot'=>2, 'ahead'=>0, 'days'=>0, 'now'=>$now], 'Full month at activation');
    check($a->feed()['entries'] === [['id'=>$id, 'number'=>'258', 'starts'=>$now, 'expires'=>$end, 'slot'=>2]]
        && $b->image($id) === $jpeg, 'Public feed and binary print, no wallet data');
    check($b->verify($id, $first) === $receipt && $b->verify('', $first) === $receipt, 'Idempotent recovery');
    check($b->verify($id, $foreign)['status'] === 'invalid', 'Paid order rejects different hash');
    rejects('Stale tab after payment', fn() => $b->preflight($id));
    rejects('Duplicate active bear', fn() => $b->prepare('258', $owner, $jpeg, 2));
    echo "PASS pending maintenance, finality, idempotent recovery and stale tab\n";

    $now = $end - 1;
    check($a->image($id) === $jpeg, 'Last second visible');
    $now++;
    $b->maintain();
    check(!$a->feed()['entries'] && $a->image($id) === '' && $a->verify('', $first)['status'] === 'expired',
        'Exact expiry hides print and preserves receipt');
    check(GuestArt::supplied([],$b,'258',$digest), 'Re-exhibit a supplied print after expiry');
    check(!GuestArt::supplied([],$b,'259',$digest), 'No cross-token reuse');
    echo "PASS exact archived and previously exhibited artwork lookup after print removal\n";
    $next = $a->prepare('258', $owner, $jpeg, 2);
    check($next['id'] !== $id && $a->verify($next['id'], $first)['status'] === 'invalid', 'No replay on renewal');
    $chain->owner = $buyer;
    $newOwner = $b->prepare('258', $buyer, $jpeg, 2);
    $second = $chain->payment($next, 'offline');
    $third = $chain->payment($newOwner);
    rejects('Provider outage', fn() => $a->verify($next['id'], $second), RuntimeException::class);
    $chain->payments[$second]['status'] = 'verified';
    $now += 60;
    $b->maintain();
    check(array_column($a->feed()['entries'], 'id') === [$next['id']], 'Maintenance retains hash after outage');
    $current = $a->verify('', $second);
    check($current['status'] === 'active' && $current['starts'] === $now, 'Recovery after provider outage');
    $queued = $b->verify('', $third);
    check($queued['status'] === 'scheduled' && $queued['starts'] === $current['expires']
        && $queued['expires'] === monthEnd($queued['starts']), 'Both payments receive non-overlapping months');
    check(array_column($a->feed()['entries'], 'id') === [$next['id']] && $b->image($newOwner['id']) === '',
        'Scheduled print hidden');
    $now = $queued['starts'];
    check(array_column($b->feed()['entries'], 'id') === [$newOwner['id']] && $a->image($next['id']) === ''
        && $b->image($newOwner['id']) === $jpeg && $a->verify('', $third)['status'] === 'active',
        'Atomic display change at month boundary');
    check($a->verify('', '0x' . str_repeat('ee', 32))['status'] === 'pending', 'Unindexed recovery');
    echo "PASS expiry, replay rejection, provider recovery and two non-overlapping paid months\n";

    $now = $queued['expires'];
    $right = $a->prepare('101', $buyer, $jpeg, 2);
    $wrong = $b->prepare('102', $buyer, $jpeg, 2);
    $key = $right['id'];
    $prompt = $a->reserve($key);
    check($prompt === $right + ['nonce'=>$prompt['nonce'],'until'=>$now+300] &&
        preg_match('/^[a-f0-9]{32}$/D', $prompt['nonce']), 'Bound, time-limited payment prompt');
    check($b->feed()['checkoutBusy'] && !str_contains(json_encode($b->feed()),$prompt['nonce']), 'Only anonymous busy state');
    rejects('Two tabs cannot prompt for one order', fn() => $b->reserve($key));
    rejects('Other bear in same frame must wait',fn()=> $b->reserve($wrong['id']),\PaperlightGuest\CheckoutBusy::class);
    $chain->owner = $owner;
    $separate = $b->prepare('103',$owner,$jpeg,5);
    rejects('Another account on any frame waits',fn()=> $b->reserve($separate['id']),\PaperlightGuest\CheckoutBusy::class);
    $chain->owner = $buyer;
    $b->cancel($wrong['id'],$prompt['nonce']);
    rejects('Another order cannot cancel a prompt', fn() => $b->reserve($key));
    $a->cancel($key,$prompt['nonce']);
    check(!$b->feed()['checkoutBusy'], 'Definite rejection frees the checkout');
    $replacement = $b->reserve($key);
    check($replacement['nonce'] !== $prompt['nonce'], 'Cancellation rotates the nonce');
    $a->cancel($key,$prompt['nonce']);
    rejects('Old token cannot renew another prompt',fn()=> $a->hold($key,$prompt['nonce']));
    foreach ([240,480,720] as $elapsed) {
        $now += 240;
        $held = $b->hold($key,$replacement['nonce']);
        check($held['until']===$now+min(300,900-$elapsed),'Bounded renewal while wallet is open');
    }
    $now += 179;
    rejects('A stale cancellation cannot release a new prompt', fn() => $a->reserve($key));
    ++$now;
    rejects('An expired prompt cannot be revived',fn()=> $a->hold($key,$replacement['nonce']));
    $renewed = $a->reserve($key);
    check($renewed['nonce'] !== $replacement['nonce'], 'An abandoned prompt eventually expires');
    echo "PASS one global checkout, cancellation, nonce isolation, bounded heartbeat and timeout\n";

    // A stale tab sends the same hash to the wrong order before the RPC can see it.
    $hash = '0x' . hash('sha256', 'unindexed payment');
    check($b->verify($wrong['id'], $hash)['status'] === 'pending', 'Unseen hash on wrong order');
    check($a->verify($key,$hash,$renewed['nonce'])['status'] === 'pending', 'Unseen hash on correct order');
    $a->cancel($key, $renewed['nonce']);
    $now += 301;
    rejects('Different buyer blocked during receipt indexing',fn()=> $a->reserve($wrong['id']),\PaperlightGuest\CheckoutBusy::class);
    rejects('Sent prompt cannot be extended',fn()=> $a->hold($key,$renewed['nonce']));
    rejects('Pending order stays protected after prompt closes', fn() => $b->reserve($key));
    $chain->payments[$hash] = $right + ['status'=>'verified'];
    $now += 60;
    $calls = $chain->calls;
    $a->maintain(2);
    check($chain->calls === $calls + 2 && array_column($b->feed()['entries'], 'id') === [$key],
        'Both jobs run independently and only the matching order activates');
    check($b->preflight($wrong['id'])['id'] === $wrong['id']
        && $b->preflight($wrong['id'])['nextStart'] === monthEnd($now) && $b->image($wrong['id']) === '',
        'Mismatched job clears without granting display or blocking the unpaid order');
    echo "PASS shared pending hash isolation and automatic settlement\n";

    $now = monthEnd($now);
    $slots = $a->feed()['slots'];
    check(array_column($slots,'slot') === range(0,5) && array_column($slots,'value') ===
        array_map(fn($factor) => '0x'.dechex($factor*10**16),[10,5,1,1,1,5]), 'Room prices in integer wei');
    foreach ($slots as $slot) {
        check($slot['ahead'] === 0 && $slot['queued'] === 0 && $slot['days'] === 0 && $slot['nextStart'] === $now,
            'No unpaid or expired order can occupy a frame');
    }
    rejects('Unknown frame', fn()=> $a->prepare('201',$buyer,$jpeg,6));
    $centre = $a->prepare('201',$buyer,$jpeg,0,$digest);
    $flank = $b->prepare('201',$buyer,$jpeg,1,$digest);
    $later = $a->prepare('202',$buyer,$jpeg,0,$digest);
    $last = $b->prepare('203',$buyer,$jpeg,0,$digest);
    $otherFrame = $b->prepare('204',$buyer,$jpeg,1,$digest,172);
    check($centre['id'] !== $flank['id'] && $centre['data'] !== $flank['data']
        && $centre['value'] === $slots[0]['value'] && $flank['value'] === $slots[1]['value'],
        'A different price has a different immutable reference');
    rejects('Cannot substitute artwork on a second frame',
        fn()=> $b->prepare('201',$buyer,'different',5,hash('sha256','different')));
    $prompt = $a->reserve($centre['id']);
    rejects('No second wallet prompt for the same bear in another frame', fn()=> $b->reserve($flank['id']));
    $hash1 = $chain->payment($centre,'confirming');
    $a->verify($centre['id'],$hash1,$prompt['nonce']);
    $a->cancel($centre['id'],$prompt['nonce']);
    $now+=901;
    rejects('Matching mined transfer blocks another checkout until finality',fn()=> $a->reserve($later['id']),\PaperlightGuest\CheckoutBusy::class);
    rejects('Pending payment protects the same bear in every frame', fn()=> $b->reserve($flank['id']));
    check(array_sum(array_column($b->feed()['slots'],'ahead'))===0, 'A provisional transfer cannot displace a fallback or reserve a place');
    $chain->payments[$hash1]['status'] = 'verified';
    $active = $a->verify('',$hash1);
    rejects('A stale alternative frame cannot double-charge', fn()=> $b->reserve($flank['id']));
    $fresh = $a->reserve($later['id']);
    check($fresh['ahead'] === 1 && $fresh['queued'] === 0 && $fresh['nextStart'] === $active['expires']
        && $fresh['value'] === $later['value'] && $fresh['slot'] === 0, 'Preflight rereads the queue at the same price');
    $hash2 = $chain->payment($later);
    $hash3 = $chain->payment($last);
    $activeFlank = $a->verify('', $chain->payment($otherFrame));
    check(array_column($a->feed()['entries'],'rarity') === [172], 'Publish only the confirmed rank');
    $second = $b->verify('',$hash2);
    $third = $a->verify('',$hash3);
    check($activeFlank['starts'] === $now && $activeFlank['slot'] === 1 && $active['slot'] === 0
        && $active['status'] === 'active', 'Different frames may start simultaneously');
    check($second['starts'] === $active['expires'] && $third['starts'] === $second['expires']
        && $second['ahead'] === 1 && $third['ahead'] === 2 && $third['status'] === 'scheduled'
        && $third['days'] === (int)ceil(($third['starts']-$now)/86400), 'Paid months queue by slot with wait and position');
    $feed = $b->feed();
    $quote = $feed['slots'][0];
    check($quote['ahead'] === 3 && $quote['queued'] === 2 && $quote['nextStart'] === $third['expires']
        && $quote['days'] === (int)ceil(($third['expires']-$now)/86400), 'Anonymous queue for a potential buyer');
    check(array_keys($quote) === ['slot','value','ahead','queued','nextStart','days']
        && count($feed['entries']) === 2 && $a->image($later['id']) === ''
        && !str_contains(json_encode($feed), $later['id']) && !str_contains(json_encode($feed),$buyer)
        && !str_contains(json_encode($feed),$hash3), 'Private identifiers stay out of the queue');
    rejects('Cannot sell a second place to a queued bear', fn()=> $b->prepare('203',$buyer,$jpeg,4));
    $now = $active['expires']-1;
    check($a->verify('',$hash2)['days'] === 1 && $a->image($later['id']) === '', 'Round a last partial day up');
    ++$now;
    $a->maintain();
    check($a->image($later['id']) === $jpeg && $b->image($centre['id']) === ''
        && $b->verify('',$hash3)['ahead'] === 1 && $a->verify('',$hash2)['days'] === 0
        && $a->feed()['slots'][0]['queued'] === 1, 'Exact rollover moves the queue without a browser or another charge');
    $now = $third['expires'];
    check(!$a->feed()['entries'] && $a->feed()['slots'][0]['nextStart'] === $now,
        'After the final paid turn the frame is immediately free');
    echo "PASS six ordered price tiers, immutable quotes, shared prompt protection, paid queue, privacy and rollover\n";

    // An issue talking to the wallet or chain must never produce a second send.
    $left = $a->prepare('450',$buyer,$jpeg,2);
    $right = $b->prepare('451',$buyer,$jpeg,3);
    $leftId = $left['id'];
    $prompt = $a->reserve($leftId);
    $now+=300;
    check(!$a->feed()['checkoutBusy'],'Abandoned prompt releases at five minutes without a heartbeat');
    $prompt = $a->reserve($leftId);
    $unseen = $chain->payment($left,'pending');
    $a->verify($leftId,$unseen,$prompt['nonce']);
    $now+=899;
    $a->verify($leftId,$unseen,$prompt['nonce']);
    check($a->feed()['checkoutBusy'],'Unindexed receipt gets a temporary global hold');
    ++$now;
    check(!$a->feed()['checkoutBusy'],'Polling a missing transaction cannot prolong the global hold');
    rejects('Unknown transfer still protects this token',fn()=> $b->reserve($leftId));
    $chain->payments[$unseen]['status']='observed';
    check($b->verify($leftId,$unseen)===['status'=>'pending'],'Internal mempool signal is private');
    $now+=1800;
    rejects('Observed transaction keeps other frames waiting',fn()=> $b->reserve($right['id']),\PaperlightGuest\CheckoutBusy::class);
    $chain->payments[$unseen]['status']='failed';
    check($b->verify($leftId,$unseen)['status']==='failed' && !$a->feed()['checkoutBusy'],
        'A finalized failure releases its hold with no booking');
    $prompt = $b->reserve($right['id']);
    $a->verify($leftId,$unseen);
    check($b->feed()['checkoutBusy'],'Old payment check cannot release another checkout');
    $b->cancel($right['id'],$prompt['nonce']);
    echo "PASS abandonment, unindexed expiry, mempool extension, failure release and later prompt isolation\n";

    // Reopen a prior SQLite file with both active and unverified pre-tier orders.
    $db = new \PDO('sqlite:'.$dir.'/room.sqlite');
    $old = [];
    for ($i=0; $i<3; ++$i) {
        $order = $a->prepare((string)(350+$i),$buyer,$jpeg,2,$digest);
        $legacyHash = $chain->payment($order);
        $old[] = [$order,$legacyHash];
        $db->prepare('DELETE FROM frame_orders WHERE id=?')->execute([$order['id']]);
        if ($i<2) {
            $db->prepare('UPDATE orders SET starts=?,expires=?,hash=? WHERE id=?')
               ->execute([$now,monthEnd($now),$legacyHash,$order['id']]);
        }
    }
    $db = null;
    $c = new Salon($dir,$chain,$recipient,$clock);
    $assigned = $c->feed()['entries'];
    check(count($assigned) === 2 && count(array_unique(array_column($assigned,'slot'))) === 2
        && array_column($assigned,'starts') === [$now,$now], 'Pre-tier displays retain dates in distinct frames');
    $d = new Salon($dir,$chain,$recipient,$clock);
    check($d->feed() === $c->feed(), 'Running the upgrade twice is harmless');
    $oldPending = $d->verify('',$old[2][1]);
    check($oldPending['slot'] === 2 && $oldPending['starts'] === monthEnd($now)
        && $d->verify('',$old[0][1])['status'] === 'active', 'Old receipts and pending side-price transfers still work');
    unset($c,$d);
    echo "PASS legacy active and in-flight orders survive an idempotent upgrade\n";
} finally {
    unset($a, $b);
    foreach (glob($dir . '/room.sqlite*') as $path) unlink($path);
    rmdir($dir);
}
