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
    public array $payments = [];
    public int $calls = 0;

    public function head(): int { return 500; }
    public function owner(string $number): string { return $this->owner; }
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
        foreach (['id', 'number', 'payer', 'recipient', 'data'] as $key) {
            if ($row[$key] !== $tx[$key]) return ['status' => 'invalid'];
        }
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
    rejects('Invalid token', fn() => $a->prepare('0258', $owner, $jpeg));
    rejects('Wrong owner', fn() => $a->prepare('258', $buyer, $jpeg));
    $chain->owner = $recipient;
    rejects('Self payment', fn() => $a->prepare('258', $recipient, $jpeg));
    $chain->owner = $owner;
    $chain->plain = false;
    rejects('Recipient with code', fn() => $a->prepare('258', $owner, $jpeg), RuntimeException::class);
    $chain->plain = true;
    $digest = hash('sha256','synthetic original');
    check(GuestArt::supplied(['258'=>$digest],$a,'258',$digest), 'Trusted archive match');
    check(!GuestArt::supplied(['259'=>$digest],$a,'258',$digest), 'Wrong token');
    check(!GuestArt::supplied(['258'=>$digest],$a,'258',hash('sha256','other')), 'Changed source');
    rejects('Cannot reuse an unapproved hash', fn()=>GuestArt::reuse([],$a,'258',$digest));
    $order = $a->prepare('258', $owner, $jpeg, $digest);
    check(!GuestArt::supplied([],$a,'258',$digest), 'No reuse before finality');
    rejects('Cannot silently replace prepared artwork', fn()=>$b->prepare('258',$owner,'invalid',hash('sha256','other')));
    $id = $order['id'];
    check($order['chainId'] === '0x1' && $order['value'] === '0x' . dechex(10 ** 16)
        && $order['recipient'] === $recipient && $order['payer'] === $owner
        && $order['data'] === '0x' . bin2hex("PhantaBear #258 VVIP $id"), 'Mainnet order terms');
    check($b->prepare('258', $owner, $jpeg) === $order, 'Second tab reuses the same order');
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
    check($receipt === ['status'=>'active', 'number'=>'258', 'starts'=>$now, 'expires'=>$end], 'Full month at activation');
    check($a->feed()['entries'] === [['id'=>$id, 'number'=>'258', 'starts'=>$now, 'expires'=>$end]]
        && $b->image($id) === $jpeg, 'Public feed and binary print, no wallet data');
    check($b->verify($id, $first) === $receipt && $b->verify('', $first) === $receipt, 'Idempotent recovery');
    check($b->verify($id, $foreign)['status'] === 'invalid', 'Paid order rejects different hash');
    rejects('Stale tab after payment', fn() => $b->preflight($id));
    rejects('Duplicate active bear', fn() => $b->prepare('258', $owner, $jpeg));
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
    $next = $a->prepare('258', $owner, $jpeg);
    check($next['id'] !== $id && $a->verify($next['id'], $first)['status'] === 'invalid', 'No replay on renewal');
    $chain->owner = $buyer;
    $newOwner = $b->prepare('258', $buyer, $jpeg);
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
    $right = $a->prepare('101', $buyer, $jpeg);
    $wrong = $b->prepare('102', $buyer, $jpeg);
    $key = $right['id'];
    $prompt = $a->reserve($key);
    check($prompt === $right + ['nonce'=>$prompt['nonce']] && preg_match('/^[a-f0-9]{32}$/D', $prompt['nonce']),
        'Payment prompt adds only a cancellation nonce');
    rejects('Two tabs cannot prompt for one order', fn() => $b->reserve($key));
    $other = $b->reserve($wrong['id']);
    $b->cancel($key, $other['nonce']);
    rejects('Another order cannot cancel a prompt', fn() => $b->reserve($key));
    $b->cancel($wrong['id'], $other['nonce']);
    $a->cancel($key, $prompt['nonce']);
    $replacement = $b->reserve($key);
    check($replacement['nonce'] !== $prompt['nonce'], 'Cancellation rotates the nonce');
    $a->cancel($key, $prompt['nonce']);
    $now += 899;
    rejects('A stale cancellation cannot release a new prompt', fn() => $a->reserve($key));
    ++$now;
    $renewed = $a->reserve($key);
    check($renewed['nonce'] !== $replacement['nonce'], 'Abandoned prompt expires after 15 minutes');
    echo "PASS two-tab prompt lock, cancellation, nonce isolation and timeout\n";

    // A stale tab sends the same hash to the wrong order before the RPC can see it.
    $hash = '0x' . hash('sha256', 'unindexed payment');
    check($b->verify($wrong['id'], $hash)['status'] === 'pending', 'Unseen hash on wrong order');
    check($a->verify($key, $hash)['status'] === 'pending', 'Unseen hash on correct order');
    $a->cancel($key, $renewed['nonce']);
    rejects('Pending order stays protected after prompt closes', fn() => $b->reserve($key));
    $chain->payments[$hash] = $right + ['status'=>'verified'];
    $now += 60;
    $calls = $chain->calls;
    $a->maintain(2);
    check($chain->calls === $calls + 2 && array_column($b->feed()['entries'], 'id') === [$key],
        'Both jobs run independently and only the matching order activates');
    check($b->preflight($wrong['id']) === $wrong && $b->image($wrong['id']) === '',
        'Mismatched job clears without granting display or blocking the unpaid order');
    echo "PASS shared pending hash isolation and automatic settlement\n";
} finally {
    unset($a, $b);
    foreach (glob($dir . '/room.sqlite*') as $path) unlink($path);
    rmdir($dir);
}
