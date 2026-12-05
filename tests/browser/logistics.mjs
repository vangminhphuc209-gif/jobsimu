/** Real keyboard/pointer smoke. Diagnostics is a read-only clone; never inject gameplay state. */
import { createRequire } from 'node:module';
import { mkdir } from 'node:fs/promises';
const require=createRequire(import.meta.url);
const {chromium}=require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const output=process.env.EVIDENCE_DIR || 'test-results/logistics';await mkdir(output,{recursive:true});
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,headless:true,args:['--no-sandbox','--single-process','--no-zygote','--enable-unsafe-swiftshader']});
const context=await browser.newContext({viewport:{width:1000,height:700}});
await context.tracing.start({screenshots:true,snapshots:false});
const page=await context.newPage();const errors=[];page.on('pageerror',e=>errors.push(e.message));
const snap=()=>page.evaluate(()=>window.logisticsDiagnostics);
const hold=async(key,ms)=>{await page.keyboard.down(key);await page.waitForTimeout(ms);await page.keyboard.up(key);await page.waitForTimeout(120);};
const angle=d=>Math.atan2(Math.sin(d),Math.cos(d));
function assert(ok,msg){if(!ok)throw Error(msg);}
async function face(x,z,pitch=0){
 for(let i=0;i<30;i++){const a=(await snap()).player;const d=angle(Math.atan2(x-a.x,z-a.z)-a.yaw);if(Math.abs(d)<.035)break;await hold(d>0?'c':'q',Math.max(25,Math.min(700,Math.abs(d)/1.6*1000)));}
 for(let i=0;i<12;i++){const d=pitch-(await snap()).player.pitch;if(Math.abs(d)<.035)break;await hold(d>0?'k':'i',Math.max(20,Math.min(500,Math.abs(d)*1000)));}
}
async function walk(x,z){
 for(let i=0;i<65;i++){const a=(await snap()).player;const dist=Math.hypot(a.x-x,a.z-z);if(dist<.32)return;await face(x,z);await hold('w',Math.min(500,dist*180));const n=(await snap()).player;if(Math.hypot(n.x-a.x,n.z-a.z)<.008)throw Error('Walk blocked '+JSON.stringify(n));}
 throw Error('Walk timeout '+x+','+z);
}
async function interact(id,x,z,pitch){await face(x,z,pitch);await page.waitForTimeout(180);const s=await snap();assert(s.target?.interactId===id,'Expected '+id+', saw '+JSON.stringify(s));await page.keyboard.press('e');await page.waitForTimeout(200);}
async function turnVehicle(yaw){for(let i=0;i<40;i++){const d=angle(yaw-(await snap()).vehicle.yaw);if(Math.abs(d)<.025)return;await hold(d>0?'a':'d',Math.max(25,Math.min(600,Math.abs(d)/.85*1000)));}throw Error('Vehicle turn blocked '+JSON.stringify(await snap()));}
async function drive(x,z,reverse=false){
 for(let i=0;i<100;i++){const v=(await snap()).vehicle;const dist=Math.hypot(v.x-x,v.z-z);if(dist<.18)return;await turnVehicle(Math.atan2(x-v.x,z-v.z)+(reverse?0:Math.PI));await hold(reverse?'s':'w',Math.min(650,dist/(v.load?1.1:1.8)*1000));const n=(await snap()).vehicle;if(Math.hypot(n.x-v.x,n.z-v.z)<.008)throw Error('Vehicle blocked '+JSON.stringify(n));}
 throw Error('Drive timeout');
}
try {
 await page.goto((process.env.GAME_URL||'http://127.0.0.1:5174/')+'?diagnostics=1&quality=low');await page.click('#start-new');await page.click('#pre-skip');
 await walk(5.3,4.5);await interact('supervisor',6.5,2.6,.12);await page.click('#npc-ok');
 assert(Math.abs((await snap()).player.y-1.65)<.1,'Eye height');
 await walk(3,3.4);await interact('TEST-SKU-01',2.2,1.8,.55);
 await page.click('#btn-wms');await page.click('#wms-advance-btn');assert((await snap()).phase==='receiving','Tutorial not complete');await page.click('#wms-close-btn');console.log('PASS briefing with physical NPC/sample interaction');
 await walk(8,5.8);await walk(12,6.7);await interact('PAL-NB-GOOD',12,5,.58);
 await page.click('#btn-wms');await page.click('[data-tab=receiving]');await page.fill('#rec-nb-good','9');await page.fill('#rec-nb-dmg','1');await page.click('#btn-rec-nb');await page.fill('#rec-bt-good','6');await page.fill('#rec-bt-dmg','0');await page.click('#btn-rec-bt');await page.click('[data-tab=overview]');await page.click('#wms-advance-btn');await page.click('#wms-close-btn');
 await walk(14.2,6.7);await walk(14.2,12.5);await interact('forklift',15,13,.3);
 for(const c of ['isolate','split','stop'])await page.click(`[data-choice=${c}]`);await page.click('#equipment-close');await interact('forklift',15,13,.3);
 assert((await snap()).vehicle.occupied,'Failed to enter forklift');
 await drive(14.4,12.5);await drive(14.4,7.3);await drive(12,7.3);await turnVehicle(0);await drive(12,6.65);
 await page.keyboard.press('g');await page.waitForTimeout(250);assert((await snap()).vehicle.load==='PAL-NB-GOOD','Failed pickup');
 await hold('r',550);assert((await snap()).vehicle.forkHeight>.3,'Fork lift failed');await page.keyboard.press('g');assert((await snap()).vehicle.load==='PAL-NB-GOOD','Raised fork drop allowed');await hold('f',800);
 // Back out before crossing the dock; place while facing the storage floor bay.
 await drive(12,7.5,true);await drive(7.5,7.5);await drive(6.15,7.0);await turnVehicle(Math.PI/2);await page.keyboard.press('g');await page.waitForTimeout(250);
 assert((await snap()).pallets['PAL-NB-GOOD'].location==='stored','Failed placement');
 const before=(await snap()).vehicle;await page.click('#btn-pause');await hold('w',400);const after=(await snap()).vehicle;assert(before.x===after.x&&before.z===after.z,'Vehicle moved while paused');await page.click('#p-resume');await page.keyboard.press('e');assert(!(await snap()).vehicle.occupied,'Failed safe exit');
 await page.screenshot({path:output+'/pallet-stored.png'});console.log('PASS forklift enter, drive, lift, invalid drop, placement, pause, exit');
 await page.reload();await page.click('#start-resume');assert((await snap()).pallets['PAL-NB-GOOD'].location==='stored','Reload lost pallet');console.log('PASS reload keeps stored pallet');
 assert(errors.length===0,'Browser exceptions '+errors.join(';'));
} catch(e){await page.screenshot({path:output+'/failure.png'});console.log('SNAPSHOT',await snap());throw e;}
finally{await context.tracing.stop({path:output+'/trace.zip'});await browser.close();}
