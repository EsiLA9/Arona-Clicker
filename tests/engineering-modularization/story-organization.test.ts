import { expect, it } from 'vitest';
import type { OrganizedStoryDirectory } from '../../src/data-services/contracts/story-organization';
import { buildStoryOrganization } from '../../src/data-services/registry/story-organization';

const init = 'base:init:office', otherInit = 'base:init:other';
const hoshino = 'base:variant:hoshino', swim = 'base:variant:hoshino-swim';
const catalog = {
  initOwners:new Map([[init,'base'],[otherInit,'base']]),
  variants:new Map([[hoshino,{modName:'base',displayName:'星野',avatar:'normal'}],[swim,{modName:'base',displayName:'泳装星野',avatar:'swim'}]]),
  pictureOwners:new Map<string,string>(), themeOwners:new Map<string,string>(),
  canReference:(from:string,to:string)=>from==='addon'&&to==='base',
};
const record=<T extends OrganizedStoryDirectory>(definition:T,modName='base')=>({definition,modName});
const part=record({id:'base:story-directory:part',initId:init,type:'Main',role:'part',parent:{kind:'root'},name:'第一篇'});
const chapter=record({id:'base:story-directory:chapter',initId:init,type:'Main',role:'chapter',parent:{kind:'directory',directoryId:part.definition.id},name:'第一章'});
const folder=record({id:'base:story-directory:summer',initId:init,type:'Affection',role:'folder',parent:{kind:'variant',variantId:hoshino},name:'夏日篇'});
const nested=record({id:'base:story-directory:day',initId:init,type:'Affection',role:'folder',parent:{kind:'directory',directoryId:folder.definition.id},name:'当日'});
const request={entryId:'base:passivestory:affection',modName:'base',initId:init,activation:{kind:'affection',variantId:hoshino}} as const;

it('resolves a direct Variant anchor without any author directory or level, and never merges variants',()=>{
  const index=buildStoryOrganization([],catalog);
  expect(index.selectPosition(request)).toEqual({kind:'variant',initId:init,type:'Affection',variantId:hoshino});
  expect(index.selectPosition({...request,activation:{kind:'affection',variantId:swim}})).toEqual({kind:'variant',initId:init,type:'Affection',variantId:swim});
  expect(index.variantDisplay(hoshino)).toEqual({name:'星野',avatar:'normal'});
  expect(index.variantDisplay(hoshino,{name:'特别标题'})).toEqual({name:'特别标题',avatar:'normal'});
  expect(index.variantDisplay(hoshino,{})).toEqual({name:'星野',avatar:'normal'});
  expect(()=>index.selectPosition({...request,activation:{kind:'affection',variantId:'base:character:hoshino'}})).toThrow('activation/variantId');
});
it('builds by stable identity even when the parent is declared later; same-name and explicit zero are preserved',()=>{
  const sameName=record({...folder.definition,id:'addon:story-directory:summer',order:0},'addon');
  const before=buildStoryOrganization([nested,chapter,sameName,folder,part],catalog);
  const after=buildStoryOrganization([part,folder,sameName,chapter,nested],catalog);
  expect(before.directories(init,'Affection',hoshino)).toEqual(after.directories(init,'Affection',hoshino));
  expect(before.directories(init,'Affection',hoshino).map(r=>[r.record.definition.id,r.depth])).toEqual([
    ['addon:story-directory:summer',2],['base:story-directory:day',3],['base:story-directory:summer',2],
  ]);
  expect(before.selectPosition({...request,directoryId:nested.definition.id})).toMatchObject({kind:'directory',directoryId:nested.definition.id});
  expect(before.selectPosition({...request,directoryId:undefined})).toMatchObject({kind:'variant'});
  expect(()=>before.selectPosition({...request,directoryId:nested.definition.id,activation:{kind:'affection',variantId:swim}})).toThrow('directoryId');
  expect(()=>before.selectPosition({...request,directoryId:chapter.definition.id})).toThrow('directoryId');
  expect(before.selectPosition({...request,activation:{kind:'active'},directoryId:chapter.definition.id})).toMatchObject({type:'Main'});
  expect(before.selectPosition({...request,activation:{kind:'active'}})).toMatchObject({directoryId:chapter.definition.id});
  const secondChapter=record({...chapter.definition,id:'base:story-directory:chapter_2'});
  const choices=buildStoryOrganization([chapter,part,secondChapter],catalog);
  expect(choices.legalPositions({...request,activation:{kind:'active'}})).toHaveLength(2);
  expect(()=>choices.selectPosition({...request,activation:{kind:'active'}})).toThrow('请选择');
  expect(before.legalPositions(request)).toMatchObject([{kind:'variant'},{directoryId:nested.definition.id},{directoryId:folder.definition.id}]);
  expect(()=>before.legalPositions({...request,activation:{kind:'random'}})).toThrow('尚未裁定');
  expect(()=>before.selectPosition({...request,activation:{kind:'active'},directoryId:part.definition.id})).toThrow('directoryId');
});
it('rejects duplicate, cycle, wrong level, cross-Init, unauthorized and old path input',()=>{
  expect(()=>buildStoryOrganization([folder,folder],catalog)).toThrow('重复');
  expect(()=>buildStoryOrganization([record({...folder.definition,parent:{kind:'directory',directoryId:folder.definition.id}})],catalog)).toThrow('循环');
  const cycleA=record({...folder.definition,parent:{kind:'directory',directoryId:nested.definition.id}});
  expect(()=>buildStoryOrganization([cycleA,nested],catalog)).toThrow('循环');
  const third=record({...folder.definition,id:'base:story-directory:third',parent:{kind:'directory',directoryId:nested.definition.id}});
  expect(()=>buildStoryOrganization([record({...folder.definition,parent:{kind:'directory',directoryId:third.definition.id}}),nested,third],catalog)).toThrow('循环');
  expect(()=>buildStoryOrganization([part,record({...chapter.definition,initId:otherInit})],catalog)).toThrow('跨 Init');
  expect(()=>buildStoryOrganization([part,record({...chapter.definition,parent:{kind:'directory',directoryId:chapter.definition.id}})],catalog)).toThrow('循环');
  expect(()=>buildStoryOrganization([{...folder,definition:({...folder.definition,hierarchyString:'old'} as unknown as OrganizedStoryDirectory)}],catalog)).toThrow('hierarchyString');
  const index=buildStoryOrganization([folder],catalog);
  expect(()=>index.selectPosition({...request,modName:'addon',directoryId:folder.definition.id})).toThrow('directoryId');
  expect(()=>index.selectPosition({...request,modName:'foreign'})).toThrow('initId');
  const external=buildStoryOrganization([record({...folder.definition,acceptExternalEntries:true})],catalog);
  expect(external.selectPosition({...request,modName:'addon',directoryId:folder.definition.id})).toMatchObject({kind:'directory'});
});
