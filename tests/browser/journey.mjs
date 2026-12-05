import {createRequire} from 'node:module';import {mkdir} from 'node:fs/promises';
const require=createRequire(import.meta.url);const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const out=process.env.EVIDENCE_DIR||'test-results/journey';await mkdir(out,{recursive:true});
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:['--no-sandbox','--single-process','--no-zygote']});
const context=await browser.newContext({viewport:{width:1440,height:900},reducedMotion:'reduce'});await context.tracing.start({screenshots:true,snapshots:true});
const page=await context.newPage();const errors=[];page.on('pageerror',e=>errors.push(e.message));const base=process.env.TEST_BASE_URL||'http://127.0.0.1:8000';
const assert=(ok,msg)=>{if(!ok)throw Error(msg);};
try{
 await page.goto(base+'/index.php?page=login');await page.fill('[name=email]',process.env.TEST_EMAIL||'journey.test@example.invalid');await page.fill('[name=password]',process.env.TEST_PASSWORD);await page.locator('form').filter({has:page.locator('[name=password]')}).locator('button[type=submit]').click();
 await page.goto(base+'/index.php?page=assessment-hub');
 for(const width of [1440,768,360]){
  await page.setViewportSize({width,height:900});await page.click('#journey-tour-open');await page.waitForTimeout(200);
  const g=await page.evaluate(()=>{const r=document.querySelector('.jt-card').getBoundingClientRect();return {overflow:document.documentElement.scrollWidth>innerWidth,inside:r.left>=0&&r.right<=innerWidth&&r.top>=0&&r.bottom<=innerHeight};});
  assert(!g.overflow&&g.inside,'Tour geometry '+JSON.stringify(g));await page.screenshot({path:out+`/tour-${width}.png`});await page.keyboard.press('Tab');await page.keyboard.press('Escape');assert(await page.locator('.jt-mask').count()===0,'Leaked overlay');console.log('PASS guide geometry/keyboard/Escape',width);
 }
 await page.setViewportSize({width:1440,height:900});await page.goto(base+'/index.php?page=assessment');assert(await page.locator('#journey-guide').count()===0,'Interrupted questions');
 const count=await page.locator('#assessmentForm .question').count();
 for(let i=0;i<count;i++){const q=page.locator('#assessmentForm .question.active');const input=q.locator('input[type=radio]').nth(i%5);const id=await input.getAttribute('id');await q.locator(`label[for="${id}"]`).click();await q.locator(i===count-1?'button[type=submit]':'.next').click();}
 await page.waitForURL(/page=constraints/);await page.locator('.constraints-actions button.btn-primary').click();await page.waitForURL(/page=(result|assessment-result)/,{timeout:60000});
 assert(await page.locator('.jt-card').count()===0,'Results covered');
 const next=await page.locator('[data-tour=journey-action]').getAttribute('href');assert(next.includes('test-big5'),'Holland did not advance to Big Five');console.log('PASS real Holland answers, constraints, saved result, next missing assessment');
 for(const type of ['big5','caas','mbti','eq']){
  await page.goto(base+'/index.php?page=test-'+type);assert(await page.locator('#journey-guide').count()===0,'Guide during psychometric');
  const fieldsets=page.locator('fieldset');for(let i=0;i<await fieldsets.count();i++)await fieldsets.nth(i).locator('label').nth(i%5).click();
  await page.getByRole('button',{name:/Lưu & xem kết quả/}).click();await page.waitForURL(new RegExp('page=assessment-result&type='+type));assert(await page.locator('.jt-card').count()===0,'Result covered '+type);console.log('PASS real assessment save and result',type);
 }
 assert((await page.locator('[data-tour=journey-action]').getAttribute('href')).includes('assessment-report'),'Final report link');await page.locator('[data-tour=journey-action]').click();await page.waitForURL(/page=assessment-report/);assert(await page.locator('.jt-card').count()===0,'Final report covered');
 await page.reload();assert(await page.locator('#journey-guide').count()===1,'Lost guide on reload');
 assert(errors.length===0,'Browser errors '+errors.join(';'));console.log('PASS all five assessments, result-first guidance and refresh');
}catch(e){await page.screenshot({path:out+'/failure.png',fullPage:true});throw e;}
finally{await context.tracing.stop({path:out+'/trace.zip'});await browser.close();}
