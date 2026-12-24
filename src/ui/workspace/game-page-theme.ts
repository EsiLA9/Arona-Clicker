import type { UIContext } from '../runtime/context';
import { css, literal, over, toLch, fromLch, mixPerceptual } from '../../engine/theme-next/color';
import { chooseInk } from '../../engine/theme-next/foreground';
import { checked, roles, type Color, type Scheme, type ThemeSpec, type GroupSpec } from '../../engine/theme-next/types';
import type { SurfaceSpec } from '../../engine/theme-next/surface-contract';
import type { ThemeInput } from '../../arona-clicker/services/presentation/next-theme-input';
import type { ThemeDef } from '../../engine/types/theme';
import { resolveEntityPresentation } from '../components/presentation/entity-presentation';
import { characterFacts } from '../presentation/character-facts';
import { getAreaReveal, getSpotReveal,getEnhancementReveal } from '../components/tooltip/tooltip-reveal';

const white=literal('#ffffff'), navy=literal('#294561'), lemon=literal('#ffe83f');

type Paint = Readonly<Record<string,string>>;
const schemePaint=new WeakMap<Scheme,Paint>();
const emptyPaint:Paint=Object.freeze({});
/** One pure semantic projection per effective Scheme. Cached by actual scheme identity. */
export function buildNextSchemePaint(scheme:Scheme):Paint {
  const cached=schemePaint.get(scheme);
  if(cached)return cached;
  const roles=scheme.roles, vars:Record<string,string>={};
  const put=(name:string,color:Color)=>{vars['--game-'+name]=css(color);};
  const composite=(base:Color,paint:Color)=>checked(over(base,paint));
  const readInk=(fill:Color,ink:Color)=>chooseInk({colors:[fill],confidence:'known',causes:[]},ink,scheme.recipe.textMin);
  const readable=(name:string,fill:Color,preferred=roles.text.value,withMuted=false)=>{
    const ink=readInk(fill,preferred), effective=ink.plate??fill;
    put(name,effective);put(name+'-ink',ink.color);
    if(withMuted){const muted=readInk(effective,roles.muted.value);put(name+'-muted',muted.plate?ink.color:muted.color);}
    return effective;
  };
  const canvas=readable('canvas',composite(white,roles.bg.value));
  const paper=readable('paper',composite(canvas,roles.panel.value),roles.text.value,true);
  readable('surface',composite(paper,roles.panelLight.value),roles.text.value,true);
  const link=readInk(paper,roles.primary.value);
  put('link',link.plate?readInk(paper,roles.text.value).color:link.color);
  readable('accent',composite(paper,roles.primaryStrong.value));
  readable('active',composite(paper,roles.active.value));
  readable('success',composite(paper,roles.success.value));
  readable('warning',composite(paper,roles.warning.value));
  put('line',roles.line.value);
  put('primary',roles.primary.value);
  put('shadow',{...roles.text.value,a:.12});
  put('scrim',{...roles.text.value,a:.4});

  // Preserve the HUD's dark, low-chroma navy character while following actual palette hue.
  const base=checked(toLch(navy)), anchor=checked(toLch(roles.primary.value));
  const dark=checked(fromLch({...base,h:anchor.h??base.h,alpha:1}));
  const hudStart=checked(mixPerceptual(paper,white,.7));
  const hudEnd=composite(paper,{...dark,a:.13});
  const title=chooseInk({colors:[paper,hudStart,hudEnd],confidence:'known',causes:[]},dark,scheme.recipe.textMin);
  put('title',title.color);
  put('title-emphasis',roles.highlight.origin.method==='explicit'?roles.highlight.value:lemon);
  put('hud-start',hudStart);put('hud-end',hudEnd);
  readable('hud-round',dark,white);
  readable('hud-round-hover',checked(mixPerceptual(dark,white,.14)),white);
  readable('hud-hover',composite(paper,{...dark,a:.12}),dark);
  put('hud-shadow',{...dark,a:.22});
  const paint=Object.freeze(vars);
  schemePaint.set(scheme,paint);
  return paint;
}

/** Shared default for a Next game page. Geometry remains entirely CSS-owned. */
export function buildNextPagePaint(ctx:UIContext):Paint {
  if(!ctx.next)throw Error('Next game paint requires a Next UI context');
  return buildNextSchemePaint(ctx.next.root);
}
export interface NextVisualColorOwner {
  kind:'area'|'spot'|'enhancement'|'variant'; id:string; hostId:string;
}

/** Compare normalized color declarations, not background/geometry or a preview's
 * replaced palette. The current Area may already be the semantic root. */
function declarationColors(spec:ThemeSpec<SurfaceSpec>|undefined,group:GroupSpec|undefined):string {
  return JSON.stringify(spec?[spec.palette,roles.map(role=>spec.roles[role]),spec.groupId,
    group&&[group.id,group.palette,roles.map(role=>group.roles?.[role])]]:null);
}
function knownOwnerTheme(ctx:UIContext,owner:NextVisualColorOwner):{known:boolean;theme?:ThemeDef} {
  const {game,view}=ctx;
  if(owner.kind==='area'){
    const area=game.world.areas.get(owner.id);
    if(!area||view.currentAreaId!==owner.id||area.initId!==view.activeInit)return {known:false};
    const reveal=getAreaReveal(ctx,area);
    if(!reveal.nameKnown||!reveal.utilityKnown)return {known:false};
    const selected=resolveEntityPresentation(ctx,'area',owner.id);
    return {known:true,theme:selected?selected.theme??undefined:area.theme};
  }
  if(owner.kind==='enhancement'){
    const enh=game.registry.enhancements.get(owner.id);
    const att=enh?.attachment;
    if(!enh||att?.kind==='global'||att?.kind==='area'&&att.areaId!==view.currentAreaId||att?.kind==='init'&&att.initId!==view.activeInit)return {known:false};
    const reveal=getEnhancementReveal(ctx,enh);
    if(reveal.stage==='invisible'||!reveal.nameKnown||!reveal.utilityKnown)return {known:false};
    const selected=resolveEntityPresentation(ctx,'enhancement',owner.id);
    return {known:true,theme:selected?selected.theme??undefined:enh.theme};
  }
  if(owner.kind==='variant'){
    // The generic presentation resolver considers all variant entities visible;
    // a player-owned contact must pass the same acquisition gate as its text.
    if(!characterFacts(game,{kind:'variant',id:owner.id},'owned'))return {known:false};
    const variant=game.rosterSystem.getVariant(owner.id),entry=game.rosterSystem.getOwned(game.state,owner.id);
    if(!variant||!entry)return {known:false};
    const key='variant:'+owner.id,slot=game.state.entityThemeSlots?.[key];
    const groupFallback=variant.colorGroupId&&(!slot||slot.kind==='default')?{colorGroupId:variant.colorGroupId}:undefined;
    const selected=resolveEntityPresentation(ctx,'variant',owner.id,{equippedEquipmentId:entry.colorEquipment});
    if(selected)return {known:true,theme:selected.theme??groupFallback};
    // Optional presentation port absent: do not guess explicitly selected
    // custom/design slots. Real games resolve them through the port above.
    if(slot?.kind==='custom'||slot?.kind==='design')return {known:true};
    const equipment=entry.colorEquipment?game.colorEquipmentSystem.getDef(entry.colorEquipment):undefined;
    const theme=equipment?(equipment.theme??{colorGroupId:equipment.colorGroupId})
      :slot?.kind==='equipment'?undefined:variant.theme??groupFallback;
    return {known:true,theme};
  }
  const spot=game.world.spots.get(owner.id);
  if(!spot||spot.areaId!==view.currentAreaId)return {known:false};
  const reveal=getSpotReveal(ctx,spot);
  if(reveal.stage==='invisible'||!reveal.nameKnown||!reveal.utilityKnown)return {known:false};
  const selected=resolveEntityPresentation(ctx,'spot',owner.id);
  const slot=game.state.entityThemeSlots?.['spot:'+owner.id];
  const groupFallback=spot.colorGroupId&&(!slot||slot.kind==='default')?{colorGroupId:spot.colorGroupId}:undefined;
  return {known:true,theme:selected?selected.theme??groupFallback:spot.theme??groupFallback};
}

export function resolveNextLocalScheme(ctx:UIContext,owner:NextVisualColorOwner):Scheme {
  const next=ctx.next;
  if(!next)throw Error('Next game paint requires a Next UI context');
  const {known,theme}=knownOwnerTheme(ctx,owner);
  if(!known)return next.root;
  let scheme=next.root;
  const compiled=next.compileEntity(theme,owner.kind+':'+owner.id);
  if(compiled){
    // raw ThemeInput carries the pre-lab compiled declaration. The lab's
    // ephemeral palette must not be overwritten by reapplying the same Area.
    const raw=next.input as Partial<ThemeInput>;
    const original=raw.localContent?.spec??next.input.local;
    const originalGroup=raw.localContent?.group??(original?.groupId?next.input.groups.get(original.groupId):undefined);
    const alreadyRoot=(owner.kind==='area'||owner.kind==='variant'&&raw.display?.characterId===owner.id)&&
      declarationColors(compiled.spec,compiled.group)===declarationColors(original,originalGroup);
    const applies=owner.hostId!=='card.action'||compiled.spec.reach!=='self';
    if(!alreadyRoot&&applies)scheme=next.applyDeclaration(scheme,{id:compiled.spec.id,spec:compiled.spec,group:compiled.group,reach:compiled.spec.reach??'subtree'});
  }
  // Apply the actual authored host's local color source, using the same
  // declaration shape as the established Next consumer. No host geometry,
  // background stack or control scanning belongs to a native game component.
  const localAt=(hostId:string,inherit:boolean)=>{
    const local=next.selectSurface(hostId,compiled?.spec)?.localTheme;
    if(!local||inherit&&local.reach==='self')return;
    const spec:ThemeSpec<SurfaceSpec>={
      id:local.ownerId+':'+local.path,
      revision:JSON.stringify([local.revision,local.reach,local.palette,local.roles]),
      palette:local.palette,roles:local.roles,surfaces:[],omitCanvasBase:false
    };
    scheme=next.applyDeclaration(scheme,{id:spec.id,spec,reach:local.reach});
  };
  if(owner.hostId==='card.action')localAt('card',true);
  localAt(owner.hostId,false);
  return scheme;
}

/** A detached entity portal requires the complete effective projection. */
export function buildNextEntityPaint(ctx:UIContext,owner:NextVisualColorOwner):Paint {
  return buildNextSchemePaint(resolveNextLocalScheme(ctx,owner));
}
/** A native component already inherits its page defaults. Only differing keys
 * are prepared, so colors with no declaration produce no local write at all. */
export function prepareNextLocalPaint(ctx:UIContext,owner:NextVisualColorOwner):Paint {
  const base=buildNextPagePaint(ctx), effective=buildNextEntityPaint(ctx,owner);
  if(base===effective)return emptyPaint;
  const diff=Object.fromEntries(Object.entries(effective).filter(([key,value])=>base[key]!==value));
  return Object.keys(diff).length?Object.freeze(diff):emptyPaint;
}
interface LocalWrite {last:string;prior:string;priority:string}
const localWrites=new WeakMap<HTMLElement, Map<string,LocalWrite>>();
/** Restore only keys written by this component's local painter, preserving any
 * independent inline declaration (including a value subsequently set by a different owner). */
export function applyNextLocalPaint(host:HTMLElement,vars:Paint):void {
  const prior=localWrites.get(host)??new Map<string,LocalWrite>();
  const valid=schemePaintKeys();
  for(const [key,record] of prior){
    if(Object.prototype.hasOwnProperty.call(vars,key)&&valid.has(key))continue;
    if(host.style.getPropertyValue(key)===record.last){
      if(record.prior)host.style.setProperty(key,record.prior,record.priority);
      else host.style.removeProperty(key);
    }
    prior.delete(key);
  }
  for(const [key,value] of Object.entries(vars)){
    if(!valid.has(key))continue;
    const current=host.style.getPropertyValue(key);
    const record=prior.get(key);
    if(!record||current!==record.last)prior.set(key,{last:value,prior:current,priority:host.style.getPropertyPriority(key)});
    else record.last=value;
    if(current!==value)host.style.setProperty(key,value);
  }
  if(prior.size)localWrites.set(host,prior);else localWrites.delete(host);
}
/** The native paint vocabulary, not every author-provided --game-* declaration. */
let validKeys:ReadonlySet<string>|undefined;
function schemePaintKeys():ReadonlySet<string> {
  return validKeys??=new Set([
    'canvas','canvas-ink','paper','paper-ink','paper-muted','surface','surface-ink','surface-muted',
    'accent','accent-ink','active','active-ink','success','success-ink','warning','warning-ink',
    'line','primary','link','shadow','scrim','title','title-emphasis','hud-start','hud-end',
    'hud-round','hud-round-ink','hud-round-hover','hud-round-hover-ink','hud-hover','hud-hover-ink','hud-shadow'
  ].map(name=>'--game-'+name));
}
export function applyNextPagePaint(host:HTMLElement,vars:Readonly<Record<string,string>>):void {
  for(const key of Array.from(host.style)){
    if(key.startsWith('--game-')&&!Object.prototype.hasOwnProperty.call(vars,key))host.style.removeProperty(key);
  }
  for(const [key,value] of Object.entries(vars)){
    if(key.startsWith('--game-')&&host.style.getPropertyValue(key)!==value)host.style.setProperty(key,value);
  }
}

/** The owning page retains the actual element; the marker is for scoped CSS, not global lookup. */
export function paintNextPagePortal(panel:HTMLElement,vars:Readonly<Record<string,string>>,pageKey:string):HTMLElement|undefined {
  const root=panel.closest<HTMLElement>('.app-modal');
  if(!root)return;
  root.dataset.nextPagePortal=pageKey;
  applyNextPagePaint(root,vars);
  return root;
}