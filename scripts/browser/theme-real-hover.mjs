/** Compare the mounted palette-button receipt with the painted path, after a native mouse move. */
import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
import {execFileSync} from 'node:child_process';
import {enterOffice} from './editor-theme-proof.mjs';

export async function verifyRealHover(api){
  const {evaluate,send,clickVisible,wait}=api;
  await enterOffice(api);
  const host='#theme-palette-btn', lab='.theme-lab', button='[data-pipeline="next"]';
  await clickVisible(host);
  await clickVisible('[data-theme-lab]');
  await clickVisible(lab+' '+button);
  await wait(()=>evaluate('__ui.nextTheme===true'),'Next did not mount');
  await clickVisible(lab+' [data-close]');
  if(await evaluate("!!document.querySelector('[data-theme-float].open [data-theme-float-close]')"))await clickVisible('[data-theme-float].open [data-theme-float-close]');
  const point=await evaluate("(()=>{const r=document.querySelector('#theme-palette-btn').getBoundingClientRect();return {x:r.x+r.width/2,y:r.y+r.height/2}})()");
  const read=async()=>evaluate(`(()=>{
    const el=document.querySelector('#theme-palette-btn'), icon=el.querySelector('.palette-mark'),path=icon.querySelector('path'),ink=el.querySelector('[data-next-ink="body"]');
    const receipt=__ui.themeSession.receipt(el),plan=receipt?.plan,style=getComputedStyle(el);
    const normalize=k=>{const tmp=document.createElement('span');tmp.style.color=plan?.vars[k]||'';return tmp.style.color};
    return {hit:document.elementFromPoint(${point.x},${point.y})?.closest('button')?.id,hover:el.matches(':hover'),
      state:el.dataset.nextSurfaceState, identity:plan?.key, expected:normalize('--next-surface-icon-ink'),expectedBody:normalize('--next-surface-body-ink'),
      pathFill:getComputedStyle(path).fill,iconColor:getComputedStyle(icon).color,body:ink?getComputedStyle(ink).color:null,edge:style.borderTopColor,
      fields:{variables:Object.keys(plan?.vars||{}).length,styles:Object.keys(plan?.styles||{}).length,attrs:Object.keys(plan?.attrs||{}).length,inline:el.style.length},
      viewport:[innerWidth,innerHeight],dpr:devicePixelRatio};
  })()`);
  const revision=execFileSync('git',['rev-parse','HEAD'],{encoding:'utf8'}).trim(),out='.test-artifacts/real-hover-'+revision.slice(0,8);
  await mkdir(out,{recursive:true});
  const snap=async name=>{await writeFile(out+'/'+name+'.png',Buffer.from((await send('Page.captureScreenshot',{format:'png'})).data,'base64'))};
  const frame=()=>new Promise(r=>setTimeout(r,450));
  await send('Input.dispatchMouseEvent',{type:'mouseMoved',x:4,y:4});await frame();
  const before=await read();await snap('default');
  await send('Input.dispatchMouseEvent',{type:'mouseMoved',...point});await frame();
  const during=await read();await snap('hover');
  await send('Input.dispatchMouseEvent',{type:'mouseMoved',x:4,y:4});await frame();
  const after=await read();await snap('released');
  const browser=await send('Browser.getVersion'),report={revision,browser:browser.product,point,before,during,after};
  await writeFile(out+'/report.json',JSON.stringify(report,null,2));console.log(JSON.stringify(report));
  assert.ok(during.hover&&during.hit==='theme-palette-btn'&&during.expected);
  assert.equal(before.pathFill,before.expected,'mounted default path');
  assert.equal(during.pathFill,during.expected,'mounted hover path');
  assert.equal(after.pathFill,after.expected,'mounted released path');
}
