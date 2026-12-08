<?php
declare(strict_types=1);

/** Read through the shared, owner-scoped timeline; never infer a career-fit percentage. */
function logistics_render_profile_evidence(int $userId): void
{
    $rows = array_values(array_filter(four_hub_activity($userId, 30), static fn(array $row): bool => $row['career_slug'] === 'chuyen-vien-logistics' && ($row['source_mode'] ?? '') === 'server-validated'));
    if (!$rows) return;
    $latest = $rows[0];
    ?>
    <section class="card p-6" aria-label="Trải nghiệm Logistics 3D">
        <h2 class="text-xl font-bold">Bằng chứng từ trải nghiệm Logistics 3D</h2>
        <p>Bạn đã hoàn thành chuỗi nghiệp vụ trong ca mô phỏng. Server đã kiểm tra trình tự nghiệp vụ; thao tác không gian 3D do thiết bị báo. Kết quả này bổ sung góc nhìn cho các bài khảo sát, chưa kết luận mức độ phù hợp ngành.</p>
        <p>Gợi ý đã dùng: <?=e((string)($latest['report']['hints'] ?? 0))?>. Tình huống cân nhắc đã ghi nhận: <?=count($latest['report']['decisions'] ?? [])?>.</p>
        <?php if ($latest['reflection_note'] !== ''): ?><p><strong>Điều bạn thấy khó:</strong> <?=e($latest['reflection_note'])?></p><?php endif; ?>
        <a class="btn btn-outline" href="<?=url('index.php?page=simulation-3d&career=chuyen-vien-logistics')?>">Trải nghiệm và đối chiếu thêm</a>
    </section>
    <?php
}
