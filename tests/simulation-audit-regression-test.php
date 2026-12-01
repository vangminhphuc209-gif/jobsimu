<?php
declare(strict_types=1);

require_once __DIR__ . '/../app/bootstrap.php';

$passed = 0;
$failed = 0;

function sim_assert(bool $cond, string $msg): void {
    global $passed, $failed;
    if ($cond) {
        $passed++;
        echo "✓ [PASS] {$msg}\n";
    } else {
        $failed++;
        echo "✗ [FAIL] {$msg}\n";
    }
}

echo "=== KIỂM THỬ HỒI QUY MÔ PHỎNG & NỘI DUNG SƯ PHẠM ===\n";

// 1. 3D readiness check
sim_assert(
    simulation_3d_available('/nonexistent/path/game/dist/index.html') === false,
    'simulation_3d_available returns false when dist/index.html is absent'
);
sim_assert(
    simulation_3d_available(__FILE__) === true,
    'simulation_3d_available returns true when target file exists'
);

// 2. Mission type labels (no SINGLE_CHOICE, no Tình huống khẩn cấp)
$singleLabel = simulation_mission_type_label('single_choice');
sim_assert(
    $singleLabel !== 'single_choice' && $singleLabel !== 'SINGLE_CHOICE' && mb_strpos($singleLabel, 'khẩn cấp') === false,
    'single_choice maps to human-readable non-urgent label: ' . $singleLabel
);
sim_assert(
    simulation_mission_type_label('trade_off') === '⚖️ Bài toán đánh đổi',
    'trade_off maps to Bài toán đánh đổi'
);
sim_assert(
    simulation_mission_type_label('priority_order') === '📋 Sắp xếp quy trình',
    'priority_order maps to Sắp xếp quy trình'
);

// 3. Teacher 2D scenario content hygiene
$catalog = simulation_catalog();
$teacher = $catalog['giao-vien'] ?? null;
sim_assert(is_array($teacher) && !empty($teacher['missions']), 'giao-vien scenario exists in catalog');
$teacherJson = json_encode($teacher, JSON_UNESCAPED_UNICODE);
sim_assert(mb_strpos($teacherJson, 'thoát hiểm') === false, 'giao-vien has no "thoát hiểm" mistranslation');
sim_assert(mb_strpos($teacherJson, 'Exit Ticket') === false, 'giao-vien has no raw "Exit Ticket"');
sim_assert(mb_strpos($teacherJson, 'phiếu phản hồi cuối giờ') !== false, 'giao-vien uses "phiếu phản hồi cuối giờ"');
foreach (['đỉnh cao', 'xuất sắc', 'bậc thầy', 'vĩ đại'] as $hyperbole) {
    sim_assert(
        mb_stripos($teacherJson, $hyperbole) === false,
        "giao-vien contains no exaggerated praise ({$hyperbole})"
    );
}

// 4. Deterministic scoring: independent verification of 100% total vs <100% component skills
// Pick missions 0, 2, 4, 6 with optimal choice index 0 (each has points = 3)
$missions = $teacher['missions'];
$keys = [0, 2, 4, 6];
$choices = [0, 0, 0, 0];
$result = calculate_simulation_result($teacher, $choices, $keys);

// Independently compute expected skills from missions 0, 2, 4, 6 choice 0
$expectedRawSkills = array_fill_keys(array_keys(simulation_skill_labels()), 0);
foreach ($keys as $k) {
    foreach ($missions[$k]['choices'][0]['skills'] as $sk => $val) {
        $expectedRawSkills[$sk] += $val;
    }
}
sim_assert($result['score'] === 100, '4 optimal choices produce total score 100% (12/12)');
foreach ($expectedRawSkills as $sk => $rawSum) {
    $expectedPct = (int)round($rawSum / 12 * 100);
    sim_assert(
        ($result['skills'][$sk] ?? -1) === $expectedPct,
        "Skill {$sk} matches independent calculation {$rawSum}/12 = {$expectedPct}%"
    );
}

// Invalid choice throws InvalidArgumentException
$threwInvalid = false;
try {
    calculate_simulation_result($teacher, [99, 0, 0, 0], $keys);
} catch (InvalidArgumentException $e) {
    $threwInvalid = true;
}
sim_assert($threwInvalid, 'Invalid choice index throws InvalidArgumentException');

// 5. Template hygiene check
$ctrlSrc = file_get_contents(__DIR__ . '/../app/simulation-controller.php');
sim_assert(mb_strpos($ctrlSrc, 'Tình huống khẩn cấp') === false, 'simulation-controller.php has no "Tình huống khẩn cấp"');
sim_assert(mb_strpos($ctrlSrc, 'Những năng lực bạn đã bộc lộ') === false, 'simulation-controller.php has no "Những năng lực bạn đã bộc lộ"');

echo "\nTổng kết: {$passed} PASS, {$failed} FAIL\n";
exit($failed > 0 ? 1 : 0);
