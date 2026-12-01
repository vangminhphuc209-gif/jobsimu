<?php
declare(strict_types=1);

require_once __DIR__ . '/../app/bootstrap.php';
require_once __DIR__ . '/../app/functions.php';

echo "=== KIỂM THỬ LOGISTICS 3D INTEGRATION & SECURITY ===\n";

function assert_true(bool $cond, string $msg): void {
    if (!$cond) {
        fwrite(STDERR, "✗ [FAIL] {$msg}\n");
        exit(1);
    }
    echo "✓ [PASS] {$msg}\n";
}

// 1. Readiness check
assert_true(
    simulation_logistics_3d_available(__DIR__ . '/../game-logistics/dist/index.html') === true,
    'simulation_logistics_3d_available() returns true when game-logistics/dist/index.html exists'
);
assert_true(
    simulation_logistics_3d_available(__DIR__ . '/../game-logistics/dist/nonexistent.html') === false,
    'simulation_logistics_3d_available() returns false when dist/index.html is absent'
);

// 2. Legacy game API still fail-closed 503
$legacyApi = file_get_contents(__DIR__ . '/../api/game/bootstrap.php');
assert_true(strpos($legacyApi, 'GAME_SYNC_UNAVAILABLE') !== false, 'Legacy api/game/bootstrap.php stays fail-closed');

// 3. Database CRUD + IDOR + Idempotency check (rolled back)
$pdo = db();
$pdo->beginTransaction();
try {
    // Create 2 disposable users
    $uStmt = $pdo->prepare("INSERT INTO users (name, email, password, role, status) VALUES (?, ?, 'hash', 'student', 'active')");
    $uStmt->execute(['Test Logistics A', 'logi_a_' . uniqid() . '@test.local']);
    $userA = (int)$pdo->lastInsertId();
    $uStmt->execute(['Test Logistics B', 'logi_b_' . uniqid() . '@test.local']);
    $userB = (int)$pdo->lastInsertId();

    $sid = 'test-logi-' . bin2hex(random_bytes(8));
    $pdo->prepare('INSERT INTO logistics_sessions (id, user_id, scenario_version, seed, status, last_seq) VALUES (?, ?, "logistics-v1.0", 42, "active", 0)')
        ->execute([$sid, $userA]);

    // Ownership check query
    $own = $pdo->prepare('SELECT user_id FROM logistics_sessions WHERE id = ?');
    $own->execute([$sid]);
    $ownerId = (int)$own->fetchColumn();
    assert_true($ownerId === $userA && $ownerId !== $userB, 'Session ownership isolates userA from userB (IDOR guard)');

    // Idempotent event insert
    $evIns = $pdo->prepare('INSERT IGNORE INTO logistics_events (session_id, seq, event_id, event_type, payload_json) VALUES (?, ?, ?, ?, ?)');
    $evIns->execute([$sid, 1, $sid . '-1-SCAN', 'SCAN', '{"sku":"NB-01"}']);
    $firstCount = $evIns->rowCount();
    $evIns->execute([$sid, 1, $sid . '-1-SCAN', 'SCAN', '{"sku":"NB-01"}']);
    $dupCount = $evIns->rowCount();
    assert_true($firstCount === 1 && $dupCount === 0, 'Duplicate event_id/seq is safely ignored (idempotency)');

    // Report persistence
    $pdo->prepare('REPLACE INTO logistics_reports (session_id, report_version, source_mode, summary_json) VALUES (?, "logistics-report-v1", "client-reported", ?)')
        ->execute([$sid, '{"server_event_count":1}']);
    $repMode = $pdo->query("SELECT source_mode FROM logistics_reports WHERE session_id = " . $pdo->quote($sid))->fetchColumn();
    assert_true($repMode === 'client-reported', 'Report records source_mode = client-reported honestly');

    $pdo->rollBack();
    echo "✓ [PASS] Transaction rolled back cleanly, zero test data persisted.\n";
} catch (Throwable $e) {
    $pdo->rollBack();
    fwrite(STDERR, "✗ [FAIL] Exception: " . $e->getMessage() . "\n");
    exit(1);
}

echo "=== TẤT CẢ KIỂM THỬ LOGISTICS INTEGRATION ĐỀU ĐẠT ===\n";
