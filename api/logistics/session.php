<?php
declare(strict_types=1);
require_once __DIR__ . '/bootstrap.php';

if ($_SERVER['REQUEST_METHOD'] !== 'GET') {
    logistics_error('Method not allowed', 405, 'METHOD_NOT_ALLOWED');
}

$u = logistics_require_user();
if (!logistics_tables_ready()) {
    logistics_error('Cơ sở dữ liệu Logistics chưa được khởi tạo.', 503, 'LOGISTICS_TABLES_MISSING');
}

$stmt = db()->prepare("SELECT id, scenario_version, seed, status, last_seq, started_at, updated_at FROM logistics_sessions WHERE user_id = ? AND status = 'active' ORDER BY updated_at DESC LIMIT 1");
$stmt->execute([(int)$u['id']]);
$active = $stmt->fetch(PDO::FETCH_ASSOC) ?: null;

$histStmt = db()->prepare("SELECT s.id, s.scenario_version, s.status, s.last_seq, s.started_at, s.finished_at, r.source_mode FROM logistics_sessions s LEFT JOIN logistics_reports r ON r.session_id = s.id WHERE s.user_id = ? ORDER BY s.started_at DESC LIMIT 10");
$histStmt->execute([(int)$u['id']]);
$history = $histStmt->fetchAll(PDO::FETCH_ASSOC);

logistics_json([
    'success' => true,
    'csrf_token' => csrf_token(),
    'user_id' => (int)$u['id'],
    'active_session' => $active,
    'history' => $history,
]);
