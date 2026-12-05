<?php
declare(strict_types=1);
require_once __DIR__ . '/logistics/bootstrap.php';
$u = logistics_require_user();
if ($_SERVER['REQUEST_METHOD'] !== 'POST') logistics_error('Method not allowed',405);
logistics_require_csrf();
$input = logistics_read_json(4096);
$status = $input['status'] ?? '';
$seenKey = $input['seen'] ?? null;
if (!in_array($status, ['active','paused'], true) || ($seenKey !== null && !in_array($seenKey,['knowledge','report','lookup','compare','plan'],true))) logistics_error('Dữ liệu hướng dẫn không hợp lệ.');
$pdo = db();
try {
    $pdo->beginTransaction();
    $q = $pdo->prepare("INSERT IGNORE INTO journey_tour_progress (user_id,version,seen_json) VALUES (?,'tour-v1','{}')");
    $q->execute([(int)$u['id']]);
    $q = $pdo->prepare("SELECT * FROM journey_tour_progress WHERE user_id=? AND version='tour-v1' FOR UPDATE");
    $q->execute([(int)$u['id']]); $row = $q->fetch();
    if ((int)($input['revision'] ?? -1) !== (int)$row['revision']) {
        $pdo->rollBack(); logistics_json(['success'=>false,'revision'=>(int)$row['revision'],'status'=>$row['status'],'seen'=>json_decode($row['seen_json'],true)],409);
    }
    $seen = json_decode($row['seen_json'],true) ?: [];
    if ($seenKey !== null) $seen[$seenKey] = true;
    $q = $pdo->prepare("UPDATE journey_tour_progress SET status=?,seen_json=?,revision=revision+1 WHERE user_id=? AND version='tour-v1'");
    $q->execute([$status,json_encode($seen),(int)$u['id']]); $pdo->commit();
    logistics_json(['success'=>true,'revision'=>(int)$row['revision']+1,'status'=>$status,'seen'=>$seen]);
} catch (Throwable $e) {
    if ($pdo->inTransaction()) $pdo->rollBack();
    logistics_error('Chưa lưu được hướng dẫn. Kết quả học tập vẫn được giữ nguyên.',503,'TOUR_UNAVAILABLE');
}
