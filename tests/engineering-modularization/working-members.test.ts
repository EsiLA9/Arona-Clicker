import {expect,it} from 'vitest';
import {PackWorkingCopies, workingFileText, type PackWorkingCopy} from '../../src/data-services/datapack/working-copy';
import {changeWorkingMember,changeWorkingCollectionMember,changeSpotUpgradeCost,changeSettingMember,changeWorkingResourceMember} from '../../src/data-services/datapack/working-members';

const id='test:item:sample', spot='test:spot:sample', enhancement='test:enhancement:sample';
const cost={type:'resource' as const,resourceId:'credit',amount:{type:'const' as const,value:1}};
const upgrades=[{level:2,paymentOptions:[{id:'one',costs:[cost]},{id:'two',costs:[]}],effects:[]}];
async function fixture(){
  const baseline=[{path:'content.json',content:JSON.stringify({
    items:[{id,name:'物品',description:'说明',type:'material',rarity:'common',maxStack:10,extra:{keep:true}}],
    spots:[{id:spot,areaId:'test:area:home',name:'设施',description:'说明',tags:[],purchaseOptions:[],levelUpgrades:upgrades,maxLevel:2,global:false}],
    enhancements:[{id:enhancement,name:'强化',description:'说明',effects:[],autoApply:false,attachment:{kind:'area',areaId:'test:area:home'}}],
    characterPersistConfig:{gacha:'init'}, affectionConfig:{maxLevel:5},
    tags:[{id:'test:a',name:'甲'},{id:'test:b',name:'乙',parent:'test:a'}],
    resourceDefinitions:[{resourceId:'test:resource:a',label:'甲'},{resourceId:'test:resource:b',label:'乙'}],
    storyDirectories:[{id:'test:story-directory:a',initId:'test:init:a',title:'目录甲'},{id:'test:story-directory:b',initId:'test:init:a',title:'目录乙',parentId:'test:story-directory:a'},{id:'test:story-directory:c',initId:'test:init:b',title:'目录丙'}],
    gears:[{id:'test:gear:sample',name:'装备',slot:'attack',tiers:[{tier:1,levelCap:3,expPerLevel:1}]}],
    shops:[{id:'test:shop:sample',name:'商店',sections:[{id:'part',name:'分区'}],entries:[{id:'product',name:'商品',sectionId:'part',offer:{type:'item',itemId:id,amount:1},price:{unitCosts:[]}}]}],
    dropTables:[{id:'test:drop-table:sample',entries:[{itemId:id,min:1,max:1,weight:1}],maxRolls:1}],
    passivePools:[{id:'test:passive-pool:a',children:[]},{id:'test:passive-pool:b',children:[{id:'test:passive-pool:a'}]}],
    triggerDefs:[{id:'test:trigger:sample',on:{kind:'tick',every:2},effects:[]}],
    milestoneListeners:[{id:'test:milestone-listener:a',milestoneId:'test:milestone:a',areaId:'test:area:a',then:[]}],
    charaProfiles:[{id:'test:character:a',names:[{id:'normal',text:'常用'},{id:'alias',text:'别名'}],activeName:'normal',avatars:[]}]
  })}];
  let stored:PackWorkingCopy|undefined;
  const io={loadWorkingCopies:async()=>[stored??{baseline,originalId:'base',recordId:'edit',source:'generated' as const,revision:1,changes:{}}],saveWorkingCopy:async(c:PackWorkingCopy)=>{stored=c;}};
  const copies=new PackWorkingCopies();await copies.restore(io);
  const get=()=>copies.get('edit')!;
  const read=(copy=get())=>JSON.parse(workingFileText(copy,baseline[0]));
  return {copies,get,read,io};
}
it('creates, clears and preserves absent, zero and false; rejects invalid and stale edits',async()=>{
  const {copies,get,read,io}=await fixture();
  const address={path:'content.json',table:'items' as const,id};
  const initial=get(),before=read();
  const price={resourceId:'credit',amount:0};
  const context={resourceIds:new Set(['credit'])};
  expect(()=>changeWorkingMember(copies,initial,address,{kind:'set',field:'sellPrice',value:{...price,amount:-1}},context)).toThrow();
  expect(()=>changeWorkingMember(copies,initial,address,{kind:'set',field:'sellPrice',value:{...price,resourceId:'missing'}},context)).toThrow();
  expect(()=>changeWorkingMember(copies,initial,address,{kind:'clear',field:'name'})).toThrow();
  expect(get()).toBe(initial);
  changeWorkingMember(copies,initial,address,{kind:'set',field:'sellPrice',value:price},context);
  const condition={type:'AND' as const,conditions:[{target:'alwaysTrue' as const,key:'',comparator:'==' as const,value:1}]};
  changeWorkingMember(copies,get(),address,{kind:'set',field:'useCondition',value:condition});
  expect(read().items[0]).toEqual({...before.items[0],sellPrice:price,useCondition:condition});
  expect(()=>changeWorkingMember(copies,initial,address,{kind:'clear',field:'sellPrice'})).toThrow(/修订/);
  changeWorkingMember(copies,get(),address,{kind:'clear',field:'sellPrice'});
  await copies.flush(changeWorkingMember(copies,get(),address,{kind:'clear',field:'useCondition'}));
  const reopened=new PackWorkingCopies();await reopened.restore(io);expect(read(reopened.get('edit')!)).toEqual(before);
});
it('validates collection domains centrally before accepting a working-copy revision',async()=>{
  const {copies,get,read}=await fixture(),initial=get();
  const addr=<T extends 'gears'|'shops'|'dropTables'|'passivePools'>(table:T,id:string)=>({table,path:'content.json',id});
  expect(()=>changeWorkingMember(copies,get(),addr('gears','test:gear:sample'),{kind:'set',field:'tiers',value:[{tier:1,levelCap:2,baseLevel:3,expPerLevel:1}]})).toThrow();
  expect(()=>changeWorkingMember(copies,get(),addr('gears','test:gear:sample'),{kind:'set',field:'tiers',value:[{tier:0,levelCap:2,expPerLevel:1}]})).toThrow();
  expect(()=>changeWorkingMember(copies,get(),addr('gears','test:gear:sample'),{kind:'set',field:'tiers',value:[{tier:1,levelCap:0,expPerLevel:1}]})).toThrow();
  expect(()=>changeWorkingMember(copies,get(),addr('shops','test:shop:sample'),{kind:'clear',field:'sections'})).toThrow();
  expect(()=>changeWorkingMember(copies,get(),addr('dropTables','test:drop-table:sample'),{kind:'set',field:'entries',value:[{itemId:id,min:2,max:1,weight:1}]})).toThrow();
  expect(()=>changeWorkingMember(copies,get(),addr('passivePools','test:passive-pool:a'),{kind:'set',field:'children',value:[{id:'test:passive-pool:b'}]},{passiveStoryIds:new Set(),passivePoolMembers:new Map([['test:passive-pool:b',['test:passive-pool:a']]])})).toThrow();
  expect(get()).toBe(initial);
  changeWorkingMember(copies,get(),addr('gears','test:gear:sample'),{kind:'set',field:'tiers',value:[{tier:1,levelCap:4,expPerLevel:1}]});
  expect(read().gears[0].tiers[0].levelCap).toBe(4);
});
it('preserves trigger selectors, milestone owner and active performance profile choices',async()=>{
  const {copies,get,read}=await fixture(),initial=get();
  const trigger={table:'triggerDefs' as const,path:'content.json',id:'test:trigger:sample'};
  expect(()=>changeWorkingMember(copies,get(),trigger,{kind:'set',field:'on',value:{kind:'tick',every:0}})).toThrow();
  expect(()=>changeWorkingMember(copies,get(),trigger,{kind:'set',field:'on',value:{kind:'resource',resource:'unknown'}},{resourceIds:new Set(['credit'])})).toThrow();
  const listener={table:'milestoneListeners' as const,path:'content.json',id:'test:milestone-listener:a'};
  expect(()=>changeWorkingMember(copies,get(),listener,{kind:'set',field:'areaId',value:'test:area:b'},{areaIds:new Set(['test:area:a'])})).toThrow();
  const profile={table:'charaProfiles' as const,path:'content.json',id:'test:character:a'};
  expect(()=>changeWorkingMember(copies,get(),profile,{kind:'set',field:'names',value:[{id:'alias',text:'别名'}]})).toThrow();
  expect(get()).toBe(initial);
  changeWorkingMember(copies,get(),trigger,{kind:'set',field:'on',value:{kind:'tick',every:3}});
  changeWorkingMember(copies,get(),profile,{kind:'set',field:'activeName',value:'alias'});
  changeWorkingMember(copies,get(),profile,{kind:'set',field:'names',value:[{id:'alias',text:'别名'}]});
  expect(read().triggerDefs[0].on.every).toBe(3);expect(read().charaProfiles[0]).toEqual({id:'test:character:a',names:[{id:'alias',text:'别名'}],activeName:'alias',avatars:[]});
});
it('preserves same-Init and same-Mod directory ownership and prevents cycles',async()=>{
  const {copies,get,read}=await fixture(),initial=get();
  const storyDirectories=new Map<string,{initId:string;parentId?:string}>(read().storyDirectories.map((x:{id:string;initId:string;parentId?:string})=>[x.id,x]));
  storyDirectories.set('other:story-directory:a',{initId:'test:init:a'});
  const context={storyDirectories,initIds:new Set(['test:init:a','test:init:b'])};
  const address={table:'storyDirectories' as const,path:'content.json',id:'test:story-directory:a'};
  for(const parent of ['test:story-directory:a','test:story-directory:b','test:story-directory:c','other:story-directory:a','test:story-directory:missing'])expect(()=>changeWorkingMember(copies,initial,address,{kind:'set',field:'parentId',value:parent},context)).toThrow();
  expect(()=>changeWorkingMember(copies,initial,address,{kind:'set',field:'initId',value:'test:init:b'},context)).toThrow(/子目录跨/);
  expect(get()).toBe(initial);
  changeWorkingMember(copies,initial,{...address,id:'test:story-directory:b'},{kind:'clear',field:'parentId'},context);
  expect(read().storyDirectories[1].parentId).toBeUndefined();
});
it('only modifies addressed payment and rejects stale collection witnesses or invalid union branches',async()=>{
  const {copies,get,read}=await fixture();
  const address={path:'content.json',table:'spots' as const,id:spot};
  const before=read().spots[0];
  changeSpotUpgradeCost(copies,get(),address,2,'two',{kind:'insert',index:0,value:{...cost,amount:{type:'const',value:0}}});
  expect(read().spots[0].levelUpgrades[0].paymentOptions[0]).toEqual(before.levelUpgrades[0].paymentOptions[0]);
  expect(read().spots[0].global).toBe(false);
  const accepted=get();
  expect(()=>changeSpotUpgradeCost(copies,accepted,address,2,'two',{kind:'remove',index:0,expected:cost})).toThrow(/变化/);
  expect(()=>changeWorkingCollectionMember(copies,accepted,address,'levelUpgrades',{kind:'insert',index:1,value:upgrades[0]})).toThrow(/唯一/);
  expect(get()).toBe(accepted);
  const at={path:'content.json',table:'enhancements' as const,id:enhancement};
  changeWorkingMember(copies,get(),at,{kind:'set',field:'attachment',value:{kind:'global'}});
  expect(read().enhancements[0].attachment).toEqual({kind:'global'});
  expect(()=>changeWorkingMember(copies,get(),at,{kind:'set',field:'attachment',value:{kind:'spot',spotId:'test:area:a'}})).toThrow();
});
it('writes singleton members without disturbing other root values',async()=>{
  const {copies,get,read}=await fixture();const initial=read();
  changeSettingMember(copies,get(),'characterPersistConfig',{kind:'set',field:'roster',value:'global'});
  expect(read().characterPersistConfig).toEqual({gacha:'init',roster:'global'});
  changeSettingMember(copies,get(),'characterPersistConfig',{kind:'clear',field:'roster'});
  expect(read()).toEqual(initial);
  expect(()=>changeSettingMember(copies,get(),'affectionConfig',{kind:'set',field:'maxLevel',value:-1})).toThrow();
  changeSettingMember(copies,get(),'affectionConfig',{kind:'set',field:'maxLevel',value:0});
  expect(read().affectionConfig).toEqual({maxLevel:0});
});
it('rejects self, cycle and missing parent references in the author scope',async()=>{
  const {copies,get,read}=await fixture();const initial=get();
  const address={table:'tags' as const,path:'content.json',id:'test:a'};
  const tags=new Map<string,{parent?:string}>([['test:a',{}],['test:b',{parent:'test:a'}]]);
  for(const parent of ['test:a','test:b','test:missing'])expect(()=>changeWorkingMember(copies,initial,address,{kind:'set',field:'parent',value:parent},{tags})).toThrow();
  expect(get()).toBe(initial);
  changeWorkingMember(copies,get(),{...address,id:'test:b'},{kind:'clear',field:'parent'},{tags});
  expect(read().tags[1].parent).toBeUndefined();
});
it('preserves resourceId identity and the other resource while editing optional members',async()=>{
  const {copies,get,read}=await fixture(),before=read(),initial=get();
  const address={table:'resourceDefinitions' as const,path:'content.json',id:'test:resource:b',pointer:'/resourceDefinitions/1'};
  expect(()=>changeWorkingResourceMember(copies,initial,address,{kind:'clear',field:'label'})).toThrow();
  changeWorkingResourceMember(copies,initial,address,{kind:'set',field:'order',value:0});
  expect(read().resourceDefinitions).toEqual([before.resourceDefinitions[0],{...before.resourceDefinitions[1],order:0}]);
  expect(()=>changeWorkingResourceMember(copies,initial,address,{kind:'clear',field:'order'})).toThrow(/修订/);
  changeWorkingResourceMember(copies,get(),address,{kind:'clear',field:'order'});expect(read().resourceDefinitions).toEqual(before.resourceDefinitions);
});

it('resource and ordinary member commands protect same-field recovery while permitting independent valid changes',async()=>{
  const {copies,get,read,io}=await fixture();
  const resource={table:'resourceDefinitions' as const,path:'content.json',id:'test:resource:b',pointer:'/resourceDefinitions/1'};
  const item={table:'items' as const,path:'content.json',id};
  const before=get(), initial=read();
  const pending=[{path:item.path,table:item.table,id:item.id,field:'name',baseRevision:before.revision,original:JSON.stringify(initial.items[0].name),raw:'{'},
    {path:resource.path,table:resource.table,id:resource.id,field:'label',baseRevision:before.revision,original:JSON.stringify(initial.resourceDefinitions[1].label),raw:'{'}];
  const accepted=copies.writeFrom(before,[],pending);
  expect(()=>changeWorkingMember(copies,accepted,item,{kind:'set',field:'name',value:'replace'})).toThrow(/待修正/);
  expect(()=>changeWorkingResourceMember(copies,accepted,resource,{kind:'set',field:'label',value:'replace'})).toThrow(/待修正/);
  expect(get()).toBe(accepted);
  const next=changeWorkingResourceMember(copies,accepted,resource,{kind:'set',field:'order',value:0});
  expect(next.fieldInputs).toEqual(pending);
  expect(read().resourceDefinitions[1]).toEqual({...initial.resourceDefinitions[1],order:0});
  const final=changeWorkingMember(copies,next,item,{kind:'set',field:'description',value:''});
  expect(final.fieldInputs).toEqual(pending);
  expect(read().items[0]).toEqual({...initial.items[0],description:''});
  await copies.flush(final);
  const reopened=new PackWorkingCopies();await reopened.restore(io);
  expect(reopened.get('edit')!.fieldInputs).toEqual(pending);
  expect(read(reopened.get('edit')!)).toEqual(read());
});

it('preserves real optional text, zero, false and reference values; rejects illegal null and required clear',async()=>{
  const {copies,get,read,io}=await fixture();
  const a={table:'resourceDefinitions' as const,path:'content.json',id:'test:resource:a'};
  const b={table:'spots' as const,path:'content.json',id:spot};
  const c={table:'items' as const,path:'content.json',id};
  const initial=get(), before=read();
  expect(changeWorkingResourceMember(copies,initial,a,{kind:'clear',field:'detailLabel'})).toBe(initial);
  changeWorkingResourceMember(copies,get(),a,{kind:'set',field:'detailLabel',value:''});
  changeWorkingResourceMember(copies,get(),a,{kind:'set',field:'order',value:0});
  expect(read().resourceDefinitions[0]).toEqual({...before.resourceDefinitions[0],detailLabel:'',order:0});
  expect(changeWorkingMember(copies,get(),b,{kind:'set',field:'global',value:false})).toBe(get());
  changeWorkingMember(copies,get(),c,{kind:'set',field:'iconPicId',value:'test:pic:a'});
  const current=get();
  expect(()=>changeWorkingResourceMember(copies,current,a,{kind:'set',field:'order',value:null} as never)).toThrow();
  expect(()=>changeWorkingMember(copies,current,c,{kind:'clear',field:'name'})).toThrow();
  expect(()=>changeWorkingMember(copies,current,c,{kind:'set',field:'maxStack',value:NaN})).toThrow();
  expect(get()).toBe(current);
  expect(read().items[0].iconPicId).toBe('test:pic:a');
  changeWorkingMember(copies,get(),c,{kind:'clear',field:'iconPicId'});
  changeWorkingResourceMember(copies,get(),a,{kind:'clear',field:'detailLabel'});
  await copies.flush(changeWorkingResourceMember(copies,get(),a,{kind:'clear',field:'order'}));
  expect(read()).toEqual(before);
  const reopened=new PackWorkingCopies();await reopened.restore(io);expect(read(reopened.get('edit')!)).toEqual(before);
});

it('refuses stale resource revisions, moved or replaced addresses, and ambiguous corrupt declarations',async()=>{
  const copies=new PackWorkingCopies();
  const x={resourceId:'test:resource:a',label:'A'}, y={resourceId:'test:resource:b',label:'B'};
  const first={path:'a.json',content:JSON.stringify({resourceDefinitions:[x,y],unchanged:'keep'})};
  const second={path:'b.json',content:JSON.stringify({resourceDefinitions:[]})};
  await copies.restore({loadWorkingCopies:async()=>[{baseline:[first,second],originalId:'test',recordId:'edit',source:'generated',revision:1,changes:{}}],saveWorkingCopy:async()=>{}});
  const get=()=>copies.get('edit')!;
  const address={path:first.path,table:'resourceDefinitions' as const,id:x.resourceId,pointer:'/resourceDefinitions/0'};
  const before=get();
  const changed=changeWorkingResourceMember(copies,before,address,{kind:'set',field:'order',value:1});
  for(const field of [{kind:'set',field:'label',value:'stale'},{kind:'set',field:'order',value:2}])expect(()=>changeWorkingResourceMember(copies,before,address,field as never)).toThrow(/修订/);
  expect(JSON.parse(workingFileText(changed,first))).toEqual({resourceDefinitions:[{...x,order:1},y],unchanged:'keep'});
  const damaged=copies.writeFrom(changed,[{path:second.path,text:'{'}]);
  expect(()=>changeWorkingResourceMember(copies,damaged,address,{kind:'set',field:'order',value:2})).toThrow();
  expect(get()).toBe(damaged);expect(workingFileText(damaged,first)).toBe(workingFileText(changed,first));
  const moved=copies.writeFrom(damaged,[{path:first.path,text:JSON.stringify({resourceDefinitions:[y]})},{path:second.path,text:JSON.stringify({resourceDefinitions:[x]})}]);
  expect(()=>changeWorkingResourceMember(copies,moved,address,{kind:'set',field:'order',value:2})).toThrow(/定位/);
  const returned=copies.writeFrom(moved,[{path:first.path,text:first.content},{path:second.path,text:second.content}]);
  expect(()=>changeWorkingResourceMember(copies,before,address,{kind:'set',field:'label',value:'stale'})).toThrow(/修订/);
  expect(get()).toBe(returned);expect(workingFileText(returned,first)).toBe(first.content);
});
