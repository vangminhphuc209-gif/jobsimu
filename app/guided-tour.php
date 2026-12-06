<?php
declare(strict_types=1);

const GUIDED_TOUR_VERSION = 'v1';

/**
 * Ensure user_tour_progress table exists (additive, safe for MySQL & SQLite).
 */
function guided_tour_ensure_table(?PDO $pdo = null): void
{
    static $checked = false;
    if ($checked && $pdo === null) {
        return;
    }
    $conn = $pdo ?? db();
    $driver = strtolower((string)$conn->getAttribute(PDO::ATTR_DRIVER_NAME));
    if ($driver === 'sqlite') {
        $conn->exec("CREATE TABLE IF NOT EXISTS user_tour_progress (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            user_id INTEGER NOT NULL,
            tour_version TEXT NOT NULL DEFAULT 'v1',
            status TEXT NOT NULL DEFAULT 'not_started',
            current_step_id TEXT NULL,
            seen_steps_json TEXT NULL,
            skipped_steps_json TEXT NULL,
            updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
            UNIQUE(user_id, tour_version)
        )");
    } else {
        $conn->exec("CREATE TABLE IF NOT EXISTS user_tour_progress (
            id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
            user_id INT UNSIGNED NOT NULL,
            tour_version VARCHAR(32) NOT NULL DEFAULT 'v1',
            status VARCHAR(24) NOT NULL DEFAULT 'not_started',
            current_step_id VARCHAR(64) NULL,
            seen_steps_json TEXT NULL,
            skipped_steps_json TEXT NULL,
            updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
            UNIQUE KEY uq_user_tour (user_id, tour_version),
            KEY idx_user_tour_status (user_id, status)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci");
    }
    if ($pdo === null) {
        $checked = true;
    }
}

/**
 * Layer 1: Real career progress derived strictly from server DB tables.
 * Never mutated by UI tour clicks.
 */
function guided_tour_career_progress(int $userId, ?PDO $pdo = null): array
{
    if ($userId <= 0) {
        return [
            'completed_tests' => [],
            'completed_test_count' => 0,
            'total_tests' => 5,
            'next_missing_test' => null,
            'has_report_ready' => false,
            'has_simulation' => false,
            'has_favorites' => false,
            'has_roadmap' => false,
            'milestone_count' => 0,
            'career_percent' => 0,
            'current_stage_key' => 'home_intro',
            'next_action_title' => 'Đăng nhập để bắt đầu hành trình',
            'next_action_route' => 'index.php?page=login',
        ];
    }

    $conn = $pdo ?? db();
    $assessmentsMeta = function_exists('assessment_journey_steps') ? assessment_journey_steps() : [];
    $orderedKeys = ['holland', 'big5', 'caas', 'mbti', 'eq'];
    $completedTests = [];

    // 1. Check Holland
    try {
        $st = $conn->prepare('SELECT id FROM assessments WHERE user_id=? ORDER BY completed_at DESC, id DESC LIMIT 1');
        $st->execute([$userId]);
        if ($st->fetchColumn()) {
            $completedTests['holland'] = true;
        }
    } catch (Throwable $e) {}

    // 2. Use the same assessment storage as the assessment hub.
    try {
        $st = $conn->prepare("SELECT DISTINCT test_type FROM user_psychometrics WHERE user_id=? AND test_type IN ('big5','caas','mbti','eq')");
        $st->execute([$userId]);
        foreach ($st->fetchAll(PDO::FETCH_COLUMN) as $t) {
            $completedTests[(string)$t] = true;
        }
    } catch (Throwable $e) {}

    $nextMissing = null;
    foreach ($orderedKeys as $k) {
        if (empty($completedTests[$k])) {
            $meta = $assessmentsMeta[$k] ?? ['key' => $k, 'short_name' => strtoupper($k), 'route' => $k === 'holland' ? 'assessment' : 'test-' . $k];
            $nextMissing = [
                'key' => $k,
                'short_name' => $meta['short_name'] ?? strtoupper($k),
                'title' => $meta['title'] ?? strtoupper($k),
                'route' => 'index.php?page=' . ($meta['route'] ?? ($k === 'holland' ? 'assessment' : 'test-' . $k)),
            ];
            break;
        }
    }

    $favCount = 0;
    try {
        $st = $conn->prepare('SELECT COUNT(*) FROM favorites WHERE user_id=?');
        $st->execute([$userId]);
        $favCount = (int)$st->fetchColumn();
    } catch (Throwable $e) {}

    $simCount = 0;
    try {
        $st = $conn->prepare('SELECT COUNT(*) FROM simulation_attempts WHERE user_id=?');
        $st->execute([$userId]);
        $simCount += (int)$st->fetchColumn();
    } catch (Throwable $e) {}
    try {
        $st = $conn->prepare("SELECT COUNT(*) FROM logistics_sessions WHERE user_id=? AND status='completed'");
        $st->execute([$userId]);
        $simCount += (int)$st->fetchColumn();
    } catch (Throwable $e) {}

    $milestoneCount = 0;
    $hasRoadmap = false;
    try {
        $st = $conn->prepare('SELECT id FROM user_roadmaps WHERE user_id=? LIMIT 1');
        $st->execute([$userId]);
        if ($st->fetchColumn()) {
            $hasRoadmap = true;
            $ms = $conn->prepare('SELECT COUNT(*) FROM user_roadmap_milestones WHERE user_id=?');
            $ms->execute([$userId]);
            $milestoneCount = (int)$ms->fetchColumn();
        }
    } catch (Throwable $e) {}

    // The current plan page stores its data separately from legacy roadmaps.
    try {
        $st = $conn->prepare('SELECT id FROM career_action_plans WHERE user_id=? ORDER BY updated_at DESC, id DESC LIMIT 1');
        $st->execute([$userId]);
        $planId = $st->fetchColumn();
        if ($planId) {
            $hasRoadmap = true;
            $ms = $conn->prepare('SELECT COUNT(*) FROM career_action_plan_items WHERE plan_id=?');
            $ms->execute([$planId]);
            $milestoneCount += (int)$ms->fetchColumn();
        }
    } catch (Throwable $e) {}

    $completedCount = count($completedTests);
    $hasReportReady = $completedCount > 0;
    $hasSimulation = $simCount > 0;

    // Calculate real Layer 1 career progress across 4 pillars (Assessments, Report/Explore, Simulation, Plan)
    $careerUnits = ($completedCount / 5) * 40
        + ($hasReportReady ? 15 : 0)
        + ($hasSimulation ? 25 : 0)
        + ($hasRoadmap && $milestoneCount > 0 ? 20 : ($hasRoadmap ? 10 : 0));
    $careerPercent = (int)min(100, round($careerUnits));

    // Determine real next step key
    if ($completedCount === 0) {
        $stageKey = 'assessment_start';
        $nextTitle = 'Làm bài đánh giá đầu tiên: ' . ($nextMissing['short_name'] ?? 'Holland RIASEC');
        $nextRoute = $nextMissing['route'] ?? 'index.php?page=assessment';
    } elseif ($completedCount < 5 && $nextMissing !== null) {
        $stageKey = 'assessment_continue';
        $nextTitle = 'Tiếp tục bài đánh giá: ' . $nextMissing['short_name'];
        $nextRoute = $nextMissing['route'];
    } elseif (!$hasSimulation) {
        $stageKey = 'simulation_entry';
        $nextTitle = 'Trải nghiệm mô phỏng nghề (Logistics 3D hoặc 2D)';
        $nextRoute = 'index.php?page=simulations';
    } elseif ($milestoneCount === 0) {
        $stageKey = 'study_plan';
        $nextTitle = 'Lập kế hoạch hành động theo tháng/năm';
        $nextRoute = 'index.php?page=plan';
    } else {
        $stageKey = 'study_plan';
        $nextTitle = 'Cập nhật mốc kế hoạch & tra cứu trường/ngành';
        $nextRoute = 'index.php?page=plan';
    }

    return [
        'completed_tests' => array_keys($completedTests),
        'completed_test_count' => $completedCount,
        'total_tests' => 5,
        'next_missing_test' => $nextMissing,
        'has_report_ready' => $hasReportReady,
        'has_simulation' => $hasSimulation,
        'has_favorites' => $favCount > 0,
        'has_roadmap' => $hasRoadmap,
        'milestone_count' => $milestoneCount,
        'career_percent' => $careerPercent,
        'current_stage_key' => $stageKey,
        'next_action_title' => $nextTitle,
        'next_action_route' => $nextRoute,
    ];
}

/**
 * Canonical step registry for the reusable guided tour.
 * Uses real assessment names and stable `data-tour` selectors.
 */
function guided_tour_steps_registry(array $careerProgress): array
{
    $nextTest = $careerProgress['next_missing_test'] ?? null;
    $nextTestName = $nextTest['short_name'] ?? 'Holland RIASEC';
    $nextTestRoute = $nextTest['route'] ?? 'index.php?page=assessment';

    return [
        [
            'id' => 'home_intro',
            'pages' => ['home'],
            'target' => '[data-tour="home-start"]',
            'title' => 'Bước 1 · Khám phá bản thân & kiến thức',
            'body' => 'Chào mừng bạn đến với JobSimu. Hãy bắt đầu từ khu vực Khám phá bản thân để nhận diện sở thích và phong cách làm việc của mình.',
            'placement' => 'bottom',
            'cta_label' => 'Đi tới Đánh giá bản thân',
            'next_route' => 'index.php?page=assessment-hub',
            'fallback_route' => 'index.php?page=assessment-hub',
            'can_back' => false,
        ],
        [
            'id' => 'assessment_start',
            'pages' => ['home', 'assessment-hub', 'discover'],
            'target' => '[data-tour="assessment-next"]',
            'title' => 'Bước 2 · Bắt đầu bài đánh giá tiếp theo',
            'body' => "Bài đề xuất tiếp theo theo lộ trình thực tế là {$nextTestName}. Bấm vào nút nổi bật để làm bài khi bạn sẵn sàng.",
            'placement' => 'bottom',
            'cta_label' => "Mở {$nextTestName}",
            'next_route' => $nextTestRoute,
            'fallback_route' => $nextTestRoute,
            'can_back' => true,
        ],
        [
            'id' => 'assessment_result_review',
            'pages' => ['assessment-result', 'result'],
            'target' => '[data-tour="assessment-result"]',
            'title' => 'Bước 3 · Đọc kết quả & tự phản tư',
            'body' => 'Bạn đã hoàn thành bài này. Hãy xem tóm tắt kết quả, đối chiếu với trải nghiệm thực tế rồi lưu phản tư cá nhân.',
            'placement' => 'bottom',
            'cta_label' => 'Xem bước tiếp theo',
            'next_route' => 'index.php?page=assessment-hub',
            'fallback_route' => 'index.php?page=assessment-hub',
            'can_back' => true,
        ],
        [
            'id' => 'assessment_continue',
            'pages' => ['assessment-hub', 'assessment-result', 'result'],
            'target' => '[data-tour="assessment-next"]',
            'title' => 'Bước 4 · Tiếp tục các bài còn lại',
            'body' => ($nextTest !== null)
                ? "Bạn đã có kết quả ban đầu. Hoàn thành tiếp {$nextTestName} để bức tranh bản thân đầy đủ hơn."
                : 'Bạn đã hoàn thành cả 5 bài đánh giá chuẩn hóa! Hãy chuyển sang xem Báo cáo tổng hợp.',
            'placement' => 'bottom',
            'cta_label' => ($nextTest !== null) ? "Làm {$nextTestName}" : 'Xem Báo cáo tổng hợp',
            'next_route' => ($nextTest !== null) ? $nextTestRoute : 'index.php?page=assessment-report',
            'fallback_route' => 'index.php?page=assessment-report',
            'can_back' => true,
        ],
        [
            'id' => 'career_report_view',
            'pages' => ['assessment-report', 'assessment-hub'],
            'target' => '[data-tour="career-report"]',
            'title' => 'Bước 5 · Xem báo cáo tổng hợp',
            'body' => 'Báo cáo tổng hợp kết nối sở thích, tính cách, năng lực thích ứng với danh mục ngành học và gợi ý trải nghiệm mô phỏng.',
            'placement' => 'top',
            'cta_label' => 'Khám phá Mô phỏng nghề',
            'next_route' => 'index.php?page=simulations',
            'fallback_route' => 'index.php?page=simulations',
            'can_back' => true,
        ],
        [
            'id' => 'simulation_entry',
            'pages' => ['simulations', 'assessment-report'],
            'target' => '[data-tour="simulation-start"]',
            'title' => 'Bước 6 · Trải nghiệm mô phỏng nghề',
            'body' => 'Thử vai nhân viên vận hành Logistics 3D hoặc tình huống 2D để kiểm chứng cảm nhận thực tế trước khi chọn ngành.',
            'placement' => 'bottom',
            'cta_label' => 'Mở phòng Mô phỏng',
            'next_route' => 'index.php?page=simulations',
            'fallback_route' => 'index.php?page=simulations',
            'can_back' => true,
        ],
        [
            'id' => 'simulation_report_view',
            'pages' => ['simulation-result', 'simulations'],
            'target' => '[data-tour="simulation-report"]',
            'title' => 'Bước 7 · Xem báo cáo sau mô phỏng',
            'body' => 'Đối chiếu bằng chứng thao tác và cảm nhận sau ca làm việc, sau đó chuyển sang tra cứu ngành và trường đào tạo.',
            'placement' => 'top',
            'cta_label' => 'Tra cứu Ngành & Trường',
            'next_route' => 'index.php?page=lookup',
            'fallback_route' => 'index.php?page=lookup',
            'can_back' => true,
        ],
        [
            'id' => 'lookup_explore',
            'pages' => ['lookup', 'majors', 'university-explorer'],
            'target' => '[data-tour="lookup-entry"]',
            'title' => 'Bước 8 · Tra cứu nghề, ngành và trường',
            'body' => 'Tìm hiểu tổ hợp xét tuyển, điểm chuẩn có nguồn xác minh (hoặc trạng thái thiếu dữ liệu minh bạch) theo nhu cầu của bạn.',
            'placement' => 'bottom',
            'cta_label' => 'So sánh các lựa chọn',
            'next_route' => 'index.php?page=compare',
            'fallback_route' => 'index.php?page=compare',
            'can_back' => true,
        ],
        [
            'id' => 'compare_choices',
            'pages' => ['compare', 'university-compare'],
            'target' => '[data-tour="compare-entry"]',
            'title' => 'Bước 9 · So sánh ưu tiên của bản thân',
            'body' => 'Đặt các phương án cạnh nhau theo 20 tiêu chí trọng số để thấy rõ phương án ưu tiên và phương án dự phòng.',
            'placement' => 'bottom',
            'cta_label' => 'Lập Kế hoạch hành động',
            'next_route' => 'index.php?page=plan',
            'fallback_route' => 'index.php?page=plan',
            'can_back' => true,
        ],
        [
            'id' => 'study_plan',
            'pages' => ['plan', 'ai-roadmap'],
            'target' => '[data-tour="study-plan"]',
            'title' => 'Bước 10 · Lập kế hoạch hành động',
            'body' => 'Chia mục tiêu theo từng tháng/năm cho khối lớp của bạn và đánh dấu tiến độ thực tế. Bạn có thể mở lại hướng dẫn bất cứ lúc nào.',
            'placement' => 'top',
            'cta_label' => 'Hoàn thành hướng dẫn',
            'next_route' => null,
            'fallback_route' => 'index.php?page=plan',
            'can_back' => true,
        ],
    ];
}

function guided_tour_step_ids(): array
{
    return [
        'home_intro',
        'assessment_start',
        'assessment_result_review',
        'assessment_continue',
        'career_report_view',
        'simulation_entry',
        'simulation_report_view',
        'lookup_explore',
        'compare_choices',
        'study_plan',
    ];
}

/**
 * Load Layer 2 UI tour state for a user without modifying Layer 1 career progress.
 */
function guided_tour_get_state(int $userId, ?PDO $pdo = null): array
{
    if ($userId <= 0) {
        return [
            'tour_version' => GUIDED_TOUR_VERSION,
            'status' => 'anonymous',
            'current_step_id' => null,
            'seen_steps' => [],
            'skipped_steps' => [],
        ];
    }

    $conn = $pdo ?? db();
    guided_tour_ensure_table($conn);

    $st = $conn->prepare('SELECT tour_version, status, current_step_id, seen_steps_json, skipped_steps_json FROM user_tour_progress WHERE user_id=? AND tour_version=? LIMIT 1');
    $st->execute([$userId, GUIDED_TOUR_VERSION]);
    $row = $st->fetch(PDO::FETCH_ASSOC);

    if (!$row) {
        return [
            'tour_version' => GUIDED_TOUR_VERSION,
            'status' => 'not_started',
            'current_step_id' => null,
            'seen_steps' => [],
            'skipped_steps' => [],
        ];
    }

    $seen = json_decode((string)($row['seen_steps_json'] ?? '[]'), true);
    $skipped = json_decode((string)($row['skipped_steps_json'] ?? '[]'), true);

    return [
        'tour_version' => (string)$row['tour_version'],
        'status' => (string)$row['status'],
        'current_step_id' => $row['current_step_id'] ? (string)$row['current_step_id'] : null,
        'seen_steps' => is_array($seen) ? array_values(array_unique(array_map('strval', $seen))) : [],
        'skipped_steps' => is_array($skipped) ? array_values(array_unique(array_map('strval', $skipped))) : [],
    ];
}

/**
 * Smart resume: pick the most appropriate tour step for the current page & real Layer 1 progress.
 */
function guided_tour_resolve_step_id(string $currentPage, array $careerProgress, array $tourState): string
{
    $savedStep = $tourState['current_step_id'] ?? null;
    $validIds = guided_tour_step_ids();

    if ($currentPage === 'assessment-result' || $currentPage === 'result') {
        return 'assessment_result_review';
    }
    if ($currentPage === 'assessment-report') {
        return 'career_report_view';
    }
    if ($currentPage === 'simulation-result') {
        return 'simulation_report_view';
    }
    if ($currentPage === 'simulations') {
        return 'simulation_entry';
    }
    if (in_array($currentPage, ['lookup', 'majors', 'university-explorer'], true)) {
        return 'lookup_explore';
    }
    if (in_array($currentPage, ['compare', 'university-compare'], true)) {
        return 'compare_choices';
    }
    if (in_array($currentPage, ['plan', 'ai-roadmap'], true)) {
        return 'study_plan';
    }

    if ($savedStep && in_array($savedStep, $validIds, true)) {
        return $savedStep;
    }

    // Default from real Layer 1 career progress
    $count = (int)($careerProgress['completed_test_count'] ?? 0);
    if ($count === 0) {
        return $currentPage === 'home' ? 'home_intro' : 'assessment_start';
    }
    if ($count < 5) {
        return 'assessment_continue';
    }
    if (empty($careerProgress['has_simulation'])) {
        return 'simulation_entry';
    }
    return 'study_plan';
}

/**
 * Save Layer 2 UI tour action (strictly scoped to $userId from server session).
 */
function guided_tour_apply_action(int $userId, string $action, ?string $stepId = null, ?PDO $pdo = null): array
{
    $conn = $pdo ?? db();
    guided_tour_ensure_table($conn);

    $allowedActions = ['start', 'advance', 'back', 'dismiss', 'complete', 'restart', 'sync_step'];
    if (!in_array($action, $allowedActions, true)) {
        throw new InvalidArgumentException('Hành động hướng dẫn không hợp lệ.');
    }

    $validSteps = guided_tour_step_ids();
    if ($stepId !== null && $stepId !== '' && !in_array($stepId, $validSteps, true)) {
        throw new InvalidArgumentException('Mã bước hướng dẫn không hợp lệ.');
    }

    $current = guided_tour_get_state($userId, $conn);
    $seen = $current['seen_steps'];
    $skipped = $current['skipped_steps'];
    $status = $current['status'];
    $nextStepId = $current['current_step_id'];

    if ($action === 'start') {
        $status = 'in_progress';
        if ($stepId) {
            $nextStepId = $stepId;
            if (!in_array($stepId, $seen, true)) {
                $seen[] = $stepId;
            }
        }
    } elseif ($action === 'restart') {
        $status = 'in_progress';
        $nextStepId = $stepId ?: 'home_intro';
        $skipped = [];
        if (!in_array($nextStepId, $seen, true)) {
            $seen[] = $nextStepId;
        }
    } elseif ($action === 'advance' || $action === 'sync_step') {
        $status = 'in_progress';
        if ($stepId) {
            $nextStepId = $stepId;
            if (!in_array($stepId, $seen, true)) {
                $seen[] = $stepId;
            }
        }
    } elseif ($action === 'back') {
        $status = 'in_progress';
        if ($stepId) {
            $nextStepId = $stepId;
        }
    } elseif ($action === 'dismiss') {
        $status = 'dismissed';
        if ($stepId && !in_array($stepId, $skipped, true)) {
            $skipped[] = $stepId;
        }
        $nextStepId = $stepId ?: $nextStepId;
    } elseif ($action === 'complete') {
        $status = 'completed';
        if ($stepId && !in_array($stepId, $seen, true)) {
            $seen[] = $stepId;
        }
        $nextStepId = 'study_plan';
    }

    $seenJson = json_encode(array_values(array_unique($seen)), JSON_UNESCAPED_UNICODE);
    $skippedJson = json_encode(array_values(array_unique($skipped)), JSON_UNESCAPED_UNICODE);

    $driver = strtolower((string)$conn->getAttribute(PDO::ATTR_DRIVER_NAME));
    if ($driver === 'sqlite') {
        $sql = 'INSERT INTO user_tour_progress (user_id, tour_version, status, current_step_id, seen_steps_json, skipped_steps_json, updated_at)
                VALUES (?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP)
                ON CONFLICT(user_id, tour_version) DO UPDATE SET
                  status=excluded.status,
                  current_step_id=excluded.current_step_id,
                  seen_steps_json=excluded.seen_steps_json,
                  skipped_steps_json=excluded.skipped_steps_json,
                  updated_at=CURRENT_TIMESTAMP';
    } else {
        $sql = 'INSERT INTO user_tour_progress (user_id, tour_version, status, current_step_id, seen_steps_json, skipped_steps_json)
                VALUES (?, ?, ?, ?, ?, ?)
                ON DUPLICATE KEY UPDATE
                  status=VALUES(status),
                  current_step_id=VALUES(current_step_id),
                  seen_steps_json=VALUES(seen_steps_json),
                  skipped_steps_json=VALUES(skipped_steps_json),
                  updated_at=CURRENT_TIMESTAMP';
    }
    $st = $conn->prepare($sql);
    $st->execute([$userId, GUIDED_TOUR_VERSION, $status, $nextStepId, $seenJson, $skippedJson]);

    return guided_tour_get_state($userId, $conn);
}

/**
 * Pages where the guided tour overlay must stay quiet so it never interrupts active tests or 3D canvas.
 */
function guided_tour_is_quiet_page(string $page): bool
{
    return in_array($page, [
        'assessment',
        'test-big5',
        'test-caas',
        'test-mbti',
        'test-eq',
        'simulation-3d',
        'login',
        'register',
        'logout',
    ], true);
}

/**
 * Build full client bootstrap payload for guided-tour.js.
 */
function guided_tour_client_payload(int $userId, string $currentPage, ?PDO $pdo = null): array
{
    $career = guided_tour_career_progress($userId, $pdo);
    $tour = guided_tour_get_state($userId, $pdo);
    $steps = guided_tour_steps_registry($career);
    $resolvedStep = guided_tour_resolve_step_id($currentPage, $career, $tour);

    return [
        'user_id' => $userId,
        'page' => $currentPage,
        'quiet_page' => guided_tour_is_quiet_page($currentPage),
        'csrf' => function_exists('csrf_token') ? csrf_token() : '',
        'api_url' => function_exists('url') ? url('api/tour-progress.php') : 'api/tour-progress.php',
        'career_progress' => $career,
        'tour_state' => $tour,
        'resolved_step_id' => $resolvedStep,
        'steps' => $steps,
    ];
}

/**
 * Render compact persistent journey bar (D9) reusing Layer 1 career progress.
 * Works even when the user dismissed the overlay tour.
 */
function guided_tour_render_persistent_bar(int $userId): string
{
    if ($userId <= 0) {
        return '';
    }
    $career = guided_tour_career_progress($userId);
    $doneCount = (int)$career['completed_test_count'];
    $totalTests = (int)$career['total_tests'];
    $simDone = !empty($career['has_simulation']);
    $planDone = !empty($career['has_roadmap']) && (int)$career['milestone_count'] > 0;

    $completedParts = [];
    if ($doneCount > 0) {
        $completedParts[] = "{$doneCount}/{$totalTests} bài đánh giá";
    }
    if ($simDone) {
        $completedParts[] = 'Mô phỏng nghề';
    }
    if ($planDone) {
        $completedParts[] = 'Kế hoạch hành động';
    }
    $completedLabel = $completedParts ? implode(' · ', $completedParts) : 'Chưa có hoạt động hoàn thành';

    $nextTitle = (string)$career['next_action_title'];
    $nextRoute = (string)$career['next_action_route'];
    $pct = (int)$career['career_percent'];

    ob_start();
    ?>
    <aside class="journey-persistent-bar" data-tour="journey-bar" aria-label="Tiến trình hành trình hướng nghiệp">
      <div class="journey-persistent-inner">
        <div class="journey-persistent-meta">
          <div class="journey-persistent-kicker">Hành trình hướng nghiệp · <?=e((string)$pct)?>% hoạt động thực tế</div>
          <div class="journey-persistent-row">
            <span><strong>Đã xong:</strong> <?=e($completedLabel)?></span>
            <span class="journey-sep" aria-hidden="true">•</span>
            <span><strong>Bước tiếp theo:</strong> <?=e($nextTitle)?></span>
          </div>
        </div>
        <div class="journey-persistent-actions">
          <a href="<?=e(function_exists('url') ? url($nextRoute) : $nextRoute)?>" class="btn btn-primary btn-sm" data-tour="journey-continue">Tiếp tục hành trình →</a>
          <button type="button" class="btn btn-outline btn-sm" data-tour-open="1">Hướng dẫn sử dụng</button>
        </div>
      </div>
    </aside>
    <?php
    return (string)ob_get_clean();
}
