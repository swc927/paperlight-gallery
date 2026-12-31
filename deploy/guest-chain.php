<?php
declare(strict_types=1);

namespace PaperlightGuest;

use InvalidArgumentException;
use RuntimeException;
use Throwable;

/** Server reads only. No caller-supplied RPC URL, contract, method or transaction submission. */
final class Chain
{
    private const RPC = 'https://ethereum-rpc.publicnode.com';
    private const BEARS = '0x67d9417c9c3c250f61a83c7e8658dac487b56b09';
    // Fixed integer wei quantities for the centre, flanking and side frames.
    // Keep a prepared order bound to its original frame and exact price.
    public static function frameValue(int $slot): string
    {
        return match ($slot) {
            0 => '0x16345785d8a0000',       // 0.10 ETH
            1, 5 => '0xb1a2bc2ec50000',     // 0.05 ETH
            2, 3, 4 => '0x2386f26fc10000',  // 0.01 ETH
            default => throw new InvalidArgumentException('Choose a valid frame.'),
        };
    }

    public static function selection(string $slot, string $value): int
    {
        if (!preg_match('/^[0-5]$/D', $slot) || self::frameValue((int)$slot) !== $value)
            throw new InvalidArgumentException('Choose a frame and review the current price before continuing.');
        return (int)$slot;
    }

    private const NUMBER = '(?:0|[1-9][0-9]{0,3}|10000)';
    private const LIMIT = 1048576;
    private $customRpc;

    /** For tests: receive [method, params] pairs and return decoded results in request order. */
    public function __construct(?callable $customRpc = null)
    {
        $this->customRpc = $customRpc;
    }

    private static function expect(bool $valid): void
    {
        if (!$valid) throw new RuntimeException('Ethereum data unavailable or inconsistent.');
    }

    private static function send(array $calls): array
    {
        $batch = [];
        foreach ($calls as [$method, $params]) {
            $batch[] = ['jsonrpc' => '2.0', 'id' => count($batch) + 1, 'method' => $method, 'params' => $params];
        }
        $ch = curl_init(self::RPC);
        $raw = '';
        curl_setopt_array($ch, [
            CURLOPT_HTTPHEADER => ['Content-Type: application/json'],
            CURLOPT_POSTFIELDS => json_encode($batch, JSON_THROW_ON_ERROR),
            CURLOPT_CONNECTTIMEOUT => 3, CURLOPT_TIMEOUT => 8,
            CURLOPT_FOLLOWLOCATION => false, CURLOPT_MAXFILESIZE => self::LIMIT,
            CURLOPT_WRITEFUNCTION => static function ($handle, string $chunk) use (&$raw): int {
                if (strlen($raw) + strlen($chunk) > self::LIMIT) return 0;
                $raw .= $chunk;
                return strlen($chunk);
            },
        ]);
        self::expect(curl_exec($ch) === true && curl_getinfo($ch, CURLINFO_HTTP_CODE) === 200);
        $rows = json_decode($raw, true, 32, JSON_THROW_ON_ERROR);
        self::expect(is_array($rows) && count($rows) === count($batch));
        $results = [];
        foreach ($rows as $row) {
            $id = $row['id'] ?? null;
            self::expect(is_int($id) && $id >= 1 && $id <= count($batch) &&
                !array_key_exists($id, $results) && ($row['jsonrpc'] ?? null) === '2.0' &&
                !array_key_exists('error', $row) && array_key_exists('result', $row));
            $results[$id] = $row['result']; // null is valid for a transaction or receipt not yet seen.
        }
        ksort($results);
        return array_values($results);
    }

    private function read(array $calls): array
    {
        array_unshift($calls, ['eth_chainId', []]);
        try {
            $results = $this->customRpc ? ($this->customRpc)($calls) : self::send($calls);
        } catch (Throwable $error) {
            throw new RuntimeException('Ethereum request unavailable.', 0, $error);
        }
        self::expect(is_array($results) && array_keys($results) === array_keys($calls) &&
            array_shift($results) === '0x1');
        return $results;
    }

    private static function hex($value, int $bytes = 0): string
    {
        $body = $bytes ? "[a-f0-9]{" . 2 * $bytes . "}" : '(?:[a-f0-9]{2})*';
        self::expect(is_string($value) && preg_match("/^0x$body$/iD", $value) === 1);
        return strtolower($value);
    }

    private static function quantity($value, int $digits = 14): string
    {
        self::expect(is_string($value) && strlen($value) <= $digits + 2 &&
            preg_match('/^0x(?:0|[1-9a-f][a-f0-9]*)$/iD', $value) === 1);
        return strtolower($value);
    }

    private static function height($header, int $maxAge): int
    {
        $height = hexdec(self::quantity($header['number'] ?? null));
        $age = time() - hexdec(self::quantity($header['timestamp'] ?? null));
        self::expect($height > 0 && $age >= -60 && $age <= $maxAge);
        return $height;
    }

    public function head(): int
    {
        [$latest] = $this->read([['eth_getBlockByNumber', ['latest', false]]]);
        return self::height($latest, 180);
    }

    private static function ownerCall(string $number, string $tag): array
    {
        self::expect(preg_match('/^' . self::NUMBER . '$/D', $number) === 1);
        if (!in_array($tag, ['latest', 'safe', 'finalized'], true)) self::quantity($tag);
        return ['eth_call', [[
            'to' => self::BEARS, 'data' => sprintf('0x6352211e%064x', (int)$number)
        ], $tag]];
    }

    private static function decodeOwner($word): string
    {
        self::expect(is_string($word) && preg_match('/^0x0{24}([0-9a-fA-F]{40})$/D', $word, $parts)
            && $parts[1] !== str_repeat('0', 40));
        return '0x' . strtolower($parts[1]);
    }

    public function owner(string $number, string $tag = 'latest'): string
    {
        [$word] = $this->read([self::ownerCall($number, $tag)]);
        return self::decodeOwner($word);
    }

    public function plainRecipient(string $address): bool
    {
        $address = self::hex($address, 20);
        if ($address === '0x' . str_repeat('0', 40)) return false;
        [$code] = $this->read([['eth_getCode', [$address, 'latest']]]);
        return self::hex($code) === '0x';
    }

    /** Recovery lookup only. Always verify the entire stored order separately before activation. */
    public function reference(string $hash): ?string
    {
        if (!preg_match('/^0x[0-9a-fA-F]{64}$/D', $hash)) {
            throw new InvalidArgumentException('Invalid transaction hash.');
        }
        $hash = strtolower($hash);
        [$tx] = $this->read([['eth_getTransactionByHash', [$hash]]]);
        if ($tx === null) return null;
        self::expect(is_array($tx) && self::hex($tx['hash'] ?? null, 32) === $hash &&
            array_key_exists('blockNumber', $tx));
        if ($tx['blockNumber'] === null) return null;
        self::quantity($tx['blockNumber']);
        $input = $tx['input'] ?? null;
        self::expect(is_string($input));
        if (!preg_match('/^0x(?:[0-9a-fA-F]{2}){51,55}$/D', $input) ||
            !preg_match('/^PhantaBear #' . self::NUMBER . ' VVIP ([0-9a-f]{32})$/D',
                hex2bin(substr($input, 2)), $matches)) {
            throw new InvalidArgumentException('Unrecognized gallery reference.');
        }
        return $matches[1];
    }

    /** The caller supplies an immutable, server-created order and persists one use per hash. */
    public function verify(array $order, string $hash): array
    {
        $hash = self::hex($hash, 32);
        $payer = self::hex($order['payer'] ?? null, 20);
        $recipient = self::hex($order['recipient'] ?? null, 20);
        $ref = self::hex($order['data'] ?? null);
        $after = $order['afterBlock'] ?? null;
        // The old service can still have unconfirmed 0.01 ETH references.
        $legacy = !array_key_exists('slot', $order) && !array_key_exists('value', $order);
        self::expect($legacy || (is_int($order['slot'] ?? null) && $order['slot'] >= 0 && $order['slot'] <= 5 &&
            ($order['value'] ?? null) === self::frameValue($order['slot'])));
        $expected = $legacy ? self::frameValue(2) : $order['value'];
        self::expect(is_int($after) && $after > 0 && strlen($ref) > 2 && strlen($ref) <= 514 &&
            is_string($order['number'] ?? null) && preg_match('/^' . self::NUMBER . '$/D', $order['number']) &&
            $payer !== $recipient &&
            !in_array('0x' . str_repeat('0', 40), [$payer, $recipient], true));

        [$tx, $receipt] = $this->read([
            ['eth_getTransactionByHash', [$hash]], ['eth_getTransactionReceipt', [$hash]],
        ]);
        if ($tx === null && $receipt === null) return ['status' => 'pending'];
        self::expect(is_array($tx) && self::hex($tx['hash'] ?? null, 32) === $hash &&
            array_key_exists('to', $tx) && array_key_exists('blockNumber', $tx));
        if ($tx['to'] === null || self::quantity($tx['chainId'] ?? null) !== '0x1' ||
            self::hex($tx['to'], 20) !== $recipient || self::hex($tx['from'] ?? null, 20) !== $payer ||
            self::quantity($tx['value'] ?? null, 64) !== $expected || self::hex($tx['input'] ?? null) !== $ref) {
            return ['status' => 'invalid'];
        }
        if ($tx['blockNumber'] === null) {
            self::expect($receipt === null);
            return ['status' => 'pending'];
        }

        $tag = self::quantity($tx['blockNumber']);
        $block = hexdec($tag);
        $blockHash = self::hex($tx['blockHash'] ?? null, 32);
        $slot = self::quantity($tx['transactionIndex'] ?? null);
        if ($block <= $after) return ['status' => 'invalid', 'block' => $block];
        if ($receipt === null) return ['status' => 'confirming', 'block' => $block];
        self::expect(is_array($receipt) && self::hex($receipt['transactionHash'] ?? null, 32) === $hash &&
            self::hex($receipt['to'] ?? null, 20) === $recipient &&
            self::hex($receipt['from'] ?? null, 20) === $payer &&
            self::quantity($receipt['blockNumber'] ?? null) === $tag &&
            self::quantity($receipt['transactionIndex'] ?? null) === $slot &&
            self::hex($receipt['blockHash'] ?? null, 32) === $blockHash &&
            in_array($receipt['status'] ?? null, ['0x0', '0x1'], true));

        // Do not grant exhibition access or recommend a second payment on a provisional fork.
        [$final] = $this->read([['eth_getBlockByNumber', ['finalized', false]]]);
        if ($block > self::height($final, 3600)) return ['status' => 'confirming', 'block' => $block];
        [$canonical, $owner] = $this->read([
            ['eth_getBlockByNumber', [$tag, false]], self::ownerCall($order['number'], $tag),
        ]);
        self::expect(self::quantity($canonical['number'] ?? null) === $tag &&
            self::hex($canonical['hash'] ?? null, 32) === $blockHash &&
            self::hex($canonical['transactions'][hexdec($slot)] ?? null, 32) === $hash);
        $status = $receipt['status'] === '0x0' ? 'failed' :
            (self::decodeOwner($owner) === $payer ? 'verified' : 'invalid');
        return ['status' => $status, 'block' => $block];
    }
}
