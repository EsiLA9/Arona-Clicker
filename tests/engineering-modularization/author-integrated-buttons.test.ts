import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { setTimeout as sleep } from 'node:timers/promises';
import { createServer } from 'node:http';
import { mkdtemp, rm } from 'node:fs/promises';
import { resolve } from 'node:path';
import { build } from 'esbuild';
import { expect, it } from 'vitest';

const chrome = process.env.ARONA_TEST_CHROME;
it.skipIf(!chrome || chrome==='manual')('reviews exact original and adopted bytes without writes; explicitly stages a replacement and authors an unrelated device', async () => {
  const bundle = await build({
    stdin: {contents: `
      import { IndexedDbPackSnapshotStore } from './src/data-services/datapack/pack-storage';
      import { PackageLibrary } from './src/data-services/datapack/package-library';
      import { preparePackImport } from './src/data-services/datapack/pack-authoring-source';
      import { AronaClickerRuntime } from './src/arona-clicker/runtime/runtime';
      import { writeResourceDefinition } from './src/data-services/datapack/resource-definition-working';
      import { writeZipArchive } from './src/data-services/archive/archive-writer';
      import { openPackWorkingFiles } from './src/ui/workspace/pack-working-files';
      import { ModalManager } from './src/ui/interaction/modal';
      import { workingFileText } from './src/data-services/datapack/working-copy';
      import { UIController } from './src/ui/controller/controller';
      import { editorLayout } from './src/ui/workspace/editor-workspace';
      import { prepareLibraryImport } from './src/data-services/datapack/pack-editable-archive';

      function check(value,message) { if(!value) throw Error(message); }
      async function wait(read,text) {
        for(let i=0;i<175;i++) {
          const value=await read();
          if(value) return value;
          await new Promise(resolve=>setTimeout(resolve,15));
        }
        throw Error(text);
      }
      const popup=selector=>document.querySelector(selector);
      const byteValues=async file=>file && [...new Uint8Array(await file.bytes.arrayBuffer())];
      const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);

      async function restoreButtons() {
        const db=IndexedDbPackSnapshotStore.openGameLibrary('author-audit-originals');
        const runtime=new AronaClickerRuntime({packageLibrary:new PackageLibrary({bundled:[],enabledBundleIds:[],retiredBundleIds:[]})});
        const modal=new ModalManager();
        try {
          await runtime.restorePackManager(db);
          runtime.attachAdoptionStorage(db);
          const path='notes/raw.json';
          const file=(bytes)=>({path,kind:'json',bytes:new Blob([Uint8Array.from(bytes)])});
          const r0=[239,187,191,...new TextEncoder().encode('{"名称":"中文","名称":"重复键"}'+String.fromCharCode(13,10))];
          const r1=[123,255,125,13,10];
          const r2=[...new TextEncoder().encode('{"当前":"另外一份"}'+String.fromCharCode(13,10))];
          const zip=await writeZipArchive({entries:[
            {path:'datapack.json',content:JSON.stringify({formatVersion:2,modName:'author-audit',name:'Author Audit',version:'1',definitions:[],order:{}})},
            {path,content:Uint8Array.from(r0)},
          ]});
          const source=await runtime.registerZipSource(await preparePackImport(new Blob([zip])));
          const fork=await runtime.createAuthorEditingPack(source,'write');
          check(fork.ok,fork.message);
          const id=fork.packRecordId;
          const root=await db.readAuthorPack(id);
          const one=await db.commitAuthorFiles(id,{expected:root,files:[{path,expectedFileRevision:0,file:file(r1)}]});
          const applied=await runtime.applyWorkspaceConfiguration({enabledIds:[id],order:runtime.getPackConfiguration().order},true);
          check(applied.ok && runtime.getAppliedWorkingRevision(id)===1,'real r1 adoption failed: '+applied.message);
          const adoptionHead=await db.openAdoption().readHead();
          check(adoptionHead,'no durable adoption head');
          await db.commitAuthorFiles(id,{expected:one,files:[{path,expectedFileRevision:1,file:file(r2)}]});
          const controls={modal,render(){},toast:{show(message){throw Error(message);}}};
          openPackWorkingFiles(controls,runtime,id);
          const select=await wait(()=>popup('[data-working-file]'),'raw file modal did not open');
          select.value=path;
          select.dispatchEvent(new Event('change',{bubbles:true}));
          const history=popup('[data-author-history]');
          history.closest('details').open=true;
          history.value='999';
          popup('[data-modal-action="restore-history"]').click();
          await wait(()=>popup('[data-working-status]')?.textContent.includes('r999'),'wrong revision did not report an error');
          check((await db.readAuthorPack(id)).head===2,'invalid restore changed the saved head');
          const body=popup('[data-working-text]');
          const draft='{"draft":"不要丢弃"}';
          body.value=draft;
          body.dispatchEvent(new Event('input',{bubbles:true}));
          const current=runtime.workingCopies.get(id);
          const readonly=()=>popup('[data-working-version-text]');
          const status=()=>popup('[data-author-version-status]')?.textContent;
          const inReview=()=>Boolean(status());
          const choose=async source=>(await wait(()=> {
            const button=popup('[data-author-version="'+source+'"]');
            return button&&!button.disabled&&button;
          },source+' not selectable')).click();
          const use=()=>popup('[data-author-version="use"]').click();
          const confirm=async()=> (await wait(()=>{
            const button=popup('[data-author-version="use"]');
            return button&&!button.disabled&&button.textContent==='确认替换整份文件'&&button;
          },'ready whole-file confirmation was not shown')).click();
          const currentBytes=[...new TextEncoder().encode(draft)];
          const saved=async()=> {
            const root=await db.readAuthorPack(id);
            return byteValues(await db.readAuthorFileAt(id,path,root.head,root.recordEpoch));
          };
          const unchanged=async()=> {
            const bytes=await saved();
            check(runtime.workingCopies.get(id)===current&&body.value===draft&&same(await db.openAdoption().readHead(),adoptionHead),
              'read-only version changed current work or running adoption');
            // An autosave started by text input can finish while the version panel is open.
            check(same(bytes,r2)||same(bytes,currentBytes),'read-only version was saved over the draft');
          };
          await choose('baseline');
          await wait(()=>!readonly()?.hidden&&readonly()?.value.includes('重复键'),'original not shown as text');
          check(readonly()?.readOnly&&!popup('dialog.author-version-dialog[open]'),'preview is editable or nested');
          await unchanged();
          await choose('applied');
          await wait(()=>status()?.includes('r1 · 只读'),'adopted exact version not shown: '+status());
          check(readonly()?.hidden&&popup('[data-working-version-text-status]')?.textContent.includes('UTF-8'),'invalid bytes rendered as text or lost their explanation');
          await unchanged();
          popup('[data-author-version="current"]').click();
          await wait(()=>!inReview(),'return to current failed');
          check(body.isConnected&&modal.isOpen(),'read-only preview closed the authoring dialog');
          await unchanged();

          await choose('baseline');
          await wait(()=>status()?.includes('r0 · 只读'),'original not ready: '+status());
          use();
          await wait(()=>popup('[data-author-version-warning]'),'replacement lacks explicit confirmation');
          await unchanged();
          await confirm();
          await wait(()=>!inReview()&&runtime.workingCopies.get(id)!==current,'confirmed replacement did not stage');
          check(body.value.includes('重复键'),'the original was not copied into the editable draft');
          popup('[data-modal-action="save"]').click();
          await wait(async()=>same(await saved(),r0),'saving the original did not preserve BOM/CRLF/Unicode');

          history.value='2';
          popup('[data-modal-action="restore-history"]').click();
          await wait(async()=>same(await saved(),r2),'numbered history bytes changed or did not persist');
          await choose('applied');
          await wait(()=>status()?.includes('r1 · 只读'),'the current author revision was mistaken for the running version');
          use();
          await wait(()=>popup('[data-author-version-warning]'),'applied replacement lacks explicit confirmation');
          await confirm();
          await wait(()=>!inReview()&&!popup('[data-working-text-error]')?.hidden,'confirmed applied replacement did not restore invalid UTF-8');
          popup('[data-modal-action="save"]').click();
          await wait(async()=>same(await saved(),r1),'adopted bytes were decoded before replacement');
          check(runtime.getAppliedWorkingRevision(id)===1 && same(await db.openAdoption().readHead(),adoptionHead),'restore moved the running head');
          modal.close();
          runtime.workingCopies.forgetAuthorView(id);
          const reopened=await runtime.openAuthoringWorkingView(id);
          const live=reopened.baseline.find(file=>file.path===path);
          check(same(await byteValues({bytes:live.blob}),r1),'cold reopen did not keep bad UTF-8');
          return 'readonly version switches and cancel preserve the draft; explicit replacement saves exact BOM/CRLF/中文/duplicate and bad UTF-8; running head remains r1';
        } finally { modal.dispose(); runtime.dispose(); await db.close(); }
      }

      async function deviceCustomResources() {
        const db=new IndexedDbPackSnapshotStore('author-audit-resources');
        const runtime=new AronaClickerRuntime();
        const root=document.body.appendChild(document.createElement('main'));
        let controller;
        try {
          await runtime.restorePackManager(db);
          await runtime.workingCopies.restore(db);
          runtime.applyEnabledPacks();
          const base=runtime.getPackCatalog().entries.find(entry=>entry.modName==='base');
          const fork=await runtime.createAuthorEditingPack(base.id,'author-device-resource-audit');
          check(fork.ok,fork.message);
          const id=fork.packRecordId;
          const applied=await runtime.applyWorkspaceConfiguration({enabledIds:[id],order:runtime.getPackConfiguration().order},true);
          check(applied.ok,applied.message);
          const bonus={resourceId:'base:resource:audit_ticket',label:'未采用的车票',wallet:'InitRun'};
          const fee={resourceId:'base:resource:audit_badge',label:'未采用的徽章',wallet:'Global'};
          const copies=runtime.workingCopies;
          const copy=await runtime.openAuthoringWorkingView(id);
          const first=writeResourceDefinition(copies,copy,bonus);
          const second=writeResourceDefinition(copies,first,fee);
          await copies.flush(second);
          const snapshot=await runtime.previewAuthorFilePack(id);
          const raw=await Promise.all(snapshot.files.filter(file=>/resourceDefinitions/.test(file.path)).map(file=>file.bytes.text()));
          check(raw.some(text=>text.includes(bonus.resourceId)) && raw.some(text=>text.includes(fee.resourceId)),'physical resource definitions missing');
          check(!runtime.registry.resourceDefinitions.has(bonus.resourceId)&&!runtime.registry.resourceDefinitions.has(fee.resourceId),'fixture inadvertently adopted its new resources');
          editorLayout.setMode('advanced',false);
          controller=new UIController(runtime,root);
          check(controller.openWorldResource({kind:'spot',id:'base:spot:credit_printer'},true,'pack:'+id),'failed to open World author source');
          const find=(selector,condition=Boolean)=>wait(()=>{
            controller.flushUIUpdates();
            const node=popup(selector);
            return condition(node)&&node;
          },'missing '+selector+': '+popup('[data-working-init-error]')?.textContent);
          const worldVersions=await find('.editor-workspace__ribbon [data-author-version="baseline"]');
          check(!popup('[data-ias-restore]'),'old embedded restore remained');
          worldVersions.click();
          await wait(()=>popup('[data-author-version-content]')?.textContent.includes('credit_printer'),'World Ribbon cannot show original');
          await wait(()=>popup('[data-author-version-status]')?.textContent.includes('上一大版本 · r0 · 只读'),'World baseline not reviewed');
          const appliedVersion = popup('[data-author-version="applied"]');
          check(appliedVersion.disabled && appliedVersion.title.includes('没有采用这份文件'),'temporary demo falsely had a formal adoption');
          check(popup('[data-author-version-status]')?.textContent.includes('上一大版本'),
            'missing applied version displaced the available original');
          popup('[data-author-version="current"]').click();
          await wait(()=>!popup('[data-author-version-content]'),'cannot return from World preview');
          check(popup('[data-author-version="use"]').disabled,'current edit allows historical replacement');
          const set=async(selector,value)=>{
            const field=await find(selector,node=>node && (node.tagName!=='SELECT'
              || [...node.options].some(option=>option.value===value)&&!node.disabled));
            field.value=value;
            check(field.value===value,'unavailable value '+value+' in '+selector);
            field.dispatchEvent(new Event(field.tagName==='SELECT'?'change':'input',{bubbles:true}));
          };
          const proof=await runtime.openWorkingContentQuery([id]);
          check(proof.kind==='ready',proof.reason);
          const effective=proof.query.effective({table:'resourceDefinitions',key:bonus.resourceId});
          check(effective.status==='ok'&&effective.value.status==='one','resource missing in current formal query: '+JSON.stringify(effective));
          proof.query.close();
          await wait(()=>controller.authoringProjectIndex()?.candidates('resourceDefinitions',bonus.resourceId)?.length,
            'resource missing in current World authoring index');
          (await find('[data-working-init-action="create"]')).click();
          await set('[data-device-preset-mode]','device');
          await set('[data-working-init-id]','audit_ticket_press');
          await set('[data-working-init-name]','车票设备');
          await set('[data-working-init-description]','此定义不依赖预设入口');
          await set('[data-device-yield]',bonus.resourceId);
          await set('[data-device-payment-resource]',fee.resourceId);
          await set('[data-device-yield-amount]','3');
          await set('[data-device-price]','5');
          await set('[data-device-upgrade]','2');
          (await find('[data-modal-action="preview-device-preset"]')).click();
          const preview=await find('[data-device-preview-result]',node=>node?.textContent.includes('world/spots/audit_ticket_press.json'));
          check(preview.textContent.includes(bonus.resourceId)&&preview.textContent.includes(fee.resourceId),'preview omitted custom references');
          (await find('[data-modal-action="commit-working-init"]',node=>node&&!node.disabled)).click();
          const head=await wait(async()=>{
            const saved=await db.readAuthorPack(id);
            return saved.head>snapshot.root.head&&saved.head;
          },'device did not persist');
          const file=await db.readAuthorFile(id,'world/spots/audit_ticket_press.json',head);
          const spot=JSON.parse(await file.bytes.text()).spots[0];
          check(spot.functionalities[0].resource===bonus.resourceId && spot.functionalities[0].amountPerLevel===3
            && spot.purchaseOptions[0].costs[0].resourceId===fee.resourceId && spot.purchaseOptions[0].costs[0].amount.value===5
            && spot.levelUpgrades[0].paymentOptions[0].costs[0].resourceId===fee.resourceId,'physical Spot contains wrong resource IDs');
          const out=await runtime.exportAuthorArchive(id,'runtime');
          const parsed=await prepareLibraryImport(new Blob([out.bytes]));
          check(parsed.kind==='runtime'&&parsed.prepared.parsed.datapack.spots.some(row=>row.id===spot.id)
            && parsed.prepared.parsed.datapack.resourceDefinitions.some(row=>row.resourceId===bonus.resourceId&&row.wallet==='InitRun')
            && parsed.prepared.parsed.datapack.resourceDefinitions.some(row=>row.resourceId===fee.resourceId&&row.wallet==='Global'),'runtime ZIP lost the Spot or new resource wallets');
          return 'preset UI: custom, not-yet-adopted InitRun output and Global cost selected; preview reports IDs; physical Spot plus both resource definitions survive runtime ZIP parsing';
        } finally { controller?.destroy(); root.remove(); runtime.dispose(); await db.close(); }
      }

      async function entityAndMarkdown() {
        const db=new IndexedDbPackSnapshotStore('author-audit-versions-providers');
        const runtime=new AronaClickerRuntime();
        const root=document.body.appendChild(document.createElement('main'));
        let controller;
        try {
          await runtime.restorePackManager(db);
          await runtime.workingCopies.restore(db);
          runtime.applyEnabledPacks();
          const path='items/shared.json';
          const notes='notes/working.md';
          const a='author-versions:item:first';
          const b='author-versions:item:second';
          const define=(id,name)=>({id,name,description:'文档',type:'material',rarity:'common',maxStack:10});
          const sourceText=JSON.stringify({items:[define(a,'First original'),define(b,'Second original')]});
          const zip=await writeZipArchive({entries:[
            {path:'datapack.json',content:JSON.stringify({formatVersion:2,modName:'author-versions',name:'Author Versions',version:'1',definitions:[path],order:{items:[a,b]}})},
            {path,content:sourceText},{path:notes,content:'# Original Markdown'},
          ]});
          const source=await runtime.registerZipSource(await preparePackImport(new Blob([zip])));
          const fork=await runtime.createAuthorEditingPack(source,'versions-providers');
          check(fork.ok,fork.message);
          const id=fork.packRecordId;
          const configuration=runtime.getPackConfiguration();
          const result=await runtime.applyWorkspaceConfiguration({enabledIds:[...configuration.enabledIds.filter(row=>row!==source),id],order:configuration.order},true);
          check(result.ok,result.message);
          const copy=await runtime.openAuthoringWorkingView(id);
          const edited=runtime.workingCopies.writeFrom(copy,[{path,text:JSON.stringify({items:[define(a,'First current'),define(b,'Second current')]})}]);
          await runtime.workingCopies.flush(edited);
          editorLayout.setMode('advanced',false);
          controller=new UIController(runtime,root);
          controller.openWorldBrowser(true);
          const find=(selector,ready=Boolean)=>wait(()=>{
            controller.flushUIUpdates();
            const node=popup(selector);
            return ready(node)&&node;
          },'missing '+selector);
          const selectVersion=async mode=>(await find('[data-author-version="'+mode+'"]',n=>n&&!n.disabled)).click();
          const versionStatus=()=>popup('[data-author-version-status]')?.textContent;
          const preview=()=>popup('[data-author-version-content]')?.textContent;
          const close=async()=>{
            popup('[data-author-version="current"]').click();
            await wait(()=>!popup('[data-author-version-content]'),'cannot close versions');
          };
          await wait(()=>controller.authoringProjectIndex()?.resolve({recordId:id,table:'items',key:b})?.kind==='unique','shared file not indexed');
          check(controller.openAuthorDeclaration(id,'items',b,path),'second entity did not open');
          const second=controller.browseInstances.active.id;
          const peer=await find('[data-entity-field="name"]', n=>n?.value==='Second current');
          peer.value='Second unsubmitted';
          peer.dispatchEvent(new Event('input',{bubbles:true}));
          await selectVersion('baseline');
          await wait(()=>versionStatus()?.includes('上一大版本 · r0 · 只读')&&popup('[data-author-version-status]')?.textContent.includes('未提交'),'Entity input did not block replacement');
          check(popup('[data-author-version="use"]').disabled,'dirty Entity allowed confirmation');
          await close();

          check(controller.openAuthorDeclaration(id,'items',a,path),'first entity did not open');
          await selectVersion('baseline');
          await wait(()=>preview()?.includes('Second original'),'Entity original is not the exact authored file');
          const replace=popup('[data-author-version="use"]');
          replace.click();
          await wait(()=>popup('[data-author-version-warning]')?.textContent.includes('整份文件')
            && popup('[data-author-version-warning]').textContent.includes(a)
            && popup('[data-author-version-warning]').textContent.includes(b),'shared-file preview did not name both declarations');
          check(runtime.workingCopies.get(id)===edited,'first confirmation already wrote');
          popup('[data-author-version="cancel"]').click();
          await wait(()=>!popup('[data-author-version-warning]')&&preview()?.includes('Second original'),'Cancel did not keep the historical view');
          check(runtime.workingCopies.get(id)===edited,'cancelling confirmation wrote');
          popup('[data-author-version="use"]').click();
          await wait(()=>popup('[data-author-version-warning]'),'second preview was not shown');
          const confirmReplace = await find('[data-author-version="use"]',
            node=>node&&!node.disabled&&node.textContent==='确认替换整份文件');
          confirmReplace.click();
          await wait(()=>!popup('[data-author-version-content]'),'Entity replacement did not finish');
          const reverted=runtime.workingCopies.get(id);
          check(workingFileText(reverted,reverted.baseline.find(file=>file.path===path))===sourceText,'confirmation rewrote instead of using exact source bytes');
          (await find('[data-entity-save]',n=>n&&!n.disabled)).click();
          await wait(async()=> (await db.readAuthorPack(id)).head>1,'ordinary Entity Save did not persist replacement');
          check(controller.activateEditorBrowseInstance(second),'cannot return to second Entity');
          await find('[data-entity-field="name"]',n=>n?.value==='Second unsubmitted');
          check(popup('[data-entity-retain]')||popup('[data-entity-discard]'),'peer did not enter its usual conflict flow');

          openPackWorkingFiles(controller,runtime,id);
          const files=await find('[data-working-file]');
          files.value=notes;
          files.dispatchEvent(new Event('change',{bubbles:true}));
          (await find('[data-workbench-open-markdown]',n=>n&&!n.disabled)).click();
          const md=await find('[data-author-markdown]',n=>n?.value==='# Original Markdown');
          md.value='# Unsubmitted Markdown';
          md.dispatchEvent(new Event('input',{bubbles:true}));
          await selectVersion('baseline');
          await wait(()=>preview()?.includes('# Original Markdown')&&popup('[data-author-version-status]')?.textContent.includes('未提交'),'Markdown preview or input protection missing');
          check(popup('[data-author-version="use"]').disabled,'unsubmitted Markdown was eligible for replacement');
          await close();
          await find('[data-author-markdown]',n=>n?.value==='# Unsubmitted Markdown');
          return 'provider UI: shared Entity file lists both declarations, whole-file confirmation saves exact bytes, peer keeps conflicted input; Markdown browse preserves its unsubmitted buffer';
        } finally { controller?.destroy(); root.remove(); runtime.dispose(); await db.close(); }
      }

      (async()=>{
        const report=[];
        for(const [label,task] of [['restore',restoreButtons],['device',deviceCustomResources],['providers',entityAndMarkdown]]) {
          try {report.push(await task());} catch(error) {report.push(label+': '+String(error.stack??error));}
        }
        await fetch('/result',{method:'POST',body:report.join(String.fromCharCode(10,10))});
      })();
    `,resolveDir:process.cwd()},bundle:true,write:false,format:'esm',loader:{'.svg':'text','.css':'empty'},
  });
  let report!: (value:string)=>void;
  const result = new Promise<string>(resolve=>report=resolve);
  const server=createServer(async(req,res)=>{
    if(req.url==='/result') {
      let body=''; for await(const bytes of req)body+=String(bytes);
      res.end(); report(body);
    } else if(req.url==='/test.js') {
      res.setHeader('Content-Type','text/javascript');res.end(bundle.outputFiles[0].text);
    } else {res.setHeader('Content-Type','text/html');res.end('<script type="module" src="/test.js"></script>');}
  });
  const profile=await mkdtemp(resolve('.test-artifacts','author-integrated-buttons-'));
  await new Promise<void>(done=>server.listen(0,'127.0.0.1',done));
  const address=server.address();
  if(!address||typeof address==='string')throw Error('Missing test server');
  const child=spawn(chrome!,['--headless','--disable-gpu','--disable-component-update','--no-first-run','--no-default-browser-check',`--user-data-dir=${profile}`,
    `http://127.0.0.1:${address.port}/`],{stdio:'ignore'});
  child.on('error',error=>report(String(error)));
  const timeout=setTimeout(()=>report('Chromium did not report'),45000);
  try {
    const evidence=await result;
    console.info(evidence);
    expect(evidence).toMatch(/^readonly version switches and cancel/);
    expect(evidence).toContain('preset UI: custom, not-yet-adopted');
    expect(evidence).toContain('provider UI: shared Entity file lists both declarations');
  } finally {
    clearTimeout(timeout);
    server.closeAllConnections();
    server.close();
    if (child.exitCode === null && child.signalCode === null && child.pid !== undefined) {
      const exited = once(child,'exit');
      child.kill();
      await Promise.race([exited, sleep(2500)]);
    }
    await rm(profile,{recursive:true,force:true,maxRetries:10,retryDelay:250});
  }
},60000);
