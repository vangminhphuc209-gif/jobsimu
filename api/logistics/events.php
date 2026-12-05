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
require_once dirname(__DIR__,2).'/app/logistics-validator.php';
try {
    $pdo->beginTransaction();
    $q=$pdo->prepare('SELECT * FROM logistics_sessions WHERE id=? FOR UPDATE');$q->execute([$sessionId]);$session=$q->fetch();
    if(!$session || (int)$session['user_id']!==(int)$u['id']) { $pdo->rollBack(); logistics_error('Không có quyền truy cập phiên.',403,'FORBIDDEN'); }
    if($session['scenario_version']!=='logistics-v1.1') { $pdo->rollBack(); logistics_error('Phiên cũ chỉ hỗ trợ báo cáo cục bộ.',409,'VERSION_MISMATCH'); }
    $q=$pdo->prepare('SELECT seq,event_id,event_type,payload_json FROM logistics_events WHERE session_id=? ORDER BY seq');$q->execute([$sessionId]);$history=$q->fetchAll();
    $state=logistics_replay_events($history);$existing=[];$ids=[];
    foreach($history as $ev){$existing[(int)$ev['seq']]=$ev;$ids[$ev['event_id']]=true;}
    $lastSeq=(int)$session['last_seq'];$accepted=0;
    foreach($events as $ev) {
        logistics_check(is_array($ev)&&is_int($ev['seq']??null)&&$ev['seq']>0&&$ev['seq']<=1000000&&is_string($ev['event_id']??null)&&strlen($ev['event_id'])<=120&&strlen($ev['event_id'])>0&&is_string($ev['event_type']??null)&&is_array($ev['payload']??null),'Invalid event');
        $seq=$ev['seq'];$payload=json_encode($ev['payload'],JSON_UNESCAPED_UNICODE|JSON_UNESCAPED_SLASHES);
        if(isset($existing[$seq])) {
            $old=$existing[$seq];logistics_check($old['event_id']===$ev['event_id']&&$old['event_type']===$ev['event_type']&&json_decode($old['payload_json'],true)===$ev['payload'],'Conflicting retry');continue;
        }
        logistics_check($session['status']==='active'&&$seq>$lastSeq&&!isset($ids[$ev['event_id']]),'Out-of-order or closed session');
        logistics_check(count($existing)<4000,'Event limit exceeded');
        $state=logistics_replay_action($state,$ev['event_type'],$ev['payload'],$seq);
        $q=$pdo->prepare('INSERT INTO logistics_events(session_id,seq,event_id,event_type,payload_json) VALUES(?,?,?,?,?)');$q->execute([$sessionId,$seq,$ev['event_id'],$ev['event_type'],$payload]);
        $existing[$seq]=['event_id'=>$ev['event_id'],'event_type'=>$ev['event_type'],'payload_json'=>$payload];$ids[$ev['event_id']]=true;$lastSeq=$seq;$accepted++;
    }
    $pdo->prepare('UPDATE logistics_sessions SET last_seq=? WHERE id=?')->execute([$lastSeq,$sessionId]);$pdo->commit();
    logistics_json(['success'=>true,'accepted'=>$accepted,'last_seq'=>$lastSeq]);
} catch(DomainException $e) {
    if($pdo->inTransaction())$pdo->rollBack();logistics_error($e->getMessage(),409,'INVALID_TRANSITION');
} catch(Throwable $e) {
    if($pdo->inTransaction())$pdo->rollBack();logistics_error('Không thể ghi nhận sự kiện.',500,'DB_ERROR');
}
