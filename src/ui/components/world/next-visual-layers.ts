import type {EffectivePlayView} from '../../../data-services/registry/play-view';
import { areaPlayView } from '../../workspace/play-view';
import { getAreaReveal } from '../tooltip/tooltip-reveal';
import { applyPlayTheme } from '../../../data-services/registry/play-theme';
import type { BackgroundLayerDef, ThemeDef } from '../../../engine/types/theme';
import type { Issue } from '../../../engine/theme-next/types';
import type { SurfaceSpec, SurfaceState } from '../../../engine/theme-next/surface-contract';
import { isDirectUrl,isPicRef } from '../../../data-services/contracts/pic';
import { compileContentTheme } from '../../../arona-clicker/services/presentation/next-theme-content';
import { authoredLayers,normalizeLayerGeometry,safeImageUrl } from '../../presentation/next-surfaces';
import type { UIContext } from '../../runtime/context';
import { characterFacts } from '../../presentation/character-facts';

import type { NextVisualStack, NextVisualLayer } from '../../presentation/next-visual-contracts';
export type { NextPageVisualModel, NextVisualStack, NextVisualLayer } from '../../presentation/next-visual-contracts';
type Entity=NextVisualStack['entity'];
type Report=(code:string,path:string,refs?:readonly string[])=>void;

// Qualification is confined to Play. Existing Next's general surface ownership and
// default duplicate policy are untouched. IDs are assigned before compilation may
// reject a layer; a named layer retains identity through ordinary reorder/geometry edits.
const named=(id:string)=>id==='system-color-background'||id==='@semantic-base'?id:JSON.stringify(['id',id]);
const order=(ids:string[]|undefined)=>ids?.map(named);
// Keep anonymous identity readable without putting an entire inline bitmap
// into each managed DOM key. Actual paint/resource comparisons remain exact.
function anonymousValue(value:string):string{
  if(value.length<=120)return value;
  let hash=2166136261;
  for(let i=0;i<value.length;i++)hash=Math.imul(hash^value.charCodeAt(i),16777619);
  return value.length+':'+(hash>>>0).toString(16);
}
function qualify<T extends BackgroundLayerDef>(layers:readonly T[]|undefined,path:string,issue:Report):T[]|undefined{
  const seen=new Set<string>();
  return layers?.map((layer,index)=>{
    const id=layer.id;
    const duplicate=!!id&&seen.has(id);
    if(duplicate)issue('duplicate-layer',path,[id!]);
    if(id)seen.add(id);
    const key=id&&!duplicate?named(id):JSON.stringify([duplicate?'duplicate':'anonymous',path,index,id??'',layer.kind,anonymousValue(layer.value)]);
    return {...layer,id:key};
  });
}
function qualifiedTheme(raw:ThemeDef,issue:Report):ThemeDef{
  const presentation=raw.presentation;
  if(!presentation)return {...raw,background:qualify(raw.background,'background',issue)};
  // Regions may be interleaved in one declaration array. Count duplicates within
  // the actual region rather than incorrectly across separate visual hosts.
  const regions=new Map<string,{layer:NonNullable<typeof presentation.layers>[number];index:number}[]>();
  for(const [index,layer] of (presentation.layers??[]).entries()){
    const entries=regions.get(layer.region)??[];entries.push({layer,index});regions.set(layer.region,entries);
  }
  const regional=new Map<number,NonNullable<typeof presentation.layers>[number]>();
  for(const [region,entries] of regions){
    const layers=qualify(entries.map(e=>e.layer),'presentation/layers/'+region,issue)!;
    for(const [i,entry] of entries.entries())regional.set(entry.index,layers[i]);
  }
  return {...raw,
    background:qualify(raw.background,'background',issue),
    backgroundVariants:raw.backgroundVariants?.map((variant,index)=>({...variant,layers:qualify(variant.layers,'backgroundVariants/'+index,issue)??[]})),
    presentation:{...presentation,
      hosts:presentation.hosts?.map((host,index)=>{
        const path='presentation/hosts/'+index;
        return {...host,layers:qualify(host.layers,path+'/layers',issue),layerOrder:order(host.layerOrder),
          states:host.states&&Object.fromEntries(Object.entries(host.states).flatMap(([name,state])=>!state?[]:[[name,{...state,
            layers:qualify(state.layers,path+'/states/'+name+'/layers',issue),layerOrder:order(state.layerOrder)}]]))};
      }),
      panels:presentation.panels?.map((panel,index)=>({...panel,layers:qualify(panel.layers,'presentation/panels/'+index,issue)})),
      layers:presentation.layers?.map((_,i)=>regional.get(i)!),
    }};
}
function rawSource(theme:ThemeDef,host:string):string{
  const hosts=theme.presentation?.hosts??[];
  const h=hosts.findIndex(row=>row.id===host);
  if(h>=0&&hosts[h].layers!==undefined)return 'presentation/hosts/'+h+'/layers';
  if(host==='global'&&theme.background!==undefined)return 'background';
  const panels=theme.presentation?.panels??[];
  const p=panels.findIndex(row=>row.region===host&&row.layers!==undefined);
  if(p>=0)return 'presentation/panels/'+p+'/layers';
  if(theme.presentation?.layers?.some(row=>row.region===host))return 'presentation/layers/'+host;
  return 'host/'+host;
}
function hasStack(surface:SurfaceSpec|undefined,state:SurfaceState):surface is SurfaceSpec{
  if(!surface)return false;
  const patch=surface.states?.[state];
  return surface.base.layers!==undefined||surface.base.clearBase===true||surface.base.opacity===0
    ||patch?.layers!==undefined||patch?.clearBase===true;
}
function resolveStack(part:string,entity:Entity,theme:ThemeDef|null|undefined,compiled:ReturnType<typeof compileContentTheme>|undefined,
  priority:readonly string[],issues:readonly Issue[],state:SurfaceState):NextVisualStack{
  const sourceIssues=[...issues];
  const issue:Report=(code,path,refs=[])=>sourceIssues.push({code,ownerId:entity.id,path,refs});
  const surfaces=compiled?.spec.surfaces??[];
  const surface=priority.map(host=>surfaces.find(row=>row.hostId===host)).find(s=>hasStack(s,state));
  const fallback:NextVisualStack={part,entity,source:'none',hostId:priority[0],opacity:1,cleared:false,layers:[],issues:sourceIssues};
  if(!theme||!surface)return fallback;
  const source=rawSource(theme,surface.hostId);
  const patch=surface.states?.[state];
  let opacity=patch?.opacity??surface.base.opacity??1;
  if(!Number.isFinite(opacity)||opacity<0||opacity>1){issue('invalid-stack-opacity',source);opacity=1;}
  const roles={...surface.base.roles,...patch?.roles};
  const selected={...fallback,source,hostId:surface.hostId,opacity,...(Object.keys(roles).length?{roles}:{})};
  if(opacity===0)return {...selected,cleared:true};
  const ordered=authoredLayers(surface.base,patch,issue);
  const layers:NextVisualLayer[]=[];
  for(const layer of ordered){
    const geometry=normalizeLayerGeometry(layer,issue,source+'/'+layer.id,entity.kind==='area'?'cover':'contain');
    if(!geometry||geometry.opacity===0)continue;
    const paint=layer.paint;
    if(paint.kind==='image'&&!isPicRef(paint.picId)&&!(isDirectUrl(paint.picId)&&safeImageUrl(paint.picId))){
      issue('invalid-image-reference',source+'/'+layer.id,[paint.picId]);continue;
    }
    layers.push({key:layer.id,paint,...geometry});
  }
  // Invalid declarations remain distinguishable from deliberate clearing. An
  // explicit empty layer never suppresses valid siblings; all-disabled is a clear.
  const host=theme.presentation?.hosts?.find(h=>h.id===surface.hostId);
  const sourceBase=host?.layers??(surface.hostId==='global'?theme.background:undefined)
    ??theme.presentation?.panels?.find(p=>p.region===surface.hostId)?.layers
    ??theme.presentation?.layers?.filter(l=>l.region===surface.hostId)??[];
  const sourceState=state==='active'||state==='default'||state==='inactive'||state==='disabled'?host?.states?.[state]?.layers??[]:[];
  const authored=[...sourceBase,...sourceState];
  const cleared=layers.length>0?layers.every(layer=>layer.paint.kind==='empty')
    :ordered.length>0?ordered.every(layer=>layer.enabled===false||layer.opacity===0)
      :authored.every(layer=>layer.enabled===false||layer.opacity===0||layer.kind==='empty');  return {...selected,layers,cleared};
}

/** Actual visible entity declaration, independently selected per component. No URL
 * query, decoding or DOM enters this projection. */
export function buildNextVisualStacks(ctx:UIContext,entity:Entity,theme:ThemeDef|null|undefined,state:SurfaceState='default',picId?:string):NextVisualStack[]{
  if(entity.kind==='variant'&&!characterFacts(ctx.game,{kind:'variant',id:entity.id},'owned'))theme=undefined;
  const area=entity.kind==='area'?ctx.game.registry.areas?.get(entity.id):undefined;
  const hasPlay=area&&(area.playPresentation||ctx.game.registry.inits?.get(area.initId)?.playPresentation);
  const reveal=hasPlay&&area.initId===ctx.view.activeInit?getAreaReveal(ctx,area):undefined;
  const known=!!reveal?.nameKnown&&!!reveal?.utilityKnown;
  const newPlay=known&&area?.playPresentation;
  const effectiveTheme=newPlay&&!ctx.game.colorSystem.entityThemeOverride?.(ctx.game.state,'area:'+entity.id)
    ?applyPlayTheme(theme??undefined,newPlay,ctx.game.registry,'area:'+entity.id):theme;
  const effectiveArt=known&&area?areaPlayView(ctx,entity.id,true):undefined;
  return projectNextVisualStacks(entity,effectiveTheme,state,picId,effectiveArt,(raw,id)=>ctx.next?.compileEntity(raw,id)??compileContentTheme(raw,{type:'entity',id},'visual-stack',raw.colorGroupId?ctx.game.registry.colorGroups.get(raw.colorGroupId):undefined));
}

/** Also used by NEO with the exact author definition. Game visibility and
 * player overrides are decided before calling this projection. */
export function projectNextVisualStacks(entity:Entity,theme:ThemeDef|null|undefined,state:SurfaceState,picId:string|undefined,effectiveArt:EffectivePlayView|undefined,
  compile:(theme:ThemeDef,id:string)=>ReturnType<typeof compileContentTheme>):NextVisualStack[]{
  const issues:Issue[]=[];
  const issue:Report=(code,path,refs=[])=>issues.push({code,ownerId:entity.id,path,refs});
  const raw=theme?qualifiedTheme(theme,issue):undefined;
  const id=entity.kind+':'+entity.id+'/visual-stack';
  const compiled=raw?compile(raw,id):undefined;
  const diagnostics=[...issues,...(compiled?.issues??[])];
  const stacks=entity.kind==='area'?
    [resolveStack('area-cover',entity,theme,compiled,['left.panel','global'],diagnostics,'default'),
     resolveStack('area-panorama',entity,theme,compiled,['centerPanel.area.main','left.panel','global'],diagnostics,'default')]:
    [resolveStack(entity.kind+':'+entity.id,entity,theme,compiled,['card','global'],diagnostics,state)];
  return stacks.map(stack=>{
    const purpose=stack.part==='area-cover'?'areaHero':stack.part==='area-panorama'?'areaInnerHero':undefined;
    const override=purpose&&effectiveArt?.art[purpose];
    if(override&&purpose){
      const source='play-art:'+effectiveArt!.sources['art.'+purpose];
      if(override==='none')return {...stack,source,cleared:true,opacity:1,layers:[]};
      const picked=pictureStack({...stack,cleared:false,layers:[],opacity:1},override.picId,'cover');
      const focus=override.focus??[.5,.5];
      return {...picked,source,layers:picked.layers.map(l=>l.paint.kind==='image'?{...l,position:focus,paint:{...l.paint,position:focus}}:l)};
    }
    return stack.source==='none'&&picId?pictureStack(stack,picId,entity.kind==='area'?'cover':'contain'):stack;
  });
}

function pictureStack(stack:NextVisualStack,picId:string,fit:'cover'|'contain',allowDirect=false):NextVisualStack {
  if(!isPicRef(picId)&&!(allowDirect&&isDirectUrl(picId)&&safeImageUrl(picId)))return stack;
  return {...stack,source:'entity-picture',layers:[{key:'picture',paint:{kind:'image',picId,fit,position:[.5,.5]},
    opacity:1,scale:1,rotation:0,repeat:'no-repeat',attachment:'scroll',size:fit,position:[.5,.5],blendMode:'normal'}]};
}

/** A real owned Variant's avatar, independently addressed by its visible
 * consumer. SVG composition colors take precedence; only a disclosed actual
 * Pic reference can enter shared image readiness. Never probe a hidden asset. */
export function buildNextVariantAvatarStack(ctx:UIContext,id:string,part:string):NextVisualStack|undefined {
  const facts=characterFacts(ctx.game,{kind:'variant',id},'owned');
  return facts?buildVariantAvatarStack(ctx,id,part,facts):undefined;
}
/** The records codex discloses only historically acquired variants. */
export function buildNextCollectedAvatarStack(ctx:UIContext,id:string,part:string):NextVisualStack|undefined{
  const facts=characterFacts(ctx.game,{kind:'variant',id},'collected');
  return facts?buildVariantAvatarStack(ctx,id,part,facts):undefined;
}
/** Only a currently drawable pool discloses a member's artwork. */
export function buildNextDrawableAvatarStack(ctx:UIContext,poolId:string,id:string,part:string):NextVisualStack|undefined{
  const pool=ctx.game.gachaService.getPool(poolId);
  if(!pool||!ctx.game.availabilityService.drawableOf(pool,ctx.game.state).includes(id))return;
  const facts=characterFacts(ctx.game,{kind:'variant',id},'scene');
  return facts?buildVariantAvatarStack(ctx,id,part,facts):undefined;
}
function buildVariantAvatarStack(ctx:UIContext,id:string,part:string,facts:NonNullable<ReturnType<typeof characterFacts>>):NextVisualStack|undefined{
  if(facts.avatarColors)return;
  const picId=ctx.game.rosterSystem.getVariant(id)?.avatar;
  if(!picId||(!isPicRef(picId)&&!(isDirectUrl(picId)&&safeImageUrl(picId))))return;
  return {...pictureStack({part,entity:{kind:'variant',id},source:'variant.avatar',hostId:'card',opacity:1,cleared:false,issues:[],layers:[]},picId,'cover',true),source:'variant.avatar'};
}

/** Items currently declare an icon, not a ThemeDef. Only a registered Pic is
 * a paint source; an ordinary symbol stays in the component's fallback. */
export function buildNextItemIconStack(ctx:UIContext,id:string,part:string):NextVisualStack|undefined {
  const item=ctx.game.registry.items.get(id);
  const icon=item?.iconPicId??item?.icon;
  if(!icon||!isPicRef(icon)||!ctx.game.pics.defOf(icon))return;
  return {...pictureStack({part,entity:{kind:'item',id},source:'item.icon',hostId:'card',opacity:1,cleared:false,issues:[],layers:[]},icon,'contain'),source:'item.icon'};
}