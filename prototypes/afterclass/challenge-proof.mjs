// Isolated browser smoke test. Only the test context receives the seeded visit.
import {mkdir} from 'node:fs/promises'
import {pathToFileURL} from 'node:url'
import {resolve,join} from 'node:path'
import {createServer} from 'vite'
import assert from 'node:assert/strict'
const {chromium}=await import(process.env.AFTERCLASS_PLAYWRIGHT?pathToFileURL(resolve(process.env.AFTERCLASS_PLAYWRIGHT)).href:'playwright-core')
const dir=resolve('.test-artifacts','afterclass-challenge')
await mkdir(dir,{recursive:true})
const server=await createServer({root:resolve('prototypes/afterclass'),server:{host:'127.0.0.1',port:0,open:false},logLevel:'error'})
await server.listen()
let browser
try{
 browser=await chromium.launch({channel:process.env.AFTERCLASS_BROWSER??'chrome',headless:true})
 for(const special of [false,true]){
  const page=await browser.newPage({viewport:{width:1440,height:900},reducedMotion:special?'reduce':'no-preference'})
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  page.setDefaultTimeout(6000)
  await page.goto(server.resolvedUrls.local[0])
  const click=id=>page.locator('[data-act="'+id+'"]:visible').first().click()
  await click('area2');await click('detail');await click('roam-start')
  const read=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('ac.prototype.daylight.v3')).w[0])
  const step=()=>page.locator('[data-act^="roam-step:"]:visible').first().evaluate(el=>el.click())
  const reload=async()=>{await page.reload();await page.waitForSelector('.roamNotebook')}
  await page.addInitScript(special=>{
   if(sessionStorage.seeded)return
   const key='ac.prototype.daylight.v3',game=JSON.parse(localStorage.getItem(key)),r=game.w[0].roam
   r.session.node='meet';r.rng=1096
   if(special){
    r.items=[{id:'cloth-1',template:'cloth',source:'QA',origin:'领取',holder:'老师',state:'携带',value:1,acquired:0,name:'独立包装的除尘巾',fields:{'材质':'无纺布'}}]
    r.teacherStats[5]=700
   }else r.session.companions=[0,2]
   localStorage.setItem(key,JSON.stringify(game));sessionStorage.seeded='1'
  },special)
  await reload()
  for(let i=0;i<8&&!(await read()).roam.session.action;i++)await step()
  let sawHand=false,sawWind=false,sawPlayed=false;const speechSides=new Set()
  const prepared=new Map()
  const flow=page.locator('#flow')
  const snap=async name=>page.locator('.chat.panel').screenshot({path:join(dir,name+'.png'),animations:'disabled'})
  const initial=await read()
  assert.equal(initial.roam.session.action.id,'service')
  const header=page.locator('.encHeader')
  assert.equal(await header.count(),1)
   assert.equal(await header.locator('.encTeam .encMeter b').innerText(),'老师专注')
   const capacity=initial.roam.session.action.challenge.units['p:teacher'].base.maxHP
   assert.equal(capacity,20)
   assert.equal(initial.roam.session.action.challenge.units['p:teacher'].meter,'专注')
  assert.equal(await header.locator('.tripCard').count(),0)
  assert.ok(await header.evaluate(el=>[...el.querySelectorAll('.encHand')].every(hand=>getComputedStyle(hand).display==='none')&&el.getBoundingClientRect().height<100))
  assert.equal(await page.locator('.chat .chatTitle').count(),0)
  const emptyHeaderHeight=await header.evaluate(el=>el.getBoundingClientRect().height)
  const emptyFlowHeight=await flow.evaluate(el=>el.clientHeight)
  if(special){
   await page.addInitScript(()=>{
    if(sessionStorage.prefer)return
    const key='ac.prototype.daylight.v3',game=JSON.parse(localStorage.getItem(key))
    game.w[0].roam.session.action.challenge.rules.probability=1
    localStorage.setItem(key,JSON.stringify(game));sessionStorage.prefer='1'
   })
   await reload()
  }
  for(let n=0;n<90;n++){
   await step()
   const world=await read()
   for(const m of world.messages){
    if(m.interaction?.kind!=='action'||!m.interaction.played)continue
    if(m.interaction.preparing){
      prepared.set(m.roamLine,m.interaction.speech)
      const card=flow.locator('[data-roam-line="'+m.roamLine+'"] .encHangingCard .tripCard')
      assert.equal(await card.count(),1);assert.ok(await card.evaluate(el=>el.classList.contains('winding')&&Number(getComputedStyle(el).opacity)===.5&&el.offsetWidth===98&&el.offsetHeight===120&&getComputedStyle(el).zoom===getComputedStyle(document.querySelector('.encHeader .tripCard')).zoom))
      sawWind=true
     }
    else assert.equal(m.interaction.speech,prepared.get(m.roamLine))
   }
   const run=world.roam.session.action?.challenge
   if(!run)throw Error('missing result')
   if(!run.round)continue
   assert.equal(await flow.locator('.encCard,.encGauge').count(),0)
    assert.equal(await flow.locator('.tripCard').count(),await flow.locator('.encHangingCard .tripCard').count())
    sawPlayed ||= await flow.locator('.encHangingCard .tripCard.justPlayed:not(.winding)').count()>0
    const hanging=await flow.locator('.encHangingCard').evaluateAll(els=>els.map(el=>{
     const row=el.closest('.encSpeech'),bubble=row.querySelector('.bubble').getBoundingClientRect(),card=el.getBoundingClientRect(),bounds=row.getBoundingClientRect()
     return row.classList.contains('team')?card.left<bubble.right&&card.right>bubble.right&&card.right<=bounds.right+1:card.right>bubble.left&&card.left<bubble.left&&card.left>=bounds.left-1
    }))
    assert.ok(hanging.every(Boolean),'hanging cards overlap behind the inward bubble edge without overflowing the row')
   for(const selector of ['.encTeam','.encEnemy']){
    assert.ok(await header.locator(selector+' .tripCard').count()<=3)
   }
     for(const side of ['team','enemy']){
      const rows=await flow.locator('.roamAction .encSpeech.'+side).evaluateAll(els=>els.map(el=>{const b=el.querySelector('.bubble').getBoundingClientRect(),row=el.getBoundingClientRect();return {left:b.left-row.left,right:row.right-b.right}}))
      if(rows.length)speechSides.add(side)
      assert.ok(rows.every(x=>side==='team'?x.left<x.right:x.right<x.left),'speech sides match encounter HUD')
     }
   if(run.end){
    console.log(run.end)
    assert.equal(run.end.kind,special?'special':'success')
    assert.equal(await flow.locator('.encEnd').count(),1)
    await snap(special?'special':'success')
    break
   }
   if(!special&&!sawHand&&await header.locator('.encTeam .tripCard').count()===3){
    sawHand=true
    assert.equal(await header.locator('.encTeam .tripCard').count(),3)
    const spoken=await flow.locator('.roamAction .bubble').allTextContents()
    const recent=await header.locator('.tripCard').allTextContents()
    const angles=()=>header.locator('.tripCard').evaluateAll(cards=>cards.map(el=>el.style.getPropertyValue('--trip-tilt')))
    const tilted=await angles()
    assert.ok(tilted.every(x=>Math.abs(parseFloat(x))>=2&&Math.abs(parseFloat(x))<=4))
    const checkHanging=()=>header.evaluate(el=>{
     const flow=document.querySelector('#flow').getBoundingClientRect(),band=el.getBoundingClientRect().bottom
     return [...el.querySelectorAll('.tripCard')].map(card=>{const rect=card.getBoundingClientRect(),info=card.closest('.encSide').querySelector('.encInfo').getBoundingClientRect();return {top:rect.top,bottom:rect.bottom,info:info.bottom,band,flow:flow.top,ok:rect.top>=info.bottom-1&&rect.top<band&&rect.bottom>band&&Math.abs(band-flow.top)<=1&&rect.bottom<flow.bottom}})
    })
    await page.waitForTimeout(350); assert.ok((await checkHanging()).every(x=>x.ok),'cards actually overlap the top of the scroll area')
    assert.ok(Math.abs(await header.evaluate(el=>el.getBoundingClientRect().height)-emptyHeaderHeight)<=1,'cards do not increase header height')
    assert.ok(Math.abs(await flow.evaluate(el=>el.clientHeight)-emptyFlowHeight)<=1,'cards do not reduce flow height')
    await snap('actions')
    const before=await read()
    await reload()
    assert.deepEqual((await read()).roam,before.roam)
    assert.deepEqual(await header.locator('.tripCard').allTextContents(),recent)
    assert.deepEqual(await flow.locator('.roamAction .bubble').allTextContents(),spoken)
    assert.deepEqual(await angles(),tilted)
    assert.equal(await header.locator('.justPlayed').count(),0)
     assert.equal(await flow.locator('.justPlayed').count(),0)
    await page.setViewportSize({width:960,height:760})
    assert.ok((await checkHanging()).every(x=>x.ok),'narrow cards overlap the top of the flow without hiding the status')
    await snap('narrow')
    assert.ok(await header.evaluate(el=>el.scrollWidth<=el.clientWidth+1))
    await page.setViewportSize({width:1365,height:615})
    assert.ok((await checkHanging()).every(x=>x.ok),'short landscape viewport retains the floating hand')
    await snap('short-landscape')
    await page.setViewportSize({width:1440,height:900})
    assert.equal(await flow.locator('.newLine').count(),0)
   }
  }
  if(!special){assert.ok(sawHand&&sawWind&&sawPlayed);assert.equal(speechSides.size,2,'both sides spoke during the encounter')}
  for(let i=0;i<8&&!(await read()).roam.completed;i++)await step()
  const final=await read()
  assert.equal(final.roam.completed,1)
  assert.equal(final.area,2)
  await click('roam-memories')
  assert.match(await page.locator('.walkLog').innerText(),/回同一处看看打印机/)
  await page.locator('.modal').screenshot({path:join(dir,'journal.png')})
  await click('close')
  if(special){
   assert.equal(final.roam.items[0].state,'使用')
   await click('roam-bag')
   await page.locator('.walkPast>summary').click()
   await page.locator('.walkItem summary').click()
   assert.match(await page.locator('.walkItem').innerText(),/清掉灰尘/)
   await page.locator('.modal').screenshot({path:join(dir,'bag.png')})
   await click('close')
  }
  assert.deepEqual((await read()).roam,final.roam)
  assert.equal(await header.count(),0)
  assert.equal(await page.locator('.chat .chatTitle').count(),1)
  if(!special){
   await page.setViewportSize({width:960,height:760})
   await page.addInitScript(()=>{
    const key='ac.prototype.daylight.v3',game=JSON.parse(localStorage.getItem(key))
    for(const m of game.w[0].messages){
     if(!m.interaction)continue
     m.interaction.name='仓库深处一台积满灰尘又常常卡纸的旧式打印机'
     if(m.interaction.kind==='action')m.interaction.speech='检查传动装置和电源线的连接情况'
    }
    localStorage.setItem(key,JSON.stringify(game))
   })
   await reload()
   await flow.evaluate(el=>{el.scrollTop=el.querySelector('.roamAction').offsetTop-32})
   await snap('history')
   assert.ok(await flow.locator('.roamAction .bubble').evaluateAll(cards=>cards.every(c=>c.scrollWidth<=c.clientWidth+1)))
   assert.ok(await flow.evaluate(el=>el.scrollWidth<=el.clientWidth+1))
   assert.deepEqual((await read()).roam,final.roam)
  }
  assert.deepEqual(errors,[])
  await page.close()
 }
 // A new player reaches a second challenge from the regular starting pool, with only RNG seeded.
 const park=await browser.newPage({viewport:{width:1440,height:900}})
 await park.goto(server.resolvedUrls.local[0])
 for(const id of ['area2','detail','roam-start'])await park.locator('[data-act="'+id+'"]:visible').first().click()
 await park.addInitScript(()=>{
  const key='ac.prototype.daylight.v3',g=JSON.parse(localStorage.getItem(key))
  g.w[0].roam.rng=16
  localStorage.setItem(key,JSON.stringify(g))
 })
 await park.reload()
 const next=park.locator('[data-act^="roam-step:"]:visible').first()
 for(let i=0;i<12;i++)await next.evaluate(el=>el.click())
 const state=await park.evaluate(()=>JSON.parse(localStorage.getItem('ac.prototype.daylight.v3')).w[0].roam)
 assert.equal(state.session.action.id,'meetCat')
 await park.locator('.chat.panel').screenshot({path:join(dir,'park.png'),animations:'disabled'})
 for(let i=0;i<48&&await park.locator('.roamAction .bubble').count()<4;i++)await next.evaluate(el=>el.click())
 assert.ok(await park.locator('.roamAction .bubble').count()>=2)
 await park.locator('.chat.panel').screenshot({path:join(dir,'cat-dialogue.png'),animations:'disabled'})
 // Continue the seeded walk through ordinary Click controls until a story returns.
 const reached=await park.evaluate(()=>{
  for(let i=0;i<1300;i++){
   const r=JSON.parse(localStorage.getItem('ac.prototype.daylight.v3')).w[0].roam
   if(r.memories?.some(m=>m.echo)&&r.items.some(x=>x.holder))return r.completed
   const el=document.querySelector('[data-act^="roam-choice:"]')??document.querySelector('[data-act^="roam-step:"]')
   if(!el)break
   el.click()
  }
  return 0
 })
 assert.ok(reached,'expected a follow-up and a carried item')
 for(const [cmd,selector] of [['memories','.walkLog .walkEcho'],['bag','.walkItem']]){
  await park.locator('[data-act="roam-'+cmd+'"]').click()
  assert.ok(await park.locator(selector).count())
  assert.ok(await park.locator('.modal').evaluate(el=>el.scrollWidth<=el.clientWidth+1))
  await park.locator('.modal').screenshot({path:join(dir,'walk-'+cmd+'.png'),animations:'disabled'})
  await park.locator('[data-act="close"]').click()
 }
 await park.close()
}finally{await browser?.close();await server.close()}
