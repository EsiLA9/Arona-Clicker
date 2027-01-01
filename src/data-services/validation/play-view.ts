import { parseColor } from '../../engine/core/color';
import type { Datapack } from '../contracts/datapack';
import type { PlayPresentationFields, PlayPresentation } from '../contracts/play-view';
import { parseEntityId } from '../../engine/core/entity-id';
import { roles } from '../../engine/theme-next/types';
import { isPicRef } from '../contracts/pic';
import { RegistryError } from './registry-error';

const record = (v:unknown):v is Record<string,unknown> => !!v && typeof v==='object' && !Array.isArray(v);
const slotKinds:Readonly<Record<string,readonly string[]>>={
 hud:['gameHud'],'left.hero':['areaHero'],'left.body':['areaNavigation'],
 'center.header':['areaTitle','hidden'],'center.body':['chat'],'center.action':['storyClick'],'right.body':['facilities']
};
export function validatePlayPresentation(value:unknown,path:string,view=false):void {
 const fail=(field:string,why:string):never=>{throw new RegistryError(path+'.'+field+': '+why)};
 if(!record(value))return fail('value','expected object');
 const allowed=['themeId','colorId','roles','art','slots',...(view?['id','name']:['viewId'])];
 for(const key of Object.keys(value))if(!allowed.includes(key))fail(key,'unknown field');
 const ref=(id:unknown,type:string,field:string)=>{
  if(typeof id!=='string'||(type==='pic'?!isPicRef(id):parseEntityId(id)?.type!==type))fail(field,'invalid '+type+' reference');
 };
 if(view && (typeof value.name!=='string'||!value.name.trim()))fail('name','expected non-empty name');
 for(const [field,kind] of [['viewId','view'],['themeId','theme'],['colorId','colorgroup']])if(value[field]!==undefined)ref(value[field],kind,field);
 if(value.roles!==undefined){
  if(!record(value.roles))return fail('roles','expected object');
  for(const [key,color] of Object.entries(value.roles)){
   if(!roles.includes(key as typeof roles[number]))fail('roles.'+key,'unknown semantic color');
   if(!record(color)||!(color.kind==='literal'&&typeof color.hex==='string'&&!!parseColor(color.hex)&&Object.keys(color).every(k=>k==='kind'||k==='hex')||color.kind==='slot'&&typeof color.id==='string'&&!!color.id.trim()&&Object.keys(color).every(k=>k==='kind'||k==='id')))fail('roles.'+key,'invalid paint color');
  }
 }
 if(value.art!==undefined){
  if(!record(value.art))return fail('art','expected object');
  for(const [key,art] of Object.entries(value.art)){
   if(!['areaHero','areaInnerHero'].includes(key))fail('art.'+key,'unknown picture purpose');
   if(art==='none')continue;
   if(!record(art))return fail('art.'+key,'expected Pic use or none');
   if(Object.keys(art).some(k=>!['picId','focus'].includes(k)))fail('art.'+key,'unknown picture field');
   ref(art.picId,'pic','art.'+key+'.picId');
   if(art.focus!==undefined&&(!Array.isArray(art.focus)||art.focus.length!==2||art.focus.some(v=>typeof v!=='number'||!Number.isFinite(v)||v<0||v>1)))fail('art.'+key+'.focus','expected normalised pair');
  }
 }
 if(value.slots!==undefined){
  if(!record(value.slots))return fail('slots','expected object');
  for(const [key,slot] of Object.entries(value.slots)){
   if(!Object.prototype.hasOwnProperty.call(slotKinds,key))fail('slots.'+key,'unknown slot');
   if(!record(slot)||typeof slot.kind!=='string'||!slotKinds[key].includes(slot.kind))return fail('slots.'+key,'unsupported component');
   const allowed=slot.kind==='areaTitle'?['kind','title']:['kind'];
   if(Object.keys(slot).some(k=>!allowed.includes(k))||slot.title!==undefined&&typeof slot.title!=='string')fail('slots.'+key,'invalid component parameters');
  }
 }
}
export function validatePlayDeclarations(dp:Datapack):void{
 for(const view of dp.views??[])validatePlayPresentation(view,'views/'+view.id,true);
 for(const [table,rows] of [['inits',dp.inits],['areas',dp.areas]] as const)
  for(const row of rows??[])if(row.playPresentation!==undefined)validatePlayPresentation(row.playPresentation,table+'/'+row.id+'/playPresentation');
}
export function checkPlayReferences(value:PlayPresentationFields|PlayPresentation,path:string,known:{views:ReadonlyMap<string,unknown>;themes:ReadonlyMap<string,unknown>;colorGroups:ReadonlyMap<string,unknown>;pics:ReadonlyMap<string,unknown>}):void{
 const check=(id:string|undefined,table:keyof typeof known,field:string)=>{if(id&&!known[table].has(id))throw new RegistryError(path+'.'+field+': unknown '+table+' '+id)};
 if('viewId' in value)check(value.viewId,'views','viewId');
 check(value.themeId,'themes','themeId');check(value.colorId,'colorGroups','colorId');
 for(const [key,art] of Object.entries(value.art??{}))if(art&&art!=='none')check(art.picId,'pics','art.'+key+'.picId');
}
