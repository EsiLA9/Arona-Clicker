import { expect, it, vi } from 'vitest';
import { WorkbenchAuthorSources } from '../../../src/ui/editor-application/author-sources';
import type { UIContext } from '../../../src/ui/runtime/context';
import type { ProjectRead } from '../../../src/data-services/datapack/project-source';
import * as working from '../../../src/data-services/datapack/working-copy';
import type { PackWorkingCopy } from '../../../src/data-services/datapack/working-copy';

it('coalesces superseded project reads but observes every accepted revision and never publishes a stale project', async ()=>{
  const record='edit:demo', modName='demo';
  const revision=(n:number):PackWorkingCopy=>({recordId:record,originalId:'demo',source:'generated',baseline:[],changes:{},revision:n});
  const project=(n:number):ProjectRead=>({project:'read-'+n,packageRef:'demo',status:'incomplete',files:[],definitions:[],diagnostics:[]});
  let copy=revision(0), subscribed:((next:PackWorkingCopy)=>void)|undefined;
  const catalog={entries:[{id:record,editingMode:'editing',modName,name:'Demo',version:'1'}]};
  const query={getPackCatalog:()=>catalog,getRunningPackRevision:()=>1,getRunningPackId:()=>record,
    getRunningPackSources:()=>[{packRecordId:record}],getEditorPackSources:()=>[{packRecordId:record,modName,name:'Demo',version:'1',editingMode:'editing',temporary:false,dependencies:[],stories:[],entries:[]}]};
  const ctx={game:query} as unknown as UIContext;
  const copies={get:()=>copy,owns:()=>true,subscribe:(_record:string,next:(value:PackWorkingCopy)=>void)=>{
    subscribed=next;return ()=>{subscribed=undefined;};
  }};
  const observe=vi.fn(), changed=vi.fn();
  const host={runtime:()=>({workingCopies:copies}),packs:()=>query,session:()=>undefined,open:()=>false,
    alive:()=>true,blocked:()=>false,context:()=>ctx,observe,changed} as unknown as ConstructorParameters<typeof WorkbenchAuthorSources>[0];
  const sources=new WorkbenchAuthorSources(host);
  // A synchronous re-projection by an observer must not replace the active
  // reader with a new reader for the just-accepted revision.
  const observedTasks:Promise<void>[]=[];
  observe.mockImplementation(()=>{sources.worldAuthoringSources(ctx,true);observedTasks.push(sources.explorerSourceReads()[0].task!);});
  const calls:number[]=[];
  const pending=new Map<number,{resolve:(p:ProjectRead)=>void;reject:(error:Error)=>void}>();
  const read=vi.spyOn(working,'readWorkingProject').mockImplementation(snapshot=>{
    calls.push(snapshot.revision);
    return new Promise((resolve,reject)=>pending.set(snapshot.revision,{resolve,reject}));
  });
  const accept=(n:number)=>{copy=revision(n);subscribed!(copy);};
  try{
    expect(sources.worldAuthoringSources(ctx,true)).toEqual([]);
    accept(1);accept(2);
    await vi.waitFor(()=>expect(calls).toEqual([2]));
    const task=sources.explorerSourceReads()[0].task;
    accept(3);accept(4);
    expect(sources.explorerSourceReads()[0].task).toBe(task);
    pending.get(2)!.reject(new Error('superseded failure'));
    await vi.waitFor(()=>expect(calls).toEqual([2,4]));
    expect(changed).not.toHaveBeenCalled();
    expect(sources.worldAuthoringSources(ctx,true)).toEqual([]);
    const latest=project(4);
    pending.get(4)!.resolve(latest);
    await task;
    expect(sources.worldAuthoringSources(ctx,true)[0].project).toBe(latest);
    expect(observe.mock.calls.map(([value])=>value.revision)).toEqual([1,2,3,4]);
    expect(observedTasks).toEqual([task,task,task,task]);
    expect(changed.mock.calls).toEqual([[record,'working-project-ready']]);
  } finally {sources.release();read.mockRestore();}
});

it('reuses the exact fixed dependency through real host reads and rebuilds only when its source changes', async()=>{
  const {createAppRuntimeWithLibrary}=await import('../../../src/app/runtime-bootstrap');
  const {createRuntimeUiHost}=await import('../../../src/arona-clicker/runtime/runtime-ui-host');
  const {createRuntimeUiReadModel}=await import('../../../src/arona-clicker/runtime/runtime-ui-read-model');
  const compiledModule=await import('../../../src/data-services/datapack/compiled-project');
  const indexModule=await import('../../../src/data-services/authoring/authoring-project-index');
  const {game,library}=createAppRuntimeWithLibrary();
  const initial=library.listPacks().find(p=>p.manifest.modName==='base')!;
  const base=initial.id;
  // Work exclusively in this isolated session's in-memory library.
  const storage={load:async()=>null,save:async()=>{},clear:async()=>{},loadWorkingCopies:async()=>[],saveWorkingCopy:async()=>{}};
  await library.restore(storage);
  await game.workingCopies.restore(storage);
  game.applyEnabledPacks();
  const edit=library.createEditingPack(base,undefined,'cache-edit').pack;
  const adopted=await game.applyWorkspaceConfiguration({enabledIds:[edit.id,...library.configuration().enabledIds.filter(id=>id!==base)],order:library.configuration().order},true);
  expect(adopted.ok,adopted.message).toBe(true);
  const a=await game.openPackWorkingCopy(edit.id);
  await working.readWorkingProject(a);
  const d=game.getEditorPackSources().find(row=>row.editingMode==='normal')!;
  expect(d).toBeDefined();
  const reads=vi.spyOn(game,'getPackRecord');
  const compiles=vi.spyOn(compiledModule,'compiledProject');
  const builds=vi.spyOn(indexModule,'createAuthoringProjectIndex');
  const host=createRuntimeUiHost(game);
  const query=createRuntimeUiReadModel(game);
  const ctx={game:query} as unknown as UIContext;
  const sources=new WorkbenchAuthorSources({runtime:()=>host.author!,packs:()=>host.packs,session:()=>undefined,open:()=>false,alive:()=>true,blocked:()=>false,
    context:()=>ctx,observe:()=>{},changed:()=>{}} as ConstructorParameters<typeof WorkbenchAuthorSources>[0]);
  const counts=()=>[reads.mock.calls.filter(([id])=>id===d.packRecordId).length,
    compiles.mock.calls.filter(([r])=>r.id===d.packRecordId).length,builds.mock.calls.length];
  try{
    const start=performance.now();
    const first=sources.authoringProjectIndex();
    expect(first?.declarationsForRecord(d.packRecordId).length).toBeGreaterThan(0);
    for(let i=0;i<5;i++) sources.authoringProjectIndex();
    console.log('1347 first repeated reads/compiles/index builds',counts(),'ms',performance.now()-start);
    expect(counts()).toEqual([1,1,1]);
    expect(sources.authoringProjectIndex()).toBe(first);
    const {workingDefinitionFiles,changeWorkingDefinitions}=await import('../../../src/data-services/datapack/working-definitions');
    const file=workingDefinitionFiles(a,['items']).find(row=>row.rows.length)!;
    const item=file.rows[0];
    const next=changeWorkingDefinitions(game.workingCopies,a.recordId,a.revision,
      [{kind:'field',path:file.path,table:'items',id:item.id,pointer:item.pointer,field:'name',raw:'Cache example',asText:true}]);
    await working.readWorkingProject(next);
    const changed=sources.authoringProjectIndex();
    expect(changed).not.toBe(first);
    expect(counts()).toEqual([1,1,2]);
    expect(changed?.declarationsForRecord(edit.id).find(r=>r.declaration.key===item.id)?.declaration.record.value).toMatchObject({name:'Cache example'});
    await game.workingCopies.flush(next);
    sources.authoringProjectIndex();
    expect(counts().slice(0,2)).toEqual([1,1]);
    const beforeReplace=counts();
    const old=library.getPack(d.packRecordId)!;
    // An updated library record can replace content under the same identity
    // (for example a developer directory refresh). Digest alone is not identity.
    const map=old.datapack.maps?.[0];
    expect(map).toBeDefined();
    const replacement={...old,datapack:{...old.datapack,maps:old.datapack.maps!.map(row=>row===map?{...row,name:'Changed dependency'}:row)},contentDigest:undefined};
    library.savePack(replacement);
    const replaced=sources.authoringProjectIndex();
    expect(counts().slice(0,2)).toEqual([2,2]);
    expect(counts()[2]).toBe(beforeReplace[2]+1);
    expect(replaced).not.toBe(changed);
    expect(replaced?.declarationsForRecord(d.packRecordId).find(r=>r.declaration.key===map!.id)?.declaration.record.value).toMatchObject({name:'Changed dependency'});
    expect(sources.authoringProjectIndex()).toBe(replaced);
    const select=async(ids:string[])=>{
      const result=await game.applyWorkspaceConfiguration({enabledIds:ids,order:library.configuration().order},true);
      expect(result.ok,result.message).toBe(true);
    };
    const ids=[...library.configuration().enabledIds];
    await select(ids.filter(id=>id!==d.packRecordId));
    expect(sources.authoringProjectIndex()?.declarationsForRecord(d.packRecordId)).toEqual([]);
    expect(counts().slice(0,2)).toEqual([2,2]);
    await select(ids);
    // Adoption itself also compiles the selected pack for the runtime. Only
    // the first subsequent editor query is relevant to this cache count.
    const beforeReadopt=counts();
    expect(sources.authoringProjectIndex()?.declarationsForRecord(d.packRecordId).length).toBeGreaterThan(0);
    expect(counts().slice(0,2)).toEqual(beforeReadopt.slice(0,2).map(n=>n+1));
    sources.authoringProjectIndex();
    expect(counts().slice(0,2)).toEqual(beforeReadopt.slice(0,2).map(n=>n+1));
    const beforeRelease=counts();
    sources.release();
    sources.authoringProjectIndex();
    expect(counts()).toEqual(beforeRelease.map(n=>n+1));
  }finally{sources.release();reads.mockRestore();compiles.mockRestore();builds.mockRestore();game.dispose();}
}, 30000);
