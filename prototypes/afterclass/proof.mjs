// Run from repository root: node prototypes/afterclass/proof.mjs [--baseline]
import {createServer} from 'vite'
import {spawn} from 'node:child_process'
import {mkdir,mkdtemp,readFile,writeFile,rm,access} from 'node:fs/promises'
import {resolve,join} from 'node:path'
import {pathToFileURL} from 'node:url'
import {tmpdir} from 'node:os'
import {strict as assert} from 'node:assert'
import {setTimeout as delay} from 'node:timers/promises'
const out=resolve('.test-artifacts/afterclass-phase3'), baseline=process.argv.includes('--baseline')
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
const pending=new Map(),errors=[];let id=0
ws.onmessage=e=>{let m=JSON.parse(e.data);if(m.id){const f=pending.get(m.id);pending.delete(m.id);m.error?f[1](Error(JSON.stringify(m.error))):f[0](m.result)}else if(m.method==='Runtime.exceptionThrown')errors.push(m.params.exceptionDetails.exception?.description??m.params.exceptionDetails.text)}
const send=(method,params={})=>new Promise((ok,fail)=>{pending.set(++id,[ok,fail]);ws.send(JSON.stringify({method,params,id}))})
await send('Runtime.enable');await send('Page.enable')
const evaluate=async(expression)=>{let r=await send('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true});if(r.exceptionDetails)throw Error(r.exceptionDetails.exception?.description);return r.result.value}
const size=async(width,height)=>send('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile:false})
const click=async(css,contains='')=>{
 const q=JSON.stringify(css),s=JSON.stringify(contains)
 const p=await wait(()=>evaluate(`(()=>{const scope=document.querySelector('[role=dialog]')||document;const el=[...scope.querySelectorAll(${q})].find(e=>e.getBoundingClientRect().width && e.textContent.includes(${s}) && !e.disabled);if(!el)return null;el.scrollIntoView({block:"nearest"});const r=el.getBoundingClientRect(),x=r.left+r.width/2,y=r.top+r.height/2;return el.contains(document.elementFromPoint(x,y))?{x,y}:null})()`),css+' '+contains)
 for(const type of ['mouseMoved','mousePressed','mouseReleased'])await send('Input.dispatchMouseEvent',{type,...p,button:type==='mouseMoved'?'none':'left',clickCount:type==='mouseMoved'?0:1})
 await wait(()=>evaluate("!document.documentElement.hasAttribute('data-ac-ripple')"),'ripple completion')
}
const a=(act)=>click('[data-act="'+act+'"]')
const see=async(s)=>wait(()=>evaluate('document.body.innerText.includes('+JSON.stringify(s)+')'),s)
const snap=async(name)=>{await delay(280);let r=await send('Page.captureScreenshot',{format:'png'});await writeFile(join(out,name+'.png'),Buffer.from(r.data,'base64'))}
const portal=async()=>{await send('Page.navigate',{url:origin});await click('a','AronaClicker 界面 Demo');await see('附近学生')}
await size(1600,900);await portal()
if(baseline){await snap('baseline-chat-1600');await a('switch');await see('个人聊天空间');await snap('baseline-contacts-1600');console.log('Captured both original states from portal')}
else { const receipts=[],state=()=>evaluate("JSON.parse(localStorage.getItem('ac.prototype.daylight.v3'))")
const check=async(name,fn)=>{await fn();receipts.push(name)}
const ax=async(...actions)=>{for(const act of actions)await a(act)}
const service=(spot,action)=>click('[data-act$=":'+spot+':'+action+'"]')
const watch=async(s)=>wait(()=>evaluate(s),s)
const fresh=async()=>{await send('Page.navigate',{url:'about:blank'});await wait(()=>evaluate("location.href==='about:blank'"),'blank');await send('Storage.clearDataForOrigin',{origin:new URL(origin).origin,storageTypes:'local_storage'});await portal()}
const reload=async()=>{const old=await evaluate('performance.timeOrigin');await send('Page.reload');await watch('performance.timeOrigin!=='+old+' && !!document.querySelector("#app header")')}
const frames=async(name)=>{for(const [x,y] of [[1366,768],[1600,900],[1920,1080]]){await size(x,y);await snap(name+'-'+x)
assert.ok(await evaluate('document.documentElement.scrollWidth <= innerWidth+2 && document.documentElement.scrollHeight <= innerHeight+2'),name+' viewport')
assert.ok(await evaluate('[...document.querySelectorAll(".layout>.panel")].every(el=>{const r=el.getBoundingClientRect();return r.width>120&&r.height>150&&r.bottom<=innerHeight+1})'),name+' panels')}
await size(1600,900)}
await frames('01-chat')
await a('begin');const before=await state(),msgCount=before.w[0].messages.length
for(let n=0;n<4;n++)await click('.storyPress');assert.equal((await state()).w[0].messages.length,msgCount);await snap('02-four-of-five')
await ax('switch','dm1','reply0');await frames('03-contacts');await reload();await a('switch');assert.equal(await evaluate("document.querySelector('.tally').textContent"),'4 / 5')
await click('.storyPress');await see('全校都听得见');assert.equal(await evaluate("document.querySelectorAll('.responseBtn').length"),3)
await delay(300);await click('.responseBtn','问问阿遥');await check('4/5 跨通讯录刷新、尾击只到三选一、求助分支无固定奖励',async()=>{const w=(await state()).w[0];assert.ok(w.facts.includes('help'));assert.ok(!w.facts.includes('radio'));assert.ok(w.stock<=Math.ceil((Date.now()-before.w[0].time)/1000)+before.w[0].stock+1)})
await snap('04-before-signal');await a('dm0');await a('clue');await a('reply1');await a('photo');await a('photo');await a('photo');await a('meetPreview');await a('route0');await a('cancelMap')
assert.ok((await state()).w[0].contacts);await a('meetPreview');assert.equal(await evaluate("document.querySelector('.left .banner h2').textContent.trim()"),'广播室');await frames('05-map');await a('meet');assert.equal((await state()).w[0].area,1);assert.equal((await state()).w[0].chats[0].arrived,true)
await a('detail');await a('area0');await a('detail');await service('desk','tune');await see('谢谢走廊尽头的阿遥');await a('replay');await see('重播台标');await snap('06-after-signal')
receipts.push('本人私信、纪念贴纸、预览取消、真实赴约一次、广播室试播开放')
await fresh()
const original=(await state()).w[0].stock
await a('spot:desk');await see('从滚筒里');assert.ok(!(await state()).w[0].machines.slice(0,1).some(x=>x!==1));await a('facilityBack')
for(let n=0;n<6;n++)await service('desk','collect')
await a('buy0');assert.equal((await state()).w[0].machines[0],2);assert.ok(!await evaluate("!!document.querySelector('[role=dialog]')"))
for(let n=0;n<8;n++)await service('desk','collect')
await a('detail');await frames('07-area');await a('area1');await a('switch');await a('switch');await see('校门值班亭');await a('area0');await a('localmap');await a('route1');await a('cancelMap');assert.equal((await state()).w[0].mode,'area')
await a('enh');await a('protocol');await a('fac');await a('area1');await a('spot:watch');await service('watch','map');await a('cancelMap');await see('千禾在这里签收物资');await a('facilityBack');await a('overview');await a('resumeWorld');assert.equal((await state()).line,0)
await service('watch','park');const parked=await state();assert.equal(parked.line,null);const ps=parked.w[0];assert.equal(ps.machines[0],2);await frames('08-overview')
await a('lobby');await frames('09-lobby');await a('atlas');await a('home');await a('preview:0');await ax('restart','cancel');await reload();assert.equal((await state()).line,null)
await a('lobby');await a('preview:0');await delay(Math.max(0,30000-(Date.now()-ps.time)));assert.equal((await state()).w[0].stock,ps.stock)
await a('resumeWorld');const credit=(await state()).w[0].stock-ps.stock;assert.ok(credit>=59&&credit<=68,'return credit '+credit);await reload();assert.ok((await state()).w[0].stock-ps.stock<=credit+3)
receipts.push('价签与详情分开；协议授予；校园地图恢复值班亭；停放 30 实秒、估算不入账、恢复 +'+credit+'，刷新不重领')
await a('atlas');await a('node1');await a('home');assert.equal((await state()).line,0)
await a('atlas');await a('node1');await a('enter');assert.equal((await state()).line,1)
await a('begin');for(let n=0;n<4;n++)await click('.storyPress');await delay(300);await click('.responseBtn','两碗');await see('午餐');await service('terminal','park');await a('lobby');await a('preview:0');await a('resumeWorld');assert.equal((await state()).w[0].area,1);assert.equal((await state()).w[0].protocol,true)
receipts.push('乙线同址独有的点菜电台，无币对白；终端撤离；跨线回到甲的校门口')
await fresh();await a('begin');for(let n=0;n<5;n++)await click('.storyPress');await delay(300);await click('.responseBtn','去找开关');for(let n=0;n<3;n++)await click('.storyPress')
await see('按下开关');assert.ok(!(await state()).w[0].facts.includes('radio'));await click('.storyPress');assert.ok(!(await state()).w[0].facts.includes('radio'),'尾击连按不穿透单次确认');await delay(310);await click('.storyPress');assert.ok((await state()).w[0].facts.includes('radio'))
receipts.push('自行修复分支：三次找开关后只到确认，确认才解锁试播')
await send('Page.navigate',{url:pathToFileURL(resolve('prototypes/afterclass/AronaClicker.html')).href});await see('附近学生');assert.equal((await state()).w[0].seen.length,0);await a('begin');await click('.storyPress');assert.equal((await state()).w[0].sessions[0].done,1);await snap('10-offline')
receipts.push('file:// 打开当次生成的单文件，无 HTTP 存档、无本地服务器依赖，实际完成第一击')
await writeFile(join(out,'playthrough.json'),JSON.stringify({browser:await send('Browser.getVersion'),origin,receipts,errors},null,2));console.log(receipts.join('\n'))
 }
assert.deepEqual(errors,[])
}finally{ws?.close();proc.kill();await server.close();await delay(500);await rm(profile,{recursive:true,force:true,maxRetries:3}).catch(()=>{})}
