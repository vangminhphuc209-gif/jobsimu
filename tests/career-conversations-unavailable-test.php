<?php
declare(strict_types=1);

$fixtureRoot = sys_get_temp_dir().'/jobsimu-missing-catalog-'.bin2hex(random_bytes(8));
mkdir($fixtureRoot.'/app', 0700, true);
copy(__DIR__.'/../app/career-conversations.php', $fixtureRoot.'/app/career-conversations.php');
copy(__DIR__.'/../app/career-conversations-view.php', $fixtureRoot.'/app/career-conversations-view.php');

function e(string $value): string { return htmlspecialchars($value, ENT_QUOTES, 'UTF-8'); }
function url(string $path): string { return '/'.$path; }

set_error_handler(static function (int $severity, string $message): void {
    throw new ErrorException($message, 0, $severity);
});
try {
    require $fixtureRoot.'/app/career-conversations.php';
    if (career_conversation_catalog() !== [] || career_conversation_select('') !== null) {
        throw new RuntimeException('Missing catalog must preserve general chat mode');
    }
    try {
        career_conversation_select('teacher-group');
        throw new RuntimeException('Missing scenario must not be accepted');
    } catch (InvalidArgumentException $expected) {}
    $scenario = null;
    ob_start();
    try {
        require $fixtureRoot.'/app/career-conversations-view.php';
        $html = ob_get_contents();
    } finally {
        ob_end_clean();
    }
    foreach (['Đang chuẩn bị', 'Bạn muốn làm gì trên website?'] as $expectedText) {
        if (strpos($html, $expectedText) === false) throw new RuntimeException('Unavailable view is incomplete');
    }
    foreach (['Khám phá tình huống →', '9 TÌNH HUỐNG', '3 tình huống', 'Warning:', 'Fatal error'] as $forbiddenText) {
        if (strpos($html, $forbiddenText) !== false) throw new RuntimeException('Unavailable view advertises missing content');
    }
    echo "Missing deployment catalog checks passed: no PHP warnings, honest availability, guides retained and invalid selectors rejected.\n";
} finally {
    restore_error_handler();
    unlink($fixtureRoot.'/app/career-conversations.php');
    unlink($fixtureRoot.'/app/career-conversations-view.php');
    rmdir($fixtureRoot.'/app');
    rmdir($fixtureRoot);
}
