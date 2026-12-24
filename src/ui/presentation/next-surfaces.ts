import type { Color, Ink, Issue, LayerColor, Samples, Scheme } from '../../engine/theme-next/types';
import { checked, } from '../../engine/theme-next/types';
import { literal, over } from '../../engine/theme-next/color';
import { resolvePaintColor } from '../../engine/theme-next/slots';
import { applyRolePatch } from '../../engine/theme-next/scheme';
import { chooseInk } from '../../engine/theme-next/foreground';
import type { Decoration, Geometry, Layer, LayerPosition, Linear, Paint, Patch, Radial, SurfaceKey, SurfaceSpec, SurfaceState } from '../../engine/theme-next/surface-contract';
import type {ControlKind,SurfaceOwnership} from './next-control-forest';

export type { SurfaceKey, SurfaceSpec, SurfaceState } from '../../engine/theme-next/surface-contract';
export type SurfaceResources = { readonly urlOf: (picId:string)=>string|undefined; readonly revision?:string };
export type ResolvedPaint =
  | {readonly kind:'solid';readonly color:Color}
  | {readonly kind:'gradient';readonly geometry:Linear|Radial;readonly stops:readonly {readonly at:number;readonly color:Color}[]}
  | {readonly kind:'image';readonly picId:string;readonly url:string;readonly fit:'cover'|'contain';readonly position:LayerPosition}
  | {readonly kind:'empty'};
export interface ResolvedLayer {
  readonly id: string;
  readonly paint: ResolvedPaint;
  readonly opacity:number;
  readonly scale:number;
  readonly rotation:number;
  readonly repeat:NonNullable<Layer['repeat']>;
  readonly attachment:NonNullable<Layer['attachment']>;
  readonly size:string;
  readonly position:LayerPosition;
  readonly blendMode:string;
}
export type ResolvedDecoration = Readonly<Required<Omit<Decoration,'color'>> & {color:Color}>;
export interface ResolvedSurface {
  readonly key:SurfaceKey;readonly parent?:SurfaceKey;readonly state:SurfaceState;
  readonly scheme:Scheme;readonly stack:readonly ResolvedLayer[];readonly opacity:number;
  readonly samples:Samples;readonly ink:Readonly<Record<'body'|'muted'|'icon'|'edge',Ink>>;
  readonly geometry:Readonly<Required<Geometry>>;readonly decoration?:ResolvedDecoration;
  readonly issues:readonly Issue[];readonly resourceRevision?:string;
  readonly ownership?:SurfaceOwnership;readonly controlKind?:ControlKind;readonly geometryAuthored?:boolean;readonly decorationEdge?:'bottom';
}
/** Enough information for a real fixed/template backing; no fake surface is required. */
export type SurfaceBackdrop=Pick<ResolvedSurface,'key'|'scheme'|'samples'>;
export interface SurfaceRequest {
  readonly key:SurfaceKey;readonly parent?:SurfaceKey;readonly spec:SurfaceSpec;readonly state:SurfaceState;readonly scheme?:Scheme;
}
export const surfaceKeyId=(key:SurfaceKey)=>JSON.stringify([key.viewId,key.hostId,key.instanceId]);
export function surfaceState(flags:{disabled?:boolean;active?:boolean;hover?:boolean;inactive?:boolean}):SurfaceState {
  return flags.disabled?'disabled':flags.active?'active':flags.hover?'hover':flags.inactive?'inactive':'default';
}
const transparent=literal('#00000000');
const normalRepeat=['repeat','repeat-x','repeat-y','no-repeat','space','round'] as const;
const attachments=['scroll','fixed','local'] as const;
const blends = ['normal','multiply','screen','overlay','soft-light','hard-light','color-dodge','color-burn','darken','lighten'];
const unit=(n:number)=>Number.isFinite(n)&&n>=0&&n<=1;
const overlay=(a:Color,b:Color,opacity=1)=>checked(over(a,b,opacity));
function freeze<T>(v:T):T{
  if(v&&typeof v==='object'&&!Object.isFrozen(v)){Object.freeze(v);for(const child of Object.values(v))freeze(child);}
  return v;
}
const positionValid=(p:LayerPosition)=>Array.isArray(p)&&p.length===2&&p.every(v=>
  typeof v==='number'?Number.isFinite(v):typeof v==='string'&&/^[+-]?(?:\d+(?:\.\d+)?|\.\d+)(?:e[+-]?\d+)?px$/.test(v)&&Number.isFinite(Number(v.slice(0,-2))));
/** Only browser image URLs (not scripts, arbitrary file protocols or CSS syntax). */
export function safeImageUrl(url:string|undefined):url is string{
  if(!url||/[\u0000-\u001f\u007f]/.test(url))return false;
  if(/^data:/i.test(url)) return /^data:image\/[a-z0-9.+-]+[;,]/i.test(url);
  if(/^(https?:|blob:)/i.test(url))return true;
  return !/^[a-z][a-z\d.+-]*:/i.test(url) && !/^\s/.test(url) && !/^[#?]/.test(url);
}
const sizeValid=(s:string)=>/^(?:(?:cover|contain)|(?:auto|(?:0|[0-9]+(?:\.[0-9]+)?(?:%|px|rem|em|vh|vw)))(?: (?:auto|(?:0|[0-9]+(?:\.[0-9]+)?(?:%|px|rem|em|vh|vw))))?)$/.test(s);
const radialSizeValid=(s:string)=>/^(?:closest-side|closest-corner|farthest-side|farthest-corner|[0-9]+(?:\.[0-9]+)?(?:%|px|rem|em)(?: [0-9]+(?:\.[0-9]+)?(?:%|px|rem|em))?)$/.test(s);
type Diagnose=(code:string,path:string,refs?:readonly string[])=>void;
export function authoredLayers(base:Patch,state:Patch|undefined,issue:Diagnose):readonly (Layer&{id:string})[]{
  const qualify=(layers:readonly Layer[],path:string)=>{
    const identified=layers.map((l,i)=>({...l,id:l.id||('@'+path+'/'+i)}));
    const counts=new Map<string,number>();for(const l of identified)counts.set(l.id,(counts.get(l.id)??0)+1);
    for(const [id,count] of counts)if(count>1)issue('duplicate-layer',path,[id]);
    return identified.filter(l=>counts.get(l.id)===1);
  };
  function reorder(layers:(Layer&{id:string})[],order:readonly string[]|undefined,path:string){
    if(!order)return layers;
    const byId=new Map(layers.map(l=>[l.id,l])),out:(Layer&{id:string})[]=[],seen=new Set<string>();
    for(const id of order){
      if(seen.has(id)){issue('duplicate-order',path,[id]);continue;}
      seen.add(id);
      const layer=byId.get(id);
      if(!layer){issue('missing-order-layer',path,[id]);continue;}
      out.push(layer);
    }
    return [...out,...layers.filter(l=>!seen.has(l.id))];
  }
  // An explicit empty layer is one authored no-paint layer, not a missing value.
  let layers=reorder(qualify(base.layers??[],'base.layers'),base.order,'base.order');
  if(base.clearBase)layers=layers.filter(l=>l.id!=='@semantic-base'&&l.id!=='system-color-background');
  if(!state)return layers;
  if(state.clearBase)layers=[];
  for(const layer of qualify(state.layers??[],'state.layers')){
    const found=layers.findIndex(l=>l.id===layer.id);
    if(found>=0)layers[found]=layer;else layers.push(layer);
  }
  return reorder(layers,state.order,'state.order');
}
export function resolvePaint(p:Paint,resolve:(value:LayerColor,path:string)=>Color|undefined,resources:SurfaceResources,issue:Diagnose,path:string):ResolvedPaint|undefined{
  switch(p.kind){
    case 'empty':return {kind:'empty'};
    case 'solid':{const color=resolve(p.color,path+'.color');return color?{kind:'solid',color}:undefined;}
    case 'gradient':{
      const g=p.geometry;
      if((g.kind==='linear'&&!Number.isFinite(g.angle))||(g.kind==='radial'&&(!Array.isArray(g.center)||g.center.length!==2||!g.center.every(unit)||g.size!=null&&!radialSizeValid(g.size)))){
        issue('invalid-gradient-geometry',path+'.geometry');return;
      }
      if(p.stops.length<2||p.stops.some((s,i)=>!unit(s.at)||i>0&&p.stops[i-1].at>s.at)){
        issue('invalid-gradient-stops',path+'.stops');return;
      }
      const stops: {at:number;color:Color}[]=[];
      for(const [i,s] of p.stops.entries()){
        const color=resolve(s.color,path+'.stops.'+i);if(!color)return;
        stops.push({at:s.at,color});
      }
      return {kind:'gradient',geometry:g.kind==='linear'?{...g}:{...g,center:[...g.center]},stops};
    }
    case 'image':{
      const direct=/^(?:https?:|data:|blob:|file:|\/|\.\/|\.\.\/)/i.test(p.picId)?p.picId:undefined;
      const url=resources.urlOf(p.picId)??direct;
      if(!safeImageUrl(url)){issue(url?'invalid-image-url':'pic-missing',path+'.picId',[p.picId]);return;}
      if(!positionValid(p.position)||!['cover','contain'].includes(p.fit)){issue('invalid-image-geometry',path);return;}
      return {kind:'image',picId:p.picId,url,fit:p.fit,position:[...p.position]};
    }
  }
}
/** Shared geometry validation independent of paint/URL readiness. */
export function normalizeLayerGeometry(l:Layer,issue:Diagnose,path:string,defaultSize?:'cover'|'contain'):Omit<ResolvedLayer,'id'|'paint'>|undefined{
  if(l.enabled===false)return;
  const opacity=l.opacity??1,rotation=l.rotation??0,scale=l.scale??1;
  const position:LayerPosition=l.position??(l.paint.kind==='image'?l.paint.position:[.5,.5]);
  const repeat=l.repeat??'no-repeat',attachment=l.attachment??'scroll',blendMode=l.blendMode??'normal';
  const size=l.size??defaultSize??(l.paint.kind==='image'?l.paint.fit:'cover');
  if(!unit(opacity)||!Number.isFinite(rotation)||!Number.isFinite(scale)||scale<=0||!positionValid(position)||
    !normalRepeat.includes(repeat)||!attachments.includes(attachment)||!sizeValid(size)||!blends.includes(blendMode)){
    issue('invalid-layer-geometry',path);return;
  }
  return {opacity,scale,rotation,repeat,attachment,size,position:[...position],blendMode};
}
function resolveLayer(l:Layer&{id:string},resolve:(value:LayerColor,path:string)=>Color|undefined,resources:SurfaceResources,issue:Diagnose):ResolvedLayer|undefined{
  const path='layers.'+l.id;
  const geometry=normalizeLayerGeometry(l,issue,path);
  if(!geometry)return;
  const paint=resolvePaint(l.paint,resolve,resources,issue,path+'.paint');
  return paint?{id:l.id,paint,...geometry}:undefined;
}// CSS gradients interpolate premultiplied sRGB, matching the explicit interpolation mode used for rendering.
function halfway(a:Color,b:Color):Color{
  const alpha=(a.a+b.a)/2;
  if(alpha===0)return transparent;
  const channel=(x:number,y:number)=>(x*a.a+y*b.a)/(alpha*2);
  return {r:channel(a.r,b.r),g:channel(a.g,b.g),b:channel(a.b,b.b),a:alpha};
}
function layerColors(paint:ResolvedPaint):readonly Color[]{
  if(paint.kind==='solid')return [paint.color];
  if(paint.kind==='gradient')return paint.stops.flatMap((s,i)=>i===0?[s.color]:[halfway(paint.stops[i-1].color,s.color),s.color]);
  return [transparent];
}
function fullCoverage(l:ResolvedLayer):boolean{
  return l.scale>=1 && l.rotation%360===0 && l.size==='cover' && l.position.every(v=>v===.5);
}
const sampleLimit=128;
function combine(back:readonly Color[],front:readonly Color[],opacity=1):readonly Color[]{
  // De-duplicate exact uniform colors. A finite sample cap never implies exact image analysis.
  const out:Color[]=[],seen=new Set<string>();
  for(const a of back)for(const b of front){
    const c=overlay(a,b,opacity),id=JSON.stringify(c);
    if(!seen.has(id)){out.push(c);seen.add(id);}
    if(out.length>=sampleLimit)return out;
  }
  return out;
}
export function sampleLayers(stack:readonly ResolvedLayer[],backdrop:Samples,opacity:number):Samples{
  if(opacity===0)return backdrop;
  let current:Samples={colors:[transparent],confidence:'known',causes:[]};
  for(const l of stack){
    if(l.opacity===0||l.paint.kind==='empty')continue;
    let colors=[...layerColors(l.paint)];
    let confidence=current.confidence,causes=[...current.causes];
    const covers=fullCoverage(l);
    if(l.paint.kind==='image'||l.blendMode!=='normal'){
      current={colors:current.colors,confidence:'unknown',causes:[...causes,l.id+':unknown-image-or-blend']};
      continue;
    }
    if(covers&&l.opacity===1&&colors.every(c=>c.a===1)){
      confidence='known';causes=[];current={colors:[transparent],confidence,causes};
    }
    if(!covers){
      colors.push(transparent);
      if(confidence!=='unknown')confidence='estimated';
      causes.push(l.id+':partial-coverage');
    }
    if(l.paint.kind==='gradient'){
      if(confidence!=='unknown')confidence='estimated';
      causes.push(l.id+':gradient-samples');
    }
    if(current.colors.length*colors.length>sampleLimit){
      confidence='unknown';causes.push(l.id+':sample-limit');
    }
    current={colors:combine(current.colors,colors,l.opacity),confidence,causes};
  }
  // Group opacity applies after composition, matching a single opacity on its rendering layer.
  const replaces=opacity===1&&current.confidence!=='unknown'&&current.colors.every(c=>c.a===1);
  const causes=replaces?[...current.causes]:[...backdrop.causes,...current.causes];
  let confidence:Samples['confidence']=replaces?current.confidence:
    current.confidence==='unknown'||backdrop.confidence==='unknown'?'unknown':
    current.confidence==='estimated'||backdrop.confidence==='estimated'?'estimated':'known';
  if(backdrop.colors.length*current.colors.length>sampleLimit&&!replaces){confidence='unknown';causes.push('group:sample-limit');}
  const colors=replaces?current.colors:combine(backdrop.colors,current.colors,opacity);
  if(colors.some(c=>c.a<1)){confidence='unknown';causes.push('transparent-backdrop');}
  return {colors,confidence,causes};
}
const rootBackdrop=(scheme:Scheme):Samples=>({colors:[scheme.roles.bg.value],confidence:scheme.roles.bg.value.a===1?'known':'unknown',causes:[]});
export interface SurfaceBindingContext {readonly ownership:SurfaceOwnership;readonly controlKind:ControlKind;readonly provider?:{opacity:number;picId:string};readonly scrim?:boolean;readonly sampleOverride?:Samples;readonly decorationEdge?:'bottom';}
export function resolveSurface(key:SurfaceKey,parent:SurfaceBackdrop|undefined,spec:SurfaceSpec,state:SurfaceState,resources:SurfaceResources,root:Scheme,localScheme?:Scheme,bound?:SurfaceBindingContext):ResolvedSurface{
  const issues:Issue[]=[];
  const issue:Diagnose=(code,path,refs=[])=>
    {issues.push({code,ownerId:surfaceKeyId(key),path,refs});};
  if(spec.hostId!==key.hostId)issue('surface-host-mismatch','hostId',[key.hostId,spec.hostId]);
  if(parent&&parent.key.viewId!==key.viewId){issue('surface-parent-view-mismatch','parent',[surfaceKeyId(parent.key)]);parent=undefined;}
  if(parent&&spec.parentHostId&&parent.key.hostId!==spec.parentHostId){issue('surface-parent-host-mismatch','parent',[parent.key.hostId,spec.parentHostId]);parent=undefined;}
  const patch=spec.states?.[state];
  const initial=localScheme??parent?.scheme??root;
  const scheme=applyRolePatch(initial,{...spec.base.roles,...patch?.roles},initial.slots,spec.hostId);
  issues.push(...scheme.issues);
  const resolve=(v:LayerColor,path:string)=>{
    if(v.kind==='role'){
      if(!scheme.roles[v.role]){issue('missing-role',path,[v.role]);return;}
      return scheme.roles[v.role].value;
    }
    const result=resolvePaintColor(v,scheme.slots,surfaceKeyId(key),path);
    if(!result.ok){issues.push(result.issue);return;}
    return result.value;
  };
  const layers=bound?.ownership.controlParts.includes('background')?[]:authoredLayers(spec.base,patch,issue).flatMap(l=>{
    // Resolve the semantic control fill after applying surface/state role patches.
    const semantic=l.id==='@semantic-base'&&l.paint.kind==='solid'&&l.paint.color.kind==='role'&&l.paint.color.role==='active';
    const value=semantic?scheme.controls[state==='inactive'?'default':state].fill.value:undefined;
    const r=resolveLayer(l,resolve,resources,issue);
    return r?[value?{...r,paint:{kind:'solid' as const,color:value}}:r]:[];
  });
  const numeric=(value:number|undefined,defaultValue:number,path:string,ok:(n:number)=>boolean)=>{
    if(value===undefined)return defaultValue;
    if(ok(value))return value;
    issue('invalid-number',path,[String(value)]);return defaultValue;
  };
  const opacity=numeric(patch?.opacity??spec.base.opacity,1,'opacity',unit);
  const backing=parent?.samples??rootBackdrop(root);
  const ownBackground=bound?.ownership.controlParts.includes('background');
  let samples:Samples;
  if(bound?.sampleOverride)samples=bound.sampleOverride;
  else if(bound?.controlKind==='selector-node')samples=backing;
  else if(ownBackground){
    const provider=bound?.provider;
    if(bound?.ownership.hasOwnBackground&&(!provider||!unit(provider.opacity)))throw Error('invalid-control-background-provider '+surfaceKeyId(key));
    samples=provider?.opacity===0?backing:{colors:backing.colors,confidence:'unknown',causes:[...backing.causes,'control-background:'+ (provider?.picId??key.hostId)]};
  }else if(bound?.scrim){
    samples={colors:combine(backing.colors,[literal('#0f1e3073')]),confidence:'unknown',causes:[...backing.causes,'modal-backdrop-blur']};
  }else samples=sampleLayers(layers,backing,opacity);
  const fixed=patch?.fixedInk??spec.base.fixedInk,requested=fixed?resolve(fixed,'fixedInk'):undefined;
  const ink=Object.fromEntries([
    ['body',chooseInk(samples,requested??scheme.roles.text.value,scheme.recipe.textMin,!!requested,'body')],
    ['muted',chooseInk(samples,requested??scheme.roles.muted.value,scheme.recipe.textMin,!!requested,'muted')],
    ['icon',chooseInk(samples,requested??scheme.roles.icon.value,scheme.recipe.controlMin,!!requested,'icon')],
    ['edge',chooseInk(samples,scheme.roles.edge.value,scheme.recipe.controlMin,false,'edge')],
  ]) as ResolvedSurface['ink'];
  const declaration=spec.geometry??{};
  const shape=declaration.shape??'rounded-rectangle';
  const geometry:Required<Geometry>={shape,
    cornerRadius:numeric(declaration.cornerRadius,8,'geometry.cornerRadius',n=>Number.isFinite(n)&&n>=0),
    skewXDeg:numeric(declaration.skewXDeg,shape==='rounded-parallelogram'?-6:0,'geometry.skewXDeg',n=>Number.isFinite(n)&&Math.abs(n)<90),
    positioned:declaration.positioned??false
  };
  const dec=spec.decoration||spec.base.decoration||patch?.decoration?{...spec.decoration,...spec.base.decoration,...patch?.decoration}:undefined;
  const decoration=dec?{
    color:dec.color?resolve(dec.color,'decoration.color')??scheme.roles.edge.value:scheme.roles.edge.value,
    width:numeric(dec.width,1,'decoration.width',n=>Number.isFinite(n)&&n>=0),
    inset:numeric(dec.inset,0,'decoration.inset',n=>Number.isFinite(n)&&n>=0),
    opacity:numeric(dec.opacity,1,'decoration.opacity',unit),style:dec.style??'solid'
  }:undefined;
  // Cached/reportable values are detached from mutable declarations.
  return freeze({key:{...key},parent:parent?{...parent.key}:undefined,state,scheme,stack:ownBackground?[]:layers,opacity,samples,ink,geometry,decoration,issues,resourceRevision:resources.revision,ownership:bound?.ownership,controlKind:bound?.controlKind,geometryAuthored:declaration.cornerRadius!==undefined,decorationEdge:bound?.decorationEdge});
}

const signatures=new WeakMap<Scheme,string>();
function signatureOf(value:unknown){return JSON.stringify(value,(_,v)=>typeof v==='number'&&!Number.isFinite(v)?String(v):v);}
function schemeSignature(s:Scheme){
  const old=signatures.get(s);if(old!==undefined)return old;
  const result=signatureOf([s.roles,s.controls,s.recipe,[...s.slots.results],s.selection,s.issues]);
  signatures.set(s,result);return result;
}
const sameScheme=(a:Scheme,b:Scheme)=>a===b||schemeSignature(a)===schemeSignature(b);
interface CacheEntry { fingerprint:string; scheme:Scheme; result:ResolvedSurface; }
/** Owner-scoped cache. Parent samples and effective color environment participate in invalidation. */
export class SurfaceResolver {
  private cache=new Map<string,CacheEntry>();
  private visited=new Set<string>();
  private inFrame=false;
  private journal?:Map<string,CacheEntry|undefined>;
  readonly counts={solves:0,reuses:0,ink:0};
  /** Record touched entries rather than clone a potentially large forest for each pointer update. */
  checkpoint(){
    if(this.journal)throw Error('nested-surface-candidate');
    const journal=new Map<string,CacheEntry|undefined>(),visited=this.visited,inFrame=this.inFrame,counts={...this.counts};
    this.journal=journal;
    const finish=(rollback:boolean)=>{
      if(this.journal!==journal)return;
      if(rollback){
        for(const [id,old] of journal)if(old)this.cache.set(id,old);else this.cache.delete(id);
        this.visited=visited;this.inFrame=inFrame;Object.assign(this.counts,counts);
      }
      this.journal=undefined;
    };
    return {restore:()=>finish(true),commit:()=>finish(false)};
  }
  private remember(id:string){if(this.journal&&!this.journal.has(id))this.journal.set(id,this.cache.get(id));}
  forget(key:SurfaceKey){for(const suffix of ['','@default','@hover','@active','@inactive','@disabled']){const id=surfaceKeyId(key)+suffix;this.remember(id);this.cache.delete(id);}}
  beginFrame(){this.inFrame=true;this.visited=new Set();}
  endFrame(){for(const id of this.cache.keys())if(!this.visited.has(id)){this.remember(id);this.cache.delete(id);}this.visited=new Set();this.inFrame=false;}
  /** Use with beginFrame/endFrame for incremental production hosts already traversed parent first. */
  resolveOne(key:SurfaceKey,parent:SurfaceBackdrop|undefined,spec:SurfaceSpec,state:SurfaceState,resources:SurfaceResources,root:Scheme,localScheme?:Scheme,bound?:SurfaceBindingContext,variant?:SurfaceState):ResolvedSurface{
    const id=surfaceKeyId(key)+(variant?'@'+variant:''),scheme=localScheme??parent?.scheme??root;
    const pictures=[...(spec.base.layers??[]),...(spec.states?.[state]?.layers??[])].flatMap(l=>l.paint.kind==='image'?[[l.paint.picId,resources.urlOf(l.paint.picId)]]:[]);
    const signature=signatureOf([id,state,spec,bound,resources.revision,pictures,parent?.key,parent?.samples??rootBackdrop(root)]);
    const hasImage=pictures.length>0;
    if(this.inFrame)this.visited.add(id);
    const old=this.cache.get(id);
    if(old?.fingerprint===signature&&old.scheme===scheme&&(!hasImage||resources.revision!==undefined)){this.counts.reuses++;return old.result;}
    const result=resolveSurface(key,parent,spec,state,resources,root,localScheme,bound);this.counts.solves++;this.counts.ink+=4;
    this.remember(id);this.cache.set(id,{fingerprint:signature,scheme,result});return result;
  }
  resolve(requests:readonly SurfaceRequest[],resources:SurfaceResources,root:Scheme):ReadonlyMap<string,ResolvedSurface>{
    const next=new Map<string,CacheEntry>();
    const result=evaluateTree(requests,resources,root,this.cache,next);
    this.cache=next;return result;
  }
  clear(){this.cache.clear();this.visited.clear();this.inFrame=false;this.journal=undefined;}
}
export function resolveSurfaceTree(requests:readonly SurfaceRequest[],resources:SurfaceResources,root:Scheme):ReadonlyMap<string,ResolvedSurface>{
  return new SurfaceResolver().resolve(requests,resources,root);
}
function evaluateTree(requests:readonly SurfaceRequest[],resources:SurfaceResources,root:Scheme,previous:ReadonlyMap<string,CacheEntry>,next:Map<string,CacheEntry>):ReadonlyMap<string,ResolvedSurface>{
  const byKey=new Map<string,SurfaceRequest>(),out=new Map<string,ResolvedSurface>(),visiting:string[]=[],cyclic=new Map<string,readonly string[]>();
  for(const r of requests){
    const id=surfaceKeyId(r.key);
    if(byKey.has(id))throw Error('duplicate-surface-instance: '+id);
    byKey.set(id,r);
  }
  // First walk marks every member of a cycle independently, not just the last one visited.
  function visit(id:string,done:Set<string>){
    if(done.has(id))return;
    const cycle=visiting.indexOf(id);
    if(cycle>=0){const chain=[...visiting.slice(cycle),id];for(const member of chain)cyclic.set(member,chain);return;}
    visiting.push(id);
    const req=byKey.get(id);
    if(req?.parent&&req.parent.viewId===req.key.viewId)visit(surfaceKeyId(req.parent),done);
    visiting.pop();done.add(id);
  }
  const done=new Set<string>();for(const id of byKey.keys())visit(id,done);
  function evaluate(id:string):ResolvedSurface|undefined{
    const cached=out.get(id);if(cached)return cached;
    const r=byKey.get(id);if(!r)return;
    const cycle=cyclic.get(id),parentId=r.parent&&surfaceKeyId(r.parent);
    const parent=!cycle&&parentId&&r.parent?.viewId===r.key.viewId?evaluate(parentId):undefined;
    const code=cycle?'surface-parent-cycle':r.parent&&r.parent.viewId!==r.key.viewId?'surface-parent-view-mismatch':
      (parentId&&!parent||r.spec.parentHostId&&!r.parent)?'surface-parent-missing':undefined;
    const scheme=r.scheme??parent?.scheme??root;
    // A resource owner without a revision cannot make a reliable reuse promise.
    const hasImage=Boolean([...(r.spec.base.layers??[]),...(r.spec.states?.[r.state]?.layers??[])].some(l=>l.paint.kind==='image'));
    const signature=signatureOf([id,r.state,r.spec,resources.revision,parent?.key,parent?.samples??rootBackdrop(root),code,cycle]);
    const old=previous.get(id);
    if(old?.fingerprint===signature&&sameScheme(old.scheme,scheme)&&(!hasImage||resources.revision!==undefined)){next.set(id,old);out.set(id,old.result);return old.result;}
    const value=resolveSurface(r.key,parent,r.spec,r.state,resources,root,r.scheme);
    const issues=[...value.issues];
    if(code)issues.push({code,ownerId:id,path:'parent',refs:cycle??(parentId?[parentId]:[r.spec.parentHostId!])});
    const result=freeze({...value,issues});out.set(id,result);next.set(id,{fingerprint:signature,scheme,result});return result;
  }
  for(const id of byKey.keys())evaluate(id);
  return out;
}