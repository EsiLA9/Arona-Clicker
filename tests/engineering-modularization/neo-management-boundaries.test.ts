import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { setTimeout as sleep } from 'node:timers/promises';
import { createServer } from 'node:http';
import { mkdtemp, rm } from 'node:fs/promises';
import { resolve } from 'node:path';
import { build } from 'esbuild';
import { expect,it } from 'vitest';

const chrome=process.env.ARONA_TEST_CHROME;
it.skipIf(!chrome||chrome==='manual')('keeps Entry and IAS author work across failed saves, history and maintenance navigation',async()=>{
  const bundle=await build({stdin:{resolveDir:process.cwd(),contents:`
    import { IndexedDbPackSnapshotStore } from './src/data-services/datapack/pack-storage';
    import { createAppRuntimeWithLibrary } from './src/app/runtime-bootstrap';
    import { UIController } from './src/ui/controller/controller';
    import { editorLayout } from './src/ui/workspace/editor-workspace';
    import { workingDefinitionFiles } from './src/data-services/datapack/working-definitions';
    const db=IndexedDbPackSnapshotStore.openGameLibrary('neo-management-proof');
    const {game,configuration}=createAppRuntimeWithLibrary();let ctrl,baseSelection=[];
    const root=document.body.appendChild(document.createElement('main')), q=s=>document.querySelector(s),report=[];
    const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b),check=(v,m)=>{if(!v)throw Error(m);};
    const wait=async(fn,m)=>{for(let i=0;i<320;i++){ctrl?.flushUIUpdates();const v=await fn();if(v)return v;await new Promise(r=>setTimeout(r,15));}throw Error(m);};
    const click=async s=>{const n=await wait(()=>q(s)&&!q(s).disabled&&q(s),'unavailable '+s);n.click();};
    const row=(record,table,id)=>workingDefinitionFiles(game.workingCopies.get(record),[table]).flatMap(f=>f.rows.map(r=>({...r,path:f.path}))).find(r=>!id||r.id===id);
    const persisted=async(record,path,table,id)=>{const snapshot=await game.previewAuthorFilePack(record);return JSON.parse(await snapshot.files.find(f=>f.path===path).bytes.text())[table].find(r=>r.id===id);};
    const open=async(record,table,id)=>wait(()=>ctrl.editor.openAuthorDeclaration(record,table,id),'cannot open '+table);
    const activate=async id=>{check(ctrl.editor.activateEditorBrowseInstance(id),'cannot return '+id);await wait(()=>ctrl.editor.browseInstances.active.id===id,'wrong tab');};
    const pick=async(key,id,multi=false)=>{
      const host='[data-nv-key="'+key+'"]';await click(host+' [data-nv-pick]');
      await click('.nv-picker [data-row][data-nv-value="'+id+'"]');
      if(multi)await click('.nv-picker [data-modal-action="apply"]');
      await wait(()=>!q('.nv-picker'),'picker remained open');
    };
    const version=async mode=>{await click('[data-author-version="'+mode+'"]');await wait(()=>ctrl.editor.workbench.authorFileView().declaration?.mode===(mode==='trial'?'lastRunnable':mode),'version not selected '+mode);};
    // Opening an author record requires its successful formal adoption. Every fixture
    // intentionally checks the rejected unadopted state first; the isolated DB owns all records.
    const adopt=async(record,enabledIds)=>{
      check(!game.getEditorPackSources().some(x=>x.packRecordId===record),'fixture unexpectedly already adopted');
      let rejected='';
      try{await game.openAuthoringWorkingView(record);}catch(e){rejected=String(e);}
      check(rejected.includes('未正式采用')&&!game.workingCopies.owns(record),'unadopted record did not receive the specific source gate or acquired a working copy: '+rejected);
      const plan=game.getPackConfiguration(),applied=await game.applyWorkspaceConfiguration({enabledIds,order:plan.order},true);
      check(applied.ok,applied.message);check(game.getEditorPackSources().some(x=>x.packRecordId===record),'record not formally adopted');
      return game.openAuthoringWorkingView(record);
    };
    (async()=>{try{
      await game.restorePackManager(db);await game.workingCopies.restore(db);game.applyEnabledPacks();game.retireLegacyAuthoring();
      const base=game.getRunningPackId('base');
      const fork=await game.createAuthorEditingPack(base,'management-proof');check(fork.ok,fork.message);const record=fork.packRecordId;
      baseSelection=game.getPackConfiguration().enabledIds.map(id=>id===base?record:id);
      await adopt(record,baseSelection);
      const playerBefore=JSON.stringify(game.state),configurationBefore=game.getPackConfiguration().enabledIds.slice();
      const entry=row(record,'activeStories','base:activestory:schale_welcome'),init=row(record,'inits','base:init:schale_office');
      const originalEntry=structuredClone(entry.value),originalInit=structuredClone(init.value);
      const added=[...game.registry.inits.keys()].find(id=>!entry.value.availableInits.includes(id));check(added,'no extra Init fixture');
      ctrl=new UIController(game,root,undefined,configuration);ctrl.editor.openWorldBrowser(true);
      await open(record,'activeStories',entry.id);await wait(()=>q('.neo-entry-fields'),'Entry not visible');const entryTab=ctrl.editor.browseInstances.active.id;
      await open(record,'inits',init.id);await wait(()=>q('[data-ias-working-field="name"]'),'Init not visible');const initTab=ctrl.editor.browseInstances.active.id;
      check(entryTab!==initTab,'two docs share instance');await activate(entryTab);await wait(()=>q('.neo-entry-fields'),'Entry remount missing');
      await click('[data-column-action="story-editor-entry-tab:organize"]');
      const originalCommit=db.commitAuthorAction.bind(db);let failures=0,fail=true;
      db.commitAuthorAction=async(...args)=>{if(fail){failures++;throw new DOMException('isolated-write-fault','QuotaExceededError');}return originalCommit(...args);};
      try{
        await wait(()=>ctrl.editor.authoringProjectIndex()?.resolveReference(record,['inits'],added).kind==='unique','Init ref not ready');
        await pick('availableInits',added,true);
        await wait(()=>row(record,'activeStories',entry.id).value.availableInits.includes(added),'Entry reference not accepted');
        const accepted=game.workingCopies.get(record),ticket=game.workingCopies.actionTicket(accepted);
        check(ticket,'missing current save ticket');
        await wait(()=>failures>0,'real storage failed hook not reached');
        check((await ticket.result).status==='failed','save failure not a native receipt');
        check(same((await persisted(record,entry.path,'activeStories',entry.id)),originalEntry),'failed save changed durable Entry');
        await activate(initTab);await wait(()=>q('[data-ias-working-field="name"]'),'Init return missing');
        check(row(record,'inits',init.id).value.name===originalInit.name,'Entry error changed sibling Init');
        await activate(entryTab);await wait(()=>q('.neo-entry-fields'),'Entry return missing');
        await click('[data-column-action="story-editor-entry-tab:organize"]');
        await wait(()=>q('[data-nv-key="availableInits"]')?.textContent.includes(added)||q('[data-nv-key="availableInits"]')?.dataset.navi.includes(added),'accepted reference not restored');
        check(game.workingCopies.get(record)===accepted,'switch replaced failed accepted copy');
        await version('baseline');await wait(()=>!ctrl.editor.workbench.authorFileView().canWrite(),'history not protected');
        check(game.workingCopies.get(record)===accepted,'history rewrote failed copy');await version('current');
        fail=false;
        // Current NEO save/retry action belongs to the original Entry instance.
        await click('[data-editor-action="save"]');
        await wait(async()=>((await persisted(record,entry.path,'activeStories',entry.id)).availableInits.includes(added)),'Entry retry not durable');
        check(ctrl.editor.browseInstances.active.id===entryTab,'retry activated different tab');
      }finally{db.commitAuthorAction=originalCommit;}
      await activate(initTab);await wait(()=>q('[data-ias-working-field="name"]'),'second Init remount missing');
      // Write through the real IAS field and preserve the already-saved Entry.
      const field=q('[data-ias-working-field="name"]');field.value='Proof Init name';field.dispatchEvent(new Event('input',{bubbles:true}));field.dispatchEvent(new Event('change',{bubbles:true}));
      await wait(()=>row(record,'inits',init.id).value.name==='Proof Init name','Init field not accepted');
      await click('[data-ias-save-action]');await wait(async()=>((await persisted(record,init.path,'inits',init.id)).name==='Proof Init name'),'Init save not durable');
      check((await persisted(record,entry.path,'activeStories',entry.id)).availableInits.includes(added),'Init save overwrote Entry');
      await version('baseline');await wait(()=>q('[data-ias-working-field="name"]')?.disabled,'historical Init not locked');await version('current');
      await wait(()=>q('[data-ias-working-field="name"]')?.value==='Proof Init name','current Init not restored');
      check(same(game.getPackConfiguration().enabledIds,configurationBefore)&&JSON.stringify(game.state)===playerBefore,'author workflow changed player state');
      report.push('Entry/IAS: exact two instances, changed reference, native failed storage receipt, switch/history/retry, sibling intact');
    }catch(e){report.push(String(e.stack??e));}
    try{
      const made=await game.createEmptyAuthorEditingPack({modId:'diagnostic-proof',versionId:'1'});check(made.ok,made.message);const record=made.packRecordId;
      const copy=await adopt(record,[...baseSelection,record]),path='broken/entry.json',raw='{"activeStories": [';
      await game.workingCopies.flush(game.workingCopies.writeFrom(copy,[{path,create:true,text:raw}]));
      check(ctrl.editor.openAuthorMaintenance(record),'maintenance route unavailable');await wait(()=>q('[data-author-maintenance-review]'),'maintenance host missing');
      await wait(()=>[...document.querySelectorAll('[data-diagnostic-location]')].some(n=>n.parentElement.textContent.includes(path)),'actual diagnostic locations missing');
      const issue=[...document.querySelectorAll('[data-diagnostic-location]')].find(n=>n.parentElement.textContent.includes(path));issue.click();
      await wait(()=>q('[data-working-file]')?.value===path&&q('[data-working-text]')?.value===raw,'diagnostic did not locate exact malformed author file');
      ctrl.modal.close();report.push('Maintenance: actual NEO diagnostic tool opened exact malformed author source');
    }catch(e){report.push(String(e.stack??e));}
    try{
      const made=await game.createEmptyAuthorEditingPack({modId:'source-recovery-proof',versionId:'1'});check(made.ok,made.message);const record=made.packRecordId;
      const copy=await adopt(record,[...baseSelection,record]),path='items/probe.json',id='source-recovery-proof:item:probe';
      const original=JSON.stringify({items:[{id,name:'Recovery marker',description:'Fixture',type:'material',rarity:'common',maxStack:3}]});
      await game.workingCopies.flush(game.workingCopies.writeFrom(copy,[{path,create:true,text:original}]));
      await open(record,'items',id);await wait(()=>q('[data-neo-entity-field="name"]')?.value==='Recovery marker','actual item did not mount');
      const instance=ctrl.editor.browseInstances.active.id,broken=game.workingCopies.writeFrom(game.workingCopies.get(record),[{path,text:'{"items": ['}]);
      await game.workingCopies.flush(broken);
      await wait(()=>!q('[data-neo-entity-field="name"]')&&root.textContent.includes('声明尚未就绪'),'invalid source still offers old edit controls');
      check(ctrl.editor.browseInstances.active.id===instance,'invalid source discarded its tab');
      await game.workingCopies.flush(game.workingCopies.writeFrom(game.workingCopies.get(record),[{path,text:original}]));
      await wait(()=>q('[data-neo-entity-field="name"]')?.value==='Recovery marker','fixed source did not restore open declaration');
      check(ctrl.editor.browseInstances.active.id===instance,'recovered source created another tab');
      report.push('Source recovery: malformed author file fenced edits and repair restored same instance');
    }catch(e){report.push(String(e.stack??e));}
    try{
      const made=await game.createEmptyAuthorEditingPack({modId:'file-tools-proof',versionId:'1'});check(made.ok,made.message);
      const record=made.packRecordId,oldPath='notes/probe.md',newPath='notes/reorganized/probe.md',raw='# Directory operation proof';
      const copy=await adopt(record,[...baseSelection,record]);await game.workingCopies.flush(game.workingCopies.writeFrom(copy,[{path:oldPath,create:true,text:raw}]));
      const before=JSON.stringify(game.state),enabled=JSON.stringify(game.getPackConfiguration().enabledIds);
      await click('[data-editor-workspace-rail] [data-editor-work-type="pack-management"]');
      await click('[data-datapack-mode="classic"]');
      await click('[data-pack-select="'+record+'"]');
      await click('[data-pack-diagnostic-review="'+record+'"]');
      await wait(()=>q('[data-author-maintenance-pack]')?.value===record&&q('[data-author-maintenance-review][data-diagnostic-ready]'),'exact review not ready');
      const maintenance=ctrl.editor.browseInstances.active.id;
      await click('[data-author-maintenance-files]');
      await wait(()=>q('[data-working-file]'),'working file dialog not opened');
      const file=q('[data-working-file]');file.value=oldPath;file.dispatchEvent(new Event('change',{bubbles:true}));
      await wait(()=>q('[data-working-text]')?.value===raw,'raw file not selected');
      await wait(()=>q('[data-org-move]'),'current physical Markdown move not available');
      q('[data-author-organization]').open=true;q('[data-org-move]').value=newPath;
      await click('[data-org-action="move"]');
      await wait(()=>q('[data-working-file]')?.value===newPath&&q('[data-working-text]')?.value===raw,'physical file move did not follow source');
      await wait(async()=>{const files=(await game.previewAuthorFilePack(record)).files;
        return !files.some(f=>f.path===oldPath)&&await files.find(f=>f.path===newPath)?.bytes.text()===raw;
      },'file move not indivisibly persisted');
      await click('[data-workbench-open-markdown]');
      await wait(()=>q('[data-author-markdown]')?.value===raw,'moved physical file did not open as Markdown document');
      const markdown=ctrl.editor.browseInstances.active.id;check(markdown!==maintenance,'document reused maintenance identity');
      await activate(maintenance);
      await wait(()=>q('[data-author-maintenance-pack]')?.value===record,'source review switched pack on return');
      await click('[data-author-maintenance-directories]');
      await wait(()=>ctrl.editor.workbench.activeExplorerType==='story','directory navigation did not select Story explorer');
      check(ctrl.editor.browseInstances.active.id===maintenance,'directory navigation silently replaced maintenance tab');
      await activate(markdown);await wait(()=>q('[data-author-markdown]')?.value===raw,'moved document failed to reopen');
      check(JSON.stringify(game.state)===before&&JSON.stringify(game.getPackConfiguration().enabledIds)===enabled,'maintenance changed adopted game');
      report.push('File tools: exact formally adopted pack, classic scope, review, physical Markdown move, document and maintenance tabs, directory navigation');
    }catch(e){report.push(String(e.stack??e));}
    finally{ctrl?.destroy();game.dispose();await db.close();await fetch('/result',{method:'POST',body:report.join(String.fromCharCode(10))});}})();
  `},bundle:true,write:false,format:'esm',define:{'import.meta.env.DEV':'false'},loader:{'.svg':'text','.css':'empty'}});
  let finish!:(value:string)=>void;const result=new Promise<string>(resolve=>finish=resolve);
  const server=createServer(async(req,res)=>{if(req.url==='/result'){let body='';for await(const bytes of req)body+=String(bytes);res.end();finish(body);}else if(req.url==='/test.js'){res.setHeader('Content-Type','text/javascript');res.end(bundle.outputFiles[0].text);}else res.end('<script type="module" src="/test.js"></script>');});
  const profile=await mkdtemp(resolve('.test-artifacts','neo-management-proof-'));await new Promise<void>(done=>server.listen(0,'127.0.0.1',done));
  const address=server.address();if(!address||typeof address==='string')throw Error('Missing test server');
  const child=spawn(chrome!,['--headless','--disable-gpu','--disable-component-update','--no-first-run','--no-default-browser-check',`--user-data-dir=${profile}`,`http://127.0.0.1:${address.port}/`],{stdio:'ignore'});
  child.on('error',error=>finish(String(error)));const timeout=setTimeout(()=>finish('Chromium did not report'),60000);
  try{const evidence=await result;console.info(evidence);expect(evidence).toContain('Entry/IAS: exact two instances');expect(evidence).toContain('Maintenance: actual NEO diagnostic tool');expect(evidence).toContain('Source recovery: malformed author file');expect(evidence).toContain('File tools: exact formally adopted pack');}
  finally{clearTimeout(timeout);server.closeAllConnections();server.close();if(child.exitCode===null&&child.pid!==undefined){const exited=once(child,'exit');child.kill();await Promise.race([exited,sleep(2500)]);}await rm(profile,{recursive:true,force:true,maxRetries:10,retryDelay:250});}
},75000);
