<?php
declare(strict_types=1);

require_once __DIR__ . '/../app/bootstrap.php';
require_once __DIR__ . '/../app/functions.php';
require_once __DIR__ . '/../app/assessment-feedback.php';
require_once __DIR__ . '/../app/guided-tour.php';

header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store, no-cache, must-revalidate, max-age=0');

$currentUser = user();
if (!$currentUser || empty($currentUser['id'])) {
    http_response_code(401);
    echo json_encode(['ok' => false, 'error' => 'UNAUTHORIZED'], JSON_UNESCAPED_UNICODE);
    exit;
}

// Strict server-side ownership: ignore any client-supplied user_id
$userId = (int)$currentUser['id'];
$method = strtoupper((string)($_SERVER['REQUEST_METHOD'] ?? 'GET'));

if ($method === 'GET') {
    $page = is_string($_GET['page'] ?? null) ? $_GET['page'] : 'home';
    try {
        $payload = guided_tour_client_payload($userId, $page);
        echo json_encode(['ok' => true, 'data' => $payload], JSON_UNESCAPED_UNICODE);
    } catch (Throwable $e) {
        http_response_code(500);
        echo json_encode(['ok' => false, 'error' => 'TOUR_LOAD_FAILED'], JSON_UNESCAPED_UNICODE);
    }
    exit;
}

if ($method === 'POST') {
    $rawBody = file_get_contents('php://input');
    $jsonBody = is_string($rawBody) && $rawBody !== '' ? json_decode($rawBody, true) : null;
    if (!is_array($jsonBody)) {
        $jsonBody = [];
    }

    $csrf = (string)($_POST['csrf'] ?? $jsonBody['csrf'] ?? ($_SERVER['HTTP_X_CSRF_TOKEN'] ?? ''));
    if (empty($_SESSION['csrf']) || $csrf === '' || !hash_equals((string)$_SESSION['csrf'], $csrf)) {
        http_response_code(419);
        echo json_encode(['ok' => false, 'error' => 'INVALID_CSRF'], JSON_UNESCAPED_UNICODE);
        exit;
    }

    $action = trim((string)($_POST['action'] ?? $jsonBody['action'] ?? ''));
    $stepIdRaw = $_POST['step_id'] ?? $jsonBody['step_id'] ?? null;
    $stepId = ($stepIdRaw !== null && $stepIdRaw !== '') ? trim((string)$stepIdRaw) : null;

    try {
        $tourState = guided_tour_apply_action($userId, $action, $stepId);
        $career = guided_tour_career_progress($userId);
        echo json_encode([
            'ok' => true,
            'tour_state' => $tourState,
            'career_progress' => $career,
        ], JSON_UNESCAPED_UNICODE);
    } catch (InvalidArgumentException $e) {
        http_response_code(422);
        echo json_encode(['ok' => false, 'error' => 'INVALID_INPUT', 'message' => $e->getMessage()], JSON_UNESCAPED_UNICODE);
    } catch (Throwable $e) {
        http_response_code(500);
        echo json_encode(['ok' => false, 'error' => 'TOUR_SAVE_FAILED'], JSON_UNESCAPED_UNICODE);
    }
    exit;
}

http_response_code(405);
echo json_encode(['ok' => false, 'error' => 'METHOD_NOT_ALLOWED'], JSON_UNESCAPED_UNICODE);
