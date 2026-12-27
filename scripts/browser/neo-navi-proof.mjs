import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
export async function runNeoNavi({send,evaluate,wait,clickVisible,watched}){
 const q=JSON.stringify, exists=s=>evaluate('!!document.querySelector('+q(s)+')'), click=clickVisible;
 const out='.test-artifacts/neo-navi';await mkdir(out,{recursive:true});
 await send('Emulation.setDeviceMetricsOverride',{width:1440,height:900,deviceScaleFactor:1,mobile:false});
 const shot=async(name)=>{await evaluate('new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))');await writeFile(out+'/'+name+'.png',Buffer.from((await send('Page.captureScreenshot',{format:'png'})).data,'base64'))};
 const geometry=async(selectors)=>evaluate(`(${(function(selectors){return Object.fromEntries(Object.entries(selectors).map(([k,s])=>{const el=document.querySelector(s),r=el.getBoundingClientRect(),c=getComputedStyle(el);return[k,{x:r.x,y:r.y,w:r.width,h:r.height,font:c.font,padding:c.padding}]}))}).toString()})(${q(selectors)})`);
 const report={};
 try {
  await evaluate("__ui.navigateToService('settings');__ui.render();");await click('#advanced-editor-launch');
  const record=await evaluate(`(async()=>{const p=__ui.host.packs,base=p.getRunningPackId('base'),r=await p.createAuthorEditingPack(base,'neo-navi-proof');if(!r.ok)throw Error(r.message);const cfg=p.getPackConfiguration(),a=await __ui.host.adoption.saveAndApply({...cfg,enabledIds:cfg.enabledIds.map(x=>x===base?r.packRecordId:x)},true);if(!a.ok)throw Error(a.message);return r.packRecordId})()`);
  await evaluate(`__ui.host.author.openAuthoringWorkingView(${q(record)}).then(()=>true)`);
  await wait(()=>evaluate(`__ui.editor.openAuthorDeclaration(${q(record)},'activeStories','base:activestory:schale_welcome')`),'open real Entry');
  if(!await exists('.neo-entry'))await click('[data-editor-workspace-action="neo"]');
  await wait(()=>exists('[data-nv-key="storyId"] [data-nv-pick]'),'NEO linked story field');
  const rev=()=>evaluate(`__ui.host.author.workingCopies.get(${q(record)}).revision`);
  const before=await rev();
  await click('[data-nv-key="storyId"] [data-nv-pick]');
  await wait(()=>exists('.nv-picker [data-editor-explorer-tree-only]'),'shared directory');
  report.product=await geometry({dialog:'.nv-picker',header:'.nv-picker .modal-head',left:'.nv-catalog',middle:'.nv-middle',right:'.nv-review',row:'.nv-picker .editor-directory-row',input:'.nv-line input',result:'.nv-hit-main'});
  report.tree=await evaluate(`(()=>{const rows=[...document.querySelectorAll('.nv-picker [data-editor-placement-select]')];return {count:rows.length,real:rows.filter(r=>!r.dataset.editorPlacementKey.startsWith('navi:')).length,hasAuthorAction:!!document.querySelector('.nv-picker .editor-directory-manage,[data-nv-tree] [data-entity-open]'),nested:Math.max(...rows.map(r=>Number(r.closest('li').style.getPropertyValue('--editor-directory-depth'))))}})()`);
  assert.ok(report.tree.real>0&&report.tree.nested>1); assert.equal(report.tree.hasAuthorAction,false);
  await shot('01-navi');
  await click('.nv-picker [data-row="1"]');assert.equal(await rev(),before);
  await click('.nv-picker [data-nv-cancel]');assert.equal(await rev(),before);
  await click('[data-nv-key="storyId"] [data-nv-pick]');await click('.nv-picker [data-row="1"]');await click('.nv-picker [data-modal-action="apply"]');
  await wait(async()=>await rev()===before+1,'commit exactly once');
  await click('[data-column-action="story-editor-entry-tab:gates"]');await click('[data-working-condition="triggerCondition"]');
  await click('[data-condition-add="leaf"]');await click('[data-condition-select="1"]');
  await evaluate(`(()=>{const s=document.querySelector('select[data-condition-field=target]'); if(!s)throw Error('no target select'); const o=[...s.options].find(o=>o.value==='areaUnlocked'||o.value.toLowerCase().includes('area'));if(!o)throw Error([...s.options].map(o=>o.value).join(','));s.value=o.value;s.dispatchEvent(new Event('change',{bubbles:true}));})()`);
  await click('[data-condition-open-editor]');await wait(()=>exists('[data-condition-reference-page] .nv-grid'),'nested common chooser');
  await shot('02-condition');await click('[data-condition-reference-page] [data-row="0"]');await click('[data-condition-reference-page] [data-nv-confirm]');
  assert.equal(await rev(),before+1);assert.equal(await exists('[data-condition-reference-page]:not([hidden])'),false);
  await click('.modal-panel .modal-foot .modal-close'); assert.equal(await rev(),before+1);
  const origin=await evaluate('location.origin');await send('Page.navigate',{url:origin+'/prototypes/gallery/index.html#entry'});
  await wait(()=>evaluate("!!document.querySelector('#pick')?.onclick"),'gallery entry page ready');await click('#pick');await wait(()=>exists('#search[open] .selector-grid'),'gallery chooser opened');
  await shot('03-gallery');report.gallery=await geometry({dialog:'#search',header:'#search header',left:'.selector-grid .catalog',middle:'.selector-grid .middle',right:'.selector-grid .review',row:'#search .editor-directory-row',input:'#search .line input',result:'#search .hit-main'});
  report.browser=(await send('Browser.getVersion')).product;report.exceptions=watched.filter(row=>row.exceptionDetails).map(row=>row.exceptionDetails);
  assert.equal(report.exceptions.length,0);assert.equal(report.product.input.h,32);assert.equal(report.product.result.h,report.gallery.result.h);
  await writeFile(out+'/result.json',JSON.stringify(report,null,2));console.log('NEO NAVI',JSON.stringify(report));
 }catch(error){await shot('failure').catch(()=>{});throw error}
}
