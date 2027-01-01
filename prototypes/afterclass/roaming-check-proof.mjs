// Isolated real Edge proof. Fixtures select authored routes/participants; all shown cards,
 // eligibility, actual checks, choice completion and receipts use the production Click.
import {mkdir,writeFile} from 'node:fs/promises'
import {resolve,join} from 'node:path'
import {pathToFileURL} from 'node:url'
import assert from 'node:assert/strict'
import {createServer} from 'vite'
const {chromium}=await import(process.env.AFTERCLASS_PLAYWRIGHT?pathToFileURL(resolve(process.env.AFTERCLASS_PLAYWRIGHT)).href:'playwright-core')
const dir=resolve('.test-artifacts','afterclass-roaming-checks');await mkdir(dir,{recursive:true})
const server=await createServer({root:resolve('prototypes/afterclass'),server:{host:'127.0.0.1',port:0,open:false},logLevel:'error'});await server.listen()
let browser
const reports=[]
try{
 browser=await chromium.launch({channel:process.env.AFTERCLASS_BROWSER??'msedge',headless:true})
 async function fixture(event){
  const page=await browser.newPage({viewport:{width:1440,height:900},reducedMotion:'reduce'}),errors=[]
  page.on('pageerror',e=>errors.push(e.message));await page.goto(server.resolvedUrls.local[0])
  const by=a=>page.locator('[data-act="'+a+'"]:visible').first()
  for(const a of ['area2','detail','roam-start'])await by(a).click()
  const setup=await page.evaluate(async event=>{
   const {restore}=await import('./engine.ts'),{playback,playbackToken}=await import('./roaming-play.ts')
   const key='ac.prototype.daylight.v3',g=restore(localStorage.getItem(key)),w=g.w[0],r=w.roam,s=r.session
   function force(d){if(!playback(w,playbackToken(w),undefined,{manual:true,directive:d}))throw Error('fixture route failed '+JSON.stringify(d))}
   force({site:'office'})
   if(event!=='find'&&event!=='service'){force({leave:true});force(event==='directions'?{node:'meet',site:'plaza'}:{node:'rest',site:'shop'})}
   if(event==='service'){r.rng=7;s.companions=[0]}
   force({member:event==='find'?'drawer':event})
   if(event==='find'){r.teacherStats[3]=0;s.companions=[0];localStorage.setItem('ac.afterclass.attributes.v1.0.0',JSON.stringify([800,800,800,800,800,800]));r.rng=1}
   if(event==='carry')s.companions=[1]
   return JSON.stringify(g)
  },event)
  await page.addInitScript(raw=>{if(!sessionStorage.checkFixture){localStorage.setItem('ac.prototype.daylight.v3',raw);sessionStorage.checkFixture='1'}},setup)
  await page.reload();await page.waitForSelector('.roamPress')
  const read=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('ac.prototype.daylight.v3')).w[0])
  assert.equal((await read()).roam.session?.action?.id,event);assert.equal((await read()).roam.completed,0)
  const click=()=>page.locator('.roamPress:visible').click()
  async function until(test,limit=120){for(let i=0;i<limit;i++){if(test(await read()))return;await click()}throw Error('too many Clicks')}
  const screenshot=tag=>page.screenshot({path:join(dir,tag+'.png'),animations:'disabled'})
  async function pick(label){
   const choice=page.locator('.decisions button:not([disabled])').filter({hasText:label})
   await choice.click()
   const before=await read()
   // If availability changed, first click reestablishes the offered list rather than using a stale index.
   if(before.roam.session?.cue?.selected===undefined)await choice.click()
   await until(w=>w.roam.completed===1)
  }
  return {page,errors,read,click,until,screenshot,pick}
 }
 {
  const f=await fixture('find')
  await f.until(w=>w.roam.session?.cue?.phase==='check')
  let w=await f.read();assert.equal(w.roam.completed,0)
  assert.equal(w.roam.lastCheck.helper,0);assert.deepEqual(w.roam.lastCheck.cards.map(c=>c.actor),['teacher',0])
  assert.equal(await f.page.locator('.encHangingCard .tripCard').count(),1)
   const opponent=f.page.locator('.roamCheckOpponent [data-inspect-card]').first();assert.equal(await opponent.count(),1);assert.equal(await opponent.locator('.cardBand').getAttribute('data-grade'),'D')
   const frozen=JSON.stringify(w.roam);await opponent.hover();await f.page.waitForSelector('.inspectCardPreview:not([hidden]) .inspectMediumCard');await f.screenshot('opponent-hover')
   await opponent.click();await f.page.waitForSelector('.inspectCardPreview.inspectLarge:not([hidden])');assert.match(await f.page.locator('.inspectCardPreview').innerText(),/难度 2/);await f.screenshot('opponent-large');assert.equal(JSON.stringify((await f.read()).roam),frozen)
   await f.page.locator('.inspectClose').click();assert.equal(await f.page.locator('.inspectCardPreview:not([hidden])').count(),0)
  const save=JSON.stringify(w.roam),token=await f.page.locator('.roamPress').getAttribute('data-act')
  await f.page.reload();await f.page.waitForSelector('.roamPress');assert.equal(JSON.stringify((await f.read()).roam),save)
  await f.click()
  const progressed=JSON.stringify((await f.read()).roam)
  await f.page.locator('.roamPress').evaluate((el,old)=>{const current=el.dataset.act;el.dataset.act=old;el.click();el.dataset.act=current},token)
  assert.equal(JSON.stringify((await f.read()).roam),progressed)
  await f.until(w=>w.messages.filter(m=>m.checkCard).length===2)
  assert.equal(await f.page.locator('.encHangingCard .tripCard').count(),3)
  const own=f.page.locator('.roamCheckAction [data-inspect-card]').last();await own.hover();await f.page.waitForSelector('.inspectCardPreview:not([hidden]) .inspectMediumCard');await own.click();assert.match(await f.page.locator('.inspectCardPreview').innerText(),/协助/);await f.screenshot('assistant-card-large');await f.page.keyboard.press('Escape');await f.screenshot('ordinary-assist')
  await f.until(w=>w.roam.completed===1)
  const result=f.page.locator('.checkResultCard [data-inspect-card]');assert.equal(await result.count(),1)
  assert.match(await result.innerText(),/顺利/);await result.click();await f.page.waitForSelector('.inspectCardPreview.inspectLarge:not([hidden])');await f.screenshot('check-effective-grade');await f.page.locator('.inspectClose').click()
  const card=await f.page.locator('.encHangingCard .tripCard').first().getAttribute('aria-label')
  await f.page.reload();await f.page.waitForSelector('.roamPress')
  assert.equal(await f.page.locator('.encHangingCard .tripCard').first().getAttribute('aria-label'),card)
  await f.until(w=>!w.roam.session?.cue)
  assert.equal((await f.read()).roam.completed,1);assert.deepEqual(f.errors,[])
  reports.push({event:'find',helper:0,cards:2,reload:true,staleInputRejected:true,errors:f.errors})
  await f.page.close()
 }
 {
  const f=await fixture('directions')
  await f.until(w=>w.roam.session?.cue?.phase==='choice')
  assert.equal(await f.page.locator('.choiceLocked').count(),1)
  assert.match(await f.page.locator('.choiceLocked').innerText(),/引导话题/)
  assert.ok(await f.page.locator('.decisions button:not([disabled])').count()>=2)
  await f.screenshot('silver-locked')
  const seed=(await f.read()).roam.rng
  await f.page.addInitScript(()=>{if(sessionStorage.checkSilver)return;const key='ac.prototype.daylight.v3',g=JSON.parse(localStorage.getItem(key));g.w[0].roam.session.companions=[2];localStorage.setItem(key,JSON.stringify(g));sessionStorage.checkSilver='1'})
  await f.page.reload();await f.page.waitForSelector('.decisions')
  assert.equal(await f.page.locator('.choiceLocked').count(),0)
  await f.pick('用地标梳理路线')
  const w=await f.read();assert.equal(w.roam.rng,seed);assert.equal(w.roam.lastCheck.mode,'silver');assert.equal(w.roam.lastCheck.cards[0].id,'引导话题')
  await f.until(w=>!w.roam.session?.cue)
  assert.match(await f.page.locator('.roamCheckAction .encHangingCard .tripCard').innerText(),/梳理路线/)
  assert.match(await f.page.locator('.roamCheckBadge').innerText(),/特殊解法/)
  await f.screenshot('silver-result');assert.deepEqual(f.errors,[])
  reports.push({event:'directions',lockedThenAvailable:true,special:true,noLuck:true,errors:f.errors})
  await f.page.close()
 }
 {
  const f=await fixture('carry')
  await f.until(w=>w.roam.session?.cue?.phase==='choice')
  await f.pick('两人协作搬起整摞纸箱')
  const w=await f.read();assert.equal(w.roam.lastCheck.mode,'combo')
  assert.deepEqual(w.roam.lastCheck.cards.map(c=>c.id),['挥击','保护队友'])
  await f.until(w=>!w.roam.session?.cue)
  assert.equal(await f.page.locator('.encHangingCard .tripCard').count(),3)
  await f.screenshot('combo-result');assert.deepEqual(f.errors,[])
  reports.push({event:'carry',cards:2,completed:w.roam.completed,errors:f.errors})
  await f.page.close()
 }
 {
   const f=await fixture('service')
   await f.until(w=>w.messages.some(m=>m.interaction?.kind==='action'&&m.interaction.played))
   const card=f.page.locator('.encHeader [data-inspect-card]').first()
   assert.ok(await card.count())
   const bars=await f.page.locator('.encTrack i').evaluateAll(els=>els.map(e=>getComputedStyle(e).backgroundImage))
   assert.equal(bars.length,2);assert.ok(bars.every(x=>x.includes('linear-gradient')));assert.notEqual(bars[0],bars[1])
   await f.screenshot('attribute-meter-colors')
   const snapshot=JSON.stringify((await f.read()).roam)
   await card.hover();await f.page.waitForSelector('.inspectCardPreview:not([hidden]) .inspectMediumCard')
   await card.click();await f.page.waitForSelector('.inspectCardPreview.inspectLarge:not([hidden])')
   await f.screenshot('encounter-hud-card-large');assert.equal(JSON.stringify((await f.read()).roam),snapshot)
   await f.page.locator('.inspectClose').click();await f.click();assert.deepEqual(f.errors,[])
   reports.push({event:'service',hudHoverAndClick:true,readOnly:true,errors:f.errors})
   await f.page.close()
 }
 console.log(JSON.stringify(reports,null,2));await writeFile(join(dir,'result.json'),JSON.stringify(reports,null,2))
}finally{await browser?.close();await server.close()}
