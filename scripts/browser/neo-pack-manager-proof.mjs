import assert from 'node:assert/strict';
import {mkdir,mkdtemp,readFile,readdir,writeFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import JSZip from 'jszip';

// This scenario is run only by check-browser-adoption with its own empty profile and origin.
export async function runNeoPackManager({send,evaluate,wait,clickVisible,ready,watched}) {
  const q=JSON.stringify, attr=(name,value)=>'['+name+'='+q(value)+']', row=id=>attr('data-pack-select',id);
  const exists=s=>evaluate('!!document.querySelector('+q(s)+')');
  const view=(selector,property='textContent')=>evaluate('document.querySelector('+q(selector)+')?.'+property);
  const cat=()=>evaluate('__ui.host.packs.getPackCatalog().entries.map(({id,modName,version,enabled,localCopy})=>({id,modName,version,enabled,localCopy}))');
  const text=(s,re)=>wait(async()=>re.test(await view(s)??''),'Expected '+re+' in '+s,10000);
  const button=async s=>{
    // Allow the scrolled inspector and its overlay thumb to finish committing layout.
    await wait(()=>evaluate(`(()=>{const e=document.querySelector(${q(s)});if(!e)return false;e.scrollIntoView({block:'nearest',inline:'nearest',behavior:'instant'});return true})()`),'missing control '+s);
    await evaluate('new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))');
    return clickVisible(s);
  }, action=key=>attr('data-modal-action',key);
  const pipeline='[data-editor-workspace-action="neo"]', inspector='.pack-management-column--right .editor-pack-inspector';
  const out='.test-artifacts/neo-pack-manager'; await mkdir(out,{recursive:true});
  await send('Emulation.setDeviceMetricsOverride',{width:1440,height:900,deviceScaleFactor:1,mobile:false});
  const shot=async name=>{await evaluate('new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))');await writeFile(out+'/'+name+'.png',Buffer.from((await send('Page.captureScreenshot',{format:'png'})).data,'base64'));};
  const report={screens:[],checks:[]}; const check=msg=>{report.checks.push(msg);console.log('NEO PACK',msg);};
  const screenshot=async name=>{await shot(name);report.screens.push(name+'.png');};
  try {
    await evaluate("__ui.navigateToService('settings');__ui.render();");
    await button('#advanced-editor-launch');
    await button('[data-editor-workspace-rail] [data-editor-work-type="pack-management"]');
    if(await exists('.neo-pack-management'))await button(pipeline);
    const base=(await cat()).find(x=>x.modName==='base'&&x.enabled).id;
    await button(row(base)); await wait(()=>exists(inspector),'old inspector');
    assert.equal(await exists(attr('data-pack-remove',base)),false);
    const scopeBox=()=>evaluate(`(()=>{
      const rail=document.querySelector('[data-switch-tabs="pack-scope"] [role="tablist"]');
      const box=rail.getBoundingClientRect();
      const edges=['.workspace-title','.editor-pack-tools','.pack-selection-help','.editor-pack-lanes']
        .map(s=>document.querySelector('.pack-management-column--center '+s).getBoundingClientRect().left);
      return {width:box.width,height:box.height,offsets:edges.map(x=>box.left-x)};
    })()`);
    const classicScope=await scopeBox();
    assert.deepEqual(classicScope.offsets,[0,0,0,0],'pack scope and content must share the leading edge');
    await screenshot('01-classic'); await button(pipeline); await text(inspector,/基本信息/);
    assert.deepEqual(await scopeBox(),classicScope,'switching the editor view must not change the scope control geometry');
    await screenshot('02-neo'); check('两种视图共用包库范围切换器，与标题、说明和列表左边对齐。原版与 NEO 使用同一条 base 记录，内置原件没有删除入口。');
    const downloads=await mkdtemp(resolve(out,'base-download-'));
    await send('Browser.setDownloadBehavior',{behavior:'allow',downloadPath:downloads});
    const before=await cat();
    await button(attr('data-pack-export-runtime',base));
    const file=await wait(async()=>(await readdir(downloads)).find(f=>f.endsWith('.runtime.zip')),'Base ZIP not downloaded',30000);
    const zip=await JSZip.loadAsync(await readFile(resolve(downloads,file)),{checkCRC32:true});
    const manifest=JSON.parse(await zip.file('datapack.json').async('string'));
    assert.equal(manifest.modName,'base');
    assert.ok(manifest.definitions.length>0 && manifest.definitions.every(path=>zip.file(path)));
    assert.deepEqual(await cat(),before);
    check('内置 Base 直接下载 '+file+'；'+manifest.definitions.length+' 个声明文件，包库与启用状态不变。');
    if(process.argv.includes('--base-zip-only')) {
      assert.equal(watched.filter(entry=>entry.exceptionDetails).length,0);
      report.browser=(await send('Browser.getVersion')).product;
      await writeFile(downloads+'/result.json',JSON.stringify(report,null,2));
      return;
    }
    await button(attr('data-pack-create-editing',base)); await button('[data-pack-editing-version]');
    await send('Input.insertText',{text:'neo-1038-proof'});
    await button(action('create-versioned-editing-pack'));
    const spare=await wait(async()=>(await cat()).find(x=>x.version==='neo-1038-proof')?.id,'create local copy');
    await button(row(spare)); await text(inspector,/本地编辑副本/);
    assert.equal(await exists('[data-pack-metadata]'),false,'file-owned manifest must not offer a write that will always fail');
    await button(row(base));await button(row(spare));
    assert.equal(await evaluate('document.activeElement?.matches('+q(row(spare))+')'),true,'record selection lost keyboard focus');
    const scroller='.pack-management-column--right .editor-pack-inspector-scroll';
    const originalTop=await evaluate("(()=>{const v=document.querySelector("+q(scroller)+");v.scrollTop=64;return v.scrollTop})()");
    assert.ok(originalTop>0,'fixture should overflow the detail panel');
    await button(pipeline);
    const scrollMeasurements=await evaluate("(()=>{const e=document.querySelector("+q(scroller)+");return {top:e.scrollTop,max:e.scrollHeight-e.clientHeight}})()");
    assert.equal(scrollMeasurements.top,Math.min(originalTop,scrollMeasurements.max),'classic lost detail scroll');
    await button(pipeline);assert.equal(await view(scroller,'scrollTop'),originalTop,'NEO lost detail scroll');
    await evaluate("document.querySelector("+q(scroller)+").scrollTop=0");
    await evaluate("globalThis.__neoProofCenter=document.querySelector('.editor-pack-lanes')");
    await button(row(base));await button(row(spare));
    assert.equal(await evaluate("globalThis.__neoProofCenter===document.querySelector('.editor-pack-lanes')"),true);
    await button('[data-datapack-mode="development"]');await text(inspector,/筛选范围之外/);
    await button('[data-datapack-mode="classic"]');await screenshot('03-copy-detail');
    check('切换同名版本只更新详情且保留焦点；中栏原节点保留；跨两种视图恢复阅读位置，筛选不丢失当前选择。');
    const opt=(await cat()).find(x=>x.enabled&&x.modName!=='base');
    if(!opt)throw Error('Missing optional enabled pack fixture');
    await button(row(opt.id));await button(attr('data-pack-enabled-toggle',opt.id));
    const moved=()=>exists('[data-pack-dropzone=disabled] '+row(opt.id));
    await wait(moved,'optional pack did not move');await button(pipeline);assert.ok(await moved());await button(pipeline);
    assert.equal((await cat()).find(x=>x.id===opt.id).enabled,true);
    await button('[data-pack-discard]');await button(action('discard-datapack-draft'));await wait(()=>exists('[data-pack-dropzone=enabled] '+row(opt.id)),'revert draft');
    check('可选包草稿启停、跨视图和撤回不改变运行中的名单。');
    // Use the browser's HTML5 drag events on the real row; clicks and confirmations use native pointer input.
    const swap=async(from,to)=>{
      await evaluate(`(()=>{const dt=new DataTransfer(),src=document.querySelector(${q(row(from))}).closest('[data-pack-id]'),dst=document.querySelector(${q(row(to))});
        for(const [node,type] of [[src,'dragstart'],[dst,'dragover'],[dst,'drop'],[src,'dragend']])
          node.dispatchEvent(new DragEvent(type,{bubbles:true,cancelable:true,dataTransfer:dt}));})()`);
      await button(action('swap-datapack-entry'));await wait(()=>exists('[data-pack-dropzone=enabled] '+row(from)),'draft base swap');
    };
    const apply=async id=>{
      await button('[data-pack-apply]');await button(action('apply-datapack'));
      await wait(async()=>(await cat()).some(x=>x.id===id&&x.enabled)&&!(await exists('[data-pack-application-states]')),'base adoption failed');
      assert.equal(await evaluate("__ui.host.packs.getRunningPackSources().find(p=>p.modName==='base')?.packRecordId"),id);
    };
    await swap(spare,base);assert.ok((await cat()).some(x=>x.id===base&&x.enabled));await apply(spare);
    await button(row(spare));assert.equal(await exists(attr('data-pack-remove',spare)),false);
    if (process.env.ARONA_TEST_NEO_PACK_RENAME === '1') {
      // Two deliberately malformed, unselected copies. The real rename dialog may read neither of them.
      const bad=await evaluate(`(async()=>{const a=__ui.host.author, list=[];for(const [i,path] of ['enhancements/enhancements.json','content.json'].entries()){
        const r=await __ui.host.packs.createEmptyAuthorEditingPack({modId:'base',versionId:'unused-broken-'+i});if(!r.ok)throw Error(r.message);
        const c=await a.openAuthoringWorkingView(r.packRecordId),next=a.workingCopies.writeFrom(c,[{path,create:true,text:'{invalid'}]);await a.workingCopies.flush(next);list.push([c.recordId,next.revision]);
      }return list})()`);
      await evaluate(`__ui.host.author.openAuthoringWorkingView(${q(spare)}).then(()=>true)`);
      const story='base:story:schale_welcome', newStory='base:story:neo_pack_rename_proof';
      await wait(()=>evaluate(`__ui.editor.openAuthorDeclaration(${q(spare)},'stories',${q(story)})`),'open managed Story from its active author copy',12000);
      await button('[data-editor-action="rename-id"]');await button('[data-working-story-id]');
      await evaluate("document.querySelector('[data-working-story-id]').select()");await send('Input.insertText',{text:'neo_pack_rename_proof'});
      const confirm=action('confirm-working-story-file');await wait(async()=>await view(confirm,'disabled')===false,'rename preview: '+await view('[data-working-story-plan]'));
      await screenshot('06-rename');await button(confirm);await wait(async()=>!(await exists(confirm)),'rename confirmation should close dialog');
      const proof=await evaluate(`(async()=>{const a=__ui.host.author,r=await a.openWorkingContentQuery([],undefined,${q(spare)});if(r.kind!=='ready')throw Error(r.reason);
        try {const f=key=>r.query.declaration(${q(spare)},{table:'stories',key});return [f(${q(newStory)}).value?.status, f(${q(story)}).value?.status,${q(bad)}.map(([id])=>a.workingCopies.get(id).revision)]}finally{r.query.close()}})()`);
      assert.equal(proof[0],'unique');assert.notEqual(proof[1],'unique');assert.deepEqual(proof[2],bad.map(([,rev])=>rev));
      check('保留两个损坏的未选 base 副本，在 NEO 剧情改名窗口提交；新 ID 成立，旧 ID 消失，两个坏副本修订不变。');
      await button('[data-editor-workspace-rail] [data-editor-work-type="pack-management"]');await button(row(spare));
    }
    await swap(base,spare);await apply(base);
    check('在隔离游戏中拖动交换 base，经两次正式应用确认从原版到编辑副本再返回，当前采用的副本不可删除。');
    await button(row(spare));await button(attr('data-pack-remove',spare));
    const approve=action('remove-datapack');
    await wait(async()=>await view(approve,'disabled')===false,'delete preflight');
    await screenshot('04-confirm');await button('.modal-panel .modal-foot .modal-close');
    assert.ok((await cat()).some(x=>x.id===spare));
    await button(attr('data-pack-remove',spare));
    await wait(async()=>await view(approve,'disabled')===false,'second preflight');
    // Issue a real file save after the confirmation was opened; never overwrite a file-backed manifest through a legacy catalog API.
    await evaluate(`(async()=>{const a=__ui.host.author,c=await a.openAuthoringWorkingView(${q(spare)}),path='notes/neo-proof.md';
      await a.workingCopies.flush(a.workingCopies.writeFrom(c,[{path,text:'隔离测试记录',create:true}]));return true})()`);
    await button(approve);await wait(async()=>await view(approve,'disabled')===true&&!/已核对来源|正在核对/.test(await view('[data-pack-remove-status]')),'stale confirmation should fail');
    await screenshot('05-stale');assert.ok((await cat()).some(x=>x.id===spare));
    await button(action('recheck-remove-datapack'));await wait(async()=>await view(approve,'disabled')===false,'fresh confirmation');
    await button(approve);await wait(async()=>!(await cat()).some(x=>x.id===spare),'delete exact record');
    const previous=await evaluate('performance.timeOrigin');await send('Page.reload',{ignoreCache:true});await ready(previous);
    const final=await cat();assert.ok(final.some(x=>x.id===base&&x.enabled));assert.ok(!final.some(x=>x.id===spare));
    check('取消不删；旧确认遇到真实变更被拒绝；重新核对后只删所选副本；刷新后仍正确。');
    assert.equal(watched.filter(row=>row.exceptionDetails).length,0,'uncaught exception');
    report.browser=(await send('Browser.getVersion')).product;
    await writeFile(out+'/result.json',JSON.stringify(report,null,2));
  } catch(e) {
    await shot('failure');console.error('NEO PACK CONTEXT',await evaluate('document.body.innerText.slice(-3500)'));
    throw e;
  }
}
