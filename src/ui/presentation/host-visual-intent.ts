import type { Color, Role } from '../../engine/theme-next/types';
import type { PaintPart } from '../../engine/types/theme';
import type { Capabilities, ControlKind } from './next-control-forest';

/**
 * A host's product template, not its author-facing ID and not a CSS class.
 * Default means a packaging-only host. Backing is deliberately independent
 * of permission: a fixed product background may affect ink without granting
 * the theme service any write access to it.
 */
export type HostIntent =
  | 'structure' | 'scope' | 'body' | 'muted' | 'icon' | 'native' | 'fixed-content'
  | 'panel' | 'card' | 'image-card' | 'button' | 'mini-action' | 'palette-button'
  | 'tabs' | 'tab' | 'player-bubble' | 'npc-bubble' | 'canvas'
  | 'selector-node' | 'selector-workbench'
  | 'spot-gacha-overlay' | 'spot-gacha-panel' | 'spot-gacha-button'
  | 'overlay' | 'preview' | 'theme-float';

export type BackingContribution =
  | { readonly kind:'pass-through' }
  | { readonly kind:'theme-surface' }
  | { readonly kind:'template'; readonly color?:Color }
  | { readonly kind:'unknown'; readonly reason?:string };

export interface HostVisualContract {
  readonly role:'structure'|'content'|'surface'|'specialized';
  readonly kind:ControlKind;
  readonly capabilities:Capabilities;
  readonly backing:BackingContribution;
  readonly baseRole?:Role;
  readonly geometry:readonly ('radius'|'backgroundSkew')[];
  /** This template provides variables or an explicit independent CSS boundary. */
  readonly scope:boolean;
}

const ink=['body','muted','icon','protection'] as const satisfies readonly PaintPart[];
const paint=['background','backgroundEffect','decoration','edge'] as const satisfies readonly PaintPart[];
const whole=Object.freeze([...paint,...ink]);
const pass=Object.freeze({kind:'pass-through'} as const);
const theme=Object.freeze({kind:'theme-surface'} as const);
const fixed=Object.freeze({kind:'template'} as const);
const geometry=Object.freeze(['radius','backgroundSkew'] as const);
const noParts:readonly PaintPart[]=Object.freeze([]);
const noGeometry:HostVisualContract['geometry']=Object.freeze([]);
function cap(id:HostIntent,parts:readonly PaintPart[],options:Partial<Omit<Capabilities,'id'|'parts'>>={}):Capabilities{
  return Object.freeze({id,...options,parts:Object.freeze([...parts]),take:options.take?Object.freeze([...options.take]):noParts,
    ...(options.requestedRoles?{requestedRoles:Object.freeze([...options.requestedRoles])}:{}),
    ...(options.inherent?{inherent:Object.freeze([...options.inherent])}:{})});
}
function structural(id:'structure'|'scope',scope=false):HostVisualContract{
  return {role:'structure',kind:'surface',capabilities:cap(id,noParts),backing:pass,geometry:noGeometry,scope};
}
function content(id:'body'|'muted'|'icon'|'native'):HostVisualContract{
  const parts:readonly PaintPart[]=id==='native'?['body']:[id,'protection'];
  return {role:'content',kind:'custom',capabilities:cap(id,parts,{inheritedOwn:true}),backing:pass,geometry:noGeometry,scope:false};
}
function surface(id:HostIntent,baseRole:Role,kind:ControlKind='surface',options:Partial<Omit<Capabilities,'id'|'parts'>>={},backing:BackingContribution=theme):HostVisualContract{
  return {role:'surface',kind,capabilities:cap(id,whole,options),backing,baseRole,geometry,scope:true};
}
function specialized(id:HostIntent,kind:ControlKind,parts:readonly PaintPart[],backing:BackingContribution,options:Partial<Omit<Capabilities,'id'|'parts'>>={},scope=true):HostVisualContract{
  return {role:'specialized',kind,capabilities:cap(id,parts,options),backing,geometry:noGeometry,scope};
}
/** Fixed declarations belong here once. Callers only select the template. */
const contracts:Readonly<Record<HostIntent,HostVisualContract>>=Object.freeze({
  structure:structural('structure'),
  scope:structural('scope',true),
  body:content('body'),
  muted:content('muted'),
  icon:content('icon'),
  native:content('native'),
  'fixed-content':specialized('fixed-content','custom',noParts,pass,{own:true},false),
  panel:surface('panel','panel'),
  card:surface('card','panel'),
  'image-card':surface('image-card','panel','surface',{own:true,ownBackground:true,take:['background','backgroundEffect']},fixed),
  button:surface('button','active','button'),
  'mini-action':surface('mini-action','active','button',{own:true,reconnect:true,nativeState:'fixed-css'}),
  'palette-button':surface('palette-button','active','button',{nativeState:'finite-follow-css'}),
  tabs:surface('tabs','panel'),
  tab:surface('tab','active','button'),
  'player-bubble':surface('player-bubble','playerBubble'),
  'npc-bubble':surface('npc-bubble','npcBubble'),
  canvas:surface('canvas','bg','root'),
  'selector-node':specialized('selector-node','selector-node',whole,pass,{own:true,take:whole,requestedRoles:['primary','panel','warning','line','muted','icon','text']},false),
  'selector-workbench':specialized('selector-workbench','custom',noParts,{kind:'unknown',reason:'selector workbench product background'},{},true),
  'spot-gacha-overlay':specialized('spot-gacha-overlay','portal',noParts,fixed,{own:true},false),
  'spot-gacha-panel':{...specialized('spot-gacha-panel','surface',whole,fixed,{own:true},true),baseRole:'panel',geometry},
  'spot-gacha-button':{...specialized('spot-gacha-button','button',whole,fixed,{own:true,nativeState:'finite-follow-css'},true),baseRole:'active',geometry},
  'theme-float':specialized('theme-float','custom',noParts,{kind:'unknown',reason:'floating theme product background'},{},true),
  overlay:specialized('overlay','portal',noParts,fixed,{own:true},false),
  preview:surface('preview','bg'),
});
for(const c of Object.values(contracts)){Object.freeze(c.backing);Object.freeze(c);}

export function hostVisualContract(intent:HostIntent='structure'):HostVisualContract{
  const result=Object.prototype.hasOwnProperty.call(contracts,intent)?contracts[intent]:undefined;
  if(!result)throw Error('unknown-host-intent '+intent);
  return result;
}
export const hostIntentAttribute='data-ui-host-intent';
export const hostBackingAttribute='data-ui-host-backing';
/** The shared workspace none variant means no host paint, not a transparent fill. */
export function hostIntentAttributes(intent:HostIntent|'none'='structure'):string {
  const selected=intent==='none'?'structure':intent;
  hostVisualContract(selected);
  return ` ${hostIntentAttribute}="${selected}"`;
}
export function readHostIntent(el:Element):HostIntent {
  const value=el.getAttribute(hostIntentAttribute);
  if(value===null)return 'structure';
  hostVisualContract(value as HostIntent);
  return value as HostIntent;
}
/** Only a finite marker for unknown fixed product content is exposed in markup.
 * A known product sample is supplied through the trusted TS placement itself. */
export function readHostBacking(el:Element,intent:HostIntent=readHostIntent(el)):BackingContribution {
  const value=el.getAttribute(hostBackingAttribute);
  if(value===null)return hostVisualContract(intent).backing;
  if(value==='unknown')return {kind:'unknown',reason:'template background not sampled'};
  if(value==='pass-through')return pass;
  throw Error('unknown-host-backing '+value);
}
/** The common workspace/UIHost vocabulary also maps an explicit scope without
 * manufacturing a panel. Both template pipelines use the same pure helper. */
export function uiHostSurfaceIntent(surface:'panel'|'tabs'|'card'|'none'='none',themeScope?:string):HostIntent{
  return surface==='none'?(themeScope?'scope':'structure'):surface;
}
const fixedPartKinds=new Set<PaintPart>(['background','backgroundEffect','decoration','edge','body','muted','icon','protection']);
/** Product inline appearance can reserve specific parts from either writer. */
export function readHostFixedParts(host:HTMLElement):readonly PaintPart[]|undefined{
  const value=host.dataset.uiHostFixedParts;
  if(value===undefined)return;
  const parts=[...new Set(value.trim().split(/\s+/).filter(Boolean))] as PaintPart[];
  if(parts.some(p=>!fixedPartKinds.has(p)))throw Error('unknown-host-fixed-part '+value);
  return Object.freeze(parts);
}