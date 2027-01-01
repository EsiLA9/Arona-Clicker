import { applyPlayTheme } from '../../../data-services/registry/play-theme';
/** Pure source selection. Display context and raw player selections determine declarations.
 * Neither this module nor its query wrapper reads a solved legacy theme. */
import type { Registry } from '../../../data-services/registry/registry';
import type { ColorGroupDef } from '../../../data-services/contracts/color';
import type { ThemeDef } from '../../../engine/types/theme';
import type { PlayerState } from '../../types/state';
import type { StoredCustomTheme } from '../../types/user-theme';
import type { GroupSpec, Issue, Role, ThemeSpec } from '../../../engine/theme-next/types';
import type { SurfaceSpec } from '../../../engine/theme-next/surface-contract';
import type { ComponentPlacementDef } from '../../../engine/types/theme';
import { compileContentTheme, type ThemeContentCompileCache } from './next-theme-content';
import type { CompileOptions, FieldMap, ThemeOwner } from '../../contracts/presentation/theme-content';
import type { ThemeDisplayContext, ThemeSelection, ThemeInput, RawThemeSource } from '../../contracts/presentation/theme-input';
import { customThemeBase, storedThemeDef } from './stored-theme-materialization';

type ThemeRegistry=Pick<Registry,'views'|'themes'|'areas'|'inits'|'characterVariants'|'enhancements'|'themeDesigns'|'colorEquipments'|'colorGroups'|'initOwnerOf'|'areaOwnerOf'|'characterVariantOwnerOf'|'themeDeclarationSource'>;
export interface ThemeTransientSources {
  preview?:RawThemeSource;
  story?:readonly {owner:string|null;source:RawThemeSource;sequence:number}[];
  temporary?:RawThemeSource;
}
function fromStored(stored:StoredCustomTheme,registry:ThemeRegistry):RawThemeSource {
  const base=customThemeBase(registry,stored);
  const {reach: _legacyReach, ...fields}=storedThemeDef(stored,base);
  return {sourceId:stored.id,sourceKind:'custom',type:'user-theme',revision:String(stored.updatedAt),scopes:stored.scopes,
    paletteUiEnabled:stored.paletteUiEnabled,backgroundLayerOrder:stored.backgroundLayerOrder,
    // Next expressly applies authored reach; Legacy's historical input keeps the base reach.
    theme:{...base, reach:stored.reach??base?.reach, ...fields}};
}
const missing=(issues:Issue[],key:string,code:string,ref?:string)=>issues.push({code,ownerId:key,path:'selection',refs:ref?[ref]:[]});
export function selectEntityThemeDeclaration(state:PlayerState,registry:ThemeRegistry,key:string,declared:ThemeDef|undefined,equipment:string|undefined,issues:Issue[],pack?:string):RawThemeSource|undefined{
  const attachment=state.themeAttachments?.[key];
  if(attachment?.enabled){
    const stored=state.customThemes?.[attachment.customThemeId];
    if(stored)return fromStored(stored,registry);
    missing(issues,key,'invalid-theme-attachment',attachment.customThemeId)
  }
  const slot=state.entityThemeSlots?.[key];
  if(slot?.kind==='custom'){
    if(slot.customTheme)return {sourceId:key,sourceKind:'custom',theme:slot.customTheme,type:'entity-slot'};
    missing(issues,key,'invalid-custom-slot');
    return;
  }
  if(slot?.kind==='design'){
    const id=slot.designId;
    const design=id&&registry.themeDesigns.get(id);
    if(id&&design&&(state.entityThemeDesignsOwned?.[key]??[]).includes(id))return {sourceId:id,sourceKind:'design',theme:design.theme,type:'theme-design'};
    missing(issues,key,'unowned-or-missing-design',id);
    return;
  }
  if(equipment){
    const e=registry.colorEquipments.get(equipment);
    // Equipped state is authoritative game mutation result, not arbitrary requested equipment.
    if(e)return {sourceId:e.id,sourceKind:'equipment',theme:e.theme??{colorGroupId:e.colorGroupId},type:'color-equipment',declarationId:e.themeId};
    missing(issues,key,'missing-equipped-theme',equipment);
  }
  if(slot?.kind==='equipment')return;
  if(declared)return {sourceId:key,sourceKind:'declared-default',theme:declared,type:key.split(':')[0],pack};
}
function playerTheme(state:PlayerState,registry:ThemeRegistry,selection:ThemeSelection,issues:Issue[]):RawThemeSource|undefined {
  const player=state.activeTheme;
  if(player?.kind==='color-group'){
    if(registry.colorGroups.has(player.id)&&state.groupsOwned?.includes(player.id))return {sourceId:player.id,sourceKind:'color-group',type:'color-group',theme:{colorGroupId:player.id}};
    missing(issues,'player','unowned-or-missing-group',player.id);
  }
  if(player?.kind==='custom'){
    const stored=state.customThemes?.[player.id];
    if(stored&&state.userTheme?.enabled!==false&&selection.customThemeAvailable!==false)return fromStored(stored,registry);
    missing(issues,'player','unavailable-custom-theme',player.id);
  }
}
const accents=['#3b82f6','#0ea5e9','#6366f1','#8b5cf6','#db2777','#e11d48','#ea580c','#ca8a04','#059669','#0f766e'];
function accent(kind:string,id:string|undefined){let h=2166136261;for(const c of kind+':'+(id??'empty'))h=Math.imul(h^c.charCodeAt(0),16777619);return accents[(h>>>0)%accents.length]}
function mergeLayers(a:ThemeDef['background'],b:ThemeDef['background']):ThemeDef['background']{
  if(!a&&!b)return;
  const out=[...(a??[])];const existing=new Map(out.flatMap((l,i)=>l.id?[[l.id,i] as const]:[]));
  for(const l of b??[]){const index=l.id?existing.get(l.id):undefined;if(index!==undefined)out[index]=l;else{if(l.id)existing.set(l.id,out.length);out.push(l)}}
  return out;
}

export function selectThemeInput(display:ThemeDisplayContext,selection:ThemeSelection,registry:ThemeRegistry,state:PlayerState,transients:ThemeTransientSources={},cache?:ThemeContentCompileCache, readPresentation?: (state: Readonly<PlayerState>, key: string, sceneOnly?: boolean) => {theme?:ThemeDef;themeId?:string} | undefined):ThemeInput {
  const issues:Issue[]=[];
  const areaId=display.mode==='game'?display.areaId??state.currentAreaId??undefined:display.areaId;
  const area=areaId?registry.areas.get(areaId):undefined;
  // Virtual display area owns its Init; never mutate real player location.
  let initId=area?.initId??display.initId??(display.mode==='game'?state.activeInit??undefined:undefined);
  let local:RawThemeSource|undefined;
  const declared = (key: string, fallback: ThemeDef | undefined, themeId?: string) => readPresentation?.(state,key,selection.sceneOnly) ?? {theme:fallback,themeId};
  const choose = (key:string, source:{theme?:ThemeDef;themeId?:string}, equipment?:string, pack?:string) => {
    const result=selection.sceneOnly ? (source.theme ? {sourceId:key,sourceKind:'declared-default',type:key.split(':')[0],pack,theme:source.theme} : undefined) : selectEntityThemeDeclaration(state,registry,key,source.theme,equipment,issues,pack);
    return result?.sourceKind === 'declared-default' ? {...result,declarationId:source.themeId} : result;
  };
  const initDecl=(id:string|undefined)=>{
    const def=id?registry.inits.get(id):undefined;
    const declaration = id && effectiveDeclared('init:'+id,def?.theme,def?.themeId,def?.playPresentation);
    return declaration&&declaration.theme&&id?{sourceId:'init:'+id,sourceKind:'init',type:'init',pack:registry.initOwnerOf(id),theme:declaration.theme,declarationId:declaration.themeId}:undefined;
  };
  const effectiveDeclared=(key:string,base:ThemeDef|undefined,themeId:string|undefined,play:import('../../../data-services/contracts/play-view').PlayPresentation|undefined)=>{
   const current=declared(key,base,themeId);
   const theme=display.mode==='game'&&play?applyPlayTheme(current.theme,play,registry,key):current.theme;
   return theme===current.theme?current:{...current,theme};
  };
  const declaredArea=area&&choose('area:'+area.id,effectiveDeclared('area:'+area.id,area.theme,area.themeId,area.playPresentation),undefined,registry.areaOwnerOf(area.id));
  if(display.mode==='editor'){
    local=selection.override;
    initId=undefined;
  }else if(display.mode==='selector'){
    local=selection.sceneOnly?undefined:playerTheme(state,registry,selection,issues);
    const kind=display.selectorKind??'init',focus=display.focusId;
    if(kind==='init'){
      initId=focus;
      const chosen=selection.sceneOnly?initDecl(focus):focus&&choose('init:'+focus,declared('init:'+focus,registry.inits.get(focus)?.theme,registry.inits.get(focus)?.themeId),undefined,registry.initOwnerOf(focus));
      // Selector focus overrides its own authored background/roles, with a matching restored area only.
      if(chosen){
        const variant=chosen.theme.backgroundVariants?.find(v=>v.id===display.variant);
        local={...chosen,theme:{...chosen.theme,background:mergeLayers(local?.theme.background,variant?.layers??chosen.theme.background),backgroundVariants:undefined}};
      }
      const resumed=!selection.sceneOnly&&display.includeResumedArea!==false&&display.resumedAreaId?registry.areas.get(display.resumedAreaId):undefined;
      if(resumed&&resumed.initId===focus){
        const r=choose('area:'+resumed.id,declared('area:'+resumed.id,resumed.theme,resumed.themeId),undefined,registry.areaOwnerOf(resumed.id));
        if(r)local={...r,theme:{...r.theme,background:mergeLayers(local?.theme.background,r.theme.background),presentation:r.theme.presentation??local?.theme.presentation}};
      }
    }else{
      initId=undefined;
      const def=focus?registry.enhancements.get(focus):undefined;
      const chosen=focus&&choose('enhancement:'+focus,declared('enhancement:'+focus,def?.theme,def?.themeId));
      if(chosen)local=chosen;
      else if(focus){
        // No declared theme: retain base appearance, substitute only the selector's stable accent.
        const color=accent(kind,focus);
        local={sourceId:'enhancement:'+focus,sourceKind:'selector-accent',type:'enhancement',theme:{...local?.theme,nodes:{...local?.theme.nodes,accent:color,highlight:color}}};
      }
    }
  }else{
    local=declaredArea||undefined;
    if(!selection.sceneOnly){
      local=playerTheme(state,registry,selection,issues)??local;
      const character=display.characterId?registry.characterVariants.get(display.characterId):undefined;
      if(character){
        const own=state.roster?.[character.id];
        if(own){
          const source=declared('variant:'+character.id,character.theme,character.themeId);
          const chosen=choose('variant:'+character.id,{...source,theme:source.theme??(character.colorGroupId?{colorGroupId:character.colorGroupId}:undefined)},own.colorEquipment??undefined,registry.characterVariantOwnerOf(character.id));
          if(chosen)local=chosen;
        }else missing(issues,character.id,'unowned-character-theme');
      }
      const story=transients.story?.filter(s=>display.owner!==undefined&&s.owner===display.owner).sort((a,b)=>b.sequence-a.sequence)[0];
      local=selection.override??transients.preview??story?.source??transients.temporary??local;
    }
  }
  const effectiveInit=initDecl(initId),groups=new Map<string,GroupSpec>();
  const fieldMaps:FieldMap[]=[];
  const compile=(source:RawThemeSource|undefined)=>{
    if(!source)return;
    const theme=source.theme;const group=source.group??(theme.colorGroupId?registry.colorGroups.get(theme.colorGroupId):undefined);
    // Revision includes actual immutable definition, so same-ID adopted replacement invalidates the clone.
    const content=JSON.stringify([theme,group]);
    let signature=2166136261;for(let i=0;i<content.length;i++)signature=Math.imul(signature^content.charCodeAt(i),16777619);
    const revision=JSON.stringify([display.contentRevision,display.sessionRevision,source.revision??null,signature>>>0]);
    const kind=source.type??source.sourceKind??'runtime';
    const entity=source.sourceId.startsWith(kind+':')?source.sourceId.slice(kind.length+1):source.sourceId;
    const adopted=source.declarationId ? registry.themeDeclarationSource('theme',source.declarationId) : registry.themeDeclarationSource(kind,entity);
    const groupAdopted=group?registry.themeDeclarationSource('color-group',group.id):undefined;
    const pack=adopted?adopted.modName+'@'+adopted.version:source.pack;
    const groupOwner:ThemeOwner|undefined=group?{id:group.id,type:'color-group',pack:source.group?source.pack:groupAdopted?groupAdopted.modName+'@'+groupAdopted.version:undefined}:undefined;
    const owner:ThemeOwner={id:source.sourceId,type:kind,pack,declarationId:source.declarationId};
    const options:CompileOptions={scopes:source.scopes,backgroundLayerOrder:source.backgroundLayerOrder,paletteUiEnabled:source.paletteUiEnabled,variant:display.variant,groupOwner};
    let converted=cache?cache.compile(theme,owner,revision,group,options):compileContentTheme(theme,owner,revision,group,options);
    if(converted.group){
      // Preserve raw definition identity; isolate conflicting author draft group and adopted group
      // within this one snapshot rather than modifying either source.
      const prior=groups.get(converted.group.id);
      if(prior&&JSON.stringify(prior)!==JSON.stringify(converted.group)&&source.group){
        const id=converted.group.id+'/preview/'+revision;
        converted={...converted,group:{...converted.group,id},spec:{...converted.spec,groupId:id}};
      }
      groups.set(converted.group!.id,converted.group!);
    }
    issues.push(...converted.issues);fieldMaps.push(...converted.fieldMap);return converted
  };
  const initContent=compile(effectiveInit),localContent=compile(local);
  return {display:{...display,areaId:area?.id??display.areaId,initId},local:localContent?.spec,init:initContent?.spec,groups,
    sourceKind:local?.sourceKind??'system',sourceId:local?.sourceId,issues,fieldMaps,definition:local?.theme,
    override:local,components:localContent?.components??[],localContent,initContent};
}
