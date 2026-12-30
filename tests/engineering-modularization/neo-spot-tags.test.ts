import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { setTimeout as sleep } from 'node:timers/promises';
import { createServer } from 'node:http';
import { mkdtemp, rm } from 'node:fs/promises';
import { resolve } from 'node:path';
import { build } from 'esbuild';
import { expect, it } from 'vitest';

const chrome=process.env.ARONA_TEST_CHROME;
it.skipIf(!chrome||chrome==='manual')('NEO Spot retains incomplete tag input and repairs it in the same author file',async()=>{
  const bundle=await build({stdin:{resolveDir:process.cwd(),contents:`
    import { IndexedDbPackSnapshotStore } from './src/data-services/datapack/pack-storage';
    import { createAppRuntimeWithLibrary } from './src/app/runtime-bootstrap';
    import { UIController } from './src/ui/controller/controller';
    import { editorLayout } from './src/ui/workspace/editor-workspace';
    import { workingDefinitionFiles } from './src/data-services/datapack/working-definitions';
    const db=IndexedDbPackSnapshotStore.openGameLibrary('spot-tag-proof');
    const {game,configuration}=createAppRuntimeWithLibrary();let ctrl;
    const root=document.body.appendChild(document.createElement('main')),q=s=>document.querySelector(s);
    const pause=ms=>new Promise(r=>setTimeout(r,ms)),check=(v,m)=>{if(!v)throw Error(m);};
    const wait=async(fn,m)=>{for(let i=0;i<400;i++){ctrl?.flushUIUpdates();if(await fn())return;await pause(15);}throw Error(m+' '+JSON.stringify({fields:game.workingCopies.get(record)?.fieldInputs,local:q('[data-world-local-status]')?.textContent,status:q('[data-ias-save-status]')?.textContent,values:fields().map(n=>n.value)}));};
    const tags='[data-runtime-collection="tag-list"]',add=tags+' [data-runtime-collection-add]',level='[data-ias-working-field="maxLevel"]';
    const fields=()=>[...document.querySelectorAll(tags+' [data-runtime-collection-input]')];
    let record,id;
    const row=()=>workingDefinitionFiles(game.workingCopies.get(record),['spots']).flatMap(f=>f.rows.map(r=>({...r,path:f.path}))).find(r=>r.id===id);
    const type=(n,value)=>{check(n&&!n.disabled,'no live field');n.focus();n.value=value;n.dispatchEvent(new InputEvent('input',{bubbles:true}));};
    try{
      game.retireLegacyAuthoring();await game.restorePackManager(db);await game.workingCopies.restore(db);game.applyEnabledPacks();
      editorLayout.setNeo(true);ctrl=new UIController(game,root,undefined,configuration);ctrl.mount();ctrl.editor.openWorldBrowser(true);
      const made=await game.createAuthorEditingPack(game.getRunningPackId('base'),'spot-tag-proof');check(made.ok,made.message);record=made.packRecordId;
      const plan=game.getPackConfiguration(),base=game.getRunningPackId('base');const adoption=await game.applyWorkspaceConfiguration({enabledIds:plan.enabledIds.map(id=>id===base?record:id),order:plan.order},true);check(adoption.ok,adoption.message);
      await game.openAuthoringWorkingView(record);
      id=workingDefinitionFiles(game.workingCopies.get(record),['spots']).flatMap(f=>f.rows).find(r=>r.value.tags?.length&&r.value.maxLevel!==undefined).id;
      await wait(()=>ctrl.editor.openAuthorDeclaration(record,'spots',id),'Spot unavailable');await wait(()=>q(add),'Spot fields missing');
      const before=JSON.stringify(row().value.tags),runtime=JSON.stringify(game.state);
      const adopted=JSON.stringify(game.registry.spots.get(id));
      const disk=async()=>{const pack=await game.previewAuthorFilePack(record),f=pack.files.find(f=>f.path===row().path);return JSON.parse(await f.bytes.text()).spots.find(r=>r.id===id);};
      const baseline=fields().length;
      q('[data-column-action="world-editor-page:purchase"]').click();await wait(()=>q(level),'purchase fields missing');
      type(q(level),'-');await wait(()=>game.workingCopies.get(record).fieldInputs?.some(f=>f.id===id&&f.field==='maxLevel'),'invalid scalar not held');
      type(q(level),'99');await wait(()=>row().value.maxLevel===99&&!game.workingCopies.get(record).fieldInputs?.some(f=>f.id===id&&f.field==='maxLevel'),'scalar not repaired');
      await wait(()=>!game.workingCopies.hasUnsavedWork,'scalar save incomplete');
      q('[data-column-action="world-editor-page:basic"]').click();await wait(()=>q(add),'repaired Spot basic page did not return');
      const head=(await db.readAuthorPack(record)).head;
      q(add).click();const afterAdd=game.workingCopies.get(record);await wait(()=>fields().length===baseline+1&&game.workingCopies.get(record).fieldInputs?.some(f=>f.id===id&&f.field==='tags'),'tag add not retained');
      check(JSON.stringify(row().value.tags)===before,'empty tag changed accepted value');
      type(fields().at(-1),'editor/');const afterInput=game.workingCopies.get(record);await wait(()=>fields().at(-1)?.value==='editor/'&&JSON.parse(game.workingCopies.get(record).fieldInputs?.find(f=>f.id===id&&f.field==='tags')?.raw??'[]').includes('editor/'),'invalid tag raw not preserved');
      check(JSON.stringify(row().value.tags)===before&&JSON.stringify((await disk()).tags)===before,'invalid tag changed accepted or durable value');
      type(fields().at(-1),'editor/workbench');await wait(()=>row().value.tags?.some(t=>JSON.stringify(t)==='["editor","workbench"]'),'valid tag was not accepted');
      await wait(async()=>JSON.stringify((await disk()).tags)===JSON.stringify(row().value.tags)&&!game.workingCopies.hasUnsavedWork,'valid tag not durable');
      check((await db.readAuthorPack(record)).head===head+1,'valid tag did not write exactly once '+JSON.stringify({head,actual:(await db.readAuthorPack(record)).head,afterAdd:afterAdd.fieldInputs,afterInput:afterInput.fieldInputs}));
      check(JSON.stringify(game.state)===runtime&&JSON.stringify(game.registry.spots.get(id))===adopted,'author wrote adopted state');
      ctrl.destroy();game.dispose();await db.close();await fetch('/result',{method:'POST',body:'passed '+JSON.stringify({id,head,after:head+1,baseline})});
    }catch(e){await fetch('/result',{method:'POST',body:String(e.stack??e)});}
  `},bundle:true,write:false,format:'esm',define:{'import.meta.env.DEV':'false'},loader:{'.svg':'text','.css':'empty'}});
  let finish!:(value:string)=>void;const result=new Promise<string>(done=>finish=done);
  const server=createServer(async(req,res)=>{if(req.url==='/result'){let body='';for await(const bytes of req)body+=String(bytes);res.end();finish(body);}else if(req.url==='/test.js'){res.setHeader('Content-Type','text/javascript');res.end(bundle.outputFiles[0].text);}else res.end('<script type="module" src="/test.js"></script>');});
  await new Promise<void>(done=>server.listen(0,'127.0.0.1',done));const addr=server.address();if(!addr||typeof addr==='string')throw Error('no test server');
  const profile=await mkdtemp(resolve('.test-artifacts','neo-spot-tags-'));
  const child=spawn(chrome!,['--headless','--disable-gpu','--disable-component-update','--no-first-run','--no-default-browser-check',`--user-data-dir=${profile}`,`http://127.0.0.1:${addr.port}/`],{stdio:['ignore','pipe','pipe']});
  let stderr='';child.stderr?.on('data',data=>stderr=(stderr+String(data)).slice(-6000));child.stdout?.resume();
  child.on('error',error=>finish('Chromium launch failed: '+String(error)));child.on('exit',(code,signal)=>finish('Chromium exited '+code+' '+signal+' '+stderr));
  const timeout=setTimeout(()=>finish('Chromium result timed out: '+stderr),45000);
  try{const evidence=await result;console.info(evidence);expect(evidence).toMatch(/^passed /);}
  finally{clearTimeout(timeout);if(child.exitCode===null&&child.pid!==undefined){const exited=once(child,'exit');child.kill();await Promise.race([exited,sleep(2500)]);}await rm(profile,{recursive:true,force:true,maxRetries:10,retryDelay:250});server.closeAllConnections();server.close();}
},60000);
