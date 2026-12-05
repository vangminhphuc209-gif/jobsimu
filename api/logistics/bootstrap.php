<?php
declare(strict_types=1);

require_once dirname(__DIR__, 2) . '/app/bootstrap.php';
require_once dirname(__DIR__, 2) . '/app/functions.php';

header('Content-Type: application/json; charset=utf-8');
header('X-Content-Type-Options: nosniff');
header('Cache-Control: no-store, no-cache, must-revalidate');

function logistics_json(array $data, int $code = 200): void {
    http_response_code($code);
    echo json_encode($data, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    exit;
}

function logistics_error(string $msg, int $code = 400, string $errCode = 'BAD_REQUEST'): void {
    logistics_json(['success' => false, 'error' => ['code' => $errCode, 'message' => $msg]], $code);
}

function logistics_require_user(): array {
    $u = user();
    if (!$u || empty($u['id'])) {
        logistics_error('Vui lòng đăng nhập để đồng bộ phiên trải nghiệm.', 401, 'UNAUTHORIZED');
    }
    return $u;
}

function logistics_require_csrf(): void {
    $headers = function_exists('getallheaders') ? getallheaders() : [];
    $normalized = array_change_key_case($headers, CASE_LOWER);
    $token = $_SERVER['HTTP_X_CSRF_TOKEN'] ?? $normalized['x-csrf-token'] ?? ($_POST['csrf'] ?? '');
    $sessionToken = $_SESSION['csrf'] ?? '';
    if (!$sessionToken || !$token || !hash_equals((string)$sessionToken, (string)$token)) {
        logistics_error('CSRF token không hợp lệ.', 403, 'CSRF_INVALID');
    }
}

function logistics_read_json(int $maxBytes = 65536): array {
    $raw = file_get_contents('php://input', false, null, 0, $maxBytes + 1);
    if ($raw === false || strlen($raw) > $maxBytes) {
        logistics_error('Payload vượt quá giới hạn cho phép.', 413, 'PAYLOAD_TOO_LARGE');
    }
    if ($raw === '') return [];
    $decoded = json_decode($raw, true);
    if (!is_array($decoded)) {
        logistics_error('Dữ liệu JSON không hợp lệ.', 400, 'INVALID_JSON');
    }
    return $decoded;
}

function logistics_tables_ready(): bool {
    try {
        db()->query('SELECT 1 FROM logistics_sessions LIMIT 1');
        return true;
    } catch (Throwable $e) {
        return false;
    }
}
