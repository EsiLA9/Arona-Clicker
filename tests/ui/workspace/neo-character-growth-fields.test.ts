// @vitest-environment happy-dom
import {expect,it} from 'vitest';
import {PackWorkingCopies,workingFileText,type PackWorkingCopy} from '../../../src/data-services/datapack/working-copy';
import {changeWorkingMember,type MemberValidationContext} from '../../../src/data-services/datapack/working-members';
import {neoCharacterGrowthFields} from '../../../src/ui/workspace/neo-character-growth-fields';
import type {EntityRow} from '../../../src/ui/workspace/entity-document';
import type {DatapackListField} from '../../../src/data-services/datapack/fragment-parser';
import type {UIContext} from '../../../src/ui/runtime/context';
import {createAuthoringProjectIndex} from '../../../src/data-services/authoring/authoring-project-index';
import {readProject} from '../../../src/data-services/datapack/project-source';
import {FolderPackSource} from '../../../src/data-services/datapack/source';
import {ModalManager} from '../../../src/ui/interaction/modal';

it('writes real growth members, preserves other declarations, validates referenced skills and cost shapes',async()=>{
 const char='test:character:a',variant='test:variant:a',skill='test:skill:a',favorite='test:favorite-item:a',weapon='test:unique-weapon:a',item='test:item:mat';
 const project=await readProject(new FolderPackSource(Object.entries({'datapack.json':{modName:'test',name:'Test',version:'1.0.0',dependencies:[]},'content.json':{items:[{id:item,name:'material',description:'',kind:'material'}]}}).map(([path,value])=>({path,read:async()=>new TextEncoder().encode(JSON.stringify(value))}))));
 const index=createAuthoringProjectIndex([{recordId:'edit',revision:1,label:'Test',project}]);
 const name={name:'角色',displayName:'角色',description:'',school:'test',rarity:'common'};
 const data={characters:[{id:char,...name,bond:{milestones:[{totalAffection:3,effects:[]}]}}],characterVariants:[{id:variant,proto:char,...name,progression:{skills:[{id:skill,name:'技能',maxLevel:5,levelCosts:[{item,amount:{type:'const',value:2}}]}],favoriteItem:favorite}}],favoriteItems:[{id:favorite,owner:variant,name:'爱用品',stages:[{tier:1,cost:{item,amount:{type:'const',value:3}},effects:[]}]}],uniqueWeapons:[{id:weapon,owner:variant,name:'专武',stars:[{star:1,effects:[]}]}]};
 const baseline=[{path:'content.json',content:JSON.stringify(data)}];let stored:PackWorkingCopy|undefined;
 const io={loadWorkingCopies:async()=>[stored??{baseline,originalId:'base',recordId:'edit',source:'generated' as const,revision:1,changes:{}}],saveWorkingCopy:async(c:PackWorkingCopy)=>{stored=c;}};
 const copies=new PackWorkingCopies();await copies.restore(io);const get=()=>copies.get('edit')!,read=(copy=get())=>JSON.parse(workingFileText(copy,baseline[0]));
 const gears=new Map([['test:gear:atk','attack'],['test:gear:def','defense'],['test:gear:special','special']]),trait='test:trait:a';
 const resources={itemIds:new Set([item]),resourceIds:new Set<string>(),favoriteOwners:new Map([[favorite,variant]]),weaponOwners:new Map([[weapon,variant]]),usedSkillIds:new Set([skill]),gearKinds:gears,traitIds:new Set([trait]),variantIds:new Set([variant,'test:variant:b']),progressionOwners:new Map([[favorite,[variant]]])} satisfies MemberValidationContext;
 const ctx={escapeHtml:(v:unknown)=>String(v).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/"/g,'&quot;'),nameOf:(_kind:string,id:string)=>id} as UIContext;
 const root=document.body.appendChild(document.createElement('main')),modal=new ModalManager();let scope:AbortController|undefined;
 const rowsFor=(table:DatapackListField)=>table==='items'?[{value:item,label:'材料'}]:table==='favoriteItems'?[{value:favorite,label:'爱用品'}]:table==='uniqueWeapons'?[{value:weapon,label:'专武'}]:table==='gears'?[...gears].map(([value,label])=>({value,label})):table==='traits'?[{value:trait,label:'特性'}]:[];
 const mount=(table:'characters'|'characterVariants'|'favoriteItems'|'uniqueWeapons',id:string,editable=true)=>{scope?.abort();scope=new AbortController();const copy=get(),value=read(copy)[table][0];
   const row={record:'edit',source:'测试包',table,key:id,label:value.name,path:'content.json',revision:copy.revision,value} as EntityRow;
   const page=neoCharacterGrowthFields(ctx,{row,editable,modal,rowsFor,resolve:(table,id)=>table==='gears'?{slot:gears.get(id)}:table==='favoriteItems'||table==='uniqueWeapons'?{owner:variant}:undefined,indexReady:()=>true,currentIndex:()=>index,mounted:()=>get()===copy,commit(field,value){try{changeWorkingMember(copies,copy,{table,id,path:'content.json'},(value===undefined?{kind:'clear',field}:{kind:'set',field,value}) as never,resources);return undefined;}catch(error){return String(error);}}})!;
   root.innerHTML=page.html;page.bind(root,scope.signal);
 };
 const input=(selector:string,value:string)=>{const node=root.querySelector<HTMLInputElement>(selector)!;expect(node).toBeTruthy();node.value=value;node.dispatchEvent(new Event('change',{bubbles:true}));};
 const click=(selector:string)=>root.querySelector<HTMLButtonElement>(selector)!.click();
 try{
   const initial=get();expect(()=>changeWorkingMember(copies,initial,{table:'favoriteItems',id:favorite,path:'content.json'},{kind:'set',field:'owner',value:'test:variant:b'},resources)).toThrow(/仍引用/);expect(get()).toBe(initial);
   expect(()=>changeWorkingMember(copies,initial,{table:'characterVariants',id:variant,path:'content.json'},{kind:'set',field:'affectionLevelCapByStar',value:[-1,3]},resources)).toThrow();
   expect(()=>changeWorkingMember(copies,initial,{table:'characterVariants',id:variant,path:'content.json'},{kind:'set',field:'affectionLevelCapByStar',value:[0.5]},resources)).toThrow();expect(get()).toBe(initial);
   changeWorkingMember(copies,initial,{table:'characterVariants',id:variant,path:'content.json'},{kind:'set',field:'affectionLevelCapByStar',value:[0,3]},resources);expect(read().characterVariants[0].affectionLevelCapByStar).toEqual([0,3]);
   mount('characters',char);input('[data-growth-member="totalAffection"]','7');expect(read().characters[0].bond.milestones[0].totalAffection).toBe(7);
   mount('characterVariants',variant);input('[data-growth-member="maxLevel"]','9');expect(read().characterVariants[0].progression.skills[0]).toEqual({...data.characterVariants[0].progression.skills[0],maxLevel:9});
   mount('characterVariants',variant);const before=get();click('[data-growth-action="remove"]');expect(get()).toBe(before);expect(root.querySelector('[data-growth-status]')?.textContent).toContain('仍引用');
   mount('characterVariants',variant);for(const [gear,slot] of gears)input(`[data-growth-select="gear:${slot}"]`,gear);click('[data-growth-action="gear"]');
   expect(read().characterVariants[0].progression.gearSlots).toEqual([...gears].map(([gear,slot])=>({gear,slot})));
   mount('characterVariants',variant);input('[data-growth-trait-new]',trait);click('[data-growth-action="addTrait"]');expect(read().characterVariants[0].progression.initialTraits).toEqual([trait]);
   mount('favoriteItems',favorite);click('[data-growth-cost]');const amount=document.querySelector<HTMLInputElement>('[data-working-list-field="amount"]')!;expect(amount).toBeTruthy();amount.value='6';amount.dispatchEvent(new Event('input',{bubbles:true}));document.querySelector<HTMLButtonElement>('[data-modal-action="commit-working-list"]')!.click();
   expect(read().favoriteItems[0].stages[0].cost,document.querySelector('[data-working-list-error]')?.textContent).toEqual({item,amount:{type:'const',value:6}});
   mount('uniqueWeapons',weapon);click('[data-growth-action="add"]');expect(read().uniqueWeapons[0].stars).toEqual([{star:1,effects:[]},{star:2,effects:[]}]);
   mount('favoriteItems',favorite,false);expect(root.querySelector('[data-growth-cost]')).toBeNull();expect(root.querySelector<HTMLInputElement>('[data-growth-member="tier"]')?.disabled).toBe(true);
   await copies.flush(get());const restored=new PackWorkingCopies();await restored.restore(io);expect(read(restored.get('edit')!)).toEqual(read());
 }finally{scope?.abort();modal.close();root.remove();}
});
