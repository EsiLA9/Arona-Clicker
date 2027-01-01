import {paletteDocumentIssues} from '../../engine/theme-next/palette-document';
import {parseColor} from '../../engine/core/color';
import { playPresentationDeclarations } from './play-view';
import type { PlayPresentation,PlayViewDef } from '../contracts/play-view';
import type { ColorGroupDef,ResolvedThemeDeclaration,ThemeDeclaration } from '../contracts/color';
import type { ThemeDef,PresentationDef,PresentationHostDef } from '../../engine/types/theme';
import type { PaintColor, Slot } from '../../engine/contracts/theme-palette';
import { RegistryError } from '../validation/registry-error';

/** Theme inheritance merges only declared surface owners/fields, never arrays. */
export function inheritTheme(base:ThemeDef,own:ThemeDef):ThemeDef{
 const result={...base,...own};
 if(base.presentation&&own.presentation){
  const from=base.presentation,patch=own.presentation;
  const hosts=new Map((from.hosts??[]).map(h=>[h.id,h]));
  for(const h of patch.hosts??[]){
   const previous=hosts.get(h.id);
   if(!previous){hosts.set(h.id,h);continue}
   const states={...previous.states,...h.states};
   for(const key of Object.keys(h.states??{}) as (keyof NonNullable<PresentationHostDef['states']>)[])
    states[key]={...previous.states?.[key],...h.states?.[key]};
   hosts.set(h.id,{...previous,...h,...(Object.keys(states).length?{states}:{})});
  }
  const presentation:PresentationDef={...from,...patch};
  if(patch.hosts!==undefined)presentation.hosts=hosts.size?[...hosts.values()]:[];
  result.presentation=presentation;
 }
 return result;
}
function slots(group:ColorGroupDef|undefined):readonly Slot[]{
 if(!group)return [];
 // The compiler's legacy IDs are deterministic and include the actual group
 // declaration, not inferred positional correspondence between two groups.
 return group.paletteV2?.entries.map(s=>({...s,id:s.id.startsWith(group.id+'/')?s.id:group.id+'/'+s.id}))
  ??group.slots.flatMap((s,i)=>parseColor(s.color)?[{id:group.id+'/legacy/'+JSON.stringify(group.slots)+'/'+i,role:s.role,color:{kind:'literal',hex:s.color}} as Slot]:[]);
}
/** Whole-scheme replacement removes inherited roots and rebinds only identifiable
 * group/local slot references in retained local surfaces. Literal paint stays authored. */
export function replaceThemeColor(theme:ThemeDef,colorId:string,groups:ReadonlyMap<string,ColorGroupDef>,owner:string):ThemeDef{
 const group=groups.get(colorId);
 if(!group)throw new RegistryError(owner+'.colorId: unknown color group '+colorId);
 const invalid=paletteDocumentIssues(group,colorId)[0];
 if(invalid)throw new RegistryError(owner+'.colorId/'+invalid.path+': '+invalid.code+' '+invalid.refs.join(', '));
 if(theme.colorGroupId===colorId&&!theme.palette&&!theme.paletteV2&&!theme.tokens&&!theme.nodes&&!theme.roleColors)return theme;
 const old=[...(theme.paletteV2?.entries??[]),...slots(theme.colorGroupId?groups.get(theme.colorGroupId):undefined)],next=slots(group);
 const {palette:_p,paletteV2:_v,tokens:_t,nodes:_n,roleColors:_r,colorGroupId:_g,...surface}=theme;
 const hosts=surface.presentation?.hosts?.map(host=>{
  const local=host.localTheme;if(!local)return host;
  const localIds=new Set(local.paletteV2?.entries.map(s=>s.id)??[]);
  const remap=(color:PaintColor,path:string):PaintColor=>{
   if(color.kind==='literal'||localIds.has(color.id))return color;
   const prior=old.find(s=>s.id===color.id);
   const targets=prior?.role?next.filter(s=>s.role===prior.role&&s.enabled!==false):[];
   if(targets.length===1)return {kind:'slot',id:targets[0].id};
   if(next.some(s=>s.id===color.id&&s.enabled!==false))return color;
   throw new RegistryError(owner+'.'+path+': cannot rebind inherited color slot '+color.id);
  };
  return {...host,localTheme:{...local,
   ...(local.paletteV2?{paletteV2:{...local.paletteV2,entries:local.paletteV2.entries.map(s=>({...s,color:remap(s.color,'hosts/'+host.id+'/palette/'+s.id)}))}}:{}),
   ...(local.roleColors?{roleColors:Object.fromEntries(Object.entries(local.roleColors).map(([role,c])=>[role,remap(c,'hosts/'+host.id+'/roles/'+role)]))}:{})}};
 });
 return {...surface,colorGroupId:colorId,...(hosts?{presentation:{...surface.presentation,hosts}}:{})};
}
export function resolveThemeDeclarations(raw:ReadonlyMap<string,ThemeDeclaration>,groups:ReadonlyMap<string,ColorGroupDef>,strict=true):Map<string,ResolvedThemeDeclaration>{
 const resolved=new Map<string,ResolvedThemeDeclaration>(),active:string[]=[];
 const visit=(id:string):ResolvedThemeDeclaration|undefined=>{
  const cached=resolved.get(id);if(cached)return cached;
  const def=raw.get(id);
  if(!def){if(strict)throw new RegistryError('Missing base theme '+[...active,id].join(' -> '));return}
  if(active.includes(id)){if(strict)throw new RegistryError('Theme inheritance cycle '+[...active,id].join(' -> '));return}
  active.push(id);
  try{
   const parent=def.baseThemeId?visit(def.baseThemeId):undefined;
   if(def.baseThemeId&&!parent&&!strict)return;
   let theme=inheritTheme(parent?.theme??{},def.theme??{});
   if(def.colorId)theme=replaceThemeColor(theme,def.colorId,groups,id);
   const row={...def,theme};resolved.set(id,row);return row;
  }catch(error){if(strict)throw error;return undefined}
  finally{active.pop()}
 };
 for(const id of raw.keys())visit(id);
 return resolved;
}

/** Explicit new fields change only the authored declaration at this scope.
 * Existing player/character/story source selection runs afterwards unchanged. */
export function applyPlayTheme(base:ThemeDef|undefined,declaration:PlayPresentation|undefined,
 sources:{views:ReadonlyMap<string,PlayViewDef>;themes:ReadonlyMap<string,ThemeDeclaration>;colorGroups:ReadonlyMap<string,ColorGroupDef>},owner:string):ThemeDef|undefined{
 let theme=base;
 for(const {fields,source} of playPresentationDeclarations(declaration,sources.views)){
  if(fields.themeId){
   const next=sources.themes.get(fields.themeId)?.theme;
   if(next)theme=inheritTheme(theme??{},next);
  }
  if(fields.colorId)theme=replaceThemeColor(theme??{},fields.colorId,sources.colorGroups,source??owner);
  if(fields.roles&&Object.keys(fields.roles).length)theme={...theme,roleColors:{...theme?.roleColors,...fields.roles}};
 }
 return theme;
}
