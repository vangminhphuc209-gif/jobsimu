<?php
declare(strict_types=1);
require_once __DIR__.'/../app/journey-tour.php';
function check($actual,$expected,$label){if($actual!==$expected)throw new RuntimeException($label.': '.json_encode($actual));echo "PASS $label\n";}
$p=['completed_count'=>0,'next_step'=>['key'=>'holland','route'=>'assessment','short_name'=>'Holland'],'latest_holland'=>null];
check(journey_tour_next($p,[],false,false)[0],'knowledge','new student starts at knowledge');
check(journey_tour_next($p,['knowledge'=>true],false,false)[1],'assessment','guidance knowledge visit does not finish assessment');
$p['latest_holland']=['id'=>7,'constraint_answers'=>null];check(journey_tour_next($p,[],false,false)[1],'constraints&id=7','resume unfinished constraints without retake');
$p['completed_count']=3;$p['next_step']=['key'=>'mbti','route'=>'test-mbti','short_name'=>'MBTI'];check(journey_tour_next($p,[],false,false)[1],'test-mbti','existing student resumes missing assessment');
$p['next_step']=null;$p['completed_count']=5;check(journey_tour_next($p,[],false,false)[1],'assessment-report','completed assessments lead to report');
check(journey_tour_next($p,['report'=>true],false,false)[1],'simulations','viewing guide cannot complete simulation');
check(journey_tour_next($p,['report'=>true],true,false)[1],'lookup','verified simulation leads to lookup');
check(journey_tour_next($p,['report'=>true,'lookup'=>true],true,false)[1],'compare','comparison follows lookup');
check(journey_tour_next($p,['report'=>true,'lookup'=>true,'compare'=>true],true,true)[1],'ai-roadmap','existing plan remains available');
