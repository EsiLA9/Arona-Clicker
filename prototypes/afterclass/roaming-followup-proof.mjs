// Actual browser Click progression of a normal follow-up. Only the fixture route/seed is selected.
import {mkdir,writeFile} from 'node:fs/promises'
import {resolve,join} from 'node:path'
import {pathToFileURL} from 'node:url'
import assert from 'node:assert/strict'
import {createServer} from 'vite'
const {chromium}=await import(process.env.AFTERCLASS_PLAYWRIGHT?pathToFileURL(resolve(process.env.AFTERCLASS_PLAYWRIGHT)).href:'playwright-core')
const dir=resolve('.test-artifacts','afterclass-roaming-followup');await mkdir(dir,{recursive:true})
const server=await createServer({root:resolve('prototypes/afterclass'),server:{host:'127.0.0.1',port:0,open:false},logLevel:'error'});await server.listen()
let browser
try{
 browser=await chromium.launch({channel:process.env.AFTERCLASS_BROWSER??'msedge',headless:true})
 const page=await browser.newPage({viewport:{width:1440,height:900},reducedMotion:'reduce'}),errors=[]
 page.on('pageerror',e=>errors.push(e.message));await page.goto(server.resolvedUrls.local[0])
 const by=a=>page.locator('[data-act="'+a+'"]:visible').first()
 for(const a of ['area2','detail','roam-start'])await by(a).click()
 const fixture=await page.evaluate(async()=>{
  const {restore}=await import('./engine.ts'),{playback,playbackToken}=await import('./roaming-play.ts')
  const g=restore(localStorage.getItem('ac.prototype.daylight.v3')),w=g.w[0]
  function step(d){if(!playback(w,playbackToken(w),undefined,{manual:true,directive:d}))throw Error('fixture '+JSON.stringify(d))}
  step({site:'office'});step({member:'clock'});for(let i=0;i<12&&w.roam.session.action;i++)step()
  if(!w.roam.memories?.[0]?.thread)throw Error('source not completed')
  step({leave:true});step({node:'meet',site:'landing'})
  // Discover a seed for the real ordinary weighted candidate service, not a forced follow-up.
  for(let i=1;i<=4000;i++){
   const seed=Math.imul(i,2654435761)>>>0,copy=structuredClone(w);copy.roam.rng=seed
   playback(copy,playbackToken(copy),undefined,{manual:true})
   if(copy.roam.session.action?.id==='later-clock'){w.roam.rng=seed;return JSON.stringify(g)}
  }
  throw Error('no ordinary later candidate found')
 })
 await page.addInitScript(raw=>{if(!sessionStorage.followFixture){localStorage.setItem('ac.prototype.daylight.v3',raw);sessionStorage.followFixture='1'}},fixture)
 await page.reload();await page.waitForSelector('.roamPress')
 const read=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('ac.prototype.daylight.v3')).w[0])
 const press=()=>page.locator('.roamPress:visible').click()
 const before=await read(),growth=JSON.stringify([before.roam.teacherStats,before.roam.teacherGrowth])
 assert.equal(before.roam.completed,1);assert.equal(before.roam.memories[0].resolved,undefined)
 await press();let w=await read();assert.equal(w.roam.session.action.id,'later-clock')
 assert.equal(w.roam.session.action.followFrom,1);assert.equal(w.roam.session.cue.phase,'discover')
 await page.screenshot({path:join(dir,'01-discover.png'),animations:'disabled'})
 const phases=new Set(),rows=[]
 for(let i=0;i<50&&(await read()).roam.completed===1;i++){
  const prior=await read(),c=prior.roam.session.cue
  phases.add(c?.phase)
  assert.equal(JSON.stringify([prior.roam.teacherStats,prior.roam.teacherGrowth]),growth)
  assert.equal(prior.roam.memories[0].resolved,undefined)
  if(c?.phase==='body'&&c.done===0){
   rows.push(prior.messages.at(-1).text)
   if(rows.length===2){const frozen=JSON.stringify(prior.roam);await page.reload();await page.waitForSelector('.roamPress');assert.equal(JSON.stringify((await read()).roam),frozen);await page.screenshot({path:join(dir,'02-action.png'),animations:'disabled'})}
  }
  await press()
 }
 w=await read();assert.equal(w.roam.completed,2);assert.equal(w.roam.memories[0].resolved,2);assert.equal(w.roam.memories[1].from,1)
 assert.equal(rows.length,3);assert.ok(rows[2].includes('准点的钟声'));assert.equal(await page.locator('.roamEcho').count(),0)
 for(let i=0;i<30&&(await read()).roam.session.cue;i++)await press()
 w=await read();assert.ok(await page.locator('.roamGrowthReceipt').count());assert.equal(w.roam.completed,2);assert.deepEqual(errors,[])
 await page.screenshot({path:join(dir,'03-growth.png'),animations:'disabled'})
 const result={rows,phases:[...phases],history:w.roam.history,source:w.roam.memories[0].resolved,errors};await writeFile(join(dir,'result.json'),JSON.stringify(result,null,2));console.log(JSON.stringify(result))
}finally{await browser?.close();await server.close()}
