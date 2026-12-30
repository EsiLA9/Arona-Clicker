import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { setTimeout as sleep } from 'node:timers/promises';
import { createServer } from 'node:http';
import { mkdtemp, rm } from 'node:fs/promises';
import { resolve } from 'node:path';
import { build } from 'esbuild';
import { expect, it } from 'vitest';

const chrome = process.env.ARONA_TEST_CHROME;
it.skipIf(!chrome || chrome==='manual')('reviews exact original bytes and keeps formal adoption separate from trial history; explicitly stages a replacement and authors an unrelated device', async () => {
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
          const controls={modal,refresh(){},toast(message){throw Error(message);},preserveRuntimeDraft(){},blocked:()=>false,prepareNavigation:()=>()=>true,editorOpen:()=>false,markdownProvider:()=>undefined,openResource:()=>false,openDeclaration:()=>false};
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
          check(!popup('[data-author-version="trial"]'),'raw file tooling exposed a declaration-only preparation source');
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
          check(!popup('[data-author-version="trial"]'),'numbered raw file history exposed a declaration source');
          history.value='1';
          popup('[data-modal-action="restore-history"]').click();
          await wait(()=>!popup('[data-working-text-error]')?.hidden,'numbered history did not restore invalid UTF-8');
          await wait(async()=>same(await saved(),r1),'numbered history lost the original invalid bytes');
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
          editorLayout.setMode('advanced');editorLayout.setNeo(true);
          controller=new UIController(runtime,root);
          controller.editor.openWorldBrowser(true);
          await wait(()=>{controller.flushUIUpdates();return controller.editor.openAuthorDeclaration(id,'spots','base:spot:credit_printer');},'failed to open World author source');
          const find=(selector,condition=Boolean)=>wait(()=>{
            controller.flushUIUpdates();
            const node=popup(selector);
            return condition(node)&&node;
          },'missing '+selector+': '+popup('[data-working-init-error]')?.textContent);
          const worldVersions=await find('.editor-workspace__ribbon [data-author-version="baseline"]',node=>node&&!node.disabled)
            .catch(error=>{ throw new Error(String(error)+' | '+JSON.stringify({
              profile:runtime.getRunningPackSources().map(p=>[p.packRecordId,p.modName]), owner:runtime.getPackRecord(id)?.manifest.modName,
              author:runtime.workingCopies.isAuthorView(id), session:Boolean(runtime.getAuthorContentSession()),
              buttons:[...document.querySelectorAll('[data-author-version]')].map(b=>[b.dataset.authorVersion,b.title,b.disabled]),
              world:root.querySelector('[data-world-detail]')?.textContent.slice(0,600)
            })); });
          check(!popup('[data-ias-restore]'),'old embedded restore remained');
          worldVersions.click();
          await wait(()=>popup('[data-author-file-history]')&&popup('[data-world-detail]')?.textContent.includes('credit_printer'),'World Ribbon cannot show original in its normal detail');
          await wait(()=>popup('[data-author-version-status]')?.textContent.includes('上一大版本')
            && popup('[data-author-version-status]')?.textContent.includes('只读'),'World baseline not reviewed');
          await find('[data-author-version="trial"]',node=>node&&!node.disabled); // Adopted fixture was actually organized.
          check(!popup('[data-author-version-content]'),'World added a private history wrapper');
          popup('[data-author-version="current"]').click();
          await wait(()=>!popup('[data-author-file-history]'),'cannot return from World preview');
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
          await wait(()=>controller.editor.authoringProjectIndex()?.candidates('resourceDefinitions',bonus.resourceId)?.length,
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
          const preview=await find('[data-device-preview-result]',node=>node?.textContent.includes('world/spots/base%3Aspot%3Aaudit_ticket_press.json'));
          check(preview.textContent.includes(bonus.resourceId)&&preview.textContent.includes(fee.resourceId),'preview omitted custom references');
          (await find('[data-modal-action="commit-working-init"]',node=>node&&!node.disabled)).click();
          const head=await wait(async()=>{
            const saved=await db.readAuthorPack(id);
            return saved.head>snapshot.root.head&&saved.head;
          },'device did not persist');
          const file=await db.readAuthorFile(id,'world/spots/base%3Aspot%3Aaudit_ticket_press.json',head);
          const spot=JSON.parse(await file.bytes.text()).spots[0];
          check(spot.functionalities[0].resource===bonus.resourceId && spot.functionalities[0].amountPerLevel===3
            && spot.purchaseOptions[0].costs[0].resourceId===fee.resourceId && spot.purchaseOptions[0].costs[0].amount.value===5
            && spot.levelUpgrades[0].paymentOptions[0].costs[0].resourceId===fee.resourceId,'physical Spot contains wrong resource IDs');
          const out=await runtime.exportAuthorArchive(id,'runtime');
          const parsed=await prepareLibraryImport(new Blob([out.bytes]));
          check(parsed.kind==='runtime'&&parsed.prepared.parsed.datapack.spots.some(row=>row.id===spot.id)
            && parsed.prepared.parsed.datapack.resourceDefinitions.some(row=>row.resourceId===bonus.resourceId&&row.wallet==='InitRun')
            && parsed.prepared.parsed.datapack.resourceDefinitions.some(row=>row.resourceId===fee.resourceId&&row.wallet==='Global'),'runtime ZIP lost the Spot or new resource wallets');
          const variant = [...runtime.registry.characterVariants.values()].find(row=>typeof row.proto==='string');
          check(Boolean(variant),'Base fixture lost all variants');
          await wait(()=>controller.editor.authoringProjectIndex()?.resolve({recordId:id,table:'characterVariants',key:variant.id})?.kind==='unique','variant source missing');
          check(controller.editor.openAuthorDeclaration(id,'characterVariants',variant.id),'current variant did not open');
          const origin = controller.editor.browseInstances.active.id;
          const jump=await wait(()=>{
            controller.flushUIUpdates();
            const button=root.querySelector('[data-nv-key="proto"] [data-nv-open]');
            return button&&!button.disabled&&button;
          },'current variant did not expose its exact prototype reference');
          jump.click();
          await wait(()=>controller.editor.browseInstances.active?.id!==origin && controller.editor.browseInstances.active?.state?.tool?.identity?.key===variant.proto,
            'current Entity lost its ordinary reference link');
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
          editorLayout.setMode('advanced');editorLayout.setNeo(true);
          controller=new UIController(runtime,root);
          controller.editor.openWorldBrowser(true);
          const find=(selector,ready=Boolean)=>wait(()=>{
            controller.flushUIUpdates();
            const node=popup(selector);
            return ready(node)&&node;
          },'missing '+selector);
          const selectVersion=async mode=>(await find('[data-author-version="'+mode+'"]',n=>n&&!n.disabled)).click();
          const versionStatus=()=>popup('[data-author-version-status]')?.textContent;
          const preview=()=>popup('[data-neo-entity-field="name"]')?.value;
          const close=async()=>{
            popup('[data-author-version="current"]').click();
            await wait(()=>!popup('[data-author-file-history]'),'cannot close versions');
          };
          await wait(()=>controller.editor.authoringProjectIndex()?.resolve({recordId:id,table:'items',key:b})?.kind==='unique','shared file not indexed');
          check(controller.editor.openAuthorDeclaration(id,'items',b,path),'second entity did not open');
          const second=controller.editor.browseInstances.active.id;
          const peer=await find('[data-neo-entity-field="name"]', n=>n?.value==='Second current');
          peer.focus();peer.value='Second unsubmitted';
          peer.dispatchEvent(new Event('input',{bubbles:true}));
          await selectVersion('baseline');
          await wait(()=>versionStatus()?.includes('上一大版本') && versionStatus()?.includes('只读')
            && popup('[data-author-version="use"]')?.title.includes('尚未提交'),'Entity input did not block replacement');
          check(popup('[data-author-version="use"]').disabled,'dirty Entity allowed confirmation');
          await close();

          check(controller.editor.openAuthorDeclaration(id,'items',a,path),'first entity did not open');
          await selectVersion('baseline');
          await wait(()=>preview()==='First original','Entity original is not the selected authored declaration');
          const replace=popup('[data-author-version="use"]');
          replace.click();
          await wait(()=>popup('[data-author-version-warning]')?.textContent.includes('其他声明不变')
            && popup('[data-author-version-warning]').textContent.includes(a)
            && !popup('[data-author-version-warning]').textContent.includes(b),'declaration confirmation named the wrong scope');
          check(runtime.workingCopies.get(id)===edited,'first confirmation already wrote');
          popup('[data-author-version="cancel"]').click();
          await wait(()=>!popup('[data-author-version-warning]')&&preview()==='First original','Cancel did not keep the historical view');
          check(runtime.workingCopies.get(id)===edited,'cancelling confirmation wrote');
          popup('[data-author-version="use"]').click();
          await wait(()=>popup('[data-author-version-warning]'),'second preview was not shown');
          const confirmReplace = await find('[data-author-version="use"]',
            node=>node&&!node.disabled&&node.textContent==='确认替换此声明');
          confirmReplace.click();
          await wait(()=>!popup('[data-author-file-history]'),'Entity replacement did not finish');
          const reverted=runtime.workingCopies.get(id);
          const rows=JSON.parse(workingFileText(reverted,reverted.baseline.find(file=>file.path===path))).items;
          check(same(rows,[define(a,'First original'),define(b,'Second current')]),'confirmation replaced a sibling declaration');
          (await find('[data-neo-entity-save]',n=>n&&!n.disabled)).click();
          await wait(async()=> (await db.readAuthorPack(id)).head>1,'ordinary Entity Save did not persist replacement');
          check(controller.editor.activateEditorBrowseInstance(second),'cannot return to second Entity');
          const currentPeer=await find('[data-neo-entity-field="name"]',n=>n?.value==='Second unsubmitted');
          check(!popup('[data-entity-retain]')&&!popup('[data-entity-discard]'),'unchanged neighbor acquired a false conflict');
          currentPeer.dispatchEvent(new Event('change',{bubbles:true}));
          await wait(()=>JSON.parse(workingFileText(runtime.workingCopies.get(id),runtime.workingCopies.get(id).baseline.find(f=>f.path===path))).items[1].name==='Second unsubmitted','valid pending input was not committed');
          const currentRows=()=>{const c=runtime.workingCopies.get(id);return JSON.parse(workingFileText(c,c.baseline.find(f=>f.path===path))).items;};
          const stack=await find('[data-neo-entity-field="maxStack"]',n=>n?.value==='10');
          stack.focus();stack.value='-1';stack.dispatchEvent(new Event('input',{bubbles:true}));stack.dispatchEvent(new Event('change',{bubbles:true}));
          await find('[data-neo-entity-field="maxStack"]',n=>n?.value==='-1');
          check(currentRows()[1].maxStack===10,'invalid input changed canonical Item');
          await selectVersion('baseline');await wait(()=>popup('[data-author-version="use"]')?.disabled&&popup('[data-author-version="use"]')?.title.includes('尚未提交'),'invalid input did not protect replacement');
          await close();
          const corrected=await find('[data-neo-entity-field="maxStack"]',n=>n?.value==='-1');
          const originalCommit=db.commitAuthorAction.bind(db);let fail=true,failed=0;
          db.commitAuthorAction=async(...args)=>{if(fail){failed++;throw new DOMException('isolated-author-fault','QuotaExceededError');}return originalCommit(...args);};
          try {
            corrected.focus();corrected.value='11';corrected.dispatchEvent(new Event('input',{bubbles:true}));corrected.dispatchEvent(new Event('change',{bubbles:true}));
            await wait(()=>currentRows()[1].maxStack===11,'legal repair not accepted');
            const accepted=runtime.workingCopies.get(id),ticket=runtime.workingCopies.actionTicket(accepted);
            check(ticket,'legal repair has no persistence ticket');
            const save=await find('[data-neo-entity-save]',n=>n&&!n.disabled);save.click();
            await wait(()=>failed>0,'native persistence fault not reached');
            check((await ticket.result).status==='failed','persistence failure not reported');
            check(runtime.workingCopies.get(id)===accepted&&currentRows()[1].maxStack===11,'failed receipt discarded accepted legal repair');
            await find('[data-neo-entity-status]',n=>n?.textContent.includes('失败'));
            fail=false;(await find('[data-neo-entity-save]',n=>n&&!n.disabled)).click();
            await wait(async()=>{const head=await db.readAuthorPack(id);const file=await db.readAuthorFile(id,path,head.head);return JSON.parse(await file.bytes.text()).items[1].maxStack===11;},'repair retry not durable').catch(error=>{throw Error(String(error)+' '+JSON.stringify({state:runtime.workingCopies.authorSaveState(id),status:popup('[data-neo-entity-status]')?.textContent,active:controller.editor.browseInstances.active?.id,failures:failed,head:runtime.workingCopies.savedRevision(id),current:runtime.workingCopies.get(id)?.revision}));});
          } finally {db.commitAuthorAction=originalCommit;}

          openPackWorkingFiles(controller.editor.createAuthorFileActions(),runtime,id);
          const files=await find('[data-working-file]');
          files.value=notes;
          files.dispatchEvent(new Event('change',{bubbles:true}));
          (await find('[data-workbench-open-markdown]',n=>n&&!n.disabled)).click();
          const md=await find('[data-author-markdown]',n=>n?.value==='# Original Markdown');
          md.value='# Unsubmitted Markdown';
          md.dispatchEvent(new Event('input',{bubbles:true}));
          await selectVersion('baseline');
          await wait(()=>popup('[data-author-markdown]')?.readOnly && popup('[data-author-markdown]')?.value==='# Original Markdown'
            && popup('[data-author-version-status]')?.textContent.includes('未提交'),'Markdown preview or input protection missing');
          check(popup('[data-author-version="use"]').disabled,'unsubmitted Markdown was eligible for replacement');
          await close();
          await find('[data-author-markdown]',n=>n?.value==='# Unsubmitted Markdown');
          return 'provider UI: restoring one Entity preserves its sibling and pending input; Markdown browse preserves its unsubmitted buffer';
        } finally { controller?.destroy(); root.remove(); runtime.dispose(); await db.close(); }
      }

      (async()=>{
        const report=[];
        for(const [label,task] of [['restore',restoreButtons],['device',deviceCustomResources],['providers',entityAndMarkdown]]) {
          try {report.push(await task());} catch(error) {report.push(label+': '+String(error.stack??error));}
        }
        await fetch('/result',{method:'POST',body:report.join(String.fromCharCode(10,10))});
      })();
    `,resolveDir:process.cwd()},bundle:true,write:false,format:'esm',define:{'import.meta.env.DEV':'false'},loader:{'.svg':'text','.css':'empty'},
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
    expect(evidence).toContain('provider UI: restoring one Entity preserves its sibling');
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
