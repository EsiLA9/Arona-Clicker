import { spawn } from 'node:child_process';
import { createServer } from 'node:http';
import { mkdtemp, rm } from 'node:fs/promises';
import { resolve } from 'node:path';
import { build } from 'esbuild';
import { expect, it } from 'vitest';

const chrome = process.env.ARONA_TEST_CHROME;
it.skipIf(!chrome || chrome==='manual')('clicks the three restore sources and authors a device using two unadopted custom resource definitions', async () => {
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
      import { UIController } from './src/ui/controller/controller';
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
          async function clickAndVerify(action, head, expected) {
            popup('[data-modal-action="restore-'+action+'"]').click();
            await wait(async()=> (await db.readAuthorPack(id)).head===head,action+' did not persist: '+popup('[data-working-status]')?.textContent);
            check(same(await byteValues(await db.readAuthorFile(id,path,head)),expected),action+' changed bytes in r'+head);
          }
          await clickAndVerify('baseline',3,r0);
          history.value='2';
          await clickAndVerify('history',4,r2);
          await clickAndVerify('applied',5,r1);
          check(runtime.getAppliedWorkingRevision(id)===1 && same(await db.openAdoption().readHead(),adoptionHead),'restore moved the running head');
          modal.close();
          runtime.workingCopies.forgetAuthorView(id);
          const reopened=await runtime.openAuthoringWorkingView(id);
          const live=reopened.baseline.find(file=>file.path===path);
          check(same(await byteValues({bytes:live.blob}),r1),'cold reopen did not keep bad UTF-8');
          return 'restore UI: invalid r999 no write; baseline r3 exact BOM/CRLF/中文/duplicate; history r4 exact; adopted r5 invalid UTF-8 exact; adopted head remained r1';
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
          controller=new UIController(runtime,root);
          check(controller.openWorldResource({kind:'spot',id:'base:spot:credit_printer'},true,'pack:'+id),'failed to open World author source');
          const find=(selector,condition=Boolean)=>wait(()=>{
            controller.flushUIUpdates();
            const node=popup(selector);
            return condition(node)&&node;
          },'missing '+selector+': '+popup('[data-working-init-error]')?.textContent);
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

      (async()=>{
        const report=[];
        for(const [label,task] of [['restore',restoreButtons],['device',deviceCustomResources]]) {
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
  const child=spawn(chrome!,['--headless','--disable-gpu','--no-first-run','--no-default-browser-check',`--user-data-dir=${profile}`,
    `http://127.0.0.1:${address.port}/`],{stdio:'ignore'});
  child.on('error',error=>report(String(error)));
  const timeout=setTimeout(()=>report('Chromium did not report'),30000);
  try {
    const evidence=await result;
    console.info(evidence);
    expect(evidence).toMatch(/^restore UI: invalid r999/);
    expect(evidence).toContain('preset UI: custom, not-yet-adopted');
  } finally {
    clearTimeout(timeout);
    child.kill();
    server.closeAllConnections();
    server.close();
    await rm(profile,{recursive:true,force:true,maxRetries:3,retryDelay:100});
  }
},40000);
