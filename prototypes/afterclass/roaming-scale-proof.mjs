// A real-browser proof: seed only the RNG, then use the normal Click on the actual route.
import {mkdir,writeFile} from 'node:fs/promises'
import {resolve,join} from 'node:path'
import {pathToFileURL} from 'node:url'
import assert from 'node:assert/strict'
import {createServer} from 'vite'
const {chromium}=await import(process.env.AFTERCLASS_PLAYWRIGHT?pathToFileURL(resolve(process.env.AFTERCLASS_PLAYWRIGHT)).href:'playwright-core')
const dir=resolve('.test-artifacts','afterclass-roaming-scale');await mkdir(dir,{recursive:true})
const server=await createServer({root:resolve('prototypes/afterclass'),server:{host:'127.0.0.1',port:0,open:false},logLevel:'error'});await server.listen()
let browser
const evidence=[]
try{
 browser=await chromium.launch({channel:process.env.AFTERCLASS_BROWSER??'msedge',headless:true})
 for(const [seed,size,cap,limit] of [[18,'small',24,2],[63,'large',64,6]]){
  const page=await browser.newPage({viewport:{width:1440,height:900},reducedMotion:'reduce'}),errors=[]
  page.on('pageerror',e=>errors.push(e.message));await page.goto(server.resolvedUrls.local[0])
  const by=a=>page.locator('[data-act="'+a+'"]:visible').first()
  for(const id of ['area2','detail','roam-start'])await by(id).click()
  await page.addInitScript(seed=>{if(sessionStorage.scaleSeeded)return;const key='ac.prototype.daylight.v3',g=JSON.parse(localStorage.getItem(key));g.w[0].roam.rng=seed;localStorage.setItem(key,JSON.stringify(g));sessionStorage.scaleSeeded='1'},seed)
  await page.reload();await page.waitForSelector('.roamPress')
  const read=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('ac.prototype.daylight.v3')).w[0].roam)
  const press=()=>page.locator('.roamPress:visible').click()
  for(let j=0;j<12&&!(await read()).session.scene;j++)await press()
  const visit=(await read()).session.scene
  assert.equal(visit.relation,'path');assert.equal(visit.size,size);assert.equal(visit.limit,limit);assert.equal(visit.capacity,cap)
  assert.match(await page.locator('.roamLocation').innerText(),/校园步道/)
  await page.screenshot({path:join(dir,size+'-arrival.png'),animations:'disabled'})
  for(let j=0;j<12&&!(await read()).session.action;j++)await press()
  const before=JSON.stringify(await read());await page.reload();await page.waitForSelector('.roamPress');assert.equal(JSON.stringify(await read()),before)
  const active=(await read()).session.action.id
  await page.screenshot({path:join(dir,size+'-event.png'),animations:'disabled'})
  for(let j=0;j<100&&(await read()).completed===0;j++)await press()
  const r=await read();assert.equal(r.completed,1);assert.equal(r.history[0],active);assert.equal(r.session.scene.serial,visit.serial)
  assert.deepEqual(errors,[]);evidence.push({seed,size,cap,limit,active,remaining:r.session.scene.energy,errors})
  await page.close()
 }
 await writeFile(join(dir,'browser.json'),JSON.stringify(evidence,null,2));console.log(JSON.stringify(evidence))
}finally{await browser?.close();await server.close()}
