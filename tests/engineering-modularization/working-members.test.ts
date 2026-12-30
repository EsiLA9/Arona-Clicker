import {expect,it} from 'vitest';
import {PackWorkingCopies, workingFileText, type PackWorkingCopy} from '../../src/data-services/datapack/working-copy';
import {changeWorkingMember,changeWorkingCollectionMember,changeSpotUpgradeCost,changeSettingMember} from '../../src/data-services/datapack/working-members';

const id='test:item:sample', spot='test:spot:sample', enhancement='test:enhancement:sample';
const cost={type:'resource' as const,resourceId:'credit',amount:{type:'const' as const,value:1}};
const upgrades=[{level:2,paymentOptions:[{id:'one',costs:[cost]},{id:'two',costs:[]}],effects:[]}];
async function fixture(){
  const baseline=[{path:'content.json',content:JSON.stringify({
    items:[{id,name:'物品',description:'说明',type:'material',rarity:'common',maxStack:10,extra:{keep:true}}],
    spots:[{id:spot,areaId:'test:area:home',name:'设施',description:'说明',tags:[],purchaseOptions:[],levelUpgrades:upgrades,maxLevel:2,global:false}],
    enhancements:[{id:enhancement,name:'强化',description:'说明',effects:[],autoApply:false,attachment:{kind:'area',areaId:'test:area:home'}}],
    characterPersistConfig:{gacha:'init'}, affectionConfig:{maxLevel:5},
    tags:[{id:'test:a',name:'甲'},{id:'test:b',name:'乙',parent:'test:a'}]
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
