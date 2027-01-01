import {mkdir,writeFile} from 'node:fs/promises'
import {resolve,join} from 'node:path'
import {pathToFileURL} from 'node:url'
import assert from 'node:assert/strict'
import {createServer} from 'vite'
const {chromium}=await import(process.env.AFTERCLASS_PLAYWRIGHT?pathToFileURL(resolve(process.env.AFTERCLASS_PLAYWRIGHT)).href:'playwright-core')
const dir=resolve('.test-artifacts','afterclass-roaming-world');await mkdir(dir,{recursive:true})
const server=await createServer({root:resolve('prototypes/afterclass'),server:{host:'127.0.0.1',port:0,open:false},logLevel:'error'});await server.listen()
let browser
try{
 browser=await chromium.launch({channel:process.env.AFTERCLASS_BROWSER??'msedge',headless:true})
 const errors=[],page=await browser.newPage({viewport:{width:1440,height:900},reducedMotion:'reduce'})
 page.on('pageerror',e=>errors.push(e.message));await page.goto(server.resolvedUrls.local[0])
 const by=a=>page.locator('[data-act="'+a+'"]:visible').first()
 const read=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('ac.prototype.daylight.v3')).w[0])
 const press=()=>page.locator('.roamPress:visible').click()
 const until=async(test,max=150)=>{for(let i=0;i<max;i++){const w=await read();if(test(w))return w;await press()}throw Error('Click did not reach expected state: '+JSON.stringify({roam:(await read()).roam,errors}))}
 for(const act of ['area2','detail'])await by(act).click()
 console.log('before start',JSON.stringify({acts:await page.locator('[data-act]:visible').evaluateAll(els=>els.map(e=>e.dataset.act)),errors}))
 await by('roam-start').click({timeout:5000});await by('roam-profile:教学楼巡游').click()
 assert.equal((await read()).roam.session.profile,'教学楼巡游')
 assert.ok(await by('roam-profile:河畔漫游').isVisible());assert.ok(await by('roam-profile:社团街巡游').isVisible())
 await page.screenshot({path:join(dir,'01-profile-options.png'),animations:'disabled'})
 // Find a reproducible natural seed using the actual production event pipeline.
 const fixture=await page.evaluate(async()=>{
  const {restore}=await import('./engine.ts'),{playbackToken,advanceRoamClick}=await import('./roaming-play.ts')
  const g=restore(localStorage.getItem('ac.prototype.daylight.v3')),base=g.w[0]
  for(let i=1;i<1000;i++){
   const w=structuredClone(base);w.roam.rng=Math.imul(i,2654435761)>>>0
   for(let j=0;j<30&&!w.roam.session.action;j++)if(!advanceRoamClick(w,playbackToken(w)))break
   if(w.roam.session.action?.id==='machineTrouble'){g.w[0].roam.rng=Math.imul(i,2654435761)>>>0;return {seed:g.w[0].roam.rng,raw:JSON.stringify(g)}}
  }
  throw Error('No natural machine seed')
 })
 await page.addInitScript(raw=>{if(!sessionStorage.worldFixture){localStorage.setItem('ac.prototype.daylight.v3',raw);sessionStorage.worldFixture='1'}},fixture.raw)
 await page.reload();await page.waitForSelector('.roamPress')
 let w=await until(w=>w.roam.session.action?.id==='machineTrouble')
 const binding=JSON.stringify(w.roam.session.action.local)
 const beforeHold=w.roam.session.inputSeq??0
 const button=page.locator('.roamPress:visible'),rect=await button.boundingBox();await page.mouse.move(rect.x+rect.width/2,rect.y+rect.height/2);await page.mouse.down();await page.waitForTimeout(2200);await page.mouse.up()
 w=await read();assert.ok(w.roam.session.inputSeq>beforeHold+1);const longPressDelta=w.roam.session.inputSeq-beforeHold
 w=await until(w=>w.roam.session.cue?.phase==='choice')
 assert.equal(JSON.stringify(w.roam.session.action.local),binding)
 await page.screenshot({path:join(dir,'02-machine-choice.png'),animations:'disabled'})
 const picks=page.locator('[data-act^="roam-choice:"]:visible')
 assert.equal(await picks.count(),3)
 await picks.nth(1).click()
 await page.reload();await page.waitForSelector('.roamPress')
 assert.equal(JSON.stringify((await read()).roam.session.action.local),binding)
 w=await until(w=>w.roam.completed===1)
 assert.equal(w.messages.filter(m=>m.text==='机器安静地恢复了运转。').length,1)
 await page.screenshot({path:join(dir,'03-machine-convergence.png'),animations:'disabled'})
 await by('roam-profile:河畔漫游').click()
 w=await until(w=>w.roam.session.profile==='河畔漫游'&&w.roam.session.scene)
 await page.screenshot({path:join(dir,'04-free-river.png'),animations:'disabled'})
 assert.ok(w.roam.session.scene.siteKey.startsWith('河畔漫游/'))
 await by('roam-profile:社团街巡游').click()
 w=await until(w=>w.roam.session.profile==='社团街巡游'&&w.roam.session.scene)
 await page.screenshot({path:join(dir,'05-soft-club.png'),animations:'disabled'})
 assert.ok(w.roam.session.scene.siteKey.startsWith('社团街巡游/'))
 assert.deepEqual(errors,[])
 const keyPage=await browser.newPage({viewport:{width:1440,height:900},reducedMotion:'reduce'})
 keyPage.on('pageerror',e=>errors.push(e.message));await keyPage.goto(server.resolvedUrls.local[0])
 const keyBy=a=>keyPage.locator('[data-act="'+a+'"]:visible').first(),readKey=()=>keyPage.evaluate(()=>JSON.parse(localStorage.getItem('ac.prototype.daylight.v3')).w[0])
 await keyBy('area3').click()
 assert.equal((await readKey()).area,3)
 await keyBy('chatter').click()
 const fixed=(await readKey()).roam.session.action.id
 await keyBy('detail').click()
 await keyPage.screenshot({path:join(dir,'09-hall-area.png'),animations:'disabled'})
 await keyBy('svc:0:3:district-gate:districtRoam').click()
 assert.equal((await readKey()).roam.session.profile,'教学楼巡游')
 assert.equal((await readKey()).roam.returnArea,3)
 const keyFixture=await keyPage.evaluate(async()=>{
  const {restore}=await import('./engine.ts'),{advanceRoamClick,playbackToken}=await import('./roaming-play.ts')
  const g=restore(localStorage.getItem('ac.prototype.daylight.v3')),base=g.w[0]
  for(let i=1;i<1500;i++){
   const seed=Math.imul(i,2654435761)>>>0,w=structuredClone(base);w.roam.rng=seed
   for(let j=0;j<90&&w.roam.completed===0;j++){
    if(!advanceRoamClick(w,playbackToken(w)))break
    if(w.roam.session.action&&w.roam.session.action.id!=='keyFind')break
   }
   if(w.roam.items.some(x=>x.template==='key'&&x.fields['刻号']==='A-17')){g.w[0].roam.rng=seed;return {raw:JSON.stringify(g),seed}}
  }
  throw Error('no natural key fixture')
 })
 await keyPage.addInitScript(raw=>{if(!sessionStorage.keyFixture){localStorage.setItem('ac.prototype.daylight.v3',raw);sessionStorage.keyFixture='1'}},keyFixture.raw)
 await keyPage.reload();await keyPage.waitForSelector('.roamPress')
 const keyPress=()=>keyPage.locator('.roamPress:visible').click()
 const keyUntil=async(test,max=180)=>{for(let i=0;i<max;i++){const w=await readKey();if(test(w))return w;await keyPress()}throw Error('failed to reach key state '+JSON.stringify((await readKey()).roam))}
 let kw=await keyUntil(w=>w.roam.completed===1&&!w.roam.session.cue)
 const item=kw.roam.items.find(x=>x.template==='key');assert.ok(item);assert.equal(item.fields['刻号'],'A-17')
 await keyPage.screenshot({path:join(dir,'06-key-acquired.png'),animations:'disabled'})
 await keyBy('roam-notes').click();await keyBy('roam-force:leave:now').click();await keyBy('close').click()
 kw=await keyUntil(w=>w.roam.session.action?.id==='keyDoor'&&w.roam.session.cue?.phase==='choice')
 assert.equal(kw.roam.session.scene.relation,'covered');assert.equal(kw.roam.session.action.item,item.id)
 await keyPage.screenshot({path:join(dir,'07-locked-door-choice.png'),animations:'disabled'})
 await keyPage.locator('[data-act^="roam-choice:"]:visible').first().click()
 kw=await keyUntil(w=>w.roam.facts.includes('仓库门已打开')&&!w.roam.session.cue)
 assert.equal(kw.roam.items.find(x=>x.id===item.id).state,'归还');assert.equal(kw.roam.director.value,10)
 await keyPage.screenshot({path:join(dir,'08-door-unlocked.png'),animations:'disabled'})
 await keyBy('roam-end').click()
 kw=await readKey();assert.equal(kw.area,3);assert.equal(kw.roam.fixed[3].action.id,fixed)
 await keyBy('chatter').click();kw=await readKey();assert.equal(kw.roam.session.action.id,fixed);assert.equal(kw.roam.completed,2)
 await keyPage.screenshot({path:join(dir,'10-return-fixed-area.png'),animations:'disabled'})
 assert.deepEqual(errors,[])
 const result={seed:fixture.seed,binding:JSON.parse(binding),longPressDelta,completed:w.roam.completed,profile:w.roam.session.profile,keySeed:keyFixture.seed,key:item.id,keyState:kw.roam.items.find(x=>x.id===item.id).state,returnedArea:kw.area,fixedResumed:fixed,errors}
 await writeFile(join(dir,'result.json'),JSON.stringify(result,null,2));console.log(JSON.stringify(result))
}finally{await browser?.close();await server.close()}
