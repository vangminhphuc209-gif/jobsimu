<?php
declare(strict_types=1);
// CLI only. Read settings without running migrations or changing runtime state.
if (PHP_SAPI !== 'cli') { http_response_code(404); exit; }
$root = dirname(__DIR__);
if (is_readable($root . '/.env')) {
    foreach (file($root . '/.env', FILE_IGNORE_NEW_LINES | FILE_SKIP_EMPTY_LINES) ?: [] as $line) {
        $line = trim($line);
        if ($line === '' || $line[0] === '#' || strpos($line, '=') === false) continue;
        [$key, $value] = explode('=', $line, 2);
        $key = trim($key);
        if (getenv($key) !== false && trim((string)getenv($key)) !== '') continue;
        if (!empty($_ENV[$key]) || !empty($_SERVER[$key])) continue;
        $value = trim($value, " \t\n\r\0\x0B\"'");
        if (function_exists('putenv')) putenv($key . '=' . $value);
        $_ENV[$key] = $value;
        $_SERVER[$key] = $value;
    }
}
$configPath = $root . '/config.php';
if (!is_file($configPath)) {
    fwrite(STDERR, "Missing config.php; cannot inspect the deployed configuration.\n");
    exit(2);
}
$config = require $configPath;
$settings = [];
$dbStatus = 'unavailable';
try {
    $db = $config['db'];
    $dsn = ($db['driver'] ?? 'mysql') === 'sqlite'
        ? 'sqlite:' . $db['path']
        : sprintf('mysql:host=%s;port=%d;dbname=%s;charset=%s', $db['host'], $db['port'], $db['name'], $db['charset']);
    $connection = new PDO($dsn, $db['user'] ?? null, $db['pass'] ?? null, [PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION, PDO::ATTR_TIMEOUT => 3]);
    $stmt = $connection->prepare('SELECT setting_key, setting_value FROM settings WHERE setting_key IN (?, ?, ?, ?, ?)');
    $stmt->execute(['groq_api_key', 'groq_model', 'cloudflare_api_token', 'cloudflare_account_id', 'cloudflare_model']);
    $settings = $stmt->fetchAll(PDO::FETCH_KEY_PAIR);
    $dbStatus = 'connected';
} catch (Throwable $e) {
    // Never print connection strings, credentials or raw database exceptions.
}
function setting(string $key, string $default = ''): string {
    global $settings;
    return (string)($settings[$key] ?? $default);
}
require $root . '/app/chat-providers.php';
$report = [
    'php_version' => PHP_VERSION,
    'curl_available' => function_exists('curl_init'),
    'mbstring_available' => function_exists('mb_substr'),
    'database' => $dbStatus,
    'configuration_complete' => $dbStatus === 'connected',
    'live_probe' => in_array('--live', $argv, true),
    'providers' => [],
];
foreach (chat_provider_get_raw_config() as $name => $provider) {
    $report['providers'][$name] = [
        'configured' => $provider['configured'],
        'source' => $provider['source'],
        'model' => $provider['model'],
        'missing' => $provider['missing'],
        'in_cooldown' => chat_provider_is_in_cooldown($name),
    ];
}
if ($report['live_probe']) {
    foreach (chat_provider_config() as $provider) {
        $response = chat_provider_transport($provider, chat_provider_payload($provider, [['role' => 'user', 'content' => 'Reply OK.']]));
        $ok = chat_provider_has_answer($response);
        $status = (int)($response['status'] ?? 0);
        $errno = (int)($response['curl_errno'] ?? 0);
        $reason = $ok ? '' : chat_provider_failure_reason($status, $errno);
        $report['providers'][$provider['name']]['probe'] = [
            'ok' => $ok, 'http_status' => $status, 'curl_errno' => $errno,
            'reason' => $reason, 'message' => $ok ? 'Có phản hồi' : chat_provider_failure_label($reason),
        ];
    }
}
echo json_encode($report, JSON_PRETTY_PRINT | JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES), PHP_EOL;
$ok = false;
foreach ($report['providers'] as $provider) {
    if ($report['live_probe'] ? !empty($provider['probe']['ok']) : $provider['configured']) $ok = true;
}
exit($ok ? 0 : 1);
