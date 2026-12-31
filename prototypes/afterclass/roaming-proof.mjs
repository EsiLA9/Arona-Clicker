// Optional browser QA: AFTERCLASS_PLAYWRIGHT can point at an already installed playwright-core/index.mjs.
// This runs an isolated, disposable browser context. Never reads or clears a real user's save.
import {mkdir,writeFile} from 'node:fs/promises'
import {pathToFileURL} from 'node:url'
import {resolve,join} from 'node:path'
import {createServer} from 'vite'
import assert from 'node:assert/strict'
const {chromium}=await import(process.env.AFTERCLASS_PLAYWRIGHT?pathToFileURL(resolve(process.env.AFTERCLASS_PLAYWRIGHT)).href:'playwright-core')
const dir=resolve('.test-artifacts','afterclass-roaming');await mkdir(dir,{recursive:true})
const server=await createServer({root:resolve('prototypes/afterclass'),server:{host:'127.0.0.1',port:0,open:false},logLevel:'error'});await server.listen()
let b
try{
 b=await chromium.launch({channel:process.env.AFTERCLASS_BROWSER??'msedge',headless:true})
 const page=await b.newPage({viewport:{width:1500,height:900},reducedMotion:'reduce'}),errors=[],events=[]
 page.on('pageerror',e=>errors.push(e.message))
 const url=server.resolvedUrls.local[0]
 await page.goto(url);const click=async id=>page.locator('[data-act="'+id+'"]:visible').first().click()
 await click('area2');await click('detail');await click('roam-start')
 const read=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('ac.prototype.daylight.v3')).w[0])
 // Seed the PRNG only; no entity, location, player choice or economic result is injected.
 let world=await read();world.roam.rng=276
 await page.addInitScript(world=>{if(sessionStorage.getItem('roamSeedInstalled'))return;const k='ac.prototype.daylight.v3',g=JSON.parse(localStorage.getItem(k));g.w[0]=world;localStorage.setItem(k,JSON.stringify(g));sessionStorage.setItem('roamSeedInstalled','1')},world)
 await page.reload();await page.waitForSelector('.roamNotebook');assert.equal((await read()).roam.rng,276)
 let badge='',student=-1,snapshots=new Set(),joined=0,sawAssist=false,sawDeal=false,sawBye=false,sawLetter=false
 const snap=async id=>{if(snapshots.has(id))return;snapshots.add(id);await page.screenshot({path:join(dir,id+'.png')})}
 await snap('01-schale')
 // Use the same rendered buttons as the player; no call to a domain service in the page.
 for(let j=0;j<3800&&!sawLetter;j++){
  world=await read();const r=world.roam,s=r.session,a=s.action
  assert.equal(world.area,2);assert.equal(s.viewer,'teacher')
  if(!badge){const found=r.items.find(x=>x.template==='badge');if(found){badge=found.id;await click('roam-bag');assert.match(await page.locator('#overlay').innerText(),/印记/);await snap('02-badge');await click('close');events.push('获得 '+found.name+' '+badge)}}
  if(!joined&&s.companions.length){student=s.companions[0];joined++;await snap('03-companion');events.push('学生 '+student+' 结伴')}
  if(student>=0&&(a?.checks&&Object.values(a.checks).some(c=>c.helper===student)||r.lastCheck?.helper===student)&&!sawAssist){sawAssist=true;events.push('同行实际参与判定')}
  if(!sawDeal&&r.items.some(x=>x.id===badge&&x.holder===null)){sawDeal=true;events.push('同一徽章完成交接')}
  if(sawDeal&&!s.companions.includes(student))sawBye=true
  if(sawBye&&sawAssist&&r.history.includes('letter')&&world.messages.some(m=>m.text.includes('转交回执'))){sawLetter=true;events.push('告别后读到引用交接历史的回执');await snap('04-history');break}
  const opts=await page.locator('[data-act^="roam-choice:"]:visible').allTextContents();let index=0
  if(opts.length&&a?.id==='greet')index=badge&&s.companions.length===0?0:1
  if(a?.id==='find'||a?.id==='finish'||a?.id==='snack')assert.equal(opts.length,0)
  if(!j||j%47===11){const before=JSON.stringify(s);await page.reload();await page.waitForSelector('.roamNotebook');assert.equal(JSON.stringify((await read()).roam.session),before)}
  if(j===5)await page.evaluate(()=>{window.heldRoamRow=document.querySelector('#flow article')})
  let scrolled;if(j===40)scrolled=await page.evaluate(()=>{const e=document.querySelector('#flow');if(e.scrollHeight-e.clientHeight<250)return null;e.scrollTop=110;return e.scrollTop})
  const acted=await page.evaluate(({opts,index})=>{const q=opts?'[data-act^="roam-choice:"]':'[data-act^="roam-step:"]',el=[...document.querySelectorAll(q)].filter(x=>x.offsetWidth>0)[index];if(!el)return false;el.click();return true},{opts:opts.length,index});assert.ok(acted);if(j===5)assert.ok(await page.evaluate(()=>window.heldRoamRow===document.querySelector('#flow article')));if(scrolled)assert.ok(await page.evaluate(y=>Math.abs(document.querySelector('#flow').scrollTop-y)<=6,scrolled))
 }
 assert.ok(sawLetter&&sawDeal&&sawAssist&&sawBye,JSON.stringify({sawLetter,sawDeal,sawAssist,sawBye,events}));await click('roam-notes');await snap('05-selection');await click('roam-season')
 for(let i=0;i<160&&(await read()).roam.session.profile!=='灯市';i++){const op=page.locator('[data-act^="roam-choice:"]:visible').first();if(await op.count())await op.click();else await page.locator('[data-act^="roam-step:"]:visible').first().click()}
 assert.equal((await read()).roam.session.profile,'灯市');await click('detail');await page.getByRole('button',{name:'平日散步'}).click();await click('roam-start');for(let i=0;i<60&&(await read()).roam.session.profile!=='放课';i++)await page.locator('.roamPress:visible').evaluate(el=>el.click());assert.equal((await read()).roam.session.profile,'放课');events.push('等待安全边界后普通→灯市→普通实际换场，坐标仍为夏莱')
 await page.setViewportSize({width:410,height:850});await snap('06-narrow');assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1&&document.querySelector('section.chat').getBoundingClientRect().width>=innerWidth*.85));assert.equal(await page.locator('[data-act="roam-start"],[data-act^="roam-step:"],[data-act^="roam-choice:"]').count()>0,true)
 // A separate fresh player exercises original routes, not the seeded journey.
 const old=await b.newPage({reducedMotion:'reduce',viewport:{width:1440,height:900}});old.on('pageerror',e=>errors.push(e.message));await old.goto(url)
 const oc=async id=>old.locator('[data-act="'+id+'"]:visible').first().click()
 await oc('chatter');await oc('begin');await old.locator('.storyPress:visible').click();await oc('area1');await oc('area0')
 await oc('switch');await oc('dm1');await oc('attributes');assert.ok(await old.locator('.training').isVisible());await oc('hudBack');await oc('switch')
 await oc('spot:terminal');await oc('svc:0:0:terminal:ruins');await oc('depart');await old.waitForSelector('.tripMeter');await old.locator('.storyPress:visible').first().click();await oc('hudBack');await old.close();events.push('广播室闲聊、主动故事、校门往返、千禾培养、废墟调查出牌回归')
 const manual=await b.newPage({reducedMotion:'reduce'});manual.on('pageerror',e=>errors.push(e.message));await manual.clock.install();await manual.goto(url)
 const mc=async id=>manual.locator('[data-act="'+id+'"]:visible').first().click()
 const mr=()=>manual.evaluate(()=>JSON.parse(localStorage.getItem('ac.prototype.daylight.v3')).w[0].roam)
 await mc('area2');await mc('roam-start');let visits=new Set(),natural=0,decision=false,settlement=false
 const before=JSON.stringify(await mr());await manual.clock.runFor(9000);assert.equal(JSON.stringify(await mr()),before)
 for(let i=0;i<1100;i++){
  const st=await mr()
  if(st.session?.scene)visits.add(st.session.scene.serial);natural=st.completed
  const pick=manual.locator('#flow .flowChoice [data-act^="roam-choice:"]:visible').first()
  if(await pick.count()){
   if(!decision)await manual.screenshot({path:join(dir,'07-flow-choice.png')});decision=true;assert.ok(await manual.locator('.actions .storyPress').isVisible())
   assert.ok(await manual.locator('.roamDefault').isVisible())
   const waiting=JSON.stringify(await mr());await manual.clock.runFor(9000);assert.equal(JSON.stringify(await mr()),waiting)
   await manual.locator('.actions .storyPress[data-act^="roam-step:"]').click()
  }else{
   const advance=manual.locator('.actions .storyPress[data-act^="roam-step:"]')
   assert.ok(await advance.isVisible());const previous=JSON.stringify(await mr());await advance.click();assert.notEqual(JSON.stringify(await mr()),previous)
  }
  const now=await mr()
  if(now.session?.scene)assert.equal(await manual.locator('.left .banner h2').innerText(),now.session.scene.name)
  assert.deepEqual(await manual.locator('[data-roam-stat] strong').allTextContents(),now.teacherStats.map(String))
  assert.deepEqual(await manual.locator('[data-roam-item]').evaluateAll(els=>els.map(el=>el.dataset.roamItem)),now.items.filter(x=>x.holder==='老师').map(x=>x.id))
  if(now.teacherStats.some((v,j)=>v!==st.teacherStats[j])){
   assert.ok(now.session.receipts?.some(x=>x.kind==='roamReward'||x.kind==='roamEcho')||await manual.locator('#flow .roamReward.newLine .roamGain,#flow .roamEcho.newLine').count())
   if(!settlement)await manual.screenshot({path:join(dir,'08-settled-attributes.png')});settlement=true
  }
  if(visits.size>=2&&natural>=3&&decision&&settlement)break
 }
 assert.ok(natural>=3&&visits.size>=2&&decision&&settlement)
 const still=JSON.stringify(await mr());await manual.clock.runFor(9000);assert.equal(JSON.stringify(await mr()),still)
 await manual.close();events.push('无开发指令：Click 推进至两处现场、三次结算；选项位于流内，全程只按 Click；等待不会推进')
 const pair=await b.newPage({reducedMotion:'reduce'});await pair.goto(url)
 const fixture=await pair.evaluate(async()=>{
  const {start,act}=await import('./engine.ts'),{enterRoam,selectStep}=await import('./roaming.ts'),{normalCatalog}=await import('./roaming-catalog.ts'),{generate}=await import('./roaming-belongings.ts')
  const g=start(),w=g.w[0];act(g,'area2');const r=w.roam,s=enterRoam(r);selectStep(r,normalCatalog,{site:'bench'});s.paused=true;s.companions=[0];s.joined[0]={source:'走廊',at:1};r.completed=5
  r.items=['sample-1','sample-2'].map(id=>({...generate(id,'柜台',1,['badge'],()=>0),recognized:0}));s.action={id:'finish',serial:++r.sequence,beat:1,member:'finish',student:0,item:'sample-2'}
  return JSON.stringify(g)
 });await pair.addInitScript(value=>{if(!sessionStorage.getItem('roamPairInstalled')){localStorage.setItem('ac.prototype.daylight.v3',value);sessionStorage.setItem('roamPairInstalled','1')}},fixture);await pair.reload();await pair.locator('[data-act="roam-bag"]').click();assert.equal(await pair.locator('[data-act^="roam-target:"]').count(),0);await pair.locator('[data-act="close"]').click();assert.equal(await pair.locator('#flow .flowChoice').count(),0);for(let i=0;i<10;i++){
  await pair.locator('[data-act^="roam-step:"]').click()
  if(await pair.evaluate(()=>JSON.parse(localStorage.getItem('ac.prototype.daylight.v3')).w[0].roam.completed===6))break
 }
 const two=await pair.evaluate(()=>JSON.parse(localStorage.getItem('ac.prototype.daylight.v3')).w[0].roam.items.map(i=>[i.id,i.state]));assert.deepEqual(two,[['sample-1','携带'],['sample-2','归还']]);await pair.close();events.push('隔离双同名样例：自动归还绑定的第二件，第一件保留')
 const quota=await b.newPage();await quota.addInitScript(()=>{const orig=Storage.prototype.setItem;Storage.prototype.setItem=function(k,v){if(k==='ac.prototype.daylight.v3')throw new DOMException('test quota','QuotaExceededError');return orig.call(this,k,v)}})
 await quota.goto(url);await quota.locator('[data-act="area2"]:visible').first().click();await quota.waitForFunction(()=>document.querySelector('#toast')?.textContent.includes('仅在当前页面保留'))
 assert.equal(await quota.evaluate(()=>localStorage.getItem('ac.prototype.daylight.v3')),null);await quota.close();events.push('隔离存储拒写：显示本页临时状态，没有虚报保存')
 assert.deepEqual(errors,[]);await writeFile(join(dir,'browser.json'),JSON.stringify({seed:276,events,snapshots:[...snapshots],errors},null,2));console.log(JSON.stringify({seed:276,events,snapshots:[...snapshots],errors}))
}finally{await b?.close();await server.close()}
