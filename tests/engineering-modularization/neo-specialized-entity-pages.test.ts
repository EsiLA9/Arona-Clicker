import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { setTimeout as sleep } from 'node:timers/promises';
import { createServer } from 'node:http';
import { mkdtemp, rm } from 'node:fs/promises';
import { resolve } from 'node:path';
import { build } from 'esbuild';
import { expect,it } from 'vitest';

const chrome=process.env.ARONA_TEST_CHROME;
it.skipIf(!chrome||chrome==='manual')('edits an exact Gacha pool and Gameplay B entrance in NEO without adopting either draft',async()=>{
  const bundle=await build({stdin:{resolveDir:process.cwd(),contents:`
    import { IndexedDbPackSnapshotStore } from './src/data-services/datapack/pack-storage';
    import { createAppRuntimeWithLibrary } from './src/app/runtime-bootstrap';
    import { UIController } from './src/ui/controller/controller';
    import { editorLayout } from './src/ui/workspace/editor-workspace';
    import { workingDefinitionFiles } from './src/data-services/datapack/working-definitions';
    import { changeWorkingMember } from './src/data-services/datapack/working-members';
    const db=IndexedDbPackSnapshotStore.openGameLibrary('neo-specialized-proof');
    const {game,configuration,library}=createAppRuntimeWithLibrary();
    let ctrl;const root=document.body.appendChild(document.createElement('main')),q=s=>root.querySelector(s);
    const check=(v,m)=>{if(!v)throw Error(m);},same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
    const wait=async(fn,m)=>{for(let i=0;i<250;i++){ctrl?.flushUIUpdates();const v=await fn();if(v)return v;await new Promise(r=>setTimeout(r,15));}throw Error(m);};
    const click=async s=>{const n=await wait(()=>q(s)&&!q(s).disabled&&q(s),'unavailable '+s);n.click();};
    const change=async(s,value)=>{const n=await wait(()=>q(s)&&!q(s).disabled&&ctrl.editor.createEntityWorkbenchActions().canWriteDocument(ctrl.editor.browseInstances.active.state)&&q(s),'unavailable '+s);n.value=String(value);n.dispatchEvent(new Event('change',{bubbles:true}));};
    const tab=async label=>{const n=await wait(()=>[...root.querySelectorAll('button[role=tab]')].find(b=>b.textContent.includes(label)),'missing tab '+label);n.click();};
    const fork=async(mod,version='special-proof',exact)=>{const source=exact??library.listPacks().find(p=>p.manifest.modName===mod)?.id;check(source,'missing source '+mod);const result=await game.createAuthorEditingPack(source,version);check(result.ok,result.message);await game.openAuthoringWorkingView(result.packRecordId);return result.packRecordId;};
    const row=(record,table,id)=>workingDefinitionFiles(game.workingCopies.get(record),[table]).flatMap(f=>f.rows.map(r=>({...r,path:f.path}))).find(r=>!id||r.id===id);
    const read=async(record,path,table,id)=>{const snapshot=await game.previewAuthorFilePack(record),file=snapshot.files.find(f=>f.path===path);return JSON.parse(await file.bytes.text())[table].find(x=>x.id===id);};
    let report=[];
    (async()=>{try{
      await game.restorePackManager(db);await game.workingCopies.restore(db);game.applyEnabledPacks();game.retireLegacyAuthoring();
      const originalBase=game.getRunningPackId('base'),adopted=await fork('base','adopted-proof',originalBase),config=game.getPackConfiguration();
      const adoptedResult=await game.applyWorkspaceConfiguration({enabledIds:config.enabledIds.map(id=>id===originalBase?adopted:id),order:config.order},true);check(adoptedResult.ok,adoptedResult.message);
      const selection=game.getPackConfiguration().enabledIds.slice();check(game.getRunningPackId('base')===adopted,'fixture adopted root mismatch');
      const base=await fork('base','special-proof',originalBase),pool=row(base,'gachaPools','base:gachapool:swimsuit-up'),before=structuredClone(pool.value);
      editorLayout.setNeo(true);ctrl=new UIController(game,root,undefined,configuration);ctrl.editor.openWorldBrowser(true);
      await wait(()=>ctrl.editor.openAuthorDeclaration(base,'gachaPools',pool.id),'cannot open gacha pool');
      await wait(()=>ctrl.editor.authoringProjectIndex()?.resolveReference(base,['characterVariants'],before.members[0]).kind==='unique','pool member references not ready');
      const value=()=>row(base,'gachaPools',pool.id).value;
      await change('[data-special-text="costPerPull"]',0);await wait(()=>value().costPerPull===0,'cost zero not accepted');
      const accepted=game.workingCopies.get(base);await change('[data-special-text="costPerPull"]',-1);
      check(game.workingCopies.get(base)===accepted,'negative cost changed author copy');
      let rejected=false;try{changeWorkingMember(game.workingCopies,accepted,{table:'gachaPools',id:pool.id,path:pool.path},{kind:'set',field:'currency',value:'missing:resource:unknown'},{resourceIds:new Set([before.currency])});}catch{rejected=true;}
      check(rejected&&game.workingCopies.get(base)===accepted,'unresolved currency was accepted');
      await tab('权重与成员');await change('[data-special-rate="weight"][data-index="0"]',78);
      const afterRate=q('[data-neo-specialized-status]')?.textContent;
      try{await wait(()=>value().rates[0].weight===78,'rate update did not reach working copy');}catch(e){throw Error(e.message+': '+afterRate+' / '+q('[data-neo-specialized-status]')?.textContent+' / '+JSON.stringify(value()));}
      await click('[data-special-clear="featured"]');check(value().featured?.length===before.featured.length,'pity feature references invalidated');
      await change('[data-special-pity-keep]',true);await wait(()=>value().pity.keepOnHit===true,'pity switch failed');
      await click('[data-special-save]');await wait(async()=>((await read(base,pool.path,'gachaPools',pool.id)).pity.keepOnHit===true),'pool save did not reach author file');
      check(game.registry.gachaPools.get(pool.id).costPerPull===before.costPerPull,'running pool changed');
      const selected=ctrl.editor.browseInstances.active.id;
      report.push('Gacha: exact scope, cost zero/negative rejection, unresolved currency, rate edit, featured/pity guard, save');
      const mapRecord=await fork('gameplay-b'),map=row(mapRecord,'maps'),mapBefore=structuredClone(map.value);
      await wait(()=>ctrl.editor.openAuthorDeclaration(mapRecord,'maps',map.id),'cannot open Gameplay B map');
      await change('[data-special-text="entryDescription"]','Proof entrance');
      const mapValue=()=>row(mapRecord,'maps',map.id).value;
      await wait(()=>mapValue().entryInfo?.description==='Proof entrance','map entrance unchanged');
      const preVersion=game.workingCopies.get(mapRecord);await change('[data-special-text="resumeVersion"]',0);
      check(game.workingCopies.get(mapRecord)===preVersion,'illegal version changed working copy');
      const input=await wait(()=>q('[data-special-tip-new]'),'missing new hint');input.value='Proof tip';await click('[data-special-tip-add]');
      await wait(()=>mapValue().entryInfo.tips.includes('Proof tip'),'add map tip failed');
      await click('[data-special-save]');await wait(async()=>((await read(mapRecord,map.path,'maps',map.id)).entryInfo.description==='Proof entrance'),'map save not durable');
      await tab('玩法结构');await wait(()=>root.textContent.includes(mapBefore.fieldTrip.locations[0].name),'actual route missing');
      check(same(mapValue().fieldTrip,mapBefore.fieldTrip),'entry edit changed scenario rules');
      check(same(game.registry.maps.get(map.id)?.fieldTrip,mapBefore.fieldTrip),'player map changed');
      check(ctrl.editor.activateEditorBrowseInstance(selected),'cannot restore gacha tab');
      check(same(game.getPackConfiguration().enabledIds,selection),'author edit adopted drafts');
      report.push('Gameplay B: exact map entrance, invalid version fence, hint edit/save, unchanged route and adopted game');
      await wait(()=>ctrl.editor.openAuthorDeclaration(adopted,'gachaPools',pool.id),'cannot open adopted owner A');
      await click('[data-author-version="baseline"]');
      await wait(()=>ctrl.editor.workbench.authorFileView().declaration?.choice?.source.recordId===adopted,'adopted history A failed');
      check(ctrl.editor.activateEditorBrowseInstance(selected),'cannot return author owner B');
      try{await wait(()=>ctrl.editor.browseInstances.active.id===selected&&ctrl.editor.browseInstances.active.state.tool.identity.record===base&&ctrl.editor.workbench.authorFileView().declaration?.mode==='current','B current author view did not remount');}
      catch(e){throw Error(e.message+': '+JSON.stringify({selected,active:ctrl.editor.browseInstances.active?.id,expectedRecord:base,actualRecord:ctrl.editor.browseInstances.active?.state?.tool?.identity?.record,mode:ctrl.editor.workbench.authorFileView().declaration?.mode}));}
      await tab('基本信息');await wait(()=>q('[data-special-text="costPerPull"]')&&!q('[data-special-text="costPerPull"]').disabled&&Number(q('[data-special-text="costPerPull"]').value)===0,'B current value not visible');
      await click('[data-author-version="baseline"]');
      try{await wait(()=>ctrl.editor.workbench.authorFileView().declaration?.choice?.source.recordId===base&&q('[data-special-text="costPerPull"]')?.disabled&&Number(q('[data-special-text="costPerPull"]').value)===before.costPerPull,'historical pool not shown read-only');}catch(e){const v=ctrl.editor.workbench.authorFileView();throw Error(e.message+': '+JSON.stringify({mode:v?.declaration?.mode,choice:v?.declaration?.choice?.source,blocked:v?.declaration?.blocked,write:v?.canWrite(),error:v?.declaration?.unavailable,body:q('[data-column-slot="center"]')?.textContent??root.textContent.slice(-700)}));}
      const own=ctrl.editor.workbench.authorFileView().declaration.choice,session=game.getAuthorContentSession();
      check(own?.source.recordId===base,'B selected wrong historical owner');
      check(session.selections().some(x=>x.source.recordId===adopted)&&!session.selections().some(x=>x.source.recordId===base),'formal default selections contain wrong owner');
      check(session.selections(own.source).some(x=>x.source.recordId===base),'exact B historical choice missing');
      await click('[data-author-version="current"]');await wait(()=>q('[data-special-text="costPerPull"]')&&!q('[data-special-text="costPerPull"]').disabled&&Number(q('[data-special-text="costPerPull"]').value)===0,'cannot return to exact current pool from history');
      check(session.selections().some(x=>x.source.recordId===adopted)&&!session.selections(own.source).length,'clearing B affected A');
      report.push('Gacha history: original read-only and current reopened');
    }catch(e){report.push(String(e.stack??e));}
    finally{ctrl?.destroy();game.dispose();await db.close();await fetch('/result',{method:'POST',body:report.join(String.fromCharCode(10))});}})();
  `},bundle:true,write:false,format:'esm',define:{'import.meta.env.DEV':'false'},loader:{'.svg':'text','.css':'empty'}});
  let finish!:(value:string)=>void;const result=new Promise<string>(resolve=>finish=resolve);
  const server=createServer(async(req,res)=>{if(req.url==='/result'){let body='';for await(const bytes of req)body+=String(bytes);res.end();finish(body);}else if(req.url==='/test.js'){res.setHeader('Content-Type','text/javascript');res.end(bundle.outputFiles[0].text);}else res.end('<script type="module" src="/test.js"></script>');});
  const profile=await mkdtemp(resolve('.test-artifacts','neo-specialized-proof-'));await new Promise<void>(done=>server.listen(0,'127.0.0.1',done));
  const address=server.address();if(!address||typeof address==='string')throw Error('Missing test server');
  const child=spawn(chrome!,['--headless','--disable-gpu','--disable-component-update','--no-first-run','--no-default-browser-check',`--user-data-dir=${profile}`,`http://127.0.0.1:${address.port}/`],{stdio:'ignore'});
  child.on('error',error=>finish(String(error)));const timeout=setTimeout(()=>finish('Chromium did not report'),45000);
  try{const evidence=await result;console.info(evidence);expect(evidence).toContain('Gacha: exact scope');expect(evidence).toContain('Gameplay B: exact map entrance');expect(evidence).toContain('Gacha history: original read-only');}
  finally{clearTimeout(timeout);server.closeAllConnections();server.close();if(child.exitCode===null&&child.pid!==undefined){const exited=once(child,'exit');child.kill();await Promise.race([exited,sleep(2500)]);}await rm(profile,{recursive:true,force:true,maxRetries:10,retryDelay:250});}
},60000);
