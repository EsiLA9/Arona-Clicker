// @vitest-environment happy-dom
import { expect, it, vi } from 'vitest';
import { createStoryEditorState } from '../../src/ui/story-editor/model';
import { storyPackCatalog } from '../../src/ui/story-editor/pack-source';
import { StorySourceSession } from '../../src/ui/story-editor/source-session';
import { StoryRegionBindings, type StoryRegionPorts } from '../../src/ui/story-editor/region-binding';
import { StoryNodeInteractions } from '../../src/ui/story-editor/binding-node-interactions';
import * as working from '../../src/data-services/datapack/working-copy';
import type { ProjectRead } from '../../src/data-services/datapack/project-source';
import type { PackCatalogReadModel } from '../../src/arona-clicker/contracts/runtime/runtime';

const copy=(originalId:string):working.PackWorkingCopy=>({
  recordId:'same-record',originalId,source:'generated',baseline:[],changes:{},revision:1,
});
function sourceManager(current:working.PackWorkingCopy){
  const callbacks:Array<()=>void>=[];
  const releases=vi.fn();
  return {callbacks,releases,port:{get:(id:string)=>id===current.recordId?current:undefined,
    owns:(id:string)=>id===current.recordId,isAuthorView:()=>true,
    subscribe:(_id:string,listener:(copy:working.PackWorkingCopy)=>void)=>{callbacks.push(()=>listener(current));return releases;}}};
}
const source={packRecordId:'same-record',modName:'base',dependencies:[]};
function sourceFixture(resolve?:()=>import('../../src/arona-clicker/contracts/runtime/story-authoring').StoryPackContent,initial=copy('first-project')){
  const first=sourceManager(initial),second=sourceManager(copy('second-project'));
  let owner={},manager=first;
  const state=createStoryEditorState(),refresh=vi.fn(),releaseSave=vi.fn(),report=vi.fn();
  const registry=storyPackCatalog([]);
  const external=()=>resolve?.().datapacks.filter(pack=>pack.modName&&pack.modName!==source.modName)??[];
  const session=new StorySourceSession({
    state,query:()=>({getStoryPackSources:resolve,getRunningPackRevision:()=>1,
      getEditorPackSources:()=>[{packRecordId:source.packRecordId,name:'test',modName:'base',version:'1',editingMode:'editing' as const,dependencies:[],temporary:false,stories:[],entries:[]},...external().map(pack=>({packRecordId:'fixed:'+pack.modName,name:'dependency',modName:pack.modName!,version:'1',editingMode:'normal' as const,dependencies:[],temporary:false,stories:[],entries:[]}))],
      getPackCatalog:()=>({entries:[{id:source.packRecordId,packRecordId:source.packRecordId,modName:source.modName,editingMode:'editing'},
        ...external().map(pack=>({id:'fixed:'+pack.modName,packRecordId:'fixed:'+pack.modName,modName:pack.modName,editingMode:'normal'}))],dependencies:[]} as unknown as ReturnType<PackCatalogReadModel['getPackCatalog']>),
      getPackRecord:(id:string)=>{const pack=external().find(pack=>'fixed:'+pack.modName===id);return pack?({manifest:{modName:pack.modName,dependencies:[]},datapack:pack,images:[]} as unknown as NonNullable<ReturnType<NonNullable<PackCatalogReadModel['getPackRecord']>>>):null;},
      getRunningPackSources:()=>[
      {packRecordId:source.packRecordId,name:'test',modName:'base',version:'1',dependencies:[],temporary:false,stories:[],entries:[]},
    ]}),
    copies:()=>manager.port,session:()=>owner,activeBrowseId:()=> 'view',requestedBrowseId:()=> 'view',alive:()=>true,
    advanced:()=>true,liveRegistry:()=>registry,runtimeChanged:()=>{},prototypePackSource:()=>undefined,
    workingTargetExists:()=>false,draftSaveAllowed:()=>false,closeInvalidSource:()=>{},
    markUnavailable:()=>{},readPrototypeDocument:()=>false,releaseSave,refreshProjection:refresh,reportReadError:report,
  });
  return {first,second,session,refresh,releaseSave,report,changeProject(){owner={};manager=second;}};
}

it('subscribes once and fences callbacks from another owner with the same record ID',()=>{
  const f=sourceFixture();
  f.session.observeWorkingSource('same-record');
  f.session.observeWorkingSource('same-record');
  expect(f.first.callbacks).toHaveLength(1);
  f.first.callbacks[0]();expect(f.refresh).toHaveBeenCalledTimes(1);
  f.changeProject();
  f.session.observeWorkingSource('same-record');
  expect(f.first.releases).toHaveBeenCalledTimes(1);
  expect(f.second.callbacks).toHaveLength(1);
  f.first.callbacks[0]();expect(f.refresh).toHaveBeenCalledTimes(1);
  f.second.callbacks[0]();expect(f.refresh).toHaveBeenCalledTimes(2);
  f.session.releaseSession();
  f.second.callbacks[0]();expect(f.refresh).toHaveBeenCalledTimes(2);
  expect(f.second.releases).toHaveBeenCalledTimes(1);
  f.session.observeWorkingSource('same-record');
  expect(f.second.callbacks).toHaveLength(2);
  f.session.releaseSession();
});

it('deduplicates pending reads and does not publish a late result for the prior project',async()=>{
  const f=sourceFixture();
  let finishFirst!:(value:ProjectRead)=>void,finishSecond!:(value:ProjectRead)=>void;
  const read=vi.spyOn(working,'readWorkingProject').mockImplementationOnce(()=>new Promise(resolve=>{finishFirst=resolve;}))
    .mockImplementationOnce(()=>new Promise(resolve=>{finishSecond=resolve;}));
  try{
    f.session.observeWorkingSource('same-record');
    f.session.readScopedSource(source,'effective');
    f.session.readScopedSource(source,'effective');
    expect(read).toHaveBeenCalledTimes(1);
    f.changeProject();
    f.session.observeWorkingSource('same-record');
    f.session.readScopedSource(source,'effective');
    expect(read).toHaveBeenCalledTimes(2);
    finishFirst({} as ProjectRead);await Promise.resolve();
    expect(f.refresh).not.toHaveBeenCalled();
    finishSecond({} as ProjectRead);await Promise.resolve();
    expect(f.refresh).toHaveBeenCalledTimes(1);
    expect(f.report).not.toHaveBeenCalled();
  }finally{f.session.releaseWorkingSource();read.mockRestore();}
});

it('returning to the same browse identity cannot revive a read accepted before leaving',async()=>{
  const f=sourceFixture();
  let old!:(value:ProjectRead)=>void,current!:(value:ProjectRead)=>void;
  const read=vi.spyOn(working,'readWorkingProject').mockImplementationOnce(()=>new Promise(resolve=>{old=resolve;}))
    .mockImplementationOnce(()=>new Promise(resolve=>{current=resolve;}));
  try{
    f.session.observeWorkingSource('same-record');
    f.session.readScopedSource(source,'effective');
    f.session.advanceVisit(); // a different document; same logical key later returns
    f.session.advanceVisit();
    f.session.readScopedSource(source,'effective');
    expect(read).toHaveBeenCalledTimes(2);
    old({} as ProjectRead);await Promise.resolve();
    expect(f.refresh).not.toHaveBeenCalled();
    current({} as ProjectRead);await Promise.resolve();
    expect(f.refresh).toHaveBeenCalledOnce();
  }finally{f.session.releaseSession();read.mockRestore();}
});

it('retires a previous binding on the same root without discarding its new owner or bypassing a write fence',()=>{
  const root=document.body.appendChild(document.createElement('main'));
  const button=root.appendChild(document.createElement('button'));
  const state=createStoryEditorState(),clicked=vi.fn(()=>true),refresh=vi.fn(),dismiss=vi.fn();
  const binding=new StoryRegionBindings(new StoryNodeInteractions());
  // Only the first consumed document action is exercised; no controller proxy is needed.
  const ports={documentClick:{state,appRoot:root,browseDocumentClick:clicked,requestRefresh:refresh},
    nodes:{state,nodeMenu:{dismissBeforeMutation:dismiss}}} as unknown as StoryRegionPorts;
  try{
    const first=binding.bind(root,ports,()=>true);button.click();
    expect(clicked).toHaveBeenCalledTimes(1);
    const second=binding.bind(root,ports,()=>true);
    first();button.click();
    expect(clicked).toHaveBeenCalledTimes(2);
    expect(dismiss).toHaveBeenCalledTimes(1);
    second();button.click();expect(clicked).toHaveBeenCalledTimes(2);
    const frozen=binding.bind(root,ports,()=>false);button.click();
    expect(clicked).toHaveBeenCalledTimes(2);frozen();
  }finally{root.remove();}
});

it('includes dependency speakers but never resurrects deleted working NPCs from the running root',()=>{
  const external={modName:'other',npcs:[{id:'other:npc:guest',name:'Guest'}]};
  const stale={modName:'base',npcs:[{id:'base:npc:removed',name:'Removed'}]};
  const f=sourceFixture(()=>({datapacks:[external,stale] as import('../../src/data-services/contracts/datapack').Datapack[],issues:[],images:[]}));
  const read=vi.spyOn(working,'cachedWorkingProject').mockReturnValue({status:'complete',datapack:{
    modName:'base',npcs:[{id:'base:npc:teacher',name:'老师'}],
  }} as unknown as ProjectRead);
  try {
    const scoped=f.session.readScopedSource({...source,dependencies:['other']},'effective')!;
    expect([...scoped.sourceRegistry.npcs.keys()]).toEqual(['other:npc:guest','base:npc:teacher']);
    expect(f.session.readScopedSource(source,'effective')!.sourceRegistry.npcs.has('other:npc:guest')).toBe(false);
  } finally {read.mockRestore();f.session.releaseSession();}
});

it('resolves the actual working root binary asset rather than the old running asset',async()=>{
  const path='images/test.svg',pic='base:icon(pic):test',storyId='base:story:picture_pending';
  const initial={...copy('first-project'),baseline:[
    {path:'datapack.json',content:JSON.stringify({formatVersion:2,modName:'base',name:'Working',version:'1',definitions:['pics.json','story.json'],dependencies:[]})},
    {path:'pics.json',content:JSON.stringify({pics:[{id:pic,src:'zip:'+path}]})},
    {path:'story.json',content:JSON.stringify({stories:[{id:storyId,name:'Picture pending',startContext:{type:'area',areaId:'base:area:test'},nodes:[{id:'first',type:'talklet',content:{kind:'narration',text:'Example'}}]}]})},
    {path,content:new TextEncoder().encode('<svg xmlns="http://www.w3.org/2000/svg"/>')},
  ]};
  const f=sourceFixture(undefined,initial);
  try{
    // The workbench already parsed declarations; asset bytes have not been read by Story.
    await working.readWorkingProject(initial);
    const before=f.session.readScopedSource(source,'effective')!;
    expect(before.sourceRegistry.stories.has(storyId)).toBe(true);
    await vi.waitFor(()=>expect(f.refresh).toHaveBeenCalled());
    expect(f.session.readScopedSource(source,'effective')!.sourcePics.urlOf(pic)).toMatch(/^data:image\/svg\+xml;base64,/);
  }finally{f.session.releaseSession();}
});
