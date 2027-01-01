// Isolated real-browser R11 proof. No user's profile or save is opened.
import {mkdir,writeFile} from 'node:fs/promises'
import {resolve,join} from 'node:path'
import {pathToFileURL} from 'node:url'
import assert from 'node:assert/strict'
import {createServer} from 'vite'
const {chromium}=await import(process.env.AFTERCLASS_PLAYWRIGHT?pathToFileURL(resolve(process.env.AFTERCLASS_PLAYWRIGHT)).href:'playwright-core')
const dir=resolve('.test-artifacts','afterclass-roam-flow');await mkdir(dir,{recursive:true})
const server=await createServer({root:resolve('prototypes/afterclass'),server:{host:'127.0.0.1',port:0,open:false},logLevel:'error'});await server.listen()
let browser
try{
 browser=await chromium.launch({channel:process.env.AFTERCLASS_BROWSER??'msedge',headless:true})
 const url=server.resolvedUrls.local[0],errors=[],evidence=[]
 const page=await browser.newPage({viewport:{width:1440,height:900}});page.on('pageerror',e=>errors.push(e.message));await page.goto(url)
 const by=id=>page.locator('[data-act="'+id+'"]:visible').first()
 const read=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('ac.prototype.daylight.v3')).w[0])
 const input=()=>page.locator('.roamPress:visible')
 const snap=(p,name)=>p.screenshot({path:join(dir,name+'.png'),animations:'disabled'})
 for(const id of ['area2','detail','roam-start'])await by(id).click()
 assert.equal(await page.locator('.roamNavigator').count(),1)
 assert.ok(await page.locator('.roamDestination').count()>0)
 assert.equal(await page.locator('.roamNavigator [data-act=area0]').count(),0)
 assert.equal(await page.locator('.roamNotebook .roamPal').count(),0)
 await snap(page,'navigator')
 // Seed only the random number stream. This path uses the actual UI and no forced node, event or reward.
 await page.addInitScript(()=>{if(sessionStorage.flowSeeded)return;const key='ac.prototype.daylight.v3',g=JSON.parse(localStorage.getItem(key));g.w[0].roam.rng=52;localStorage.setItem(key,JSON.stringify(g));sessionStorage.flowSeeded='1'});await page.reload();await page.waitForSelector('.roamPress');assert.equal((await read()).roam.rng,52)
 const bounds=await input().boundingBox(),x=bounds.x+bounds.width/2,y=bounds.y+bounds.height/2
 await page.mouse.move(x,y)
 const phases=new Set(),visits=new Map(),growthFrames=new Set();let clickCount=0,reload=false,readback=false,pointPulse=false,completePulse=false
 async function focusCheck(){
  const c=(await read()).roam.session.cue
  const nodes=await page.locator('#flow .walkActive').count()
  if(!c){assert.equal(nodes,0);return}
  assert.equal(nodes,1)
  const active=page.locator('#flow .walkActive')
  assert.ok(Math.abs(parseFloat(await active.evaluate(el=>el.style.getPropertyValue('--walk-progress')))-100*c.done/c.total)<.1)
  if(c.phase!=='choice')assert.equal(await active.evaluate(el=>Number(el.closest('[data-roam-line]')?.dataset.roamLine)),c.line)
  const tally=await input().locator('.tally').innerText();if(c.total>1)assert.equal(tally,c.done+' / '+c.total)
  const live=await read(),message=live.messages.find(m=>m.roamLine===c.line)
  if(message?.roamGrowth){
   const g=message.roamGrowth,shown=Math.floor(g.amount*c.done/c.total)
   assert.equal(c.total,g.amount*4)
   assert.equal(await active.locator('.current .lit').count(),(g.before+shown)%6)
   growthFrames.add(shown)
   if(shown>0)await snap(page,'growth-in-progress')
  }
  phases.add(c.phase)
 }
 for(let i=0;i<360;i++){
  const before=await read(),s=before.roam.session
  if(before.roam.completed>=3&&phases.has('pickup')&&!s.receipts&&!s.cue)break
  const now=await input().boundingBox();assert.ok(x>=now.x&&x<=now.x+now.width&&y>=now.y&&y<=now.y+now.height,'main Click moved away from stationary mouse')
  await page.mouse.click(x,y);clickCount++
  completePulse ||= await page.locator('#flow article *').evaluateAll(els=>els.some(el=>el.getAnimations().some(a=>a.id==='roam-meter-complete')))
  pointPulse ||= await page.locator('.roamGrowthReceipt').evaluateAll(cards=>cards.some(card=>card.getAnimations().some(a=>a.id==='growth-point-up')))
  const after=await read();if(after.roam.session.inputSeq===s.inputSeq){await page.waitForTimeout(245);continue}
  await focusCheck()
  const c=after.roam.session.cue
  if(c?.phase==='travel'&&c.done===0&&i===0)await snap(page,'01-travel')
  if(c?.phase==='discover'&&c.done===0){const serial=after.roam.session.scene.serial;visits.set(serial,(visits.get(serial)??0)+1);if(visits.size===1&&visits.get(serial)===1)await snap(page,'02-discovery')}
  if(!reload&&c?.phase==='body'&&c.done===2){
   await snap(page,'03-body-charge');const keep=JSON.stringify(after.roam);await page.reload();await page.waitForSelector('.roamPress');assert.equal(JSON.stringify((await read()).roam),keep);await focusCheck();reload=true
  }
  if(!readback&&after.roam.completed>=1&&c?.done===1){
   const top=await page.locator('#flow').evaluate(el=>{if(el.scrollHeight-el.clientHeight<150)return -1;el.scrollTop=0;return el.scrollTop})
   if(top>=0){await page.mouse.click(x,y);await focusCheck();assert.ok(await page.locator('#flow').evaluate(el=>el.scrollTop<10));await snap(page,'04-reading-history');await by('latest').click();await page.mouse.move(x,y);readback=true}
  }
 }
 const final=await read();assert.ok(pointPulse&&completePulse);assert.ok(growthFrames.has(0)&&growthFrames.has(1));assert.ok(await page.locator('#flow .roamGrowthReceipt').count()>0);assert.equal(await page.locator('#flow .roamGrowthReceipt .roamGrowth').first().locator('i').count(),6);await snap(page,'growth-receipt');assert.ok(final.roam.completed>=3&&reload&&readback);assert.ok([...visits.values()].some(n=>n>=2));assert.ok(phases.has('travel')&&phases.has('arrival')&&phases.has('discover')&&phases.has('body')&&phases.has('pickup'))
 // Modal viewing is not a timer or a gameplay action.
 const frozen=JSON.stringify(final.roam);await by('roam-bag').click();await page.waitForTimeout(400);assert.equal(JSON.stringify((await read()).roam),frozen);await by('close').click()
 evidence.push({kind:'natural seed 52',clickCount,completed:final.roam.completed,phases:[...phases],visits:[...visits],reload,readback})
 await page.close()
 // Rating crossing: isolated fixture differs only in the initial raw stat.
 const gradePage=await browser.newPage({viewport:{width:1440,height:900}});gradePage.on('pageerror',e=>errors.push(e.message));await gradePage.goto(url)
 for(const id of ['area2','detail','roam-start'])await gradePage.locator('[data-act="'+id+'"]:visible').first().click()
 await gradePage.addInitScript(()=>{if(sessionStorage.gradeFixture)return;const key='ac.prototype.daylight.v3',g=JSON.parse(localStorage.getItem(key));g.w[0].roam.rng=52;g.w[0].roam.teacherStats[3]=399;localStorage.setItem(key,JSON.stringify(g));sessionStorage.gradeFixture='1'})
 await gradePage.reload();await gradePage.waitForSelector('.roamPress');let gradePulse=false
 for(let i=0;i<180&&!gradePulse;i++){
  await gradePage.locator('.roamPress').evaluate(el=>el.click())
  const card=gradePage.locator('.roamGrowthReceipt').last()
  if(await card.count()&&await card.evaluate(el=>el.getAnimations().some(a=>a.id==='growth-grade-up'))){
   assert.equal(await card.locator('.growthValue').count(),1)
   assert.equal(await card.locator('.growthValue strong').innerText(),'400')
   assert.ok(Math.abs(parseFloat(await card.locator('.growthValue .traitTrack span').evaluate(el=>el.style.width))-400/9)<.01)
   assert.equal(await card.locator('.growthValue b').innerText(),'B')
   gradePulse=true;await snap(gradePage,'growth-grade-up')
  }
 }
 assert.ok(gradePulse,'crossing C 399 to B 400 plays a distinct animation');await gradePage.close()
 // Deliberately forced eligibility fixture, built by the real binding service, not a natural encounter claim.
 const q=await browser.newPage({viewport:{width:960,height:760},reducedMotion:'reduce'});q.on('pageerror',e=>errors.push(e.message));await q.goto(url)
 for(const id of ['area2','detail','roam-start'])await q.locator('[data-act="'+id+'"]:visible').first().click()
 const setup=await q.evaluate(async()=>{
  const {restore}=await import('./engine.ts'),{selectStep}=await import('./roaming.ts'),{normalCatalog}=await import('./roaming-catalog.ts'),{bind}=await import('./roaming-events.ts')
  const g=restore(localStorage.getItem('ac.prototype.daylight.v3')),w=g.w[0],r=w.roam,s=r.session;r.rng=3;selectStep(r,normalCatalog,{site:'bench'});s.scene.tags.push('人群');s.action={id:'greet',serial:++r.sequence,beat:0,member:'visitor'};bind(r,s.action);return JSON.stringify(g)
 })
 await q.addInitScript(raw=>{if(sessionStorage.flowFixture)return;localStorage.setItem('ac.prototype.daylight.v3',raw);sessionStorage.flowFixture='1'},setup);await q.reload();await q.waitForSelector('.roamPress')
 const qr=()=>q.evaluate(()=>JSON.parse(localStorage.getItem('ac.prototype.daylight.v3')).w[0]);assert.equal((await qr()).roam.session.action.id,'greet')
 for(let i=0;i<24;i++){const st=(await qr()).roam.session;if(st.action.beat===2&&st.cue?.phase==='body'&&st.cue.done===st.cue.total-1)break;await q.locator('.roamPress').evaluate(el=>el.click())}
 const box=await q.locator('.roamPress').boundingBox(),qx=box.x+box.width/2,qy=box.y+box.height/2
 await q.mouse.click(qx,qy);await q.mouse.click(qx,qy)
 assert.equal((await qr()).roam.session.cue.done,0,'double click must not charge newly surfaced choice')
 assert.equal(await q.locator('.decisions button').count(),2)
 assert.equal(await q.locator('.decisions .chosen').count(),1)
 const second=q.locator('.decisions button').nth(1),first=q.locator('.decisions button').nth(0)
 await first.click();assert.equal((await qr()).roam.session.cue.done,1)
 await second.click();assert.deepEqual([(await qr()).roam.session.cue.selected,(await qr()).roam.session.cue.done],[1,1]);assert.equal((await qr()).roam.session.companions.length,0)
 await snap(q,'05-choice-switched')
 const pending=JSON.stringify((await qr()).roam);await q.reload();await q.waitForSelector('.flowChoice');assert.equal(JSON.stringify((await qr()).roam),pending);assert.equal(await q.locator('.decisions .chosen').innerText().then(t=>t.includes('聊两句')),true)
 assert.equal(await q.locator('.walkActive').evaluate(el=>getComputedStyle(el).transitionDuration),'0s')
 await first.click();assert.deepEqual([(await qr()).roam.session.cue.selected,(await qr()).roam.session.cue.done],[0,1]);await q.locator('.roamPress').click();await q.locator('.roamPress').click();assert.equal((await qr()).roam.completed,1);assert.equal((await qr()).roam.session.companions.length,1)
 assert.equal(await q.locator('.roamTeam .roamPal').count(),1)
 const remembered=q.locator('.usedChoice')
 assert.equal(await remembered.locator('button:disabled').count(),2)
 assert.equal(await remembered.locator('.chosen').count(),1)
 assert.equal(await remembered.locator('[data-act]').count(),0)
 const rememberedText=await remembered.innerText()
 await q.reload();await q.waitForSelector('.usedChoice')
 assert.equal(await remembered.innerText(),rememberedText)
 assert.equal(await remembered.locator('button:disabled').count(),2)
 assert.equal(await q.locator('.roamNotebook .roamPal').count(),0)
 await snap(q,'06-joined')
 assert.ok(await q.locator('#flow').evaluate(el=>el.scrollWidth<=el.clientWidth+1))
 evidence.push({kind:'forced greet, 960x760 reduced motion',switch:true,reload:true,choiceBoundary:true,joined:1})
 await q.locator('.roamTeam [data-act^="roam-bye:"]').click();assert.equal((await qr()).roam.session.companions.length,0);assert.equal(await q.locator('.roamTeam .roamPal').count(),0)
 // A revealed option stays visible when the team is full; only the permitted choice can be committed.
 await q.addInitScript(raw=>{if(sessionStorage.fullFixture)return;const game=JSON.parse(raw),r=game.w[0].roam;r.session.companions=[0,1,2].filter(n=>n!==r.session.action.student);localStorage.setItem('ac.prototype.daylight.v3',JSON.stringify(game));sessionStorage.fullFixture='1'},setup)
 await q.reload();await q.waitForSelector('.roamPress')
 assert.equal((await qr()).roam.session.companions.length,2)
 for(let i=0;i<32&&(await qr()).roam.session.cue?.phase!=='choice';i++)await q.locator('.roamPress').evaluate(el=>el.click())
 assert.equal((await qr()).roam.session.cue?.phase,'choice')
 const locked=q.locator('[data-flow-action] .choiceLocked'),allowed=q.locator('[data-flow-action] .responseBtn:enabled')
 assert.equal(await locked.count(),1);assert.equal(await allowed.count(),1)
 assert.match(await locked.innerText(),/同行学生已满员/);assert.equal(await locked.getAttribute('data-act'),null)
 assert.match(await allowed.innerText(),/聊两句就好/);assert.ok(await allowed.evaluate(el=>el.classList.contains('chosen')))
 await snap(q,'07-choice-locked')
 const stepBefore=JSON.stringify((await qr()).roam)
 await locked.evaluate(el=>el.click());assert.equal(JSON.stringify((await qr()).roam),stepBefore)
 for(let i=0;i<4&&(await qr()).roam.completed===0;i++)await q.locator('.roamPress').evaluate(el=>el.click())
 assert.equal((await qr()).roam.completed,1);assert.equal((await qr()).roam.session.companions.length,2)
 assert.match(await q.locator('.usedChoice .chosen').innerText(),/聊两句就好/)
 assert.match(await q.locator('.usedChoice .choiceLocked').innerText(),/同行学生已满员/)
 await q.reload();await q.waitForSelector('.usedChoice .choiceLocked')
 assert.equal(await q.locator('.usedChoice .chosen').count(),1)
 await snap(q,'08-choice-locked-history')
 evidence.push({kind:'full team, revealed disabled choice',locked:true,defaultAllowed:true,historyRestored:true})
 await q.close();assert.deepEqual(errors,[]);await writeFile(join(dir,'browser.json'),JSON.stringify({evidence,errors},null,2));console.log(JSON.stringify({evidence,errors}))
}finally{await browser?.close();await server.close()}
