// Real browser evidence in an isolated profile; no user save touched.
import {mkdir,writeFile} from 'node:fs/promises'
import {resolve,join} from 'node:path'
import {pathToFileURL} from 'node:url'
import assert from 'node:assert/strict'
import {createServer} from 'vite'
const {chromium}=await import(process.env.AFTERCLASS_PLAYWRIGHT?pathToFileURL(resolve(process.env.AFTERCLASS_PLAYWRIGHT)).href:'playwright-core')
const dir=resolve('.test-artifacts','afterclass-roaming-content');await mkdir(dir,{recursive:true})
const server=await createServer({root:resolve('prototypes/afterclass'),server:{host:'127.0.0.1',port:0,open:false},logLevel:'error'});await server.listen()
let browser
try{
 browser=await chromium.launch({channel:process.env.AFTERCLASS_BROWSER??'msedge',headless:true})
 const page=await browser.newPage({viewport:{width:1440,height:900},reducedMotion:'reduce'}),errors=[]
 page.on('pageerror',e=>errors.push(e.message))
 await page.goto(server.resolvedUrls.local[0])
 const by=a=>page.locator('[data-act="'+a+'"]:visible').first()
 const read=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('ac.prototype.daylight.v3')).w[0])
 const click=async a=>{await by(a).click();await page.waitForTimeout(35)}
 await click('chatter')
 let w=await read();const id=w.roam.session.action.id,anchor=w.roam.session.anchor,rng=w.roam.rng
 assert.equal(anchor,0);assert.equal(w.roam.session.action.beat,1);assert.equal(w.roam.session.companions.length,0)
 assert.equal(await page.locator('.roamNavigator').count(),0)
 await click('area1');await click('chatter')
 w=await read();assert.equal(w.roam.session.anchor,1);assert.equal(w.roam.fixed[0].action.id,id)
 await page.screenshot({path:join(dir,'gate.png'),animations:'disabled'})
 await click('area0');await click('chatter')
 w=await read();assert.equal(w.roam.session.action.id,id);assert.equal(w.roam.session.action.beat,2)
 await click('switch');w=await read();assert.equal(w.roam.session.action.beat,2);await click('switch')
 await click('chatter')
 assert.equal(await page.locator('.collecting').count(),1)
 await click('chatter')
 w=await read();assert.equal(w.roam.session.action.nodeTaps,1)
 const before=JSON.stringify(w.roam);await page.screenshot({path:join(dir,'radio-collection.png'),animations:'disabled'})
 await page.reload();await page.waitForSelector('.collecting')
 assert.equal(JSON.stringify((await read()).roam),before)
 const stock=(await read()).stock
 for(let i=0;i<8&&await page.locator('.collecting').count();i++)await click('chatter')
 w=await read();assert.equal(w.roam.session.fixedCompleted,1);assert.equal(w.roam.session.action,null)
 assert.ok(w.stock>=stock+3);assert.equal(w.roam.completed,0);assert.equal(w.roam.rng,rng)
 assert.equal(w.roam.fixed[1].action.beat,1)
 await click('begin');assert.equal(await page.locator('[data-act^="press:"]:visible').count(),1)
 const result={fixedEpisode:id,area0Completed:w.roam.session.fixedCompleted,stockBefore:stock,stockAfter:w.stock,gateBeat:w.roam.fixed[1].action.beat,unchangedTravelRng:rng,reload:true,storyEntry:true,pageErrors:errors}
 assert.deepEqual(errors,[])
 console.log(JSON.stringify(result,null,2));await writeFile(join(dir,'fixed.json'),JSON.stringify(result,null,2))
}finally{await browser?.close();await server.close()}
