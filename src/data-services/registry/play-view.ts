import type { PlayPresentation, PlayPresentationFields, PlayViewDef,PlaySlots } from '../contracts/play-view';

/** A projection of committed owners, not a mutable UI stack. */
export interface PlayViewLayer { owner:string; declaration?:PlayPresentation; defaults?:PlayPresentationFields }
const defaults:Required<PlaySlots>={hud:{kind:'gameHud'},'left.hero':{kind:'areaHero'},'left.body':{kind:'areaNavigation'},'center.header':{kind:'areaTitle'},'center.body':{kind:'chat'},'center.action':{kind:'storyClick'},'right.body':{kind:'facilities'}};
type Slot=keyof PlaySlots;
export interface EffectivePlayView {
 slots:Required<PlaySlots>;
 art:NonNullable<PlayPresentationFields['art']>;
 /** Keep declaration boundaries; theme selection resolves these in the original source scope. */
 colors:ReadonlyArray<{owner:string;source:string;values:Pick<PlayPresentationFields,'themeId'|'colorId'|'roles'>}>;
 sources:Readonly<Record<string,string>>;
 keys:Readonly<Record<Slot,string>>;
}
export function playPresentationDeclarations(declaration:PlayPresentation|undefined,views:ReadonlyMap<string,PlayViewDef>):readonly {source?:string;fields:PlayPresentationFields}[]{
 if(!declaration)return [];
 const shared=declaration.viewId?views.get(declaration.viewId):undefined;
 return [...(shared?[{source:shared.id,fields:shared}]:[]),{fields:declaration}];
}
export function resolvePlayView(layers:readonly PlayViewLayer[],views:ReadonlyMap<string,PlayViewDef>):EffectivePlayView {
 const slots={...defaults},art:EffectivePlayView['art']={},sources:Record<string,string>={},owners:Partial<Record<Slot,string>>={},colors:Array<EffectivePlayView['colors'][number]>=[];
 for(const k of Object.keys(slots))sources['slots.'+k]='builtin';
 const apply=(owner:string,source:string,def:PlayPresentationFields|undefined)=>{
  if(!def)return;
  for(const [key,value] of Object.entries(def.slots??{}))if(value!==undefined){
   Object.assign(slots,{[key]:value});owners[key as Slot]=owner;sources['slots.'+key]=source;
  }
  for(const [key,value] of Object.entries(def.art??{}))if(value!==undefined){Object.assign(art,{[key]:value});sources['art.'+key]=source;}
  const {themeId,colorId,roles}=def;
  if(themeId!==undefined||colorId!==undefined||roles!==undefined)colors.push({owner,source,values:{themeId,colorId,roles}});
 };
 for(const l of layers){
  apply(l.owner,l.owner+'/builtin',l.defaults);
  for(const entry of playPresentationDeclarations(l.declaration,views))apply(l.owner,entry.source??l.owner,entry.fields);
 }
 const keys=Object.fromEntries(Object.entries(slots).map(([key,value])=>[key,JSON.stringify([owners[key as Slot]??'builtin',key,value.kind])])) as Record<Slot,string>;
 return {slots,art,colors,sources,keys};
}
