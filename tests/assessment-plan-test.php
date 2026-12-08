<?php
declare(strict_types=1);
require_once __DIR__ . '/../app/assessment-plan.php';

$profile = ['subject_scores'=>['toan'=>8.0,'anh'=>5.5,'van'=>7.0], 'other_exam'=>['exam_name'=>'Đánh giá năng lực','exam_year'=>2026,'score'=>800,'score_scale'=>1200]];
$tasks = assessment_plan_tasks([['name'=>'Logistics và Quản lý chuỗi cung ứng']], $profile, '2026-12');
assert(count($tasks) === 3);
assert(array_column($tasks, 'target_month') === ['2026-12','2027-01','2027-02']);
assert(str_contains($tasks[1]['title'], 'Tiếng Anh'));
assert(str_contains($tasks[1]['description'], '5.5/10'));
assert(str_contains($tasks[2]['description'], 'tự khai'));
assert(str_contains($tasks[2]['expected_outcome'], 'nguồn'));
$missing = assessment_plan_tasks([['name'=>'Logistics']], ['subject_scores'=>[]], '2026-12');
assert(str_contains($missing[1]['title'], 'Nhập điểm'));
assert(!str_contains($missing[1]['description'], '/10'));
try {
    assessment_plan_tasks([], $profile, '2026-12');
    throw new RuntimeException('Missing major must be rejected');
} catch (InvalidArgumentException $expected) {}
echo "assessment plan: 3 monthly actions, self-reported subjects/exam and missing-data fallback PASS\n";
