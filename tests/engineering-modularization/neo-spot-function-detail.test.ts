// @vitest-environment happy-dom
import { expect,it,vi } from 'vitest';
import { renderWorkingSpotFunctions,renderWorkingSpotFunctionDetail,spotReferenceOptions } from '../../src/ui/runtime-editor/working-spot-functions';
import { createWorldSpotEdits } from '../../src/ui/runtime-editor/create-world-spot-edits';
import { validateNeoSpotAreaField } from '../../src/ui/runtime-editor/neo-world-spot';
import { readProject } from '../../src/data-services/datapack/project-source';
import { FolderPackSource } from '../../src/data-services/datapack/source';
import { createAuthoringProjectIndex } from '../../src/data-services/authoring/authoring-project-index';
import type { WorldEditAccess } from '../../src/ui/runtime-editor/world-edit-ports';
import type { UIContext } from '../../src/ui/runtime/context';

const owner='base-author',a='base:area:a',b='base:area:b',spot='base:spot:s';
const goal='base:map:target',wrong='base:area-map:target';
const functions=[{id:'first',kind:'parkInit',future:{keep:true}},{id:'second',kind:'parkInit',condition:{type:'AND',conditions:[]}}];
const ctx={escapeHtml:(v:string)=>v.replace(/&/g,'&amp;').replace(/"/g,'&quot;').replace(/</g,'&lt;')} as UIContext;
async function fixture(defaults=false){
  const data={'datapack.json':{modName:'base',name:'Base',version:'1.0.0',dependencies:[]},
    'defs.json':{areas:[{id:a,initId:'base:init:a',defaultSpots:defaults?[spot]:[],name:'A',description:''},{id:b,initId:'base:init:a',defaultSpots:[],name:'B',description:''}],
      spots:[{id:spot,areaId:a,name:'S',description:'',purchaseOptions:[],tags:[],functionalities:functions}],
      maps:[{id:goal,name:'Target'}],areaMaps:[{id:wrong,name:'Wrong',nodes:[],edges:[]}]}};
  const project=await readProject(new FolderPackSource(Object.entries(data).map(([path,value])=>({path,read:async()=>new TextEncoder().encode(JSON.stringify(value))}))));
  return createAuthoringProjectIndex([{recordId:owner,revision:1,label:'Base',project}])!;
}
it('mounts native summary only, selects separate same-kind exact local details, retains malformed and rejects stale identity',async()=>{
  const index=await fixture(),scope={index,owner},root=document.createElement('div');
  root.innerHTML=renderWorkingSpotFunctions(ctx,functions,[],false,undefined,undefined,true,scope);
  expect([...root.querySelectorAll<HTMLElement>('[data-spot-function-open]')].map(b=>[b.dataset.spotFunctionOpen,b.dataset.spotFunctionId])).toEqual([['0','first'],['1','second']]);
  expect(root.querySelector('[data-spot-function-field]')).toBeNull();
  expect(root.textContent).toContain('设施原生');
  expect(root.textContent).toContain('有功能条件');
  root.innerHTML=renderWorkingSpotFunctionDetail(ctx,functions,{index:1,id:'second'},false,undefined,undefined,scope);
  expect(root.querySelectorAll('[data-spot-function-row]')).toHaveLength(1);
  expect(root.querySelector<HTMLElement>('[data-spot-function-row]')?.dataset.spotFunctionId).toBe('second');
  root.innerHTML=renderWorkingSpotFunctionDetail(ctx,functions,{index:0,id:'second'},false,undefined,undefined,scope);
  expect(root.querySelector('[data-spot-function-field]')).toBeNull();
  expect(root.textContent).toContain('原功能已变化');
  root.innerHTML=renderWorkingSpotFunctions(ctx,[],[],false,undefined,undefined,true,scope);
  expect(root.textContent).toContain('暂无功能');
});
it('uses author map table for MapEntry, not navigation atlas, and prevents default-list ownership migration',async()=>{
  const index=await fixture(true);
  expect(spotReferenceOptions(ctx,'maps',{index,owner}).map(r=>r.value)).toEqual([goal]);
  expect(spotReferenceOptions(ctx,'maps',{index:undefined,owner})).toEqual([]);
  const value={id:spot,areaId:a};
  expect(validateNeoSpotAreaField(index,owner,value,b,1)).toContain('旧区域默认名单');
  expect(validateNeoSpotAreaField(await fixture(false),owner,value,b,1)).toBeUndefined();
  expect(validateNeoSpotAreaField(await fixture(false),owner,value,b,2)).toContain('修订已变化');
});
it('real native edit callback renames only selected exact row, keeps unknown fields and rejects old detached identity',async()=>{
  const index=await fixture(),scope={index,owner};
  const working={copy:{recordId:owner,revision:1},table:'spots',path:'defs.json',pointer:'/spots/0',value:{id:spot,areaId:a,functionalities:functions},hasPending:()=>undefined};
  const write=vi.fn(),report=vi.fn(),selection=vi.fn();
  const access={signal:new AbortController().signal,workingFields:()=>working,editWorkingDefinitions:write,report} as unknown as WorldEditAccess;
  const root=document.body.appendChild(document.createElement('div'));
  root.innerHTML=renderWorkingSpotFunctionDetail(ctx,functions,{index:0,id:'first'},false,undefined,undefined,scope);
  const input=root.querySelector<HTMLInputElement>('[data-spot-function-field="id"]')!;
  const edits=createWorldSpotEdits(ctx,access,undefined,()=>index,selection);
  try{
    input.value='second';edits.editSpotCollection(input);
    expect(write).not.toHaveBeenCalled();
    expect(input.value).toBe('first');
    input.value='@provided:bad';edits.editSpotCollection(input);
    expect(write).not.toHaveBeenCalled();expect(input.value).toBe('first');
    input.value='renamed';edits.editSpotCollection(input);
    expect(selection).toHaveBeenLastCalledWith({index:0,id:'renamed'});
    expect(JSON.parse(write.mock.calls[0][3][0].raw)).toEqual([{...functions[0],id:'renamed'},functions[1]]);
    // Old control for a different selected occurrence is rejected before processing.
    root.querySelector<HTMLElement>('[data-spot-function-row]')!.dataset.spotFunctionId='second';
    edits.editSpotCollection(input);
    expect(write).toHaveBeenCalledTimes(1);
  }finally{root.remove();}
});
