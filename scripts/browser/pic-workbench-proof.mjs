import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
import {resolve} from 'node:path';

export async function runPicWorkbenchProof({send,evaluate,wait,clickVisible,watched}){
  const q=JSON.stringify,click=clickVisible,out='.test-artifacts/pic-workbench';
  await mkdir(out,{recursive:true});
  const newFile=resolve(out,'test-lantern.svg');
  await writeFile(newFile,'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><path fill="#f36" d="M4 6H60V58H4Z"/><circle fill="white" cx="32" cy="32" r="16"/></svg>');
  const shot=async name=>{await evaluate('new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))');await writeFile(out+'/'+name+'.png',Buffer.from((await send('Page.captureScreenshot',{format:'png'})).data,'base64'))};
  const exists=s=>evaluate('!!document.querySelector('+q(s)+')');
  const setFiles=async(selector)=>{
    await send('DOM.enable');const {root}=await send('DOM.getDocument');
    const {nodeId}=await send('DOM.querySelector',{nodeId:root.nodeId,selector});assert.ok(nodeId);
    await send('DOM.setFileInputFiles',{nodeId,files:[newFile]});
  };
  const report={};
  const id='base:icon(pic):area_office';
  const row=(record,key=id)=>evaluate(`(async()=>{const c=__ui.host.author.workingCopies.get(${q(record)});const f=c?.baseline.filter(f=>f.path.startsWith('pics/')).find(f=>{try{return JSON.parse(c.changes[f.path]??f.content).pics?.some(pic=>pic.id===${q(key)})}catch{return false}});if(!f)return null;return {revision:c.revision,value:JSON.parse(c.changes[f.path]??f.content).pics.find(pic=>pic.id===${q(key)}),path:f.path,assets:c.baseline.filter(f=>f.path.startsWith('images/imported/')).length}})()`);
  const read=()=>evaluate(`(()=>{const p=document.querySelector('[data-pic-body]');if(!p)return null;const a=p.querySelector('.neo-pic-art');return a?{tag:a.tagName,src:a.getAttribute('src'),pic:a.getAttribute('data-pic-id'),metadata:document.querySelector('[data-pic-metadata]')?.textContent,readOnly:!document.querySelector('[data-pic-replace]')}:null})()`);
  try {
    await send('Emulation.setDeviceMetricsOverride',{width:1440,height:900,deviceScaleFactor:1,mobile:false});
    const record=await evaluate(`(async()=>{const p=__ui.host.packs,base=p.getRunningPackId('base'),r=await p.createAuthorEditingPack(base,'neo-pic-proof');if(!r.ok)throw Error(r.message);const cfg=p.getPackConfiguration(),a=await __ui.host.adoption.saveAndApply({...cfg,enabledIds:cfg.enabledIds.map(x=>x===base?r.packRecordId:x)},true);if(!a.ok)throw Error(a.message);await __ui.host.author.openAuthoringWorkingView(r.packRecordId);return r.packRecordId})()`);
    report.record=record;
    await evaluate("__ui.navigateToService('settings');__ui.render();");await click('#advanced-editor-launch');
    await wait(()=>evaluate(`__ui.editor.openAuthorDeclaration(${q(record)},'pics',${q(id)},undefined,true)`),'select actual author Pic');
    if(!await evaluate("document.querySelector('[data-editor-workspace-action=neo]')?.getAttribute('aria-pressed')==='true'"))await click('[data-editor-workspace-action=neo]');
    await wait(async()=>!!await read()&&await exists('[data-pic-replace]'),'edit Pic view');
    await wait(()=>exists('[data-author-version=current]'),'shared declaration version ribbon');
    const before=await row(record);assert.equal(before.value.tintable,true);
    await wait(()=>evaluate("!!document.querySelector('[data-editor-picture-preview] img')"),'visible picture thumbnails');
    report.thumbnails=await evaluate("document.querySelectorAll('[data-editor-picture-preview] img').length");
    report.before=await read();
    const color=()=>evaluate("getComputedStyle(document.querySelector('[data-pic-body] [fill*=\"--fallback-accent\"]')).fill");
    const light=await color();
    await evaluate("window.__picProofNode=document.querySelector('[data-pic-body] .neo-pic-art')");
    await click('[data-column-action="pic-preview:dark"]');
    const dark=await color();
    report.dark={light,dark,retained:await evaluate("window.__picProofNode===document.querySelector('[data-pic-body] .neo-pic-art')")};
    assert.notEqual(light,dark);assert.equal(report.dark.retained,true);
    assert.equal(await exists('[data-editor-key="field:id"][data-neo-mode="fixed"]'),true);
    assert.equal(await exists('[data-pic-rename]'),false);
    await shot('01-dark-preview');
    const other='base:avatar(pic):hoshino';
    await wait(()=>evaluate(`__ui.editor.openAuthorDeclaration(${q(record)},'pics',${q(other)},undefined,true)`),'open other Pic');
    await wait(async()=>await evaluate("document.querySelector('[data-pic-stage]')?.dataset.picScheme==='dark'&&document.querySelector('[data-entity-field=tintable]')?.value==='false'"),'remembered background without copying declaration tint');
    await click('[data-column-action="pic-preview:light"]');
    await wait(()=>evaluate(`__ui.editor.openAuthorDeclaration(${q(record)},'pics',${q(id)},undefined,true)`),'restore first Pic');
    await wait(async()=>await evaluate("document.querySelector('[data-pic-stage]')?.dataset.picScheme==='light'&&document.querySelector('[data-entity-field=tintable]')?.value==='true'"),'latest background in an existing Pic instance');
    assert.deepEqual(await row(record),before);
    await click('[data-column-action="pic-preview:checker"]');await shot('02-preview');
    await setFiles('[data-pic-file]');
    await wait(async()=>{const r=await row(record);return r?.revision>before.revision&&r?.value.src.startsWith('zip:images/imported/')},'replace saved to working copy');
    const replacement=await row(record);assert.equal(replacement.assets,before.assets+1);
    assert.equal(replacement.value.id,id);
    await wait(async()=>{const r=await read();return r?.tag==='SPAN'},'replacement displayed as theme mask');
    await wait(()=>evaluate(`(()=>{const w=__ui.host.author.workingCopies;return !w.isDirty(${q(record)})})()`),'replacement persisted',30000);
    report.afterReplace={value:replacement.value,preview:await read()};
    await shot('03-replaced');

    console.log('Version controls',await evaluate("[...document.querySelectorAll('[data-author-version]')].map(el=>[el.dataset.authorVersion,el.disabled,el.title])"));
    for(const version of ['baseline','trial']){
      const control='[data-author-version='+version+']';
      await click(control);
      await wait(async()=>{const r=await read();return r?.readOnly&&r.pic===id&&String(r.tag).toLowerCase()==='svg'&&await evaluate("document.querySelector('[data-author-version][aria-pressed=true]')?.dataset.authorVersion==="+q(version))},'old artwork in '+version,20000);
      report[version]={...await read(),state:await evaluate("document.querySelector('[data-author-version][aria-pressed=true]')?.dataset.authorVersion")};
      assert.equal(report[version].readOnly,true);
      assert.equal(await exists('[data-entity-field="alt"][readonly]'),true);
      await click('[data-column-action="pic-preview:dark"]');
      assert.equal(await evaluate("document.querySelector('[data-pic-stage]').dataset.picScheme"),'dark');
      assert.ok(!(await evaluate("document.querySelector('[data-entity-status]')?.textContent")).includes('来源不可用'));
      await click('[data-column-action="pic-preview:checker"]');
      await shot('04-'+version);
    }
    await click('[data-author-version=current]');
    await wait(async()=>{const r=await read();return r?.tag==='SPAN'&&!r.readOnly},'return to replacement');
    await evaluate("(()=>{const select=document.querySelector('[data-entity-field=tintable]');select.value='false';select.dispatchEvent(new Event('input',{bubbles:true}));})()");
    await wait(async()=>(await read())?.tag==='IMG','draft tint preview updates');
    await click('[data-entity-save]');
    await wait(async()=>(await row(record))?.value.tintable===false,'tint declaration saves');
    await wait(()=>evaluate(`(()=>{const w=__ui.host.author.workingCopies;return !w.isDirty(${q(record)})})()`),'declaration persisted');

    // Same current directory, not a separate import tool.
    await wait(()=>exists('.editor-picture-import summary'),'picture import form');
    if(!await evaluate("document.querySelector('.editor-picture-import').open"))await click('.editor-picture-import summary');
    await setFiles('[data-pic-import-file]');
    await evaluate("(()=>{const f=document.querySelector('[data-pic-import-key]');f.value='proof-lantern';f.dispatchEvent(new Event('input',{bubbles:true}));const r=document.querySelector('[data-pic-import-role]');r.value='icon';r.dispatchEvent(new Event('change',{bubbles:true}));})()");
    await click('[data-pic-import-submit]');
    const imported='base:icon(pic):proof-lantern';
    await wait(async()=>!!await row(record,imported),'new imported Pic exists');
    await wait(()=>evaluate("document.querySelector('[data-editor-key=\"field:id\"] .neo-value>span')?.textContent==="+q(imported)),'new Pic opened via browser instance');
    await wait(async()=>!!await read(),'new image decoded');
    assert.equal((await read()).tag,'IMG');report.imported=await row(record,imported);
    await wait(()=>evaluate(`(()=>{const w=__ui.host.author.workingCopies;return !w.isDirty(${q(record)})})()`),'import persisted',30000);
    const fits=()=>evaluate("(()=>{const a=document.querySelector('.neo-pic-art'),p=document.querySelector('[data-pic-body]'),r=a.getBoundingClientRect(),b=p.getBoundingClientRect();return {height:r.height,available:b.height,contains:r.y>=b.y-1&&r.bottom<=b.bottom+1&&r.width<=b.width+1,fit:getComputedStyle(a).objectFit}})()");
    report.importedGeometry=await fits();assert.ok(report.importedGeometry.contains&&report.importedGeometry.fit==='contain');
    await shot('05-imported');
    // Rename a real referenced Pic, keep the physical asset and every known reference.
    const referenced='base:avatar(pic):hoshino';
    await wait(()=>evaluate(`__ui.editor.openAuthorDeclaration(${q(record)},'pics',${q(referenced)},undefined,true)`),'open referenced image');
    await wait(()=>exists('.neo-pic-use button'),'shared reference navigation is visible');
    report.references=await evaluate("[...document.querySelectorAll('.neo-pic-uses .neo-pic-use')].map(r=>r.innerText)");
    report.rasterGeometry=await fits();assert.ok(report.rasterGeometry.contains&&report.rasterGeometry.fit==='contain');
    await shot('06-referenced');
    const referencedBefore=await row(record,referenced);
    await click('[data-pic-rename]');
    await wait(()=>exists('[data-working-pic-id]'),'shared Pic rename dialog');
    const renamed='base:avatar(pic):proof-hoshino';
    await evaluate("(()=>{const f=document.querySelector('[data-working-pic-id]');f.value='proof-hoshino';f.dispatchEvent(new Event('input',{bubbles:true}));})()");
    await wait(()=>evaluate("document.querySelector('[data-working-pic-plan]')?.dataset.state==='ready'"),'reference rewrite preview');
    report.renamePlan=await evaluate("document.querySelector('[data-working-pic-plan]').textContent");
    await shot('07-rename-preview');
    await click('[data-modal-action="confirm-working-pic-id"]');
    await wait(async()=>!!await row(record,renamed),'rename accepted');
    const renamedRow=await row(record,renamed);
    assert.equal(renamedRow.path,referencedBefore.path);assert.equal(renamedRow.value.src,referencedBefore.value.src);
    assert.equal(await row(record,referenced),null);
    await wait(()=>evaluate("!document.querySelector('[data-working-pic-id]')&&document.querySelector('[data-editor-key=\\\"field:id\\\"] .neo-value>span')?.textContent==="+q(renamed)),'new identity opened');
    await wait(()=>exists('.neo-pic-use button'),'references retained on renamed Pic');
    report.rename={before:referencedBefore,after:renamedRow,uses:await evaluate("[...document.querySelectorAll('.neo-pic-use button')].map(e=>e.textContent)")};
    const story=await evaluate("(()=>{const b=[...document.querySelectorAll('.neo-pic-use button')].find(b=>b.textContent.includes('星野的自拍'));if(!b)return false;b.dataset.picProofStory='';return true})()");assert.equal(story,true);
    await click('[data-pic-proof-story]');
    await wait(()=>evaluate("!document.querySelector('[data-pic-stage]')&&document.querySelector('[data-current=true][data-editor-tab]')?.textContent.includes('星野的自拍')"),'reference opens corresponding Story instance');
    report.exceptions=watched.filter(row=>row.exceptionDetails);
    assert.equal(report.exceptions.length,0);
    await writeFile(out+'/result.json',JSON.stringify(report,null,2));
    console.log('NEO PIC WORKBENCH',JSON.stringify(report));
  }catch(error){await shot('failure').catch(()=>{});console.error('Current body',await evaluate('document.body.innerText.slice(0,2500)').catch(()=>''));throw error}
}
