import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { setTimeout as sleep } from 'node:timers/promises';
import { createServer } from 'node:http';
import { mkdtemp, rm } from 'node:fs/promises';
import { resolve } from 'node:path';
import { build } from 'esbuild';
import { expect, it } from 'vitest';

const chrome = process.env.ARONA_TEST_CHROME;
it.skipIf(!chrome || chrome==='manual')('rejects unadopted records, edits NEO Markdown and returns from actual Story preview',async()=>{
  const bundle=await build({stdin:{resolveDir:process.cwd(),contents:`
    import { IndexedDbPackSnapshotStore } from './src/data-services/datapack/pack-storage';
    import { preparePackImport } from './src/data-services/datapack/pack-authoring-source';
    import { writeZipArchive } from './src/data-services/archive/archive-writer';
    import { createAppRuntimeWithLibrary } from './src/app/runtime-bootstrap';
    import { UIController } from './src/ui/controller/controller';
    import { editorLayout } from './src/ui/workspace/editor-workspace';
    import { openPackWorkingFiles } from './src/ui/workspace/pack-working-files';
    import { readWorkingProject } from './src/data-services/datapack/working-copy';
    const check=(value,message)=>{if(!value)throw Error(message);};
    const db=IndexedDbPackSnapshotStore.openGameLibrary('neo-md-preview');
    const {game,configuration}=createAppRuntimeWithLibrary();
    const root=document.body.appendChild(document.createElement('main'));
    let ctrl;
    const q=selector=>document.querySelector(selector);
    const wait=async(fn,msg)=>{for(let i=0;i<275;i++){ctrl?.flushUIUpdates();if(await fn())return;await new Promise(resolve=>setTimeout(resolve,15));}throw Error(msg);};
    const click=async selector=>{await wait(()=>q(selector)&&!q(selector).disabled,'unavailable '+selector);q(selector).click();};
    const path='notes/proof.md', original='# Original', changed='# Changed', pending='# Pending';
    const md=()=>q('[data-author-markdown]');
    const type=text=>{md().value=text;md().dispatchEvent(new Event('input',{bubbles:true}));};
    const inspect=async record=>(await game.previewAuthorFilePack(record)).files.find(file=>file.path===path)?.bytes.text();
    let report=[];
    const rejectUnadopted=async record=>{
      const before=JSON.stringify(game.getPackConfiguration().enabledIds);
      let refused=false;try{await game.openAuthoringWorkingView(record);}catch(e){refused=String(e).includes('未正式采用');}
      check(refused&&!game.workingCopies.get(record)&&JSON.stringify(game.getPackConfiguration().enabledIds)===before,'unadopted record opened or changed adoption');
    };
    const adopt=async ids=>{
      const config=game.getPackConfiguration();
      const result=await game.applyWorkspaceConfiguration({enabledIds:ids,order:config.order},true);
      check(result.ok,result.message);
    };
    (async()=>{
      try{
        await game.restorePackManager(db);await game.workingCopies.restore(db);game.applyEnabledPacks();game.retireLegacyAuthoring();
        const initial=game.getPackConfiguration();
        const zip=await writeZipArchive({entries:[{path:'datapack.json',content:JSON.stringify({formatVersion:2,modName:'notes',name:'Notes',version:'1',definitions:[]})},{path,content:original}]});
        const source=await game.registerZipSource(await preparePackImport(new Blob([zip])));
        const fork=await game.createAuthorEditingPack(source,'neo-md');check(fork.ok,fork.message);
        const record=fork.packRecordId;await rejectUnadopted(record);
        await adopt([...initial.enabledIds,record]);check(game.getRunningPackId('notes')===record,'incorrect Notes adoption');
        await game.openAuthoringWorkingView(record);
        const originalConfig=JSON.stringify(game.getPackConfiguration().enabledIds),player=JSON.stringify(game.state);
        ctrl=new UIController(game,root,undefined,configuration);ctrl.editor.openWorldBrowser(true);
        const previous=ctrl.editor.browseInstances.active.id;
        openPackWorkingFiles(ctrl.editor.createAuthorFileActions(),game,record);
        await wait(()=>q('[data-working-file]'),'no actual author file picker');
        q('[data-working-file]').value=path;q('[data-working-file]').dispatchEvent(new Event('change',{bubbles:true}));
        await click('[data-workbench-open-markdown]');
        await wait(()=>md()?.value===original&&!md().readOnly,'Markdown not editable in NEO');
        const mdInstance=ctrl.editor.browseInstances.active.id;
        check(mdInstance!==previous,'did not get independent instance');
        md().dispatchEvent(new CompositionEvent('compositionstart',{bubbles:true}));
        type(changed);await click('[data-markdown-save]');
        await wait(()=>q('[data-markdown-status]')?.textContent.includes('输入法'),'composing save was not rejected');
        check(await inspect(record)===original&&md().value===changed,'IME composition changed durable bytes or lost input');
        md().dispatchEvent(new CompositionEvent('compositionend',{bubbles:true}));
        await click('[data-markdown-save]');
        await wait(async()=>await inspect(record)===changed,'Markdown save not durable');
        type(pending);await click('[data-author-version="baseline"]');
        await wait(()=>md()?.readOnly&&md().value===original,'historical original not read-only');
        check(q('[data-author-version="use"]')?.disabled,'pending input did not fence history replacement');
        await click('[data-author-version="current"]');
        await wait(()=>md()?.value===pending&&!md().readOnly,'pending source input lost');
        const writes=game.workingCopies,saveAction=writes.saveAction.bind(writes);
        writes.saveAction=async()=>{throw Error('fixture storage offline');};
        try{await click('[data-markdown-save]');await wait(()=>q('[data-markdown-status]')?.textContent.includes('fixture storage offline'),'save failure not surfaced');
          check(md().value===pending&&await inspect(record)===changed,'failure lost input or changed durable bytes');
        }finally{writes.saveAction=saveAction;}
        check(ctrl.editor.activateEditorBrowseInstance(previous),'cannot return to original instance');
        check(ctrl.editor.browseInstances.active.id===previous,'returned wrong instance');
        check(ctrl.editor.activateEditorBrowseInstance(mdInstance),'cannot reopen markdown tab');
        await wait(()=>md()?.value===pending,'retry input lost when switching');
        check(JSON.stringify(game.getPackConfiguration().enabledIds)===originalConfig&&JSON.stringify(game.state)===player,'authoring changed player adoption or state');
        report.push('Markdown: real picker, unadopted refusal, IME protection, NEO edit/save, historical original protected, simulated failure, switch and return');
      }catch(e){report.push(String(e.stack??e));}
      try{
        const base=game.getRunningPackId('base');const fork=await game.createAuthorEditingPack(base,'neo-story-preview');check(fork.ok,fork.message);
        const record=fork.packRecordId;await rejectUnadopted(record);
        await adopt(game.getPackConfiguration().enabledIds.map(id=>id===base?record:id));
        check(game.getRunningPackId('base')===record,'incorrect Base adoption');
        const copy=await game.openAuthoringWorkingView(record),project=await readWorkingProject(copy);
        const row=project.definitions.find(row=>row.table==='stories');check(row,'missing story');
        await wait(()=>ctrl.editor.openAuthorDeclaration(record,'stories',row.key),'cannot open Story');
        await wait(()=>ctrl.editor.storyEditor.documentSession.readWorkingTarget()?.id===row.key,'Story not ready');
        const adoptedPlayer=JSON.stringify(game.state);const direct=await game.createWorkingStoryAuthoringPreview(game.workingCopies.get(record),{storyId:row.key});
        check(direct.ok,'Detached preview preparation failed: '+direct.message);if(direct.ok)direct.preview.close();
        report.push('Story: exact adopted Base working-copy trial prepared after refusal');
        check(game.getRunningPackId('base')===record&&JSON.stringify(game.state)===adoptedPlayer,'Story trial changed adoption or player state');
        const dependency='preview-dep';
        const depZip=await writeZipArchive({entries:[{path:'datapack.json',content:JSON.stringify({formatVersion:2,modName:dependency,name:'Trial dependency',version:'1',definitions:[]})}]});
        const depId=await game.registerZipSource(await preparePackImport(new Blob([depZip])));
        check(!game.getRunningPackId(dependency),'dependency was unexpectedly adopted');
        const custom='preview-proof:story:one',storyPath='stories/one.json';
        const customZip=await writeZipArchive({entries:[{path:'datapack.json',content:JSON.stringify({formatVersion:2,modName:'preview-proof',name:'Proof',version:'1',dependencies:[dependency],definitions:[storyPath]})},
          {path:storyPath,content:JSON.stringify({stories:[{id:custom,name:'Proof scene',startContext:{type:'area',areaId:'base:area:schale_main'},nodes:[{id:'line',type:'talklet',content:{kind:'narration',text:'Proof'} }]}]})}]});
        const customSource=await game.registerZipSource(await preparePackImport(new Blob([customZip])));
        const customFork=await game.createAuthorEditingPack(customSource,'v1');check(customFork.ok,customFork.message);
        const customId=customFork.packRecordId;await rejectUnadopted(customId);
        await adopt([...game.getPackConfiguration().enabledIds,depId,customId]);
        check(game.getRunningPackId(dependency)===depId&&game.getRunningPackId('preview-proof')===customId,'incorrect root or ordinary dependency adoption');
        const customCopy=await game.openAuthoringWorkingView(customId);
        const beforeTrial=JSON.stringify(game.state),beforeConfig=JSON.stringify(game.getPackConfiguration().enabledIds);
        const preview=await game.createWorkingStoryAuthoringPreview(customCopy,{storyId:custom});
        check(preview.ok,preview.message);if(preview.ok)preview.preview.close();
        check(game.getRunningPackId(dependency)===depId&&game.getRunningPackId('preview-proof')===customId&&game.getRunningPackId('base')===record&&JSON.stringify(game.state)===beforeTrial&&JSON.stringify(game.getPackConfiguration().enabledIds)===beforeConfig,'trial changed adopted dependency, root or live state');
        report.push('Story dependency: actual adopted ordinary dependency and root preserved');
        await wait(()=>ctrl.editor.openAuthorDeclaration(customId,'stories',custom),'cannot open adopted dependent Story');
        await wait(()=>ctrl.editor.storyEditor.documentSession.readWorkingTarget()?.id===custom,'dependent Story not ready');
        // Source preparation publishes author trial history asynchronously;
        // settle that refresh before exercising a new UI launch.
        await new Promise(resolve=>setTimeout(resolve,250));ctrl.flushUIUpdates();
        const instance=ctrl.editor.browseInstances.active.id,state=JSON.stringify(game.state);
        const session=ctrl.editor.storyEditor.previewSession,host=session.host,prepare=host.prepareWorking;
        let trialDiagnostics='no launch';
        host.prepareWorking=(...args)=>{const lease=prepare(...args);const docs=ctrl.editor.storyEditor.documentSession;
          trialDiagnostics=lease?'prepared':'no lease '+JSON.stringify({writable:docs.authorViewWritable,guard:docs.authorViewGuard()(),fileView:docs.authorFileView?.generation,history:docs.authorFileView?.historical?.mode,target:docs.state?.target,readOnly:docs.state?.readOnlyReason,view:ctrl.editor.workbench.authorFileView()?.canWrite()});if(!lease)return lease;
          return {...lease,start:async current=>{const result=await lease.start(current);trialDiagnostics='result '+String(result.ok)+' current '+String(lease.sameView())+' '+String(result.message??'');return result;}};};
        await click('[data-authoring-action="preview"]');
        try{await wait(()=>ctrl.editor.storyEditor.state.preview||q('[data-authoring-action="close-preview"]')||q('[data-editor-key="ribbon:close-preview"]')||ctrl.editor.storyEditor.state.error,'Story preview did not open');}
        catch(e){throw Error(e.message+': '+trialDiagnostics);}
        finally{host.prepareWorking=prepare;}
        check(!ctrl.editor.storyEditor.state.error,'Story preview rejected: '+ctrl.editor.storyEditor.state.error);
        check(q('[data-authoring-action="close-preview"]')||q('[data-editor-key="ribbon:close-preview"]'),'Preview state active but return control absent: '+[...root.querySelectorAll('[data-authoring-action]')].map(x=>x.dataset.authoringAction).join(','));
        const exit=q('[data-authoring-action="close-preview"]')?'[data-authoring-action="close-preview"]':'[data-editor-key="ribbon:close-preview"]';
        await click(exit);await wait(()=>!q(exit)&&ctrl.editor.browseInstances.active.id===instance,'Story preview did not return to original instance');
        check(JSON.stringify(game.state)===state,'Story preview touched live state');
        report.push('Story: NEO author entry, isolated preview and return to exact browse instance');
      }catch(e){report.push(String(e.stack??e));}
      finally{ctrl?.destroy();game.dispose();await db.close();await fetch('/result',{method:'POST',body:report.join(String.fromCharCode(10))});}
    })();
  `},bundle:true,write:false,format:'esm',define:{'import.meta.env.DEV':'false'},loader:{'.svg':'text','.css':'empty'}});
  let finish!:(value:string)=>void;const result=new Promise<string>(resolve=>finish=resolve);
  const server=createServer(async(req,res)=>{if(req.url==='/result'){let body='';for await(const bytes of req)body+=String(bytes);res.end();finish(body);}
    else if(req.url==='/test.js'){res.setHeader('Content-Type','text/javascript');res.end(bundle.outputFiles[0].text);}
    else {res.setHeader('Content-Type','text/html');res.end('<script type="module" src="/test.js"></script>');}});
  const profile=await mkdtemp(resolve('.test-artifacts','neo-markdown-preview-'));
  await new Promise<void>(done=>server.listen(0,'127.0.0.1',done));
  const address=server.address();if(!address||typeof address==='string')throw Error('Missing test server');
  const child=spawn(chrome!,['--headless','--disable-gpu','--disable-component-update','--no-first-run','--no-default-browser-check',`--user-data-dir=${profile}`,`http://127.0.0.1:${address.port}/`],{stdio:'ignore'});
  child.on('error',error=>finish(String(error)));const timeout=setTimeout(()=>finish('Chromium did not report'),45000);
  try{const evidence=await result;console.info(evidence);expect(evidence).toContain('Markdown: real picker');expect(evidence).toContain('Story: NEO author entry');expect(evidence).toContain('Story dependency: actual adopted');}
  finally{clearTimeout(timeout);server.closeAllConnections();server.close();if(child.exitCode===null&&child.pid!==undefined){const exited=once(child,'exit');child.kill();await Promise.race([exited,sleep(2500)]);}await rm(profile,{recursive:true,force:true,maxRetries:10,retryDelay:250});}
},60000);
