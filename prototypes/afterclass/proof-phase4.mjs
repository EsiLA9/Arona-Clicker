// Run from repository root: node prototypes/afterclass/proof-phase4.mjs [--baseline|--shell] (ARONA_PROOF_OUT overrides evidence directory)
import {createServer} from 'vite'
import {spawn} from 'node:child_process'
import {mkdir,mkdtemp,readFile,writeFile,rm,access} from 'node:fs/promises'
import {resolve,join} from 'node:path'
import {pathToFileURL} from 'node:url'
import {tmpdir} from 'node:os'
import {strict as assert} from 'node:assert'
import {setTimeout as delay} from 'node:timers/promises'
const shell=process.argv.includes('--shell'),baseline=process.argv.includes('--baseline')
const out=resolve(process.env.ARONA_PROOF_OUT??(shell?'.test-artifacts/afterclass-shell':'.test-artifacts/afterclass-phase4'))
await mkdir(out,{recursive:true})
const server=await createServer({server:{host:'127.0.0.1',open:false,port:0},logLevel:'error'})
await server.listen()
const origin=server.resolvedUrls.local[0]
const profile=await mkdtemp(join(tmpdir(),'ac-afterclass-proof-'))
const chrome=process.env.ARONA_TEST_CHROME ?? 'C:/Program Files/Google/Chrome/Application/chrome.exe'
await access(chrome)
const proc=spawn(chrome,['--headless=new','--disable-gpu','--no-first-run','--no-default-browser-check','--window-size=1600,900','--remote-debugging-port=0','--remote-debugging-address=127.0.0.1','--user-data-dir='+profile,'about:blank'],{stdio:'ignore',windowsHide:true})
const wait=async(fn,desc)=>{let error;for(let j=0;j<120;j++){try{let r=await fn();if(r)return r}catch(e){error=e}await delay(90)}throw Error('Timeout: '+desc,{cause:error})}
let ws
try{
const port=await wait(async()=>(await readFile(join(profile,'DevToolsActivePort'),'utf8')).split('\n')[0],'chromium')
const target=(await (await fetch('http://127.0.0.1:'+port+'/json/list')).json()).find(x=>x.type==='page')
ws=new WebSocket(target.webSocketDebuggerUrl);await new Promise((ok,fail)=>{ws.onopen=ok;ws.onerror=fail})
const pending=new Map(),errors=[],requests=[];let id=0
ws.onmessage=e=>{let m=JSON.parse(e.data);if(m.id){const f=pending.get(m.id);pending.delete(m.id);m.error?f[1](Error(JSON.stringify(m.error))):f[0](m.result)}else if(m.method==='Runtime.exceptionThrown')errors.push(m.params.exceptionDetails.exception?.description??m.params.exceptionDetails.text);else if(m.method==='Network.requestWillBeSent')requests.push(m.params.request.url);else if(m.method==='Runtime.consoleAPICalled'&&m.params.type==='error')errors.push(m.params.args.map(x=>x.value??x.description).join(' '))}
const send=(method,params={})=>new Promise((ok,fail)=>{pending.set(++id,[ok,fail]);ws.send(JSON.stringify({method,params,id}))})
await send('Runtime.enable');await send('Page.enable');await send('Network.enable')
const evaluate=async(expression)=>{let r=await send('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true});if(r.exceptionDetails)throw Error(r.exceptionDetails.exception?.description);return r.result.value}
const size=async(width,height)=>send('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile:false})
const click=async(css,contains='',settle=true,clickCount=1)=>{
 const q=JSON.stringify(css),s=JSON.stringify(contains)
 const p=await wait(()=>evaluate(`(()=>{const scope=document.querySelector('[role=dialog]')||document;const el=[...scope.querySelectorAll(${q})].find(e=>e.getBoundingClientRect().width && e.textContent.includes(${s}) && !e.disabled);if(!el)return null;el.scrollIntoView({block:"nearest"});const r=el.getBoundingClientRect(),x=r.left+r.width/2,y=r.top+r.height/2;return el.contains(document.elementFromPoint(x,y))||(!${settle}&&document.documentElement.hasAttribute('data-ac-ripple'))?{x,y}:null})()`),css+' '+contains)
 for(const type of ['mouseMoved','mousePressed','mouseReleased'])await send('Input.dispatchMouseEvent',{type,...p,button:type==='mouseMoved'?'none':'left',clickCount:type==='mouseMoved'?0:clickCount})
 if(settle)await wait(()=>evaluate("!document.documentElement.hasAttribute('data-ac-ripple')"),'ripple completion')
 return p
}
const a=(act)=>click('[data-act="'+act+'"]')
const see=async(s)=>wait(()=>evaluate('document.body.innerText.includes('+JSON.stringify(s)+')'),s)
const snap=async(name,waitMs=280)=>{await delay(waitMs);let r=await send('Page.captureScreenshot',{format:'png'});await writeFile(join(out,name+'.png'),Buffer.from(r.data,'base64'))}
const portal=async()=>{await send('Page.navigate',{url:origin});await click('a','AronaClicker 界面 Demo');await see('附近学生')}
await size(1600,900);if(baseline)await portal()
if(baseline){await snap('before-chat-1600');await a('begin');for(let n=0;n<4;n++)await click('.storyPress');await snap('before-four-of-five-1600');await a('switch');await see('个人聊天空间');await a('dm1');await snap('before-contacts-1600');await a('switch');await click('.storyPress');await snap('before-choice-1600');await a('detail');await snap('before-area-1600');await a('localmap');await snap('before-map-1600');await a('cancelMap');await a('spot:desk');await snap('before-service-1600');await a('facilityBack');await a('overview');await snap('before-overview-1600');await a('resumeWorld');await menu('atlas');await snap('before-atlas-1600');console.log('Captured all comparable baseline states from portal')}
else {
const receipts=[],state=()=>evaluate("JSON.parse(localStorage.getItem('ac.prototype.daylight.v3'))")
const check=async(name,fn)=>{await fn();receipts.push(name);console.log(name)}
const ax=async(...actions)=>{for(const act of actions)await a(act)}
const service=(spot,action)=>click('[data-act$=":'+spot+':'+action+'"]')
const watch=async(s)=>wait(()=>evaluate(s),s)
const fileURL=pathToFileURL(resolve('prototypes/afterclass/AronaClicker.html')).href
let offline=false,prefix='online'
const openPage=async()=>{if(offline){await send('Page.navigate',{url:fileURL});await see('附近学生')}else await portal()}
const fresh=async()=>{
 await send('Page.navigate',{url:'about:blank'});await wait(()=>evaluate("location.href==='about:blank'"),'blank')
 // Reset only the isolated Chrome profile on the new document before app startup;
 // clearing the old document races its deliberate pagehide save.
 const {identifier}=await send('Page.addScriptToEvaluateOnNewDocument',{source:"if(location.protocol==='file:'||location.pathname.includes('/prototypes/afterclass/'))try{localStorage.removeItem('ac.prototype.daylight.v3');localStorage.removeItem('ac.prototype.daylight.v2')}catch{}"})
 try{await openPage()}finally{await send('Page.removeScriptToEvaluateOnNewDocument',{identifier})}
 const g=await state(),w=g.w[0];assert.equal(g.line,0);assert.equal(w.area,0);assert.equal(w.seen.length,0);assert.deepEqual(w.facts,[]);assert.deepEqual(w.machines,[1,0,0]);assert.deepEqual(w.sessions,[null,null]);assert.equal(w.contacts,false)
}
const reload=async()=>{const old=await evaluate('performance.timeOrigin');await send('Page.reload');await watch('performance.timeOrigin!=='+old+' && !!document.querySelector("#app header")')}
const assertShell=async(name)=>{
 const p=await evaluate(`(()=>{
  const panes=[...document.querySelectorAll('.layout:not(.lobby)>[data-pane]')]
  if(panes.length!==3)return null
  const [left,center]=panes,hero=left.querySelector('.heroWrap'),side=left.querySelector('.side')
  const boxes=panes.map(el=>{const r=el.getBoundingClientRect(),c=getComputedStyle(el);return {top:r.top,bottom:r.bottom,radii:[c.borderTopLeftRadius,c.borderTopRightRadius,c.borderBottomRightRadius,c.borderBottomLeftRadius],shadow:c.boxShadow}})
  const area=center.matches('[data-middle=area]'),scroll=center.querySelector('#areaScroll'),scene=center.querySelector('.areaMast')
  const corner=hero?.querySelector('.corner'),tools=[...center.querySelectorAll('.areaMastTools button')],cr=corner?.getBoundingClientRect(),hr=hero?.getBoundingClientRect(),sr=scene?.getBoundingClientRect(),tr=tools.map(el=>el.getBoundingClientRect())
  const alignment=area&&cr&&hr&&sr&&tr.length===2?{top:tr.map(r=>r.top-cr.top),height:tr.map(r=>r.height-cr.height),width:tr.map(r=>r.width-cr.width),inset:[tr[0].left-sr.left-(hr.right-cr.right),sr.right-tr[1].right-(hr.right-cr.right)]}:null
  return {boxes,gap:hero&&side?side.getBoundingClientRect().top-hero.getBoundingClientRect().bottom:null,alignment,
  area,head:area?{first:scroll?.firstElementChild===scene,title:!!center.querySelector('.chatTitle'),sceneTop:scene?.getBoundingClientRect().top,centerTop:center.getBoundingClientRect().top}:null}
 })()`)
 assert.ok(p,name+' three shell panes')
 for(const b of p.boxes){assert.ok(Math.abs(b.top-p.boxes[0].top)<=1&&Math.abs(b.bottom-p.boxes[0].bottom)<=1,name+' shell vertical alignment');assert.deepEqual(b.radii,p.boxes[0].radii,name+' shell radius');assert.equal(b.shadow,p.boxes[0].shadow,name+' shell shadow')}
 assert.ok(p.boxes[0].radii.every(r=>parseFloat(r)>0),name+' rounded shell')
 assert.ok(p.boxes[0].shadow!=='none',name+' unified shell shadow exists')
 assert.ok(p.gap!==null&&Math.abs(p.gap)<=1.5,name+' Hero and list joined, gap '+p.gap)
 if(p.area){
  assert.ok(p.head.first&&!p.head.title&&Math.abs(p.head.sceneTop-p.head.centerTop)<=2,name+' area artwork first, directly joined to shell')
  assert.ok(p.alignment&&Object.values(p.alignment).flat().every(v=>Math.abs(v)<=1),name+' shared AreaHero top, size and symmetrical image insets: '+JSON.stringify(p.alignment))
 }
}
const frames=async(name,cols=3)=>{
 for(const [x,y] of [[1366,768],[1600,900],[1920,1080]]){
  await size(x,y);await snap(prefix+'-'+name+'-'+x)
  assert.ok(await evaluate('document.documentElement.scrollWidth <= innerWidth+2 && document.documentElement.scrollHeight <= innerHeight+2'),name+' viewport')
  assert.ok(await evaluate(`(()=>{const l=document.querySelector('.layout');if(!l)return ${cols===0};const a=[...l.children].filter(e=>e.hasAttribute('data-pane'));return (a.length===${cols}||(${cols}===3&&l.classList.contains('lobby')&&l.children.length===3))&&(a.length?a:[...l.children]).every(el=>{const r=el.getBoundingClientRect();return r.width>120&&r.height>150&&r.bottom<=innerHeight+1})})()`),name+' layout')
  if(shell&&cols===3&&await evaluate("!!document.querySelector('.layout:not(.lobby)>[data-pane]')"))await assertShell(name+' '+x)
 }
 await size(1600,900)
}
const visible=act=>evaluate(`(()=>{const el=document.querySelector('[data-act="${act}"]');if(!el)return false;const r=el.getBoundingClientRect();return r.width>0&&r.height>0&&el.contains(document.elementFromPoint(r.left+r.width/2,r.top+r.height/2))})()`)
const menu=async(act)=>{if(!await visible(act))await a('menu');await a(act)}
const mapdrag=async()=>{
 const start=await evaluate(`(()=>{const m=document.querySelector('#map'),r=m.getBoundingClientRect();for(let y=.14;y<.85;y+=.08)for(let x=.10;x<.83;x+=.08){const a=r.left+r.width*x,b=r.top+r.height*y,e=document.elementFromPoint(a,b);if(e===m&&m.contains(document.elementFromPoint(a+45,b+32)))return {x:a,y:b}}return null})()`)
 assert.ok(start,'atlas unobstructed drag area')
 const before=await evaluate("document.querySelector('#scene').getAttribute('transform')")
 await send('Input.dispatchMouseEvent',{type:'mousePressed',...start,button:'left',buttons:1,clickCount:1})
 for(let n=1;n<=5;n++)await send('Input.dispatchMouseEvent',{type:'mouseMoved',x:start.x+9*n,y:start.y+6*n,button:'left',buttons:1})
 await send('Input.dispatchMouseEvent',{type:'mouseReleased',x:start.x+45,y:start.y+30,button:'left',buttons:0,clickCount:1})
 assert.notEqual(await evaluate("document.querySelector('#scene').getAttribute('transform')"),before,'real drag changes atlas camera')
 const zoom=await evaluate("document.querySelector('#percent').textContent")
 await send('Input.dispatchMouseEvent',{type:'mouseWheel',x:start.x,y:start.y,deltaX:0,deltaY:-140})
 await wait(async()=>zoom!==await evaluate("document.querySelector('#percent').textContent"),'real wheel zoom')
 await a('center')
 const selected=await evaluate("document.querySelector('.mapinfo h2').textContent")
 const point=await evaluate(`(()=>{const e=document.querySelector('[data-act=node1]'),r=e.getBoundingClientRect();for(let y=.2;y<.83;y+=.08)for(let x=.2;x<.83;x+=.08){const a=r.left+r.width*x,b=r.top+r.height*y;if(e.contains(document.elementFromPoint(a,b)))return {x:a,y:b}}return null})()`)
 assert.ok(point,'unselected node pointer target')
 await send('Input.dispatchMouseEvent',{type:'mousePressed',...point,button:'left',buttons:1,clickCount:1})
 for(let n=1;n<=6;n++)await send('Input.dispatchMouseEvent',{type:'mouseMoved',x:point.x+7*n,y:point.y-6*n,button:'left',buttons:1})
 await send('Input.dispatchMouseEvent',{type:'mouseReleased',x:point.x+42,y:point.y-36,button:'left',buttons:0,clickCount:1})
 assert.equal(await evaluate("document.querySelector('.mapinfo h2').textContent"),selected,'dragging an unselected node must not select it')
 assert.equal((await state()).line,null,'dragging a node must not enter a world')
 await a('center')
}
const comparable=async()=>{
 await fresh();await snap('after-chat-1600');await a('begin');for(let n=0;n<4;n++)await click('.storyPress');await snap('after-four-of-five-1600')
 await a('switch');await see('个人聊天空间');await a('dm1');await snap('after-contacts-1600')
 await a('switch');await click('.storyPress');await snap('after-choice-1600');await a('detail');await snap('after-area-1600')
 await a('localmap');await snap('after-map-1600');await a('cancelMap');await a('spot:desk');await snap('after-service-1600');await a('facilityBack')
 await menu('overview');await snap('after-overview-1600');await a('resumeWorld');await menu('atlas');await snap('after-atlas-1600')
}
const stressHud=async()=>{
 await fresh();const g=await state();g.w[0].stock=123456789;g.w[0].coins=9876543;g.w[0].time=Date.now();const serialized=JSON.stringify(g)
 const {identifier}=await send('Page.addScriptToEvaluateOnNewDocument',{source:'localStorage.setItem(\"ac.prototype.daylight.v3\",'+JSON.stringify(serialized)+')'})
 try{await reload()}finally{await send('Page.removeScriptToEvaluateOnNewDocument',{identifier})}
 await size(1366,768);await snap('online-stress-hud-1366')
 assert.ok(await evaluate(`(()=>{const a=[...document.querySelectorAll('.gameHud .currency,.gameHud .hudIcon,.gameHud .hudRound')];return a.length>=5&&a.every(el=>{const r=el.getBoundingClientRect();return r.left>=0&&r.right<=innerWidth&&el.scrollWidth<=el.clientWidth+2})})()`),'long resource numbers fit the HUD')
 await size(1600,900);receipts.push('online · 独立高库存测试快照，不改变正式经济：长数字在1366视口不裁切')
}
const runStory=async()=>{
 await fresh();await frames('01-chat')
 // preserve one real stock/menu element across an automatic resource tick
 await a('menu')
 const opened=await evaluate("(()=>{const e=document.querySelector('[data-act=store]');window.__menuCheck=e;return !!e&&e.getBoundingClientRect().height>0})()")
 assert.ok(opened,'menu open')
 const stock=(await state()).w[0].stock
 await wait(async()=>(await state()).w[0].stock>=Math.max(stock+1,10),'automatic stock crosses first digit with menu')
 assert.ok(await visible('store'),'menu stays open');
 assert.ok(await evaluate('window.__menuCheck===document.querySelector("[data-act=store]")'),'menu element not replaced by tick')
 await a('menu')
 for(const [act,title] of [['resource','校刊'],['stamps','社章'],['bag','书包']]){await a(act);await see(title);assert.ok(await evaluate('!!document.querySelector("[role=dialog]")'));await a('close')}
 await menu('store');await see('小卖部');assert.ok(await evaluate('!!document.querySelector("[role=dialog]")'));await a('close')
 await a('spot:terminal');await service('terminal','contacts');await see('个人聊天空间');await a('hudBack');assert.ok(await evaluate('document.querySelector(".facilityDetail")?.textContent.includes("通讯终端")'),'通讯录返回终端详情');await a('facilityBack')
 await check(prefix+' · 库存自动变化不关闭菜单/替换菜单节点',async()=>{})
 await a('begin');const before=await state(),msgCount=before.w[0].messages.length
 for(let n=0;n<4;n++)await click('.storyPress')
 assert.equal((await state()).w[0].messages.length,msgCount);await snap(prefix+'-02-four-of-five')
 await ax('switch','dm1','reply0');await frames('03-contacts');await reload();await a('hudBack')
 assert.equal(await evaluate("document.querySelector('.tally').textContent"),'4 / 5')
 await click('.storyPress');await see('全校都听得见');assert.equal(await evaluate("document.querySelectorAll('.responseBtn').length"),3)
 await frames('04-choice');await delay(300);await click('.responseBtn','问问阿遥')
 await check(prefix+' · 4/5 跨通讯录刷新、尾击只到三选一、求助分支无固定奖励',async()=>{
 const w=(await state()).w[0];assert.ok(w.facts.includes('help'));assert.ok(!w.facts.includes('radio'));assert.ok(w.stock<=Math.ceil((Date.now()-before.w[0].time)/1000)+before.w[0].stock+1)
 })
 await a('dm0');await a('clue');await a('reply1');await a('photo');await a('photo');await a('photo')
 await a('history');await a('jump2');assert.equal(await evaluate(`document.querySelectorAll('#flow article[data-idx="2"]').length`),1,'each message retains unique identity')
 assert.ok(await evaluate(`(()=>{const f=document.querySelector('#flow'),e=f.querySelector('article[data-idx="2"]'),r=e.getBoundingClientRect(),v=f.getBoundingClientRect();return r.bottom>v.top&&r.top<v.bottom})()`),'jump targets second student sentence')
 await a('meetPreview');await a('route0');await a('cancelMap');assert.ok((await state()).w[0].contacts)
 await a('meetPreview');assert.equal(await evaluate("document.querySelector('.left .banner h2').textContent.trim()"),'广播室')
 await frames('05-map');await a('meet');assert.equal((await state()).w[0].area,1);assert.equal((await state()).w[0].chats[0].arrived,true)
 await a('detail');await a('area0');await a('detail');await service('desk','tune');await see('谢谢走廊尽头的阿遥');await a('replay');await see('重播台标');await snap(prefix+'-06-after-signal')
 receipts.push(prefix+' · 私信、纪念贴纸、历史第二条、取消赴约、实际赴约、试播')
}
const verifyFacilityContext=async()=>{
 await evaluate("window.__paneNodes=[...document.querySelectorAll('[data-pane]')];window.__transitions=[];document.addEventListener('afterclass:transition',e=>window.__transitions.push(e.detail))")
 const g=await state()
 const face=await evaluate(`(()=>{const b=document.querySelector('[data-act=batch1]'),s=getComputedStyle(b,'::before'),m=new DOMMatrix(s.transform),r=getComputedStyle(b);return {skew:m.c,radius:s.borderRadius,background:r.backgroundColor,face:s.backgroundColor}})()`)
 assert.ok(Math.abs(face.skew-Math.tan(-7*Math.PI/180))<.002,'actual 7-degree face');assert.equal(face.radius,'5px');assert.equal(face.background,'rgba(0, 0, 0, 0)','upright button has no separate paint')
 for(const selector of ['[data-act=batch1]','.spotLinks .serviceLink']) {
  const point=await evaluate('(()=>{const b=document.querySelector('+JSON.stringify(selector)+'),r=b.getBoundingClientRect();return {x:r.left+r.width/2,y:r.top+r.height/2}})()')
  await send('Input.dispatchMouseEvent',{type:'mouseMoved',...point,button:'none'})
  assert.ok(await evaluate('(()=>{const b=document.querySelector('+JSON.stringify(selector)+'),c=getComputedStyle(b);return b.matches(":hover")&&c.backgroundColor==="rgba(0, 0, 0, 0)"&&c.backgroundImage==="none"})()'),selector+' hovered face has no upright background')
 }
 await a('spot:press');assert.equal(await evaluate("document.querySelector('.facilityDetail .spotLevel').textContent"),'Lv.0');assert.ok(!await evaluate("!!document.querySelector('[role=dialog]')"))
 await evaluate("window.__mast=document.querySelector('.areaMast')")
 await a('spot:desk');assert.equal(await evaluate("document.querySelector('.facilityDetail .spotLevel').textContent"),'Lv.1')
 assert.ok(await evaluate("window.__mast===document.querySelector('.areaMast') && window.__paneNodes.every((p,j)=>p===document.querySelectorAll('[data-pane]')[j])"))
 assert.ok(await evaluate(`([...document.querySelectorAll('.areaMast .slantButton')].every(b=>{const cs=getComputedStyle(b),before=getComputedStyle(b,'::before');return cs.position==='relative'&&parseFloat(before.width)<b.getBoundingClientRect().width+2&&parseFloat(before.height)<b.getBoundingClientRect().height+2}))`),'button paint stays within its own small face, not the entire AreaHero')
 assert.ok(await evaluate("window.__transitions.at(-1).regions.some(r=>r.slot==='/space/center/area-scroll/body'&&r.kind==='replace')&&window.__transitions.at(-1).regions.some(r=>r.slot==='/space/center/area-scroll/mast'&&r.kind==='keep')"))
 await a('localmap');await a('cancelMap');await see('从滚筒里')
 await a('facilityBack');assert.ok(await evaluate("!!document.querySelector('#flow')"));assert.deepEqual((await state()).w[0].machines,g.w[0].machines)
 await a('detail');await size(1366,768)
 const initialScroll=await evaluate("(()=>{const s=document.querySelector('#areaScroll');s.scrollTop=90;return s.scrollTop})()")
 await a('spot:terminal');await a('switch');await a('hudBack');await a('facilityBack');
 assert.equal(await evaluate("document.querySelector('#areaScroll').scrollTop"),initialScroll,'returns to guide scroll')
 assert.ok(initialScroll>0,'test must really scroll the Area guide');await evaluate("document.querySelector('#areaScroll').scrollTop=0");await a('detail');await size(1600,900)
 receipts.push(prefix+' · 7°真实几何、查看不购置、Lv.0/Lv.1、三栏节点恒等、选择切换保留Area头、地图与通讯录返回、区域滚动位置恢复')
}
const runEconomy=async()=>{
 await fresh();await verifyFacilityContext();await a('spot:desk');await see('从滚筒里')
 assert.equal((await state()).w[0].machines[0],1);await frames('07-service');await a('facilityBack')
 for(let n=0;n<6;n++)await service('desk','collect')
 await a('batch10')
 const ten=await evaluate("document.querySelector('[data-cost=\"0\"]').textContent")
 assert.ok(/\d/.test(ten),'ten-quantity quote present')
 await a('batch0')
 const max=await evaluate("document.querySelector('[data-cost=\"0\"]').textContent")
 assert.ok(/\d/.test(max)&&max!==ten,'MAX differs from ten-quantity quote')
 await a('batch1')
 const beforeBuy=await state();const tBuy=Date.now()
 await a('buy0');const bought=await state();assert.equal(bought.w[0].machines[0],2)
 const allowance=Math.ceil((Date.now()-tBuy)/1000)+2
 assert.ok(bought.w[0].stock>=beforeBuy.w[0].stock-10&&bought.w[0].stock<=beforeBuy.w[0].stock-10+allowance,'price debited only once, allowing simultaneous production')
 assert.ok(!await evaluate("!!document.querySelector('[role=dialog]')"))
 for(let n=0;n<8;n++)await service('desk','collect')
 await a('detail');await frames('08-area');if(shell){await click('[data-pane=center] [data-act=detail]');assert.equal((await state()).w[0].mode,'chat');await a('detail');await click('[data-pane=center] [data-act=localmap]');await see('校园地图');await a('cancelMap');assert.equal((await state()).w[0].mode,'area');receipts.push(prefix+' · Area 场景首项、回聊天与地图真实点击及三栏外壳统一（各三视口）')};await a('area1');await a('switch');await a('switch');await see('校门值班亭')
 await a('area0');await a('localmap');await a('route1');await a('cancelMap');assert.equal((await state()).w[0].mode,'area')
 await a('enh');await a('protocol');await a('fac');await a('area1');await a('spot:watch');await service('watch','map');await a('cancelMap');await see('千禾在这里签收物资');await a('facilityBack')
 await menu('overview');await a('hudBack');assert.equal((await state()).line,0);assert.equal((await state()).w[0].area,1)
 await service('watch','park');const parked=await state();assert.equal(parked.line,null);const ps=parked.w[0];assert.equal(ps.machines[0],2)
 await frames('09-overview',0);await a('lobby');await frames('10-lobby');await menu('atlas');await frames('11-atlas',0)
 await mapdrag();assert.equal((await state()).line,null)
 await a('home');await a('preview:0');await ax('restart','cancel');await reload();assert.equal((await state()).line,null)
 // The line must remain parked; only explicit resume may settle it.
 if((await state()).outside!=='lobby')await a('lobby');await a('preview:0');await delay(Math.max(0,30000-(Date.now()-ps.time)));assert.equal((await state()).w[0].stock,ps.stock)
 await a('resumeWorld');const credit=(await state()).w[0].stock-ps.stock;assert.ok(credit>=59,'elapsed credit '+credit)
 const elapsed=Date.now()-ps.time;assert.ok(credit<=Math.ceil(elapsed*2/1000)+3,'credit not doubled')
 await reload();assert.ok((await state()).w[0].stock-ps.stock<=credit+3)
 receipts.push(prefix+' · 价签、强化、设施来源返回；停放30秒以上仅恢复一次 +'+credit+'；星图真拖放与滚轮')
 await menu('atlas');await a('node1');await a('home');assert.equal((await state()).line,0)
 await menu('atlas');await a('node1');await a('enter');assert.equal((await state()).line,1)
 await a('begin');for(let n=0;n<4;n++)await click('.storyPress');await delay(300);await click('.responseBtn','两碗');await see('午餐')
 await service('terminal','park');await a('lobby');await a('preview:0');await a('resumeWorld');assert.equal((await state()).w[0].area,1);assert.equal((await state()).w[0].protocol,true)
 receipts.push(prefix+' · 乙线独有剧情、撤离与跨线恢复，不重复结算')
}
const runDirect=async()=>{
 await fresh();await send('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:'reduce'}]});await a('begin');for(let n=0;n<5;n++)await click('.storyPress');await delay(300);await click('.responseBtn','去找开关');for(let n=0;n<3;n++)await click('.storyPress')
 await see('按下开关');assert.ok(!(await state()).w[0].facts.includes('radio'));await click('.storyPress');assert.ok(!(await state()).w[0].facts.includes('radio'),'尾击连按不穿透确认');await delay(310);await click('.storyPress');assert.ok((await state()).w[0].facts.includes('radio'))
 await send('Emulation.setEmulatedMedia',{features:[]});receipts.push(prefix+' · 减少动态效果时自行修复的尾击不代玩家确认')
}
const rippleProof=async()=>{
 await fresh();await size(1600,900)
 assert.ok(await evaluate("typeof document.startViewTransition==='function'"),'native transition supported')
 await evaluate("window.__rip={start:[],ready:[],end:[],frames:[],generation:0};for(const n of ['start','ready','end'])document.addEventListener('afterclass:ripple-'+n,e=>window.__rip[n].push(e.detail));document.addEventListener('afterclass:ripple-ready',()=>{const gen=++window.__rip.generation;let prev=performance.now();const sample=t=>{if(gen!==window.__rip.generation||!document.documentElement.hasAttribute('data-ac-ripple'))return;window.__rip.frames.push(t-prev);prev=t;requestAnimationFrame(sample)};requestAnimationFrame(sample)});window.__panes=[...document.querySelectorAll('[data-pane]')]")
 const count=async(n)=>evaluate('window.__rip.'+n+'.length')
 const last=async(n)=>evaluate('window.__rip.'+n+'.at(-1)')
 const raw=(act,n=1)=>click('[data-act="'+act+'"]','',false,n)
 const complete=()=>watch("!document.documentElement.hasAttribute('data-ac-ripple')")
 const cleanup=()=>evaluate("!document.querySelector('#afterclass-ripple-plan')&&!document.querySelector('[style*=view-transition-name]')")
 const panes=()=>evaluate("window.__panes.every((p,j)=>p===document.querySelectorAll('[data-pane]')[j])")
 // Slow only the first visual examples so mid-wave screenshots are reproducible.
 await evaluate("document.documentElement.style.setProperty('--ac-ripple-speed','2.5')")
 const first=(await count('ready'))+1,p=await raw('switch')
 await wait(async()=>await count('ready')>=first,'social native capture')
 const d=await last('start');assert.equal(d.mode,'wave');assert.ok(Math.abs(d.origin.x-p.x)<2&&Math.abs(d.origin.y-p.y)<2,'single origin is the actual native click')
 await snap(prefix+'-ripple-01-depart',75);await snap(prefix+'-ripple-02-hard-edge',d.lead+d.duration*.46-75)
 const clip=await evaluate("getComputedStyle(document.documentElement,'::view-transition-new(root)').clipPath")
 assert.ok(typeof clip==='string'&&clip.includes('circle('),'global root has a single circular clip: '+clip)
 await complete();assert.ok(await panes());await see('个人聊天空间');assert.ok(await cleanup())
 await snap(prefix+'-ripple-03-contacts-final',0)
 await evaluate("document.documentElement.style.removeProperty('--ac-ripple-speed')")
 await a('dm1');assert.equal((await last('start')).mode,'wave');await a('hudBack');assert.ok(await panes())
 await a('detail');assert.equal((await last('start')).mode,'wave')
 await assertShell(prefix+' after-ripple-area')
 const guideScroll=await evaluate("(()=>{const e=document.querySelector('#areaScroll');e.scrollTop=100;return e.scrollTop})()")
 await evaluate("window.__mast=document.querySelector('.areaMast')")
 await a('spot:desk');assert.equal((await last('start')).mode,'local');assert.ok(await evaluate("window.__mast===document.querySelector('.areaMast')"))
 await a('facilityBack');assert.equal(await evaluate("document.querySelector('#areaScroll').scrollTop"),guideScroll)
 await a('localmap');assert.equal((await last('start')).mode,'wave')
 await a('route1');assert.equal((await last('start')).mode,'local');await a('cancelMap')
 await evaluate("window.__worldLedger=[...document.querySelectorAll('.right .tabs,.right .economy,.right .goal,#progress,#bar')]")
 await a('area1')
 assert.ok(await evaluate("window.__worldLedger.every((p,j)=>p===document.querySelectorAll('.right .tabs,.right .economy,.right .goal,#progress,#bar')[j])"),'same-world wallet, tabs and goal survive new area')
 await a('area0')
 assert.ok(await evaluate("window.__worldLedger.every((p,j)=>p===document.querySelectorAll('.right .tabs,.right .economy,.right .goal,#progress,#bar')[j])"),'same-world node identity also survives return')
 // Price ticks, direct collection, purchases and batch controls must not start a ripple.
 const before=await count('start')
 for(let j=0;j<6;j++)await service('desk','collect')
 await a('batch1');await a('buy0');assert.equal((await state()).w[0].machines[0],2);assert.equal(await count('start'),before)
 // User presses back while the previous view is still under the hard edge.
 await evaluate("document.documentElement.style.setProperty('--ac-ripple-speed','3')")
 let readyCount=await count('ready')
 await raw('switch');await wait(async()=>await count('ready')>readyCount,'rapid switch ready')
 const sw=await last('start'),back=await evaluate("(()=>{const r=document.querySelector('[data-act=hudBack]').getBoundingClientRect();return{x:r.left+r.width/2,y:r.top+r.height/2}})()")
 await delay(sw.lead+sw.duration*Math.hypot(back.x-sw.origin.x,back.y-sw.origin.y)/sw.radius+60)
 await raw('hudBack');await complete()
 assert.ok(await evaluate("!!document.querySelector('#areaScroll')&&!document.querySelector('.socialBanner')"))
 assert.ok(await evaluate("window.__rip.end.some(e=>e.cancelled)"),'active transition was skipped, navigation was not lost')
 assert.ok(await cleanup());assert.ok(await panes())
 // Real double click on the same stable switch, while the first wave is live.
 readyCount=await count('ready');await raw('switch');await wait(async()=>await count('ready')>readyCount,'double click first capture')
 await raw('switch',2);await complete();assert.ok(await evaluate("!document.querySelector('.socialBanner')"),'native second click returns instead of dropping/doubling')
 // Two accepted commands in the very same browser task before snapshot capture.
 await evaluate("document.querySelector('.corner').click();document.querySelector('.corner').click()")
 await complete();assert.ok(await evaluate("!document.querySelector('.socialBanner')"),'queued inputs both take effect')
 // A visually absent new buy button must never receive a click through the old picture.
 for(let j=0;j<8;j++)await service('desk','collect')
 await a('switch');readyCount=await count('ready');await raw('hudBack');await wait(async()=>await count('ready')>readyCount,'return for purchase')
 const noBuy=(await state()).w[0].machines[0];await raw('buy0');await complete();assert.equal((await state()).w[0].machines[0],noBuy,'old profile cannot click through into a hidden price button')
 // Repeat, then click the same real price after its small widget appears but while
 // the animation is still running. It must debit exactly one purchase.
 await a('switch');readyCount=await count('ready');await raw('hudBack');await wait(async()=>await count('ready')>readyCount,'visible price capture')
 const pr=await last('start'),r=await evaluate("(()=>{const x=document.querySelector('[data-act=buy0]').closest('.spotPurchase').parentElement.getBoundingClientRect();return{left:x.left,right:x.right,top:x.top,bottom:x.bottom}})()")
 const far=Math.max(...[r.left,r.right].flatMap(x=>[r.top,r.bottom].map(y=>Math.hypot(x-pr.origin.x,y-pr.origin.y))))
 await delay(pr.lead+pr.duration*far/pr.radius+pr.entry*.40)
 assert.ok(await evaluate("document.documentElement.hasAttribute('data-ac-ripple')"),'purchase test still inside the active visual transition')
 await raw('buy0');await complete();assert.equal((await state()).w[0].machines[0],noBuy+1,'interrupted visible purchase dispatched once')
 // A real scroll wheel wakes the actual guide under the still-running wave.
 await size(1366,768);await evaluate("document.querySelector('#areaScroll').scrollTop=0")
 await a('switch');readyCount=await count('ready');await raw('hudBack');await wait(async()=>await count('ready')>readyCount,'scroll capture')
 const pt=await evaluate("(()=>{const r=document.querySelector('#areaScroll').getBoundingClientRect();return{x:r.left+r.width*.45,y:r.top+r.height*.55}})()")
 await send('Input.dispatchMouseEvent',{type:'mouseWheel',...pt,deltaX:0,deltaY:160})
 await complete();assert.ok(await evaluate("document.querySelector('#areaScroll').scrollTop>0"),'real wheel cancels/reaches live scroller')
 await evaluate("document.querySelector('#areaScroll').scrollTop=0");await size(1600,900)
 // Resize cancels visual work, not adopted view.
 readyCount=await count('ready')
 await raw('switch');await wait(async()=>await count('ready')>readyCount,'resize transition ready')
 await size(1366,768);await complete();assert.ok(await cleanup());await see('个人聊天空间')
 await a('hudBack');await size(1600,900)
 // Reduce motion preserves behavior without snapshots.
 await send('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:'reduce'}]})
 const n=await count('start');await a('switch');await a('hudBack');assert.equal(await count('start'),n);assert.ok(await cleanup())
 await send('Emulation.setEmulatedMedia',{features:[]});await evaluate("document.documentElement.style.removeProperty('--ac-ripple-speed')")
 // Cross-world actual theme change, native root snapshot uses same reveal.
 await a('menu');readyCount=await count('ready');await raw('atlas');await wait(async()=>await count('ready')>readyCount,'atlas visible capture')
 const mapPoint=await evaluate("(()=>{const r=document.querySelector('#map').getBoundingClientRect();return{x:r.left+r.width*.18,y:r.top+r.height*.79}})()")
 const old=await evaluate("document.querySelector('#scene').getAttribute('transform')")
 await send('Input.dispatchMouseEvent',{type:'mousePressed',...mapPoint,button:'left',buttons:1,clickCount:1})
 for(let n=1;n<=5;n++)await send('Input.dispatchMouseEvent',{type:'mouseMoved',x:mapPoint.x+n*8,y:mapPoint.y-n*5,button:'left',buttons:1})
 await send('Input.dispatchMouseEvent',{type:'mouseReleased',x:mapPoint.x+40,y:mapPoint.y-25,button:'left',buttons:0,clickCount:1})
 await complete();assert.notEqual(await evaluate("document.querySelector('#scene').getAttribute('transform')"),old,'atlas drag is acquired during cancellation')
 await a('center');await a('node1')
 await evaluate("document.documentElement.style.setProperty('--ac-ripple-speed','2.5')")
 readyCount=await count('ready');await raw('enter');await wait(async()=>await count('ready')>readyCount,'cross-world capture')
 const world=await last('start');assert.equal(world.mode,'wave');assert.equal((await state()).line,1);assert.ok(await evaluate("document.body.classList.contains('b')"))
 await snap(prefix+'-ripple-04-cross-world-mid',world.lead+world.duration*.43)
 await complete();await snap(prefix+'-ripple-05-cross-world-final',0);assert.ok(await cleanup())
 const noNative=await count('start')
 await evaluate("Object.defineProperty(document,'startViewTransition',{value:undefined,configurable:true})")
 await a('switch');await see('个人聊天空间');await a('hudBack');assert.equal(await count('start'),noNative);assert.ok(await cleanup())
 await evaluate("delete document.startViewTransition")
 const performance=await evaluate("window.__rip")
 const endings=performance.end.filter(e=>!e.cancelled&&e.captureMs!==null)
 const frames=performance.frames.filter(n=>n>0&&n<1000).sort((a,b)=>a-b)
 const perf={count:endings.length,captureMs:endings.map(e=>e.captureMs),domUpdateMs:endings.map(e=>e.updateMs),totalMs:endings.map(e=>e.elapsedMs),frames:frames.length,medianFrameMs:frames[Math.floor(frames.length*.5)],p95FrameMs:frames[Math.floor(frames.length*.95)]}
 assert.ok(endings.length>=6&&frames.length>=20,'measured transition and frame timings')
 await writeFile(join(out,prefix+'-ripple-performance.json'),JSON.stringify(perf,null,2))
 receipts.push(prefix+' · 实际硬边圆形、中心来自鼠标、局部设施不全屏、持续外壳/Area头、原业务正常、真实双击与回退、隐藏价格不穿透、可见购买仅一次、滚轮与地图拖拽接管、resize取消、减少动效/API缺失退化、跨世界主题。 '+JSON.stringify(perf))
 await evaluate("document.documentElement.style.removeProperty('--ac-ripple-speed')")
}
const heroAlignment=async()=>{
 await fresh();await a('detail')
 for(const [width,height] of [[1366,768],[1600,900],[1920,1080]]){
  await size(width,height);await assertShell(prefix+' hero '+width);await snap(prefix+'-hero-aligned-'+width)
  await click('.areaMastTools [data-act=localmap]');await see('校园地图');assert.ok(await evaluate("!!document.querySelector('.campusCanvas')"))
  await a('cancelMap');await assertShell(prefix+' hero ret '+width)
  await click('.areaMastTools [data-act=detail]');assert.equal((await state()).w[0].mode,'chat')
  await a('detail')
  await a('spot:desk');await assertShell(prefix+' facility hero '+width);await snap(prefix+'-facility-hero-aligned-'+width)
  await click('.areaMastTools [data-act=facilityBack]');assert.ok(await evaluate("!!document.querySelector('#areaScroll')&&!document.querySelector('.facilityDetail')"))
 }
 receipts.push(prefix+' · AreaHero 与通讯录共享按钮高度、宽度、顶部对齐和左右内距；三个视口真实进入地图、返回聊天/设施均成功')
}
try {
 if(process.argv.includes('--ripple-only')){await rippleProof()}else if(process.argv.includes('--hero-only')){await heroAlignment()}
 else if(process.argv.includes('--sample')){await fresh();await snap('sample-chat-1600');await a('menu');await snap('sample-menu-1600');await a('menu');await a('switch');await snap('sample-contacts-1600')}
 else if(!process.argv.includes('--offline-only')){await comparable();await runStory();await runEconomy();await runDirect();await stressHud()}
 if(!process.argv.includes('--sample')&&!process.argv.includes('--online-only')){
  offline=true;prefix='offline'
  const i=requests.length
  await send('Network.setBlockedURLs',{urls:['http://*','https://*']})
  // A browser blocked from HTTP(S) verifies the single-file artifact independently.
  if(process.argv.includes('--ripple-only'))await rippleProof();else if(process.argv.includes('--hero-only'))await heroAlignment();else{await runStory();await runEconomy();await runDirect()}
  assert.deepEqual(requests.slice(i).filter(u=>/^https?:/.test(u)),[],'offline page requested network assets')
  receipts.push(process.argv.includes('--ripple-only')?'file:// 原生涟漪独立游玩，HTTP(S) 零请求':process.argv.includes('--hero-only')?'file:// 三区域尺寸与入口交互，HTTP(S) 零请求':'file:// 独立存储，HTTP(S) 已禁用，无任何 HTTP(S) 资源请求，两条完整游玩路线加尾击确认')
 }
}catch(error){await snap(prefix+'-FAILURE').catch(()=>{});console.error(await evaluate('document.body.innerText.slice(0,4000)').catch(()=>''));throw error}finally{
 await writeFile(join(out,process.argv.includes('--sample')?'sample-result.json':'phase4-playthrough.json'),JSON.stringify({browser:await send('Browser.getVersion'),origin,receipts,errors,requests},null,2))
 console.log(receipts.join('\n'))
}
}
assert.deepEqual(errors,[])
}finally{ws?.close();proc.kill();await server.close();await delay(500);await rm(profile,{recursive:true,force:true,maxRetries:3}).catch(()=>{})}
