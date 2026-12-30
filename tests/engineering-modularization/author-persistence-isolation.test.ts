import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { setTimeout as sleep } from 'node:timers/promises';
import { createServer } from 'node:http';
import { mkdtemp, rm } from 'node:fs/promises';
import { resolve } from 'node:path';
import { build } from 'esbuild';
import { expect, it } from 'vitest';

const chrome=process.env.ARONA_TEST_CHROME;

// Intentionally run in two independently generated browser profiles. The
// sentinel values below belong solely to those profiles, never the user's app.
it.skipIf(!chrome||chrome==='manual')('current file editing survives exact receipts and cold reload with either absent or present unrelated legacy keys',async()=>{
  const bundle=await build({stdin:{resolveDir:process.cwd(),contents:`
    import { IndexedDbPackSnapshotStore } from './src/data-services/datapack/pack-storage';
    import { createAppRuntimeWithLibrary } from './src/app/runtime-bootstrap';
    import { UIController } from './src/ui/controller/controller';
    import { editorLayout } from './src/ui/workspace/editor-workspace';
    import { workingDefinitionFiles } from './src/data-services/datapack/working-definitions';
    const mode=new URL(location.href).searchParams.get('profile');
    const phase=new URL(location.href).searchParams.get('phase')??'edit';
    const keys=['acprogram_story_editor_drafts','acprogram_runtime_editor_draft'];
    const originals={get:Storage.prototype.getItem,set:Storage.prototype.setItem,remove:Storage.prototype.removeItem};
    const sentinel=key=>'retired-fixture:'+mode+':'+key;
    if(phase==='edit'&&mode==='sentinel')for(const key of keys)originals.set.call(localStorage,key,sentinel(key));
    const oldKeyCalls=[];
    for(const [method,key] of [['getItem','get'],['setItem','set'],['removeItem','remove']]){
      Storage.prototype[method]=function(...args){if(keys.includes(args[0])&&this===localStorage)oldKeyCalls.push(method+':'+args[0]);return originals[key].apply(this,args);};
    }
    const check=(v,m)=>{if(!v)throw Error(m);};
    const db=IndexedDbPackSnapshotStore.openGameLibrary('author-persistence-proof');
    const {game,configuration}=createAppRuntimeWithLibrary();let ctrl;
    const root=document.body.appendChild(document.createElement('main')),q=s=>document.querySelector(s);
    const delay=ms=>new Promise(r=>setTimeout(r,ms));
    const wait=async(fn,msg)=>{for(let i=0;i<400;i++){ctrl?.flushUIUpdates();const v=await fn();if(v)return v;await delay(15);}throw Error(msg+' '+JSON.stringify({tab:ctrl?.editor.browseInstances.active?.id,versions:[...document.querySelectorAll('[data-author-version]')].map(n=>({kind:n.getAttribute('data-author-version'),disabled:n.disabled,text:n.textContent})),status:q('[data-author-version-status]')?.textContent}));};
    const click=async s=>{const n=await wait(()=>q(s)&&!q(s).disabled&&q(s),'unavailable '+s);n.click();};
    const row=(record,table,id)=>workingDefinitionFiles(game.workingCopies.get(record),[table]).flatMap(f=>f.rows.map(r=>({...r,path:f.path}))).find(r=>!id||r.id===id);
    const disk=async(record,table,id)=>{const addr=row(record,table,id);const p=await game.previewAuthorFilePack(record);return JSON.parse(await p.files.find(f=>f.path===addr.path).bytes.text())[table].find(r=>r.id===id);};
    const open=async(record,table,id,selector)=>{await wait(()=>ctrl.editor.openAuthorDeclaration(record,table,id),'cannot open '+table);await wait(()=>q(selector),table+' not mounted');return ctrl.editor.browseInstances.active.id;};
    const activate=async(id,selector)=>{check(ctrl.editor.activateEditorBrowseInstance(id),'cannot activate '+id);await wait(()=>ctrl.editor.browseInstances.active?.id===id&&q(selector),'wrong activated instance');};
    const type=(selector,value,submit=true)=>{const field=q(selector);check(field&&!field.disabled,selector+' not editable');field.focus();field.value=String(value);field.dispatchEvent(new InputEvent('input',{bubbles:true}));if(submit)field.dispatchEvent(new Event('change',{bubbles:true}));};
    const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
    const saveEntity='[data-neo-entity-save]',name='[data-neo-entity-field="name"]';
    const send=body=>fetch('/result?profile='+mode,{method:'POST',body});
    const assertOld=()=>{check(oldKeyCalls.length===0,'current editor consumed retired keys: '+oldKeyCalls.join(','));for(const key of keys)check(originals.get.call(localStorage,key)===(mode==='sentinel'?sentinel(key):null),'fixture legacy key changed '+key);};
    const initRuntime=async()=>{
      // Match product startup's explicit file-only boundary, even in this
      // independently hosted integration surface.
      game.retireLegacyAuthoring();await game.restorePackManager(db);await game.workingCopies.restore(db);const adopted=await game.applyWorkspaceConfiguration(game.getPackConfiguration(),true);check(adopted.ok,adopted.message);
      let record;
      if(phase==='edit'){
        const base=game.getRunningPackId('base'),made=await game.createAuthorEditingPack(base,'persistence-isolation');check(made.ok,made.message);
        record=made.packRecordId;const plan=game.getPackConfiguration();
        const adopted=await game.applyWorkspaceConfiguration({enabledIds:plan.enabledIds.map(id=>id===base?record:id),order:plan.order},true);check(adopted.ok,adopted.message);
      }
      editorLayout.setNeo(true);ctrl=new UIController(game,root,undefined,configuration);
      ctrl.mount();ctrl.editor.openWorldBrowser(true);
      return record;
    };
    async function run(){
      const adoptedRecord=await initRuntime();
      if(phase==='reload'){
        const expected=JSON.parse(sessionStorage.getItem('current-author-proof'));
        const record=expected.record;await game.openAuthoringWorkingView(record);
        await open(record,'items',expected.a,name);await wait(()=>q(name)?.value===expected.aName,'cold reload failed A');
        await open(record,'items',expected.b,name);await wait(()=>q(name)?.value===expected.bName,'cold reload failed B');
        await open(record,'activeStories',expected.entry,'[data-story-working-field="openingTitle"]');
        await wait(()=>q('[data-story-working-field="openingTitle"]')?.value===expected.title,'cold reload failed Entry');
        await open(record,'inits',expected.init,'[data-ias-working-field="name"]');
        await wait(()=>q('[data-ias-working-field="name"]')?.value===expected.initName,'cold reload failed Init');
        check((await db.readAuthorPack(record)).head===expected.head,'cold reload changed last durable head');
        check(same(game.getPackConfiguration().enabledIds,expected.enabled),'cold reload adopted author pack');
        assertOld();ctrl.destroy();assertOld();game.dispose();await db.close();
        return {profile:mode,head:expected.head,oldKeyCalls,receiptA:expected.receiptA,receiptB:expected.receiptB,proof:'history, exact A/B receipts, failure/retry, external-head conflict cancel/resolve, undo, Entry Navi pending, Init IME, beforeunload guards, actual cold reload'};
      }
      const record=adoptedRecord;check(record,'missing adopted author');
      await game.openAuthoringWorkingView(record);
      const items=workingDefinitionFiles(game.workingCopies.get(record),['items']).flatMap(f=>f.rows);check(items.length>1,'fixture needs two items');
      const a=items[0].id,b=items[1].id,originalA=items[0].value.name,originalB=items[1].value.name;
      const aTab=await open(record,'items',a,name),bTab=await open(record,'items',b,name);check(aTab!==bTab,'two declarations share tab');
      const enabled=game.getPackConfiguration().enabledIds.slice(),before=JSON.stringify(game.state);
      const initial=game.workingCopies.get(record),head0=(await db.readAuthorPack(record)).head;
      await activate(aTab,name);await wait(()=>!q(name).disabled,'A not editable');
      // View-only visits, including read-only/current, cannot change the file.
      await click('[data-author-version="baseline"]');await wait(()=>q(name)?.disabled,'baseline writable');
      await click('[data-author-version="current"]');await wait(()=>!q(name)?.disabled,'current not writable');
      check(game.workingCopies.get(record)===initial&&(await db.readAuthorPack(record)).head===head0,'view selection wrote author file');
      const departure=()=>{const event=new Event('beforeunload',{cancelable:true});window.dispatchEvent(event);return event.defaultPrevented;};
      type(name,'unconfirmed local name',false);
      check(departure(),'beforeunload was not cancelled for unaccepted input');
      check(q(name).value==='unconfirmed local name'&&game.workingCopies.get(record)===initial,'cancelled departure lost or secretly wrote input');
      type(name,originalA,false);
      check(!departure(),'clean current view unnecessarily blocked unload');
      const originalCommit=db.commitAuthorAction.bind(db);let entered=false,release,attempts=0,fail=true;
      const gate=new Promise(r=>release=r);
      db.commitAuthorAction=async(...args)=>{const n=++attempts;if(n===1){entered=true;await gate;}else if(fail)throw new DOMException('isolated-native-quota','QuotaExceededError');return originalCommit(...args);};
      let firstReceipt,secondReceipt;
      const aName='Persistence proof A',bName='Persistence proof B';
      try{
        type(name,aName);await wait(()=>row(record,'items',a).value.name===aName,'A not accepted');
        const aCopy=game.workingCopies.get(record),ticketA=game.workingCopies.actionTicket(aCopy);check(ticketA,'A ticket missing');
        await click(saveEntity);await wait(()=>entered,'first native commit was not held');
        check(departure(),'beforeunload did not fence pending accepted transaction');
        await activate(bTab,name);await wait(()=>q(name)?.value===originalB,'B initial value wrong');
        type(name,bName);await wait(()=>row(record,'items',b).value.name===bName,'B not accepted');
        const bCopy=game.workingCopies.get(record),ticketB=game.workingCopies.actionTicket(bCopy);check(ticketB,'B ticket missing');
        await click(saveEntity);release();
        const resultA=await ticketA.result,resultB=await ticketB.result;
        check(resultA.status==='saved'&&resultB.status==='failed','first success/newer failure not distinguished: '+resultA.status+'/'+resultB.status);
        check(game.workingCopies.get(record)===bCopy&&row(record,'items',b).value.name===bName,'old receipt cleared newer draft');
        check((await disk(record,'items',a)).name===aName&&(await disk(record,'items',b)).name===originalB,'uncommitted B persisted or successful A lost');
        await wait(()=>q('[data-neo-entity-status]')?.textContent.includes('失败'),'newer native failure not visible');
        await activate(aTab,name);await wait(()=>q(name)?.value===aName,'A return lost settled value');
        await activate(bTab,name);await wait(()=>q(name)?.value===bName,'B failed draft missing after switch');
        fail=false;await click(saveEntity);await click(saveEntity);
        await wait(async()=>(await disk(record,'items',b)).name===bName,'retry not durable');
        check(attempts===3,'repeat retry produced another native commit: '+attempts);
        firstReceipt={status:resultA.status,revision:aCopy.revision,head:resultA.receipt.saved.head};
        secondReceipt={status:resultB.status,revision:bCopy.revision,attempts,head:(await db.readAuthorPack(record)).head};
      }finally{release();db.commitAuthorAction=originalCommit;}
      // A real file undo produces its own saved action, neither an old draft nor
      // an adoption. Re-enter the current declaration to inspect the result.
      game.workingCopies.undo(record);await wait(async()=>(await disk(record,'items',b)).name===originalB,'native undo did not persist');
      check((await disk(record,'items',a)).name===aName,'undo changed independent previous A');
      const entry=row(record,'activeStories','base:activestory:schale_welcome');check(entry,'Entry fixture absent');
      const entryTab=await open(record,'activeStories',entry.id,'[data-story-working-field="openingTitle"]');
      await click('[data-column-action="story-editor-entry-tab:organize"]');
      const entrySelector='[data-nv-key="availableInits"]';
      const addedInit=[...game.registry.inits.keys()].find(id=>!entry.value.availableInits.includes(id));check(addedInit,'no new Init fixture');
      await wait(()=>ctrl.editor.authoringProjectIndex()?.resolveReference(record,['inits'],addedInit).kind==='unique','exact candidate index not ready');
      await wait(()=>!game.workingCopies.hasUnsavedWork,'undo not fully committed');
      const beforeCandidate=game.workingCopies.get(record);
      await click(entrySelector+' [data-nv-pick]');
      await wait(()=>q('.nv-picker'),'actual Story chooser did not open');
      check(!departure(),'opening a pure browse chooser dirtied the document');
      await click('.nv-picker [data-row][data-nv-value="'+addedInit+'"]');
      check(q('.nv-picker [data-row][data-nv-value="'+addedInit+'"]').getAttribute('aria-pressed')==='true','Init candidate was not selected');
      check(departure(),'beforeunload did not protect unconfirmed chooser selection');
      check(!ctrl.editor.activateEditorBrowseInstance(aTab)&&ctrl.editor.browseInstances.active.id===entryTab,'unconfirmed chooser allowed another document to replace its source');
      check(game.workingCopies.get(record)===beforeCandidate,'unconfirmed chooser wrote the file');
      await click('.nv-picker [data-nv-cancel]');await wait(()=>!q('.nv-picker'),'chooser cancel did not close');
      check(!departure()&&game.workingCopies.get(record)===beforeCandidate,'cancelled chooser retained a false hold or wrote data');
      await click('[data-column-action="story-editor-entry-tab:basic"]');
      const title='Persistence Entry proof';type('[data-story-working-field="openingTitle"]',title);
      await wait(async()=>(await disk(record,'activeStories',entry.id)).openingTitle===title,'Entry autosave not durable');
      const init=row(record,'inits','base:init:schale_office'),initSelector='[data-ias-working-field="name"]';
      const initTab=await open(record,'inits',init.id,initSelector),initName='Persistence Init proof 组字';
      const beforeIME=game.workingCopies.get(record),field=q(initSelector);field.focus();field.dispatchEvent(new CompositionEvent('compositionstart',{bubbles:true}));
      field.value=initName;field.dispatchEvent(new InputEvent('input',{bubbles:true,isComposing:true}));
      check(game.workingCopies.get(record)===beforeIME&&row(record,'inits',init.id).value.name===init.value.name,'IME half-input wrote source');
      check(!ctrl.editor.activateEditorBrowseInstance(entryTab)&&ctrl.editor.browseInstances.active.id===initTab,'IME allowed tab departure');
      check(departure()&&q(initSelector).value===initName,'IME unload guard lost input');
      const baseline=q('[data-author-version="baseline"]');baseline.click();
      check(ctrl.editor.workbench.authorFileView().declaration?.mode!=='baseline','IME allowed historical replacement');
      field.dispatchEvent(new CompositionEvent('compositionend',{bubbles:true,data:initName}));
      await wait(async()=>(await disk(record,'inits',init.id)).name===initName,'completed IME did not persist World field');
      await wait(()=>!game.workingCopies.hasUnsavedWork,'clean reload still has a pending action');
      check(!departure(),'fully saved author view still blocked unload');
      // Simulate an independent writer advancing the real stored head, while
      // this browser still holds its previously accepted author view.
      await activate(aTab,name);await wait(()=>q(name)?.value===aName,'A not current for conflict test');
      const externalRoot=await db.readAuthorPack(record),aPath=row(record,'items',a).path;
      const externalFile=(await game.previewAuthorFilePack(record)).files.find(f=>f.path===aPath);
      const externalDocument=JSON.parse(await externalFile.bytes.text()),externalName='Independent writer value';
      externalDocument.items.find(r=>r.id===a).name=externalName;
      await db.commitAuthorFiles(record,{expected:externalRoot,files:[{path:aPath,expectedFileRevision:externalFile.fileRevision,file:{path:aPath,kind:'json',bytes:new Blob([JSON.stringify(externalDocument)])}}]});
      const localConflict='Local candidate during external update';type(name,localConflict);
      await wait(()=>row(record,'items',a).value.name===localConflict,'local conflict input not accepted');
      const conflictCopy=game.workingCopies.get(record),conflictTicket=game.workingCopies.actionTicket(conflictCopy);check(conflictTicket,'conflict ticket missing');
      await click(saveEntity);check((await conflictTicket.result).status==='conflict','external head move was not a conflict');
      await wait(()=>q('[data-neo-author-conflict]'),'current NEO page has no conflict review');
      check((await disk(record,'items',a)).name===externalName,'unreviewed local input overwrote external file');
      q('[data-neo-author-conflict]').open=true;await click('[data-author-reload]');
      await wait(()=>q('[data-author-conflict-choice="saved"]')&&!q('[data-author-conflict-choice="saved"]').hidden,'explicit conflict decisions missing');
      await click('[data-author-conflict-cancel]');
      check(row(record,'items',a).value.name===localConflict&&(await disk(record,'items',a)).name===externalName,'cancelling conflict review discarded local or external file');
      await click('[data-author-reload]');await wait(()=>q('[data-author-conflict-choice="saved"]')&&!q('[data-author-conflict-choice="saved"]').hidden,'review did not reopen');
      await click('[data-author-conflict-choice="saved"]');
      await wait(()=>q(name)?.value===externalName&&!game.workingCopies.hasUnsavedWork,'explicit saved-version resolution did not recover same instance');
      check(ctrl.editor.browseInstances.active.id===aTab&&(await disk(record,'items',a)).name===externalName,'conflict resolution changed instance or durable winner');
      check(!departure(),'resolved conflict left an unsaved warning');
      check(same(game.getPackConfiguration().enabledIds,enabled)&&JSON.stringify(game.state)===before,'current authors changed adopted game');
      assertOld();
      const head=(await db.readAuthorPack(record)).head;
      sessionStorage.setItem('current-author-proof',JSON.stringify({record,a,b,aName:externalName,bName:originalB,entry:entry.id,title,init:init.id,initName,head,enabled,receiptA:firstReceipt,receiptB:secondReceipt}));
      // Trigger real pagehide + browser navigation, rather than manually
      // manipulating runtime objects to imitate a cold boot.
      location.href='/?profile='+mode+'&phase=reload';
      return undefined;
    }
    (async()=>{try{const evidence=await run();if(evidence)await send('passed '+JSON.stringify(evidence));}catch(error){await send(String(error.stack??error));}})();
  `},bundle:true,write:false,format:'esm',define:{'import.meta.env.DEV':'false'},loader:{'.svg':'text','.css':'empty'}});
  const handlers=new Map<string,(result:string)=>void>();
  const server=createServer(async(req,res)=>{const url=new URL(req.url??'/', 'http://127.0.0.1');
    if(url.pathname==='/result'){let body='';for await(const bytes of req)body+=String(bytes);res.end();handlers.get(url.searchParams.get('profile')??'')?.(body);}
    else if(url.pathname==='/test.js'){res.setHeader('Content-Type','text/javascript');res.end(bundle.outputFiles[0].text);}
    else res.end('<script type="module" src="/test.js"></script>');
  });
  await new Promise<void>(done=>server.listen(0,'127.0.0.1',done));
  const address=server.address();if(!address||typeof address==='string')throw Error('No test server');
  try{
    for(const mode of ['empty','sentinel']){
      const profile=await mkdtemp(resolve('.test-artifacts','persistence-isolation-'+mode+'-'));
      let finish!:(value:string)=>void;const result=new Promise<string>(done=>finish=done);handlers.set(mode,finish);
      const child=spawn(chrome!,['--headless','--disable-gpu','--disable-component-update','--no-first-run','--no-default-browser-check',`--user-data-dir=${profile}`,`http://127.0.0.1:${address.port}/?profile=${mode}`],{stdio:['ignore','pipe','pipe']});
      let stderr='';child.stderr?.on('data',data=>stderr=(stderr+String(data)).slice(-6000));child.stdout?.resume();
      child.on('error',error=>finish('Chromium launch failed '+String(error)));child.on('exit',(code,signal)=>finish('Chromium exited '+code+' '+signal+' '+stderr));
      const timeout=setTimeout(()=>finish('Chromium did not report '+mode+' '+stderr),60000);
      try{const evidence=await result;console.info(evidence);expect(evidence).toMatch(/^passed /);const proof=JSON.parse(evidence.slice(7));expect(proof.profile).toBe(mode);expect(proof.oldKeyCalls).toEqual([]);expect(proof.receiptA.status).toBe('saved');expect(proof.receiptB.status).toBe('failed');}
      finally{clearTimeout(timeout);handlers.delete(mode);if(child.exitCode===null&&child.pid!==undefined){const exited=once(child,'exit');child.kill();await Promise.race([exited,sleep(2500)]);}await rm(profile,{recursive:true,force:true,maxRetries:10,retryDelay:250});}
    }
  }finally{server.closeAllConnections();server.close();}
},130000);
