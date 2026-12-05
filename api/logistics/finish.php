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

$pdo=db();
require_once dirname(__DIR__,2).'/app/logistics-validator.php';
try {
    $pdo->beginTransaction();
    $q=$pdo->prepare('SELECT * FROM logistics_sessions WHERE id=? FOR UPDATE');$q->execute([$sessionId]);$session=$q->fetch();
    if(!$session||(int)$session['user_id']!==(int)$u['id']){$pdo->rollBack();logistics_error('Không có quyền truy cập phiên.',403,'FORBIDDEN');}
    $q=$pdo->prepare('SELECT summary_json,source_mode FROM logistics_reports WHERE session_id=?');$q->execute([$sessionId]);$old=$q->fetch();
    if($session['status']==='completed'&&$old){$pdo->commit();logistics_json(['success'=>true,'session_id'=>$sessionId,'source_mode'=>$old['source_mode'],'report'=>json_decode($old['summary_json'],true)]);}
    logistics_check($session['status']==='active'&&$session['scenario_version']==='logistics-v1.1','Unsupported or closed session');
    logistics_check((int)($input['last_seq']??-1)===(int)$session['last_seq'],'Events not fully synchronized');
    $q=$pdo->prepare('SELECT seq,event_type,payload_json FROM logistics_events WHERE session_id=? ORDER BY seq');$q->execute([$sessionId]);
    $state=logistics_replay_events($q->fetchAll());$report=logistics_verified_report($state);
    $q=$pdo->prepare('INSERT INTO logistics_reports(session_id,report_version,source_mode,summary_json,pre_survey_json,post_survey_json,reflection_json) VALUES(?,?,?,?,?,?,?)');
    $q->execute([$sessionId,'logistics-report-v3','server-validated',json_encode($report),json_encode($state['pre']),json_encode($state['post']),json_encode($state['reflection'])]);
    $pdo->prepare("UPDATE logistics_sessions SET status='completed',finished_at=NOW() WHERE id=?")->execute([$sessionId]);$pdo->commit();
    logistics_json(['success'=>true,'session_id'=>$sessionId,'source_mode'=>'server-validated','report'=>$report]);
} catch(DomainException $e) {if($pdo->inTransaction())$pdo->rollBack();logistics_error($e->getMessage(),409,'INCOMPLETE_SESSION');}
catch(Throwable $e) {if($pdo->inTransaction())$pdo->rollBack();logistics_error('Không thể lưu báo cáo hoàn thành.',500,'DB_ERROR');}
