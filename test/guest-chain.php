<?php
declare(strict_types=1);

// Local fixtures only. No external call or actual transaction.
use PaperlightGuest\Chain;

require_once dirname(__DIR__) . '/deploy/guest-chain.php';

function expectGuestChain(bool $condition, string $label): void
{
    if (!$condition) throw new LogicException("Failed: $label");
}

function fixture(): array
{
    $payer = '0x' . str_repeat('ab', 20);
    $recipient = '0x' . str_repeat('cd', 20);
    $hash = '0x' . str_repeat('19', 32);
    $blockHash = '0x' . str_repeat('42', 32);
    $id = str_repeat('ab', 16);
    $data = '0x' . bin2hex('PhantaBear #258 VVIP ' . $id);
    $when = '0x' . dechex(time() - 800);
    $common = ['from' => $payer, 'to' => $recipient, 'blockNumber' => '0x64',
        'blockHash' => $blockHash, 'transactionIndex' => '0x1'];
    return [
        'order' => compact('id', 'payer', 'recipient', 'data') + ['number' => '258', 'afterBlock' => 99],
        'hash' => $hash,
        'tx' => $common + ['hash' => $hash, 'input' => $data, 'value' => '0x' . dechex(10 ** 16), 'chainId' => '0x1'],
        'receipt' => $common + ['transactionHash' => $hash, 'status' => '0x1'],
        'finalized' => ['hash' => $blockHash, 'number' => '0x64', 'timestamp' => $when],
        'latest' => ['hash' => '0x'.str_repeat('23',32), 'number' => '0xa9', 'timestamp' => '0x' . dechex(time() - 8)],
        '0x64' => ['hash' => $blockHash, 'number' => '0x64', 'timestamp' => $when,
            'transactions' => ['0x' . str_repeat('33', 32), $hash]],
        'word' => '0x' . str_repeat('0', 24) . strtoupper(substr($payer, 2)),
        'code' => '0x', 'finalCode' => '0x', 'chain' => '0x1',
    ];
}

function testChain(array $f): Chain
{
    return new Chain(static function (array $calls) use ($f): array {
        expectGuestChain($calls[0] === ['eth_chainId', []], 'chain checked on each batch');
        $replies = [];
        foreach ($calls as [$method, $params]) {
            switch ($method) {
                case 'eth_chainId': $reply = $f['chain']; break;
                case 'eth_getCode':
                    expectGuestChain($params[0] === $f['order']['recipient'], 'code address');
                    $reply = match ($params[1]) {
                        'latest' => $f['code'], 'finalized' => $f['finalCode'],
                    };
                    break;
                case 'eth_getBlockByNumber':
                    expectGuestChain($params[1] === false && isset($f[$params[0]]), 'block tag');
                    $reply = $f[$params[0]];
                    break;
                case 'eth_getTransactionByHash':
                case 'eth_getTransactionReceipt':
                    expectGuestChain($params === [$f['hash']], 'hash query');
                    $reply = $method === 'eth_getTransactionReceipt' ? $f['receipt'] : $f['tx'];
                    break;
                case 'eth_call':
                    $source = file_get_contents(dirname(__DIR__) . '/src/opensea.js');
                    expectGuestChain(str_contains($source, '/ethereum/' . $params[0]['to'] . '/'), 'gallery contract');
                    expectGuestChain($params[0]['data'] === '0x6352211e' . str_repeat('0', 61) . '102', 'ownerOf ABI');
                    expectGuestChain($params[1] === ($f['ownerTag'] ?? '0x64'), 'ownership pinned at payment block');
                    $reply = $f['word'];
                    break;
                default: throw new LogicException('Unexpected RPC');
            }
            $replies[] = $reply;
        }
        return $replies;
    });
}

$checks = 0;
function outcome(string $label, array $changes, string $expected, ?int $height = null, bool $observed = false): void
{
    global $checks;
    $f = array_replace_recursive(fixture(), $changes);
    try {
        $result = testChain($f)->verify($f['order'], $f['hash']);
        expectGuestChain($result['status'] === $expected && ($result['block'] ?? null) === $height, $label);
        expectGuestChain(($result['observed'] ?? false) === $observed, "$label observed transfer");
    } catch (RuntimeException $error) {
        expectGuestChain($expected === 'unavailable' && !$error->getPrevious(), $label);
    }
    ++$checks;
}

foreach ([10,5,1,1,1,5] as $slot=>$factor) {
    $value = '0x'.dechex($factor*10**16);
    expectGuestChain(Chain::selection((string)$slot,$value) === $slot, 'exact selection');
    $price = ['order'=>compact('slot','value')];
    outcome("frame $slot exact", $price + ['tx'=>['value'=>$value]], 'verified', 100);
    foreach ([-1,1] as $delta) {
        outcome("frame $slot incorrect amount", $price + ['tx'=>['value'=>'0x'.dechex($factor*10**16+$delta)]], 'invalid');
    }
}
foreach (['', '01', '6', '-1', '2 ', "0\n", '0', '5'] as $slot) {
    try {
        Chain::selection($slot,Chain::frameValue(2));
        throw new LogicException('A missing or mismatched frame must fail before checkout');
    } catch (InvalidArgumentException $expected) {}
}
outcome('stored price and frame disagree', ['order'=>['slot'=>0,'value'=>Chain::frameValue(2)]], 'unavailable');
outcome('stored price missing', ['order'=>['slot'=>2]], 'unavailable');
outcome('malformed slot', ['order'=>['slot'=>'2','value'=>Chain::frameValue(2)]], 'unavailable');
outcome('matching finalized payment', [], 'verified', 100);
outcome('unseen', ['tx' => null, 'receipt' => null], 'pending');
outcome('mempool', ['tx' => ['blockNumber' => null, 'blockHash' => null, 'transactionIndex' => null],
    'receipt' => null], 'pending', null, true);
outcome('mempool yet included', ['tx'=>['blockNumber'=>null], 'receipt'=>null], 'unavailable');
outcome('mempool with receipt', ['tx'=>['blockNumber'=>null, 'blockHash'=>null,'transactionIndex'=>null]], 'unavailable');
foreach (['from' => '0x' . str_repeat('11', 20), 'to' => '0x' . str_repeat('22', 20),
    'value' => '0x1', 'input' => '0x1234', 'chainId' => '0x5'] as $field => $bad) {
    outcome("mempool mismatch $field", ['tx' => ['blockNumber' => null, $field => $bad],
        'receipt' => null], 'invalid');
}
outcome('indexing', ['receipt' => null], 'confirming', 100);
outcome('not yet final', ['finalized' => ['number' => '0x63']], 'confirming', 100);
outcome('reverted', ['receipt' => ['status' => '0x0']], 'failed', 100);
outcome('provisional reversion', ['receipt' => ['status' => '0x0'], 'finalized' => ['number' => '0x63']], 'confirming', 100);
outcome('old payment', ['order' => ['afterBlock' => 100]], 'invalid', 100);
outcome('not held when paid', ['word' => '0x' . str_repeat('0', 24) . str_repeat('10', 20)], 'invalid', 100);
foreach (['from' => '0x' . str_repeat('11', 20), 'to' => '0x' . str_repeat('22', 20),
    'value' => '0x' . dechex(10 ** 16 - 1), 'input' => '0x1234', 'chainId' => '0x5'] as $field => $bad) {
    outcome("incorrect $field", ['tx' => [$field => $bad]], 'invalid');
}
outcome('overpayment', ['tx' => ['value' => '0x' . dechex(10 ** 16 + 1)]], 'invalid');
outcome('contract creation', ['tx' => ['to' => null]], 'invalid');
outcome('wrong RPC chain', ['chain' => '0xa'], 'unavailable');
outcome('stale finality', ['finalized' => ['timestamp' => '0x1']], 'unavailable');
outcome('zero hash', ['hash'=>'0x'.str_repeat('0',64)], 'unavailable');
outcome('unbound order', ['order' => ['data' => '0x']], 'unavailable');
outcome('wrong reference id', ['order' => ['id'=>str_repeat('c',32)]], 'unavailable');
outcome('wrong reference number', ['order' => ['number'=>'259']], 'unavailable');
outcome('missing reference id', ['order' => ['id'=>null]], 'unavailable');
outcome('self transfer', ['order' => ['recipient' => fixture()['order']['payer']]], 'unavailable');
outcome('bad order number', ['order' => ['number' => '1.0']], 'unavailable');
outcome('bad hash', ['hash' => '0xabc'], 'unavailable');
outcome('malformed value', ['tx' => ['value' => 10 ** 16]], 'unavailable');
outcome('null tx despite receipt', ['tx' => null], 'unavailable');
outcome('malformed owner', ['word' => '0x' . str_repeat('0', 64)], 'unavailable');
$badHash = '0x' . str_repeat('99', 32);
$later = ['hash'=>$badHash,'number'=>'0x65','parentHash'=>fixture()['0x64']['hash'],
    'timestamp'=>'0x'.dechex(time()-700)];
outcome('finality one block later', ['finalized'=>$later], 'verified', 100);
outcome('later settlement', ['finalized'=>['number'=>'0x70']+$later], 'verified', 100);
outcome('different finalized fork', ['finalized'=>['hash'=>$badHash]], 'unavailable');
outcome('different finalized timestamp', ['finalized'=>['timestamp'=>$later['timestamp']]], 'unavailable');
outcome('reverted but fork unresolved', ['receipt'=>['status'=>'0x0'],
    'finalized'=>['parentHash'=>$badHash]+$later], 'unavailable');
outcome('final header before payment', ['finalized'=>['timestamp'=>'0x'.dechex(time()-1000)]+$later], 'unavailable');
outcome('same hash reported at two heights', ['finalized'=>['hash'=>fixture()['0x64']['hash']]+$later], 'unavailable');
outcome('missing canonical timestamp', ['0x64'=>['timestamp'=>null]], 'unavailable');
outcome('malformed transaction list', ['0x64'=>['transactions'=>['extra'=>$badHash]]], 'unavailable');
outcome('wrong tx', ['tx' => ['hash' => $badHash]], 'unavailable');
outcome('orphaned block', ['0x64' => ['hash' => $badHash]], 'unavailable');
outcome('wrong slot', ['0x64' => ['transactions' => [null, $badHash]]], 'unavailable');
foreach (['transactionHash' => $badHash, 'blockHash' => $badHash, 'transactionIndex' => '0x2', 'blockNumber' => '0x65',
    'from' => '0x' . str_repeat('12', 20), 'to' => '0x' . str_repeat('13', 20), 'status' => '0x2'] as $field => $bad) {
    outcome("inconsistent receipt $field", ['receipt' => [$field => $bad]], 'unavailable');
}
$f = fixture();
$c = testChain(['ownerTag' => 'latest'] + $f);
expectGuestChain($c->head() === 169, 'latest block');
expectGuestChain($c->owner('258') === $f['order']['payer'], 'owner normalized');
expectGuestChain(testChain(['ownerTag'=>'finalized']+$f)->owner('258','finalized') === $f['order']['payer'],
    'owner at a fresh finalized head');
foreach (['latest','finalized'] as $tag) {
    $stale = array_replace_recursive($f, ['ownerTag'=>$tag, $tag=>['timestamp'=>'0x1']]);
    try {
        testChain($stale)->owner('258',$tag);
        throw new LogicException('Stale ownership must hold checkout');
    } catch (RuntimeException $expected) {
        expectGuestChain(!$expected->getPrevious(), 'header age checked for ownership');
    }
}
expectGuestChain($c->plainRecipient($f['order']['recipient']), 'plain recipient');
expectGuestChain(!testChain(['code' => '0xef0100'] + $f)->plainRecipient($f['order']['recipient']), 'delegated account');
expectGuestChain(!testChain(['finalCode'=>'0xef0100']+$f)->plainRecipient($f['order']['recipient']), 'delegation removal not final');
expectGuestChain(!$c->plainRecipient('0x' . str_repeat('0', 40)), 'zero recipient');
$id = str_repeat('ab', 16);
expectGuestChain($c->reference($f['hash']) === $id, 'restore mined order reference');
expectGuestChain(testChain(['tx' => null] + $f)->reference($f['hash']) === null, 'unknown reference');
$unmined = array_replace_recursive($f, ['tx' => ['blockNumber' => null]]);
expectGuestChain(testChain($unmined)->reference($f['hash']) === null, 'pending reference');
foreach (['0', '1', '10000'] as $number) {
    $input = '0x' . bin2hex("PhantaBear #$number VVIP $id");
    $case = array_replace_recursive($f, ['tx' => ['input' => $input]]);
    expectGuestChain(testChain($case)->reference($f['hash']) === $id, "reference for #$number");
}
foreach (["PhantaBear #258 VVIP $id\n", "PhantaBear #0258 VVIP $id", "PhantaBear #10001 VVIP $id",
    "PhantaBear #258 VIP $id", "PhantaBear #258 VVIP " . strtoupper($id), "PhantaBear #258 VVIP " . substr($id, 1),
    "PhantaBear #2a VVIP $id", "PhantaBear #258 VVIP $id!", ''] as $bad) {
    $case = array_replace_recursive($f, ['tx' => ['input' => '0x' . bin2hex($bad)]]);
    try {
        testChain($case)->reference($f['hash']);
        throw new LogicException('Malformed references must be rejected');
    } catch (InvalidArgumentException $expected) {}
}
try {
    $c->reference('0x1234');
    throw new LogicException('Malformed recovery hash must be rejected');
} catch (InvalidArgumentException $expected) {}
try {
    $case = array_replace_recursive($f, ['tx' => ['hash' => $badHash]]);
    testChain($case)->reference($f['hash']);
    throw new LogicException('Recovery must match transaction hash');
} catch (RuntimeException $expected) {}
foreach ([static fn() => [], static fn() => throw new Exception('offline')] as $bad) {
    try {
        (new Chain($bad))->head();
        throw new LogicException('RPC failures must be retryable');
    } catch (RuntimeException $expected) {}
}
echo "PASS $checks simulated payment cases, reference recovery, head, ownership, recipient and provider checks.\n";
