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
 const page=await browser.newPage({viewport:{width:1440,height:900},reducedMotion:'reduce'}),errors=[]
 page.on('pageerror',e=>errors.push(e.message));await page.goto(server.resolvedUrls.local[0])
 const read=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('ac.prototype.daylight.v3')).w[0])
 const by=a=>page.locator('[data-act="'+a+'"]:visible').first()
 const press=()=>page.locator('.roamPress:visible').click()
 const until=async(test,max=180)=>{
  for(let i=0;i<max;i++){const w=await read();if(test(w))return w
   if(w.roam.session.cue?.phase==='choice'&&w.roam.session.cue.selected===undefined)await page.locator('[data-act^="roam-choice:"]:visible').first().click()
   else await press()}
  throw Error('district flow stalled: '+JSON.stringify((await read()).roam))
 }
 const debug=async(cmd,value)=>{await by('roam-notes').click();await by('roam-force:'+cmd+':'+value).click();await by('close').click()}
 await by('detail').click();await by('localmap').click()
 for(const n of [0,1,2,3,4,5])assert.ok(await by('route'+n).isVisible())
 await page.screenshot({path:join(dir,'11-six-area-map.png'),animations:'disabled'})
 await by('route4').click();await by('travel').click();await by('detail').click()
 assert.equal((await read()).area,4)
 await page.screenshot({path:join(dir,'12-river-area.png'),animations:'disabled'})
 await by('svc:0:4:district-gate:districtRoam').click()
 assert.equal((await read()).roam.session.profile,'河畔漫游')
 await debug('nextsite','river-walk')
 const first=(await read()).roam.session.scene.relation
 assert.equal(first,'river-walk')
 const legal=await page.locator('[data-roam-target]:visible').evaluateAll(els=>els.map(e=>e.dataset.roamTarget))
 assert.ok(legal.includes('river-kiosk'));assert.ok(legal.includes('garden'))
 await page.screenshot({path:join(dir,'13-river-next-sites.png'),animations:'disabled'})
 await debug('leave','now');await debug('nextsite','garden')
 assert.equal((await read()).roam.session.scene.relation,'garden')
 await page.screenshot({path:join(dir,'14-river-garden.png'),animations:'disabled'})
 await by('roam-end').click();assert.equal((await read()).area,4)
 await by('area5').click();await by('detail').click()
 await page.screenshot({path:join(dir,'15-club-area.png'),animations:'disabled'})
 await by('svc:0:5:district-gate:districtRoam').click()
 assert.equal((await read()).roam.session.profile,'社团街巡游')
 for(let level=0;level<3;level++){
  await debug('nextsite','clubroom')
  let w=await read();assert.equal(w.roam.session.scene.developmentLevel,level)
  await debug('member','clubClean')
  const before=w.roam.completed
  w=await until(w=>w.roam.completed===before+1&&!w.roam.session.cue)
  assert.equal(w.roam.development['club-room'].progress,level+1)
  assert.equal(w.roam.session.scene.developmentLevel,level)
  await debug('leave','now')
 }
 await page.reload();await page.waitForSelector('.roamPress')
 await debug('nextsite','clubroom')
 let w=await read();assert.equal(w.roam.session.scene.name,'社团共同活动室');assert.equal(w.roam.session.scene.developmentLevel,3)
 const completed=w.roam.completed
 await page.screenshot({path:join(dir,'16-clubroom-revisit.png'),animations:'disabled'})
 await debug('member','clubPerformance')
 w=await until(w=>w.roam.completed===completed+1&&!w.roam.session.cue)
 await page.reload();await page.waitForSelector('.roamPress')
 const after=await read();assert.equal(after.roam.completed,completed+1);assert.equal(after.roam.development['club-room'].progress,3)
 await page.screenshot({path:join(dir,'17-club-performance.png'),animations:'disabled'})
 assert.deepEqual(errors,[])
 const result={river:{first,legal,next:'garden'},club:{level:3,name:after.roam.session.scene.name,completed:after.roam.completed,seen:after.roam.history},errors}
 await writeFile(join(dir,'district-result.json'),JSON.stringify(result,null,2));console.log(JSON.stringify(result))
}finally{await browser?.close();await server.close()}
