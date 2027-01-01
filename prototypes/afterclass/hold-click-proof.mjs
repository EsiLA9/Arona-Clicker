// Native mouse gestures in an isolated Edge profile; no existing browser/save touched.
import {mkdir,writeFile} from 'node:fs/promises'
import {resolve,join} from 'node:path'
import {pathToFileURL} from 'node:url'
import assert from 'node:assert/strict'
import {createServer} from 'vite'
const {chromium}=await import(process.env.AFTERCLASS_PLAYWRIGHT?pathToFileURL(resolve(process.env.AFTERCLASS_PLAYWRIGHT)).href:'playwright-core')
const dir=resolve('.test-artifacts','afterclass-hold-click');await mkdir(dir,{recursive:true})
const server=await createServer({root:resolve('prototypes/afterclass'),server:{host:'127.0.0.1',port:0,open:false},logLevel:'error'});await server.listen()
let browser
try{
 browser=await chromium.launch({channel:process.env.AFTERCLASS_BROWSER??'msedge',headless:true})
 const page=await browser.newPage({viewport:{width:1440,height:900},reducedMotion:'reduce'}),errors=[]
 page.on('pageerror',e=>errors.push(e.message));await page.goto(server.resolvedUrls.local[0])
 const by=a=>page.locator('[data-act="'+a+'"]:visible').first()
 for(const id of ['area2','detail','roam-start'])await by(id).click()
 const read=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('ac.prototype.daylight.v3')).w[0].roam)
 const seq=async()=>(await read()).session.inputSeq??0
 const press=()=>page.locator('.roamPress:visible')
 const before=await seq();await press().click();assert.equal(await seq(),before+1)
 await page.evaluate(()=>{window.holdTicks=[];document.addEventListener('click',e=>{if(e.target.closest?.('.roamPress')&&e.detail===0)window.holdTicks.push(performance.now())})})
 const pos=await press().boundingBox();await page.mouse.move(pos.x+pos.width/2,pos.y+pos.height/2)
 const start=await seq();await page.mouse.down();await page.waitForTimeout(3200)
 const repeated=(await seq())-start;assert.ok(repeated>=5&&repeated<=8,'hold must repeat real Clicks, not burst')
 const ticks=await page.evaluate(()=>window.holdTicks)
 assert.equal(ticks.length,repeated);assert.ok(ticks.every((t,i)=>i===0||t-ticks[i-1]>=290))
 const release=await seq();await page.mouse.up();await page.waitForTimeout(1200);assert.equal(await seq(),release,'release is not an extra Click, no background repeat')
 await press().click();assert.equal(await seq(),release+1)
 const b=await press().boundingBox();await page.mouse.move(b.x+b.width/2,b.y+b.height/2);await page.mouse.down();await page.waitForTimeout(900);await page.mouse.move(4,4)
 const moved=await seq();await page.waitForTimeout(1200);assert.equal(await seq(),moved,'leaving button stops');await page.mouse.up()
 await page.screenshot({path:join(dir,'held-flow.png'),animations:'disabled'})
 assert.deepEqual(errors,[]);const evidence={repeated,ticks:ticks.map((t,i)=>i?Math.round(t-ticks[i-1]):0),released:release,stoppedAfterMove:moved,errors};await writeFile(join(dir,'browser.json'),JSON.stringify(evidence,null,2));console.log(evidence)
}finally{await browser?.close();await server.close()}
