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
$events = $input['events'] ?? [];

if ($sessionId === '' || !is_array($events) || count($events) === 0 || count($events) > 50) {
    logistics_error('Thiếu session_id hoặc danh sách events không hợp lệ.', 400, 'INVALID_EVENTS');
}

$pdo = db();
$stmt = $pdo->prepare('SELECT id, user_id, status, last_seq FROM logistics_sessions WHERE id = ? LIMIT 1');
$stmt->execute([$sessionId]);
$session = $stmt->fetch(PDO::FETCH_ASSOC);

if (!$session) {
    logistics_error('Phiên trải nghiệm không tồn tại.', 404, 'SESSION_NOT_FOUND');
}
if ((int)$session['user_id'] !== (int)$u['id']) {
    logistics_error('Không có quyền truy cập phiên của người dùng khác.', 403, 'FORBIDDEN');
}
if ($session['status'] !== 'active') {
    logistics_error('Phiên trải nghiệm đã kết thúc.', 409, 'SESSION_CLOSED');
}

$lastSeq = (int)$session['last_seq'];
$accepted = 0;

$pdo->beginTransaction();
try {
    $ins = $pdo->prepare('INSERT IGNORE INTO logistics_events (session_id, seq, event_id, event_type, payload_json) VALUES (?, ?, ?, ?, ?)');
    foreach ($events as $ev) {
        if (!is_array($ev)) continue;
        $seq = (int)($ev['seq'] ?? 0);
        $eventId = substr((string)($ev['event_id'] ?? ''), 0, 120);
        $eventType = substr((string)($ev['event_type'] ?? ''), 0, 64);
        if ($seq <= 0 || $eventId === '' || $eventType === '') continue;

        $payloadJson = json_encode($ev['payload'] ?? new stdClass(), JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
        $ins->execute([$sessionId, $seq, $eventId, $eventType, $payloadJson]);
        if ($ins->rowCount() > 0) {
            $accepted++;
        }
        if ($seq > $lastSeq) {
            $lastSeq = $seq;
        }
    }
    $upd = $pdo->prepare('UPDATE logistics_sessions SET last_seq = ? WHERE id = ?');
    $upd->execute([$lastSeq, $sessionId]);
    $pdo->commit();
} catch (Throwable $e) {
    $pdo->rollBack();
    logistics_error('Không thể ghi nhận sự kiện.', 500, 'DB_ERROR');
}

logistics_json([
    'success' => true,
    'accepted' => $accepted,
    'last_seq' => $lastSeq,
]);
