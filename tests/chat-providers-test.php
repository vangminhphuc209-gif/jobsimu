<?php
declare(strict_types=1);
require __DIR__.'/../app/chat-providers.php';
function check(bool $v):void {if(!$v)throw new RuntimeException('Provider test failed');}
$p=[['name'=>'groq','model'=>'test'],['name'=>'cloudflare','model'=>'test']];
$success=['status'=>200,'body'=>['choices'=>[['message'=>['content'=>'Xin chào'],'finish_reason'=>'stop']]]];
foreach ([429,500,0,401] as $status) {
 $calls=0;$r=chat_provider_answer([], $p, function($p,$payload)use(&$calls,$status,$success){$calls++;return $calls===1?['status'=>$status,'body'=>[]]:$success;});
 check($calls===2 && $r['model']==='cloudflare/test' && $r['message']==='Xin chào');
}
foreach ([['status'=>403,'body'=>[]],['status'=>400,'body'=>[]],['status'=>200,'body'=>['choices'=>[['message'=>['refusal'=>'No']]]]]] as $first) {
 $calls=0;chat_provider_answer([],$p,function()use(&$calls,$first){$calls++;return $first;});check($calls===1);
}
$calls=0;$r=chat_provider_answer([],$p,function()use(&$calls,$success){$calls++;return $success;});check($calls===1 && $r['model']==='groq/test');
$r=chat_provider_answer([],$p,fn()=>['status'=>429,'body'=>[]]);check($r['model']==='unavailable');
echo "Provider tests passed: success, quota, timeout, auth, server errors, refusal, bad request and exhausted providers.\n";

// Empty successful responses are provider failures; a working backup should still answer.
$calls = 0;
$r = chat_provider_answer([], $p, function () use (&$calls, $success) {
    $calls++;
    return $calls === 1 ? ['status' => 200, 'body' => ['choices' => [['message' => ['content' => '']]]]] : $success;
});
check($calls === 2 && $r['model'] === 'cloudflare/test');
echo "Empty-response failover and policy-stop tests passed.\n";

// HTTP success alone must not mark an empty or malformed completion healthy.
check(chat_provider_has_answer($success));
foreach ([
    ['status' => 200, 'body' => []],
    ['status' => 200, 'body' => ['choices' => [['message' => ['content' => '  ']]]]],
    ['status' => 200, 'body' => ['choices' => [['message' => ['content' => ['unexpected']]]]]],
    ['status' => 401, 'body' => $success['body']],
] as $response) {
    check(!chat_provider_has_answer($response));
}
check(chat_provider_payload($p[0], [])['max_completion_tokens'] === 2048);
check(chat_provider_payload(['name' => 'groq', 'model' => 'openai/gpt-oss-120b'], [])['reasoning_effort'] === 'low');
check(!isset(chat_provider_payload(['name' => 'groq', 'model' => 'llama-3.3-70b-versatile'], [])['reasoning_effort']));
check(chat_provider_payload($p[1], [])['max_tokens'] === 800);
echo "Connection-probe response validation tests passed.\n";

foreach ([[-1, 'curl_missing'], [6, 'dns_error'], [7, 'connection_error'], [28, 'timeout'], [60, 'tls_error']] as [$errno, $reason]) {
    $r = chat_provider_answer([], [$p[0]], fn() => ['status' => 0, 'body' => [], 'curl_errno' => $errno]);
    check($r['fallback_reason'] === $reason);
    check($r['attempts'][0]['reason'] === $reason);
}
check(chat_provider_failure_reason(400) === 'invalid_request');
check(chat_provider_failure_reason(404) === 'resource_not_found');
$calls = 0;
$r = chat_provider_answer([], $p, function () use (&$calls, $success) {
    return ++$calls === 1 ? ['status' => 429, 'body' => ['error' => ['message' => 'SECRET_SENTINEL']]] : $success;
});
check(count($r['attempts']) === 2 && $r['attempts'][0]['reason'] === 'quota_exceeded' && $r['attempts'][1]['reason'] === '');
check(strpos(json_encode($r), 'SECRET_SENTINEL') === false);
echo "Per-provider diagnostic and secret-redaction tests passed.\n";

$calls = 0;
$r = chat_provider_answer([], $p, function () use (&$calls) {
    $calls++;
    return ['status' => 200, 'body' => ['choices' => [['finish_reason' => 'content_filter']]]];
});
check($calls === 1 && $r['attempts'][0]['reason'] === 'refused');
echo "Content-filter responses stop without rerouting.\n";
