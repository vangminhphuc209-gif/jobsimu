<?php
declare(strict_types=1);
require_once __DIR__.'/../app/logistics-validator.php';
$s=logistics_initial_verified_state();$seq=0;
function act(string $type,array $a=[]):void { global $s,$seq;$s=logistics_replay_action($s,$type,$a,++$seq); }
function blocked(string $type,array $a=[]):void {global $s,$seq;try{logistics_replay_action($s,$type,$a,$seq+1);throw new RuntimeException('Accepted '.$type);}catch(DomainException $e){echo "PASS rejects $type\n";}}
blocked('ADVANCE_PHASE');blocked('SUBMIT_POST_AND_REFLECTION');
blocked('SCENARIO_DECISION',['challengeId'=>'packaging','choice'=>'fitted']);
act('TALK_NPC',['npcId'=>'supervisor']);act('OPEN_WMS');act('SCAN',['targetId'=>'TEST-SKU-01']);act('ADVANCE_PHASE');
blocked('RECEIVE_COUNT',['sku'=>'NB-01','good'=>10,'damaged'=>0]);
act('RECEIVE_COUNT',['sku'=>'NB-01','good'=>9,'damaged'=>1]);blocked('RECEIVE_COUNT',['sku'=>'NB-01','good'=>9,'damaged'=>1]);act('RECEIVE_COUNT',['sku'=>'BT-02','good'=>6,'damaged'=>0]);act('ADVANCE_PHASE');
foreach([['PAL-NB-GOOD',12,5,4.5,7],['PAL-NB-HOLD',16,5,25.5,7],['PAL-BT-GOOD',20,5,11,7]] as [$id,$x,$z,$bx,$bz]) {
 act('PALLET_SCAN',['palletId'=>$id]);act('FORKLIFT_ENTER');
 $payload=['palletId'=>$id,'pose'=>['x'=>$x,'z'=>$z+1.6,'yaw'=>0,'forkHeight'=>.18]];
 act('PALLET_LOAD',$payload);blocked('PALLET_LOAD',$payload);blocked('PALLET_DROP',$payload);
 $payload['pose']['x']=$bx;$payload['pose']['z']=$bz+1.6;act('PALLET_DROP',$payload);blocked('PALLET_DROP',$payload);act('FORKLIFT_EXIT');
}
act('ADVANCE_PHASE');act('PICK_ITEM',['orderId'=>'SO-101','sku'=>'NB-01','qty'=>6,'locationId'=>'A01']);act('PICK_ITEM',['orderId'=>'SO-101','sku'=>'BT-02','qty'=>4,'locationId'=>'B01']);act('ADVANCE_PHASE');
act('SCENARIO_DECISION',['challengeId'=>'packaging','choice'=>'fitted']);
blocked('SCENARIO_DECISION',['challengeId'=>'packaging','choice'=>'spacious']);
act('PACK_ORDER',['orderId'=>'SO-101','packageType'=>'medium-box']);act('ADVANCE_PHASE');blocked('RESOLVE_EXCEPTION',['orderId'=>'SO-103','resolution'=>'partial_dispatch']);
act('REPORT_EXCEPTION',['orderId'=>'SO-103','reason'=>'Thiếu hàng']);act('RESOLVE_EXCEPTION',['orderId'=>'SO-103','resolution'=>'partial_dispatch']);act('ADVANCE_PHASE');
act('PICK_ITEM',['orderId'=>'SO-102','sku'=>'PN-03','qty'=>5,'locationId'=>'C01']);act('PACK_ORDER',['orderId'=>'SO-102','packageType'=>'small-box']);
act('DISPATCH_ORDER',['orderId'=>'SO-101','locationId'=>'OUT-01']);blocked('DISPATCH_ORDER',['orderId'=>'SO-101','locationId'=>'OUT-01']);act('DISPATCH_ORDER',['orderId'=>'SO-102','locationId'=>'OUT-01']);act('ADVANCE_PHASE');
$survey=array_fill_keys(['understandingProcess','understandingInventory','understandingException','understandingEnvironment','understandingSkills','interestLevel'],4);
act('SUBMIT_POST_AND_REFLECTION',['postSurvey'=>$survey,'reflection'=>['favoritePart'=>'Kiểm hàng','hardestPart'=>'Lái xe','exceptionReasoning'=>'Chờ xác nhận','careerInterestAfter'=>4]]);
$report=logistics_verified_report($s);if($report['total']!==80)throw new RuntimeException('Wrong score');
blocked('SUBMIT_POST_AND_REFLECTION');echo "PASS full verified shift, bounded score, self-report separation\n";
