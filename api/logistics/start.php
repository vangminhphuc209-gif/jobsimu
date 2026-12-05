<?php
declare(strict_types=1);
require_once __DIR__ . '/bootstrap.php';

if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    logistics_error('Method not allowed', 405, 'METHOD_NOT_ALLOWED');
}

$u = logistics_require_user();
logistics_require_csrf();
if (!logistics_tables_ready()) {
    logistics_error('Cơ sở dữ liệu Logistics chưa được khởi tạo.', 503, 'LOGISTICS_TABLES_MISSING');
}

$input = logistics_read_json(4096);
$scenarioVersion = (string)($input['scenario_version'] ?? '');
if ($scenarioVersion !== 'logistics-v1.1') logistics_error('Phiên bản ca làm việc không được hỗ trợ.',409,'VERSION_MISMATCH');
$seed = max(1, (int)($input['seed'] ?? 20261201));

$bytes = random_bytes(16);
$bytes[6] = chr((ord($bytes[6]) & 0x0f) | 0x40);
$bytes[8] = chr((ord($bytes[8]) & 0x3f) | 0x80);
$sessionId = vsprintf('%s%s-%s-%s-%s-%s%s%s', str_split(bin2hex($bytes), 4));

$stmt = db()->prepare('INSERT INTO logistics_sessions (id, user_id, scenario_version, seed, status, last_seq) VALUES (?, ?, ?, ?, "active", 0)');
$stmt->execute([$sessionId, (int)$u['id'], $scenarioVersion, $seed]);

logistics_json([
    'success' => true,
    'session_id' => $sessionId,
    'scenario_version' => $scenarioVersion,
    'seed' => $seed,
], 201);
