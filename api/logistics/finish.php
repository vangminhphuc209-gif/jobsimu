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

$input = logistics_read_json(65536);
$sessionId = (string)($input['session_id'] ?? '');
if ($sessionId === '') {
    logistics_error('Thiếu session_id.', 400, 'MISSING_SESSION_ID');
}

$pdo = db();
$stmt = $pdo->prepare('SELECT id, user_id, status, last_seq FROM logistics_sessions WHERE id = ? LIMIT 1');
$stmt->execute([$sessionId]);
$session = $stmt->fetch(PDO::FETCH_ASSOC);

if (!$session) {
    logistics_error('Phiên trải nghiệm không tồn tại.', 404, 'SESSION_NOT_FOUND');
}
if ((int)$session['user_id'] !== (int)$u['id']) {
    logistics_error('Không có quyền kết thúc phiên của người dùng khác.', 403, 'FORBIDDEN');
}

$cntStmt = $pdo->prepare('SELECT COUNT(*) FROM logistics_events WHERE session_id = ?');
$cntStmt->execute([$sessionId]);
$serverEventCount = (int)$cntStmt->fetchColumn();

$summary = $input['client_summary'] ?? [];
$preSurvey = $input['pre_survey'] ?? null;
$postSurvey = $input['post_survey'] ?? null;
$reflection = $input['reflection'] ?? null;

$pdo->beginTransaction();
try {
    $rep = $pdo->prepare('REPLACE INTO logistics_reports (session_id, report_version, source_mode, summary_json, pre_survey_json, post_survey_json, reflection_json) VALUES (?, ?, ?, ?, ?, ?, ?)');
    $rep->execute([
        $sessionId,
        'logistics-report-v1',
        'client-reported',
        json_encode([
            'server_event_count' => $serverEventCount,
            'server_last_seq' => (int)$session['last_seq'],
            'client_summary' => $summary,
        ], JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES),
        $preSurvey ? json_encode($preSurvey, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES) : null,
        $postSurvey ? json_encode($postSurvey, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES) : null,
        $reflection ? json_encode($reflection, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES) : null,
    ]);

    $upd = $pdo->prepare("UPDATE logistics_sessions SET status = 'completed', finished_at = NOW() WHERE id = ?");
    $upd->execute([$sessionId]);
    $pdo->commit();
} catch (Throwable $e) {
    $pdo->rollBack();
    logistics_error('Không thể lưu báo cáo hoàn thành.', 500, 'DB_ERROR');
}

logistics_json([
    'success' => true,
    'session_id' => $sessionId,
    'source_mode' => 'client-reported',
    'server_event_count' => $serverEventCount,
]);
