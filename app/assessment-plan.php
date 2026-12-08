<?php
declare(strict_types=1);

/** Build three small, checkable steps from selected catalog majors and self-reported study data. */
function assessment_plan_tasks(array $majors, array $profile, ?string $startMonth = null): array
{
    $names = array_values(array_unique(array_map(static fn(array $row): string => trim((string)$row['name']), $majors)));
    if (!$names || count($names) > 2) throw new InvalidArgumentException('Hãy chọn một hoặc hai ngành để tìm hiểu.');
    $start = new DateTimeImmutable(($startMonth ?? date('Y-m')) . '-01');
    $focus = implode(' và ', $names);
    $labels = ['toan'=>'Toán','van'=>'Ngữ văn','anh'=>'Tiếng Anh','ly'=>'Vật lý','hoa'=>'Hóa học','sinh'=>'Sinh học','su'=>'Lịch sử','dia'=>'Địa lý','tin'=>'Tin học','gdcd'=>'GDKT&PL'];
    $scores = array_filter($profile['subject_scores'] ?? [], static fn($v): bool => is_numeric($v) && (float)$v >= 0 && (float)$v <= 10);
    asort($scores, SORT_NUMERIC);
    $weakest = array_key_first($scores);
    $subject = $weakest !== null && isset($labels[$weakest]) ? $labels[$weakest] : null;
    $exam = $profile['other_exam'] ?? null;
    $examNote = is_array($exam) && !empty($exam['exam_name'])
        ? ' Nếu dùng kỳ thi ' . mb_substr((string)$exam['exam_name'], 0, 120) . ', hãy kiểm tra thông báo tuyển sinh chính thức; điểm đã nhập là tự khai.'
        : '';
    return [
        ['target_month'=>$start->format('Y-m'), 'stage'=>'discovery', 'title'=>'Tìm hiểu công việc gắn với ' . $focus,
            'description'=>'Đọc mô tả ngành và hỏi giáo viên hoặc người đang học về 2 công việc cụ thể.',
            'expected_outcome'=>'Ghi 2 công việc muốn thử và 1 điều còn băn khoăn.', 'estimated_duration'=>'45 phút', 'action_url'=>'index.php?page=majors'],
        ['target_month'=>$start->modify('+1 month')->format('Y-m'), 'stage'=>'academic',
            'title'=>$subject ? 'Ôn và theo dõi môn ' . $subject . ' cho hướng ' . $focus : 'Nhập điểm môn học và chọn môn cần rèn cho ' . $focus,
            'description'=>$subject ? 'Điểm ' . $subject . ' bạn tự khai là ' . $scores[$weakest] . '/10. Luyện 2 buổi mỗi tuần, ghi lỗi thường gặp và so sánh kết quả sau 4 tuần.' : 'Cập nhật điểm học kỳ trước khi đặt mục tiêu môn học. Không suy ra năng lực từ bài khảo sát.',
            'expected_outcome'=>$subject ? 'Có nhật ký 8 buổi học và một bài tự kiểm tra cuối tháng.' : 'Có điểm học kỳ và một mục tiêu học tập có thể kiểm tra.',
            'estimated_duration'=>'2 buổi/tuần', 'action_url'=>'index.php?page=assessment-report'],
        ['target_month'=>$start->modify('+2 months')->format('Y-m'), 'stage'=>'decision', 'title'=>'Đối chiếu tuyển sinh cho ' . $focus,
            'description'=>'Chọn 2 cơ sở đào tạo, ghi năm tuyển sinh, tổ hợp, học phí và nguồn chính thức.' . $examNote,
            'expected_outcome'=>'Bảng so sánh 2 lựa chọn có nguồn và năm rõ ràng; câu hỏi cần hỏi thêm.', 'estimated_duration'=>'60 phút', 'action_url'=>'index.php?page=university-explorer'],
    ];
}

function assessment_plan_save(int $userId, array $selectedIds): int
{
    require_once __DIR__ . '/assessment-feedback.php';
    require_once __DIR__ . '/user-roadmap.php';
    $allowed = assessment_get_mapped_major_suggestions($userId, 5);
    if (array_filter($selectedIds, static fn($id): bool => !is_string($id))) throw new InvalidArgumentException('Lựa chọn ngành không hợp lệ.');
    $selectedIds = array_values(array_unique($selectedIds));
    if (count($selectedIds) < 1 || count($selectedIds) > 2) throw new InvalidArgumentException('Hãy chọn một hoặc hai ngành.');
    $selected = array_values(array_filter($allowed, static fn(array $row): bool => in_array((string)$row['id'], $selectedIds, true)));
    if (count($selected) !== count($selectedIds)) throw new InvalidArgumentException('Ngành được chọn không còn trong danh sách gợi ý hiện tại.');
    $tasks = assessment_plan_tasks($selected, assessment_get_academic_profile($userId));
    $roadmap = user_roadmap_get_or_create($userId);
    $roadmapId = (int)$roadmap['id'];
    $existing = db()->prepare("SELECT COUNT(*) FROM user_roadmap_milestones WHERE roadmap_id=? AND user_id=? AND title=? AND target_month=? AND source='assessment'");
    $created = 0;
    foreach ($tasks as $task) {
        $existing->execute([$roadmapId, $userId, $task['title'], $task['target_month']]);
        if ((int)$existing->fetchColumn() > 0) continue;
        user_roadmap_add_milestone($roadmapId, $userId, $task + ['source'=>'assessment', 'priority'=>'medium']);
        $created++;
    }
    return $created;
}
