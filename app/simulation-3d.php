<?php
declare(strict_types=1);
require_login();
$career = $_GET['career'] ?? 'chuyen-vien-logistics';

if ($career === 'chuyen-vien-logistics') {
    $pageTitle = 'Hành trình của một đơn hàng — Mô phỏng Logistics 3D';
    require ROOT_PATH . '/app/header.php';
    ?>
    <div class="container hub-section">
        <a href="<?=url('index.php?page=simulations')?>">← Phòng trải nghiệm nghề</a>
        <h1>Hành trình của một đơn hàng — Nhân viên Vận hành kho &amp; Điều phối</h1>
        <p>Thời lượng dự kiến 15–20 phút. Dùng máy tính và bàn phím để vận hành xe nâng; có phần luyện điều khiển đầu ca. Báo cáo chỉ được ghi nhận hoàn thành khi server xác minh chuỗi nghiệp vụ.</p><p>Trải nghiệm một ca làm việc tại Trung tâm phân phối Bình An: kiểm đếm nhập hàng, lưu kho, soạn đơn, đóng gói, xử lý thiếu hàng và bàn giao xuất kho.</p>
        <?php if (simulation_logistics_3d_available()): ?>
            <p><a data-tour="simulation-start" class="btn btn-primary" href="<?=url('game-logistics/dist/index.html')?>">Mở không gian 3D toàn màn hình →</a></p>
            <iframe class="hub-game-frame" title="Mô phỏng 3D Logistics - Hành trình của một đơn hàng" src="<?=url('game-logistics/dist/index.html')?>" allow="fullscreen" allowfullscreen></iframe>
        <?php else: ?>
            <div class="card">
                <h2>Đang chuẩn bị</h2>
                <p>Không gian mô phỏng Logistics 3D đang được chuẩn bị cho môi trường này. Bạn có thể trải nghiệm các tình huống nghề nghiệp 2D trong lúc chờ.</p>
                <a class="btn btn-primary" href="<?=url('index.php?page=simulations')?>">Chọn mô phỏng tình huống →</a>
            </div>
        <?php endif; ?>
    </div>
    <?php
    require ROOT_PATH . '/app/footer.php';
    exit;
}

if ($career !== 'giao-vien') {
    http_response_code(404);
    exit('Không gian nghề chưa có bản chơi thử.');
}

$pageTitle = 'Một tiết học làm giáo viên (Lưu trữ)';
require ROOT_PATH.'/app/header.php';
?>
<div class="container hub-section"><a href="<?=url('index.php?page=simulations')?>">← Phòng trải nghiệm nghề</a><h1>Người thầy sau tiếng trống trường</h1><p>Bản lưu trữ thực nghiệm Teacher Simulator 3D. Tiến độ lưu trên trình duyệt này; báo cáo trong trò chơi chưa đồng bộ vào tài khoản.</p>
<?php if(is_file(ROOT_PATH.'/game/dist/index.html')):?>
<p><a class="btn btn-primary" href="<?=url('game/dist/index.html')?>">Mở trò chơi toàn màn hình →</a></p>
<iframe class="hub-game-frame" title="Mô phỏng 3D nghề giáo viên" src="<?=url('game/dist/index.html')?>" allow="fullscreen" allowfullscreen></iframe>
<?php else:?>
<div class="card"><h2>Bản chơi 3D đang được chuẩn bị</h2><p>Bạn có thể trải nghiệm các tình huống nghề nghiệp trong lúc chờ không gian 3D được mở.</p><a class="btn btn-primary" href="<?=url('index.php?page=simulations')?>">Chọn mô phỏng tình huống →</a></div>
<?php endif;?></div>
<?php require ROOT_PATH.'/app/footer.php'; exit;
