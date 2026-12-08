<?php
declare(strict_types=1);
/** Server business replay. Geometry is client-reported, never evidence of physical driving skill. */
function logistics_initial_verified_state(): array {
    return ['phase'=>'briefing','tutorial'=>[],'counts'=>[],'stored'=>[],'scans'=>[],'load'=>null,'occupied'=>false,'picked'=>[], 'packed'=>[], 'dispatched'=>[], 'exception'=>null,'resolution'=>null,'equipment'=>['forklift'=>0,'tug'=>0], 'hints'=>0,'assisted'=>0,'pre'=>null,'post'=>null,'knowledge'=>null,'reflection'=>null,'evidence'=>[]];
}
function logistics_check(bool $ok, string $message): void { if (!$ok) throw new DomainException($message); }
function logistics_survey_valid($answers): bool {
    if (!is_array($answers)) return false;
    foreach (['understandingProcess','understandingInventory','understandingException','understandingEnvironment','understandingSkills','interestLevel'] as $key) if (!isset($answers[$key]) || !is_int($answers[$key]) || $answers[$key]<1 || $answers[$key]>5) return false;
    return true;
}
function logistics_replay_action(array $s, string $type, array $a, int $seq): array {
    logistics_check($s['phase'] !== 'completed', 'Session already completed');
    $phase=$s['phase'];
    $pallets=['PAL-NB-GOOD'=>['NB-01',9,'A01',12,5],'PAL-NB-HOLD'=>['NB-01',1,'HOLD-01',16,5],'PAL-BT-GOOD'=>['BT-02',6,'B01',20,5]];
    $orders=['SO-101'=>['NB-01'=>6,'BT-02'=>4],'SO-102'=>['PN-03'=>5]];
    $shelves=['NB-01'=>'A01','BT-02'=>'B01','PN-03'=>'C01'];
    switch($type) {
    case 'SCENARIO_DECISION':
        $rules=['packaging'=>['packing',['fitted','spacious']], 'priority'=>['exception',['partial','wait']], 'handover'=>['dispatch',['written','joint']]];
        $id=$a['challengeId']??''; $choice=$a['choice']??'';
        logistics_check(is_string($id)&&isset($rules[$id])&&$phase===$rules[$id][0]&&is_string($choice)&&in_array($choice,$rules[$id][1],true)&&!isset($s['decisions'][$id]),'Invalid or repeated decision');
        $s['decisions'][$id]=$choice;break;
    case 'SUBMIT_PRE_SURVEY':
        logistics_check($phase==='briefing' && logistics_survey_valid($a['answers']??null),'Invalid pre-survey');$s['pre']=$a['answers'];break;
    case 'TALK_NPC':
        logistics_check(in_array($a['npcId']??'', ['supervisor','worker','driver'],true),'Unknown NPC');
        if($a['npcId']==='supervisor')$s['tutorial']['supervisor']=true;break;
    case 'OPEN_WMS': $s['tutorial']['wms']=true;break;
    case 'SCAN':
        logistics_check(in_array($a['targetId']??'', ['TEST-SKU-01','IN-01','A01','B01','C01','HOLD-01','PACK-01','OUT-01','WMS-PC-01'],true),'Unknown scan target');
        if($phase==='briefing' && $a['targetId']==='TEST-SKU-01')$s['tutorial']['scan']=true;break;
    case 'RECEIVE_COUNT':
        $sku=$a['sku']??'';$expected=['NB-01'=>[9,1],'BT-02'=>[6,0]];
        logistics_check($phase==='receiving' && isset($expected[$sku]) && !isset($s['counts'][$sku]) && [$a['good']??null,$a['damaged']??null]===$expected[$sku],'Invalid or repeated count');
        $s['counts'][$sku]=true;break;
    case 'FORKLIFT_ENTER':
    case 'FORKLIFT_EXIT':
        $enter=$type==='FORKLIFT_ENTER';
        logistics_check(in_array($phase,['briefing','putaway'],true) && $s['occupied']!==$enter,'Invalid vehicle mode');$s['occupied']=$enter;break;
    case 'PALLET_SCAN':
        $id=$a['palletId']??'';logistics_check(isset($pallets[$id])&&!$s['occupied']&&!isset($s['stored'][$id])&&$s['load']!==$id,'Invalid pallet scan');$s['scans'][$id]=true;break;
    case 'PALLET_LOAD':
    case 'PALLET_DROP':
        $id=$a['palletId']??''; $p=$pallets[$id]??null;$pose=$a['pose']??[];
        logistics_check($phase==='putaway' && $s['occupied'] && $p!==null && isset($s['counts'][$p[0]]) && isset($s['scans'][$id]),'Pallet prerequisites missing');
        foreach(['x','z','yaw','forkHeight'] as $k)logistics_check(isset($pose[$k]) && is_numeric($pose[$k]) && is_finite((float)$pose[$k]),'Invalid client pose');
        logistics_check($pose['x']>=.3&&$pose['x']<=29.7&&$pose['z']>=.3&&$pose['z']<=21.7&&$pose['forkHeight']>=.18&&$pose['forkHeight']<=.3,'Unsafe docking pose');
        $tx=$pose['x']-sin($pose['yaw'])*1.6;$tz=$pose['z']-cos($pose['yaw'])*1.6;
        if($type==='PALLET_LOAD') {
            logistics_check($s['load']===null&&!isset($s['stored'][$id])&&hypot($tx-$p[3],$tz-$p[4])<=.85&&cos($pose['yaw'])>=.85,'Invalid pickup');$s['load']=$id;
        } else {
            $bays=['A01'=>[4.5,7],'B01'=>[11,7],'HOLD-01'=>[25.5,7]];$b=$bays[$p[2]];
            logistics_check($s['load']===$id&&!isset($s['stored'][$id])&&hypot($tx-$b[0],$tz-$b[1])<=.9,'Invalid placement');$s['stored'][$id]=true;$s['load']=null;
        }break;
    case 'PICK_ITEM':
        $id=$a['orderId']??'';$sku=$a['sku']??'';$qty=$a['qty']??0;
        logistics_check(in_array($phase,['picking','dispatch'],true)&&isset($orders[$id][$sku])&&is_int($qty)&&$qty>0&&($a['locationId']??'')===$shelves[$sku], 'Invalid pick');
        $total=($s['picked'][$id][$sku]??0)+$qty;logistics_check($total<=$orders[$id][$sku]&&!isset($s['packed'][$id]),'Pick exceeds order');$s['picked'][$id][$sku]=$total;break;
    case 'PACK_ORDER':
        $id=$a['orderId']??'';
        logistics_check(in_array($phase,['packing','dispatch'],true)&&isset($orders[$id])&&!isset($s['packed'][$id])&&in_array($a['packageType']??'',['small-box','medium-box','large-box'],true),'Invalid pack');
        foreach($orders[$id] as $sku=>$qty)logistics_check(($s['picked'][$id][$sku]??0)===$qty,'Incomplete pick');$s['packed'][$id]=true;break;
    case 'REPORT_EXCEPTION':
        logistics_check($phase==='exception'&&($a['orderId']??'')==='SO-103'&&$s['exception']===null&&is_string($a['reason']??null)&&strlen(trim($a['reason']))>0&&strlen($a['reason'])<=1000,'Invalid exception');$s['exception']=$a['reason'];break;
    case 'RESOLVE_EXCEPTION':
        logistics_check($phase==='exception'&&($a['orderId']??'')==='SO-103'&&$s['exception']!==null&&$s['resolution']===null&&in_array($a['resolution']??'',['hold_order','partial_dispatch'],true),'Invalid resolution');$s['resolution']=$a['resolution'];break;
    case 'DISPATCH_ORDER':
        $id=$a['orderId']??'';logistics_check($phase==='dispatch'&&($a['locationId']??'')==='OUT-01'&&isset($s['packed'][$id])&&!isset($s['dispatched'][$id]),'Invalid dispatch');$s['dispatched'][$id]=true;break;
    case 'EQUIPMENT_DECISION':
        $id=$a['equipment']??'';$rules=['forklift'=>['isolate','split','stop'],'tug'=>['lock','labelled','route']];$steps=['inspect','plan','release'];
        logistics_check(isset($rules[$id])&&$phase===($id==='forklift'?'putaway':'dispatch'),'Equipment phase');$i=$s['equipment'][$id];
        logistics_check($i<3&&($a['step']??'')===$steps[$i]&&($a['choice']??'')===$rules[$id][$i],'Equipment decision');$s['equipment'][$id]++;break;
    case 'USE_HINT': $s['hints']++;break;
    case 'ADVANCE_PHASE':
        $phases=['briefing','receiving','putaway','picking','packing','exception','dispatch','reflection','completed'];
        $ready=[
          'briefing'=>count($s['tutorial'])===3,'receiving'=>count($s['counts'])===2,'putaway'=>count($s['stored'])===3&&!$s['occupied'],
          'picking'=>($s['picked']['SO-101']['NB-01']??0)===6&&($s['picked']['SO-101']['BT-02']??0)===4,
          'packing'=>isset($s['packed']['SO-101']),'exception'=>$s['resolution']!==null,'dispatch'=>count($s['dispatched'])===2,'reflection'=>false];
        // Assisted shortcuts remain local exploration and cannot create a verified completion.
        logistics_check(!empty($ready[$phase]),'Phase prerequisites missing');$s['phase']=$phases[array_search($phase,$phases,true)+1];break;
    case 'SUBMIT_POST_AND_REFLECTION':
        $ref=$a['reflection']??null;logistics_check($phase==='reflection'&&logistics_survey_valid($a['postSurvey']??null)&&is_array($ref),'Invalid reflection phase');
        foreach(['favoritePart','hardestPart','exceptionReasoning'] as $k)logistics_check(is_string($ref[$k]??null)&&strlen(trim($ref[$k]))>0&&strlen($ref[$k])<=2000,'Reflection required');
        logistics_check(is_int($ref['careerInterestAfter']??null)&&$ref['careerInterestAfter']>=1&&$ref['careerInterestAfter']<=5,'Invalid interest');
        $k=$a['knowledgeCheck']??null;
        if(is_array($k)&&isset($k['availableStock'],$k['damagedPolicy'])&&is_int($k['availableStock'])&&is_string($k['damagedPolicy']))$s['knowledge']=['answered'=>$k['availableStock']>0&&$k['damagedPolicy']!=='unknown','correct'=>(int)($k['availableStock']===14)+(int)($k['damagedPolicy']==='hold'),'max'=>2];
        $s['post']=$a['postSurvey'];$s['reflection']=$ref;$s['phase']='completed';break;
    default: throw new DomainException('Unsupported event');
    }
    $s['evidence'][]=['seq'=>$seq,'type'=>$type];
    return $s;
}
function logistics_replay_events(array $events): array {
    $s=logistics_initial_verified_state();
    foreach($events as $ev)$s=logistics_replay_action($s,$ev['event_type'],json_decode($ev['payload_json'],true)?:[],(int)$ev['seq']);
    return $s;
}
function logistics_verified_report(array $s): array {
    logistics_check($s['phase']==='completed','Incomplete shift');
    return ['rubric_version'=>'logistics-rubric-v3','scenario_version'=>'logistics-v1.1',
      'task_points'=>['receiving'=>15,'putaway'=>15,'picking'=>15,'packing'=>10,'exception'=>15,'dispatch'=>10,'forklift'=>$s['equipment']['forklift']===3?10:0,'tug'=>$s['equipment']['tug']===3?10:0],
      'total'=>80+($s['equipment']['forklift']===3?10:0)+($s['equipment']['tug']===3?10:0),
      'evidence'=>$s['evidence'],'hints'=>$s['hints'],'knowledge_check'=>$s['knowledge'],'decisions'=>$s['decisions']??[],
      'limits'=>['business'=>'server-validated','geometry'=>'client-reported','interest'=>'self-reported','career_fit_percent'=>null]];
}
