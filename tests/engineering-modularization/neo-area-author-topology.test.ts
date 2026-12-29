// @vitest-environment happy-dom
import { expect,it,vi } from 'vitest';
import { createAuthoringProjectIndex } from '../../src/data-services/authoring/authoring-project-index';
import { readProject } from '../../src/data-services/datapack/project-source';
import { FolderPackSource } from '../../src/data-services/datapack/source';
import { neoAreaReferenceChoices,validateNeoAreaField,isNeoAreaNeighbor,renderNeoAreaTopology } from '../../src/ui/runtime-editor/neo-world-area';
import { createWorldAreaEdits } from '../../src/ui/runtime-editor/create-world-area-edits';
import type { WorldEditAccess } from '../../src/ui/runtime-editor/world-edit-ports';
import type { WorldFields } from '../../src/ui/runtime-editor/world-edit-model';
import type { UIContext } from '../../src/ui/runtime/context';

const owner='base-working',a='base:init:a',b='base:init:b',x='base:area:x',y='base:area:y',z='base:area:z';
const m=(id:string)=>'base:area-map:'+id;
const area=(id:string,initId:string,extra:Record<string,unknown>={})=>({id,initId,name:id,description:'',defaultSpots:[],...extra});
const node=(kind:string,refs:Record<string,unknown>)=>({id:'node',x:0,y:0,functionalities:[{id:'main',kind,...refs}]});
const map=(id:string,extra:Record<string,unknown>={})=>({id:m(id),name:id,nodes:[],edges:[],...extra});
async function fixture({defaults=false,neighbor=false,mapLink=false,reverse=false,targetMap=false}: {defaults?:boolean;neighbor?:boolean;mapLink?:boolean;reverse?:boolean;targetMap?:boolean}={}){
  const origin=area(x,a,{...(mapLink?{navigationMapId:m('same')}:{}),...(neighbor?{adjacentAreaIds:[y]}:{})});
  const maps=[
    map('same',{initId:a}),map('other',{initId:b}),map('atlas',{type:'atlas'}),
    map('inferred',{nodes:[node('attemptAreaTravel',{areaId:y})]}),
    map('linked',{nodes:[node('openMap',{mapId:m('inferred')})]}),
    map('unknown'),map('missing',{initId:a,nodes:[node('attemptAreaTravel',{areaId:'base:area:missing'})]}),
    map('conflict',{initId:a,nodes:[node('attemptAreaTravel',{areaId:z})]}),
    ...(targetMap?[map('target-origin',{nodes:[node('attemptAreaTravel',{areaId:x})]})]:[]),
  ];
  const files={
    'datapack.json':{modName:'base',name:'test',version:'1.0.0',dependencies:[]},
    'defs.json':{inits:[{id:a,name:'A',description:'',defaultAreas:defaults?[x]:[]},{id:b,name:'B',description:'',defaultAreas:[]}],
      areas:[origin,area(y,a,reverse?{adjacentAreaIds:[x]}:{}),area(z,b)],areaMaps:maps},
  };
  const project=await readProject(new FolderPackSource(Object.entries(files).map(([path,value])=>({path,read:async()=>new TextEncoder().encode(JSON.stringify(value))}))));
  return {origin,index:createAuthoringProjectIndex([{recordId:owner,revision:1,label:'Base',project}])!};
}
it('ordinary candidate ownership follows graph components but never admits atlas, unknown, conflicting or another Init',async()=>{
  const {origin,index}=await fixture();
  expect(neoAreaReferenceChoices(index,owner,origin,'navigationMapId').map(row=>row.value).sort()).toEqual([m('same'),m('inferred'),m('linked')].sort());
  for(const id of ['other','atlas','conflict','unknown','missing'])
    expect(validateNeoAreaField(index,owner,origin,'navigationMapId',m(id))).toContain('同世界线');
  expect(validateNeoAreaField(index,owner,origin,'navigationMapId',m('linked'))).toBeUndefined();
  expect(isNeoAreaNeighbor(index,owner,origin,y)).toBe(true);
  expect(isNeoAreaNeighbor(index,owner,origin,z)).toBe(false);
});
it('blocks moving an area while defaults, outgoing or incoming neighbors or map references would be broken',async()=>{
  for (const [option,message] of [
    [{defaults:true},'默认名单'],[{neighbor:true},'相邻区域'],[{reverse:true},'相邻引用'],[{mapLink:true},'旧世界线的导航图'],[{targetMap:true},'普通地图仍以本区域'],
  ] as const){
    const {origin,index}=await fixture(option);
    expect(validateNeoAreaField(index,owner,origin,'initId',b)).toContain(message);
  }
  const {origin,index}=await fixture();
  expect(validateNeoAreaField(index,owner,origin,'initId',b)).toBeUndefined();
  expect(validateNeoAreaField(index,owner,origin,'initId',b,2)).toContain('索引已变化');
  expect(validateNeoAreaField(undefined,owner,origin,'initId',b)).toContain('尚未就绪');
});
it('NEO adjacency uses the active source on click and commits only the current endpoint',async()=>{
  const {origin,index}=await fixture();
  const root=document.body.appendChild(document.createElement('div'));
  const working={copy:{recordId:owner,revision:1,baseline:[]},table:'areas',value:origin,path:'defs.json',pointer:'/areas/0',hasPending:()=>undefined};
  const ctx={escapeHtml:(v:string)=>v,authoringProjectIndex:index} as UIContext;
  root.innerHTML=renderNeoAreaTopology(ctx,working as unknown as WorldFields,undefined,false);
  const select=root.querySelector<HTMLSelectElement>('[data-area-edge-target]')!;
  const action=root.querySelector<HTMLButtonElement>('[data-area-edge-action="add"]')!;
  expect(root.querySelector('[data-area-edge-action$="-both"]')).toBeNull();
  expect([...select.options].map(o=>o.value)).toEqual(['',y]);
  const mutate=vi.fn();
  const access={workingFields:()=>working,signal:new AbortController().signal,editWorkingDefinitions:mutate,report:()=>{}} as unknown as WorldEditAccess;
  const edits=createWorldAreaEdits(ctx,root,access,undefined,undefined,()=>index);
  select.value=y;edits.editAreaEdge(action);
  expect(mutate.mock.calls[0][3]).toEqual([{kind:'field',field:'adjacentAreaIds',table:'areas',path:'defs.json',id:x,pointer:'/areas/0',raw:JSON.stringify([y])}]);
  action.dataset.areaEdgeAction='add-both';edits.editAreaEdge(action);
  expect(mutate).toHaveBeenCalledTimes(1);
  root.remove();
});
