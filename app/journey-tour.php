<?php
declare(strict_types=1);

/** Guidance never writes assessment, simulation or access-control state. */
function journey_tour_next(array $progress, array $seen, bool $simulated, bool $planned): array
{
    if (empty($seen['knowledge']) && empty($progress['completed_count']) && empty($progress['latest_holland'])) return ['knowledge', 'knowledge-hub', 'Khám phá trước khi lựa chọn', 'Đọc thông tin nghề và tuyển sinh, sau đó bắt đầu tìm hiểu bản thân.'];
    $next = $progress['next_step'] ?? null;
    if ($next) {
        $route = $next['route'];
        // A saved Holland questionnaire still needs its existing constraints step.
        $holland = $progress['latest_holland'] ?? null;
        if ($next['key'] === 'holland' && $holland && empty($holland['constraint_answers'])) $route = 'constraints&id=' . (int)$holland['id'];
        return ['assessment-' . $next['key'], $route, $next['short_name'], 'Tiếp tục bài còn thiếu để có thêm góc nhìn về bản thân. Kết quả từng bài chỉ mang tính tham khảo.'];
    }
    if (empty($seen['report'])) return ['report', 'assessment-report', 'Đọc báo cáo tổng hợp', 'Đối chiếu các góc nhìn và ghi lại điều bạn muốn khám phá thêm.'];
    if (!$simulated) return ['simulation', 'simulations', 'Thử một công việc', 'Chọn trải nghiệm phù hợp với thiết bị. Kết quả mô phỏng không phải kết luận phù hợp nghề.'];
    if (empty($seen['lookup'])) return ['lookup', 'lookup', 'Tra cứu ngành và trường', 'Đối chiếu tổ hợp, học phí và nguồn tuyển sinh theo năm.'];
    if (empty($seen['compare'])) return ['compare', 'compare', 'So sánh lựa chọn', 'Cân nhắc ưu tiên và điều kiện của bạn trước khi chọn trường.'];
    return ['plan', 'ai-roadmap', $planned ? 'Theo dõi kế hoạch của bạn' : 'Lập kế hoạch theo tháng', 'Chọn việc cụ thể và mốc thời gian để thực hiện.'];
}

function journey_tour_render(): void
{
    $u = user();
    $page = (string)($_GET['page'] ?? 'home');
    if (!$u || ($u['role'] ?? '') !== 'student' || $page === 'simulation-3d') return;
    // Do not interrupt questionnaires or their prerequisite forms.
    if (in_array($page, ['assessment','constraints','test-big5','test-caas','test-mbti','test-eq'], true)) return;
    try {
        require_once __DIR__ . '/assessment-feedback.php';
        $progress = assessment_get_journey_progress((int)$u['id']);
        $seen = [];
        $status = 'new';
        $revision = 0;
        $storageReady = true;
        try {
            $q = db()->prepare('SELECT status, seen_json, revision FROM journey_tour_progress WHERE user_id=? AND version=?');
            $q->execute([(int)$u['id'], 'tour-v1']);
            if ($row = $q->fetch()) { $seen = json_decode($row['seen_json'], true) ?: []; $status = $row['status']; $revision = (int)$row['revision']; }
        } catch (Throwable $e) { $storageReady = false; }
        $simulated = false;
        try {
            $q = db()->prepare("SELECT COUNT(*) FROM logistics_sessions s JOIN logistics_reports r ON r.session_id=s.id WHERE s.user_id=? AND s.status='completed' AND r.source_mode='server-validated'");
            $q->execute([(int)$u['id']]); $simulated = (int)$q->fetchColumn() > 0;
        } catch (Throwable $e) { /* No verified 3D completion yet. */ }
        $business = journey_user_state((int)$u['id']);
        $simulated = $simulated || $business['sim_count'] > 0;
        $visits = ['knowledge-hub'=>'knowledge','assessment-report'=>'report','lookup'=>'lookup','university-explorer'=>'lookup','compare'=>'compare','university-compare'=>'compare','ai-roadmap'=>'plan'];
        $effectiveSeen = $seen;
        if (isset($visits[$page])) $effectiveSeen[$visits[$page]] = true;
        $step = journey_tour_next($progress, $effectiveSeen, $simulated, $business['milestone_count'] > 0);
        // These flags already own the route availability rules.
        if ($step[0] === 'lookup' && !journey_feature_enabled('lookup_hub')) $step[1] = 'university-explorer';
        if ($step[0] === 'compare' && !journey_feature_enabled('compare_priority')) $step[1] = 'university-compare';
        $selector = '[data-tour="journey-action"]';
        if ($page === 'assessment-hub' && $progress['next_step']) $selector = '[data-tour="assessment-start"][data-tour-route="'.$progress['next_step']['route'].'"]';
        if ($page === 'assessment-result') $selector = '[data-tour="assessment-next"]';
        $config = ['version'=>'tour-v1','user'=>(int)$u['id'],'revision'=>$revision,'status'=>$status,'seen'=>$seen,'storageReady'=>$storageReady,'page'=>$page,
            'endpoint'=>url('api/journey-tour.php'),'csrf'=>csrf_token(),
            'step'=>['id'=>$step[0],'version'=>'tour-v1','route'=>url('index.php?page='.$step[1]),'selector'=>$selector,'title'=>$step[2],'content'=>$step[3],'placement'=>'top','action'=>'navigate','fallback'=>url('index.php?page=dashboard')]];
        ?>
        <aside id="journey-guide" aria-label="Hướng dẫn hành trình">
          <span>Hành trình của bạn</span>
          <a data-tour="journey-action" href="<?=e($config['step']['route'])?>">Tiếp tục hành trình</a>
          <button type="button" id="journey-tour-open">Hướng dẫn</button>
        </aside>
        <script type="application/json" id="journey-tour-config"><?=json_encode($config, JSON_HEX_TAG|JSON_HEX_AMP|JSON_HEX_APOS|JSON_HEX_QUOT|JSON_UNESCAPED_UNICODE)?></script>
        <link rel="stylesheet" href="<?=url('assets/css/journey-tour.css')?>">
        <script defer src="<?=url('assets/js/journey-tour.js')?>"></script>
        <?php
    } catch (Throwable $e) { error_log('Journey guidance unavailable: ' . get_class($e)); }
}
