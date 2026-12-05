/** HTTP contract tests, not a claim of browser gameplay. Requires isolated seeded test DB. */
import {createRequire} from 'node:module';
const require=createRequire(import.meta.url);const {request}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const baseURL=process.env.TEST_BASE_URL||'http://127.0.0.1:8000';
const password=process.env.TEST_PASSWORD; if(!password)throw Error('Set TEST_PASSWORD for disposable accounts');
function assert(x,m){if(!x)throw Error(m);}
async function login(email){const c=await request.newContext({baseURL});const html=await(await c.get('/index.php?page=login')).text();const csrf=html.match(/name="csrf" value="([^"]+)"/)[1];const r=await c.post('/index.php?page=login',{form:{csrf,email,password}});assert(r.ok(),'Login');const identity=await(await c.get('/api/logistics/session.php')).json();assert(identity.success,'Identity');return {c,headers:{'X-CSRF-Token':identity.csrf_token}};}
const a=await login(process.env.TEST_EMAIL||'journey.test@example.invalid');const retry=await login(process.env.TEST_EMAIL||'journey.test@example.invalid');const other=await login(process.env.TEST_OTHER_EMAIL||'other.test@example.invalid');
async function post(name,data,code=200,client=a){const r=await client.c.post('/api/logistics/'+name+'.php',{data,headers:client.headers});assert(r.status()===code,`${name}: ${r.status()} ${await r.text()}`);return r.json();}
const anon=await request.newContext({baseURL});assert((await anon.get('/api/logistics/session.php')).status()===401,'Anonymous');assert((await a.c.post('/api/logistics/start.php',{data:{}})).status()===403,'CSRF');
const sid=(await post('start',{scenario_version:'logistics-v1.1',seed:42},201)).session_id;
await post('finish',{session_id:sid,last_seq:0,client_summary:{total:999}},409);
await post('finish',{session_id:sid,last_seq:0},403,other);
console.log('PASS login, anonymous rejection, CSRF, IDOR and early finish rejection');
let seq=0;const log=[];
async function event(type,payload={}){const body={session_id:sid,events:[{seq:++seq,event_id:`${sid}-${seq}`,event_type:type,payload}]};await post('events',body);log.push(body);return body;}
const first={session_id:sid,events:[{seq:++seq,event_id:`${sid}-${seq}`,event_type:'TALK_NPC',payload:{npcId:'supervisor'}}]};
const concurrent=await Promise.all([post('events',first),post('events',first,200,retry)]);assert(concurrent.reduce((n,x)=>n+x.accepted,0)===1,'Concurrent replay duplicated');
const conflict=structuredClone(first);conflict.events[0].payload.npcId='driver';await post('events',conflict,409);
await event('OPEN_WMS');await event('SCAN',{targetId:'TEST-SKU-01'});await event('ADVANCE_PHASE');
await event('RECEIVE_COUNT',{sku:'NB-01',good:9,damaged:1});await event('RECEIVE_COUNT',{sku:'BT-02',good:6,damaged:0});await event('ADVANCE_PHASE');
for(const [palletId,x,z,bx,bz] of [['PAL-NB-GOOD',12,5,4.5,7],['PAL-NB-HOLD',16,5,25.5,7],['PAL-BT-GOOD',20,5,11,7]]){
 await event('PALLET_SCAN',{palletId});await event('FORKLIFT_ENTER');await event('PALLET_LOAD',{palletId,pose:{x,z:z+1.6,yaw:0,forkHeight:.18}});await event('PALLET_DROP',{palletId,pose:{x:bx,z:bz+1.6,yaw:0,forkHeight:.18}});await event('FORKLIFT_EXIT');
}
await event('ADVANCE_PHASE');await event('PICK_ITEM',{orderId:'SO-101',sku:'NB-01',qty:6,locationId:'A01'});await event('PICK_ITEM',{orderId:'SO-101',sku:'BT-02',qty:4,locationId:'B01'});await event('ADVANCE_PHASE');await event('PACK_ORDER',{orderId:'SO-101',packageType:'medium-box'});await event('ADVANCE_PHASE');await event('REPORT_EXCEPTION',{orderId:'SO-103',reason:'Thiếu hàng'});await event('RESOLVE_EXCEPTION',{orderId:'SO-103',resolution:'hold_order'});await event('ADVANCE_PHASE');await event('PICK_ITEM',{orderId:'SO-102',sku:'PN-03',qty:5,locationId:'C01'});await event('PACK_ORDER',{orderId:'SO-102',packageType:'small-box'});await event('DISPATCH_ORDER',{orderId:'SO-101',locationId:'OUT-01'});await event('DISPATCH_ORDER',{orderId:'SO-102',locationId:'OUT-01'});await event('ADVANCE_PHASE');
const survey=Object.fromEntries(['understandingProcess','understandingInventory','understandingException','understandingEnvironment','understandingSkills','interestLevel'].map(k=>[k,4]));
await event('SUBMIT_POST_AND_REFLECTION',{postSurvey:survey,reflection:{favoritePart:'Kiểm hàng',hardestPart:'Lái xe',exceptionReasoning:'Chờ bổ sung',careerInterestAfter:4}});
const reports=await Promise.all([post('finish',{session_id:sid,last_seq:seq,client_summary:{total:999}}),post('finish',{session_id:sid,last_seq:seq,client_summary:{total:0}},200,retry)]);
assert(JSON.stringify(reports[0].report)===JSON.stringify(reports[1].report),'Double finish changed report');assert(reports[0].report.total===80,'Client score trusted');assert((await post('events',log.at(-1))).accepted===0,'Late retry');
console.log('PASS ordered shift replay, concurrent identical event, conflicting event, concurrent finish, late retry, client score ignored');
let html=await(await a.c.get('/index.php?page=dashboard')).text();let config=JSON.parse(html.match(/id="journey-tour-config">(.*?)<\/script>/s)[1]);
const body={status:'paused',seen:'knowledge',revision:config.revision};const saved=await a.c.post('/api/journey-tour.php',{headers:a.headers,data:body});assert(saved.ok(),'Tour save');assert((await retry.c.post('/api/journey-tour.php',{headers:retry.headers,data:body})).status()===409,'Stale tab');
html=await(await a.c.get('/index.php?page=assessment')).text();assert(!html.includes('id="journey-tour-config"'),'Tour during questions');
console.log('PASS tour state independent, stale tab revision rejected, assessments not interrupted');
await Promise.all([a.c.dispose(),retry.c.dispose(),other.c.dispose(),anon.dispose()]);
