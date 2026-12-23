import { css } from '../../engine/theme-next/color';
import type { Color } from '../../engine/theme-next/types';
import type { SurfaceKey } from '../../engine/theme-next/surface-contract';
import { schemeThemeVars, surfaceThemeVars } from './next-theme-vars';
import { bindThemeRules,paintVar,type ThemeRuleBinding } from './next-theme-sheet';
import { type ResolvedSurface, type ResolvedLayer, type ResolvedPaint, surfaceKeyId } from './next-surfaces';

type Fields=Readonly<Record<string,string>>;
export interface DecorationPlan {
  readonly layerId:string;
  readonly kind:'background'|'plate'|'stroke'|'asset';
  readonly styles:Fields;
  readonly children:readonly DecorationPlan[];
  readonly reason:string;
  readonly resource?:string;
}
export interface RenderPlan {
  readonly key:SurfaceKey;
  readonly fingerprint:string;
  readonly revision:string;
  readonly vars:Fields;
  readonly scopeVars?:Fields;
  readonly localVars?:Fields;
  readonly attrs:Fields;
  readonly styles:Fields;
  readonly children:readonly DecorationPlan[];
}
const pos=(xy:readonly [number,number])=>xy.map(x=>x*100+'%').join(' ');
const alpha=(c:Color,opacity:number)=>css({...c,a:c.a*opacity});
const escapedUrl=(url:string)=>'url("'+url.replace(/\\/g,'\\\\').replace(/"/g,'\\"')+'")';
function paintImage(p:ResolvedPaint,opacity=1):string{
  if(p.kind==='empty')return 'none';
  if(p.kind==='solid'){const c=alpha(p.color,opacity);return 'linear-gradient('+c+', '+c+')';}
  if(p.kind==='image')return escapedUrl(p.url);
  const geometry=p.geometry.kind==='linear'
    ?p.geometry.angle+'deg in srgb'
    :[p.geometry.shape,p.geometry.size,'at '+pos(p.geometry.center),'in srgb'].filter(Boolean).join(' ');
  return p.geometry.kind+'-gradient('+geometry+', '+p.stops.map(s=>alpha(s.color,opacity)+' '+(s.at*100)+'%').join(', ')+')';
}
const baseStyle:Fields={position:'absolute',inset:'0','pointer-events':'none','border-radius':'inherit','box-sizing':'border-box'};
function layerStyles(l:ResolvedLayer):Fields{
  return {...baseStyle,
    'background-color':l.paint.kind==='solid'?css(l.paint.color):'transparent',
    'background-image':l.paint.kind==='solid'?'none':paintImage(l.paint),
    'background-position':pos(l.position),'background-size':l.size,
    'background-repeat':l.repeat,'background-attachment':l.attachment,
    'mix-blend-mode':l.blendMode,
    opacity:String(l.opacity), transform:'scale('+l.scale+') rotate('+l.rotation+'deg)'};
}
function flattenable(l:ResolvedLayer):boolean{
  return l.rotation%360===0&&l.scale===1&&l.blendMode==='normal'&&(l.paint.kind!=='image'||l.opacity===1);
}
const decoration=(layerId:string,kind:DecorationPlan['kind'],styles:Fields,reason:string,children:readonly DecorationPlan[]=[],resource?:string):DecorationPlan=>
  Object.freeze({layerId,kind,styles:Object.freeze(styles),reason,children:Object.freeze(children),resource});
/** Direct CSS for equivalent ordinary paint. Non-flat layers use keyed, pointer-inert decor only. */
const allParts=new Set(['background','backgroundEffect','decoration','edge','body','muted','icon','protection']);
const noVars:Fields=Object.freeze({});
export function compilePlan(surface:ResolvedSurface,options:{paint?:boolean;controlKind?:'root'|'surface'|'button'|'selector-node'|'custom'|'portal'}={}):RenderPlan{
  const styles:Record<string,string>={},attrs:Record<string,string>={},children:DecorationPlan[]=[];
  const controlKind=options.controlKind??surface.controlKind;
  const parts=surface.ownership?new Set<string>(surface.ownership.themeParts):allParts;
  const isOwn=surface.ownership?.mode==='own';
  const painted=options.paint!==false;
  const schemeVars=isOwn?noVars:schemeThemeVars(surface.scheme);
  const localVars=isOwn?noVars:surfaceThemeVars(surface.ink,parts,!painted);
  const owned=(part:string)=>!isOwn&&parts.has(part);
  if(isOwn)attrs['data-next-control-own']='';
  if(surface.ownership?.hasOwnBackground)attrs['data-next-own-background']='';
  if(painted||isOwn){
    attrs['data-next-surface']=surfaceKeyId(surface.key);
    attrs['data-next-surface-state']=surface.state;
  }
  if(painted&&!isOwn){
    if((owned('background')||owned('edge'))&&surface.geometryAuthored!==false)
      styles['border-radius']=surface.geometry.cornerRadius+'px';
    if(owned('edge')&&(controlKind==='button'||Boolean(surface.ownership))){
      const edge=surface.ink.edge;
      attrs['data-next-functional-edge']='';
      styles['border-color']='var(--next-surface-edge-ink)';
      if(owned('protection')&&edge.plate)styles['box-shadow']='inset 0 0 0 2px var(--next-surface-edge-plate)';
    }
    // State opacity here belongs to the button's functional state and is not a
    // layer effect. Keep descendants fully legible in the disabled state.
    if(controlKind==='button'&&surface.state==='disabled'&&owned('body'))styles.opacity='1';
    if(owned('body'))styles.color='var(--next-surface-body-ink)';
    if(owned('background')){
      let layers=surface.stack.filter(l=>l.paint.kind!=='empty'&&l.opacity>0);
      const effects=owned('backgroundEffect');
      const groupOpacity=effects?surface.opacity:1;
      const skew=effects?surface.geometry.skewXDeg:0;
      if(!effects)layers=layers.map(l=>({...l,opacity:1,scale:1,rotation:0,blendMode:'normal'}));
      if(skew===0&&groupOpacity===1&&layers.every(flattenable)){
        // CSS background-image orders top first; resolution order is bottom first.
        const topFirst=[...layers].reverse();
        const single=layers.length===1?layers[0]:undefined;
        if(single?.paint.kind==='solid'&&single.size==='cover'){
          styles['background-color']=alpha(single.paint.color,single.opacity);
          styles['background-image']='none';
        }else {
          styles['background-color']='transparent';
          styles['background-image']=topFirst.map(l=>paintImage(l.paint,l.opacity)).join(', ')||'none';
          if(topFirst.length){
            styles['background-position']=topFirst.map(l=>pos(l.position)).join(', ');
            styles['background-size']=topFirst.map(l=>l.size).join(', ');
            styles['background-repeat']=topFirst.map(l=>l.repeat).join(', ');
            styles['background-attachment']=topFirst.map(l=>l.attachment).join(', ');
            styles['background-blend-mode']=topFirst.map(l=>l.blendMode).join(', ');
          }
        }
      }else {
        styles['background-color']='transparent';styles['background-image']='none';
        if(layers.length){
          const reason=[groupOpacity!==1?'group-opacity':'',skew!==0?'shape-transform':'',
            layers.some(l=>l.rotation%360||l.scale!==1)?'layer-transform':'',
            layers.some(l=>l.paint.kind==='image'&&l.opacity!==1)?'image-opacity':'',
            layers.some(l=>l.blendMode!=='normal')?'blend-mode':''].filter(Boolean).join(',');
          const members=layers.map((l,index)=>decoration(l.id,l.paint.kind==='image'?'asset':'background',
            {...layerStyles(l),'z-index':String(index)},'independent-layer',[],l.paint.kind==='image'?l.paint.picId:undefined));
          children.push(decoration('@stack','background',{...baseStyle,'z-index':'-1',overflow:'hidden',
            isolation:'isolate',opacity:String(groupOpacity),transform:'skewX('+skew+'deg)'},reason,members));
        }
      }
    }
    const d=surface.decoration;
    if(owned('decoration')&&d&&d.width>0&&d.opacity>0){
      children.push(decoration('@stroke','stroke',{...baseStyle,inset:d.inset+'px','z-index':'1',
        border:d.width+'px '+d.style+' '+css(d.color),opacity:String(d.opacity),transform:'skewX('+surface.geometry.skewXDeg+'deg)'},'independent-stroke'));
    }
    if(children.length){
      styles.isolation='isolate';
      if(!surface.geometry.positioned)styles.position='relative';
    }
  }
  const revision=surface.resourceRevision??'';
  // The shared semantic block's key is cached with the Scheme, not expanded
  // into each surface. A diagnostic may request the complete receipt on demand.
  const fingerprint=JSON.stringify([surfaceKeyId(surface.key),surface.state,revision,surface.samples,
    sharedSignature(schemeVars),localVars,styles,attrs,children]);
  let complete:Fields|undefined;
  return Object.freeze({key:surface.key,fingerprint,revision,scopeVars:schemeVars,localVars,
    get vars(){return complete??=Object.freeze({...schemeVars,...localVars});},
    attrs:Object.freeze(attrs),styles:Object.freeze(styles),children:Object.freeze(children)});
}
const signatures=new WeakMap<Fields,number>();
let signatureSerial=0;
function sharedSignature(vars:Fields):number{
  let signature=signatures.get(vars);
  if(signature===undefined){signature=++signatureSerial;signatures.set(vars,signature);}
  return signature;
}

interface SavedStyle { value:string; priority:string; }
interface OwnedFields {
  originalStyles:Map<string,SavedStyle>;originalAttrs:Map<string,string|null>;
  styles:Fields;attrs:Fields;writtenStyles:Map<string,SavedStyle>;
  suppressed:Map<string,SavedStyle>;rules?:ThemeRuleBinding;retiring:ThemeRuleBinding[];
}
interface DecorMount {node:HTMLElement;owned:OwnedFields;children:Map<string,DecorMount>;}
interface Mount {plan:RenderPlan;owned:OwnedFields;children:Map<string,DecorMount>;plates:Map<HTMLElement,OwnedFields>;}
const owned=():OwnedFields=>({originalStyles:new Map(),originalAttrs:new Map(),styles:{},attrs:{},writtenStyles:new Map(),suppressed:new Map(),retiring:[]});
const mounts=new WeakMap<HTMLElement,Mount>();
// All keys added by the plan still have independent ownership records. A detached
// declaration is used only as a CSSOM write buffer (never for color decisions).
// Publishing its normalized declaration once avoids hundreds of observable style
// attribute mutations while preserving author properties and !important priorities.
const styleBuffers=new WeakMap<Document,HTMLElement>();
function syncStyles(el:HTMLElement,state:OwnedFields,styles:Fields) {
  const remove=Object.keys(state.styles).filter(key=>!(key in styles));
  const updates=Object.entries(styles).filter(([key,value])=>state.styles[key]!==value);
  if(!remove.length&&!updates.length)return;
  const batch=remove.length+updates.length>1;
  const before=el.style.cssText;
  const isVar=(k:string)=>k.startsWith('--');
  // The great majority of theme writes are non-shorthand numeric/color
  // variables. Aggregate these declarations in JS, while normal CSS values
  // (URL quoting, shorthands, etc.) always use the browser parser.
  const bulkVars=batch && [...remove,...updates.map(([k])=>k)].filter(isVar).length>4
    && updates.every(([k,v])=>!isVar(k)||(/^--[a-zA-Z0-9_-]+$/.test(k)&&/^[a-zA-Z0-9#().,%+_ -]+$/.test(v)));
  let target=el.style;
  const needsCssBuffer=batch&&(!bulkVars||remove.some(k=>!isVar(k))||updates.some(([k])=>!isVar(k)));
  if(needsCssBuffer){
    let buffer=styleBuffers.get(el.ownerDocument);
    if(!buffer){
      buffer=el.ownerDocument.createElement('div');
      styleBuffers.set(el.ownerDocument,buffer);
    }
    target=buffer.style;
    target.cssText=before;
  }
  const variables=new Map<string,SavedStyle|null>();
  for(const key of remove){
    const baseline=state.originalStyles.get(key)!;
    const wrote=state.writtenStyles.get(key);
    if(wrote&&target.getPropertyValue(key)===wrote.value&&target.getPropertyPriority(key)===wrote.priority){
      if(bulkVars&&isVar(key)) variables.set(key,baseline.value?baseline:null);
      else if(baseline.value)target.setProperty(key,baseline.value,baseline.priority);
      else target.removeProperty(key);
    }
    state.writtenStyles.delete(key);
    state.originalStyles.delete(key);
  }
  for(const [key,value] of updates){
    const previous=state.writtenStyles.get(key);
    if(!previous||target.getPropertyValue(key)!==previous.value||target.getPropertyPriority(key)!==previous.priority)
      state.originalStyles.set(key,{value:target.getPropertyValue(key),priority:target.getPropertyPriority(key)});
    if(bulkVars&&isVar(key))variables.set(key,{value,priority:''});
    else target.setProperty(key,value);
  }
  if(batch){
    let final=target.cssText;
    if(bulkVars){
      // Read the browser's validated declarations, preserving every other key,
      // order and priority. Only newly generated safe variables bypass per-key
      // CSS setters; the whole resulting block is parsed once on publication.
      const pieces:string[]=[];
      const declaration=(key:string,value:SavedStyle)=>key+':'+value.value+(value.priority?' !important':'')+';';
      for(let i=0;i<target.length;i++){
        const key=target.item(i);
        if(variables.has(key)){
          const replacement=variables.get(key);variables.delete(key);
          if(replacement)pieces.push(declaration(key,replacement));
        }else pieces.push(declaration(key,{value:target.getPropertyValue(key),priority:target.getPropertyPriority(key)}));
      }
      for(const [key,value] of variables)if(value)pieces.push(declaration(key,value));
      final=pieces.join('');
    }
    if(final!==before)el.style.cssText=final;
  }
  // Normalize from the published declaration rather than assuming the browser
  // preserved the input spelling (notably rgba, shorthands and priorities).
  for(const [key] of updates){
    state.writtenStyles.set(key,{value:el.style.getPropertyValue(key),priority:el.style.getPropertyPriority(key)});
  }
}
function sync(el:HTMLElement,state:OwnedFields,styles:Fields,attrs:Fields){
  syncStyles(el,state,styles);
  for(const old of Object.keys(state.attrs)){
    if(old in attrs)continue;
    const baseline=state.originalAttrs.get(old);
    if(el.getAttribute(old)===state.attrs[old]){if(baseline==null)el.removeAttribute(old);else el.setAttribute(old,baseline);}
    state.originalAttrs.delete(old);
  }
  for(const [key,value] of Object.entries(attrs)){
    if(state.attrs[key]===value)continue;
    if(!state.originalAttrs.has(key))state.originalAttrs.set(key,el.getAttribute(key));
    el.setAttribute(key,value);
  }
  state.styles=styles;state.attrs=attrs;
}

interface ValueMaps { shared:Fields; local:Fields; }
/** The lazy public receipt remains compatible with diagnostics; the writer
 * reads the immutable shared scheme and small local overlay directly. */
const maps=(plan:RenderPlan):ValueMaps=>({shared:plan.scopeVars??{},local:plan.localVars??plan.vars});
function inheritedValues(host:HTMLElement,plan:RenderPlan,plans?:Pick<ReadonlyMap<HTMLElement,RenderPlan>,'get'|'has'>):ValueMaps|undefined{
  for(let ancestor=host.parentElement;ancestor;ancestor=ancestor.parentElement){
    const parent=plans?plans.get(ancestor):mounts.get(ancestor)?.plan;
    if(!parent)continue;
    if(parent.key.viewId!==plan.key.viewId||parent.attrs['data-next-control-own']!==undefined)return undefined;
    return maps(parent);
  }
  return undefined;
}
function scopeDelta(value:ValueMaps,ancestor?:ValueMaps):Fields{
  if(!ancestor)return Object.freeze({...value.shared,...value.local});
  const delta:Record<string,string>={};
  const keys=new Set([...Object.keys(value.local),...Object.keys(ancestor.local)]);
  if(value.shared!==ancestor.shared)for(const key of Object.keys(value.shared))keys.add(key);
  for(const key of keys){
    const own=value.local[key]??value.shared[key];
    const inherited=ancestor.local[key]??ancestor.shared[key];
    if(own!==undefined&&own!==inherited)delta[key]=own;
    // A region with no protective plate must never accidentally inherit one.
    else if(own===undefined&&inherited!==undefined&&/^--next-surface-.*-plate$/.test(key))delta[key]='initial';
  }
  return delta;
}
/** Legacy templates may still own conflicting inline values. Suppress exactly
 * those fields during Next, save the value/priority and release on rollback.
 * Unrelated declarations and later business writes are preserved. */
function suppressInline(host:HTMLElement,state:OwnedFields,fields:ReadonlySet<string>){
  const saved=state.suppressed;
  const before=host.style.cssText;
  let target:CSSStyleDeclaration|undefined;
  const declaration=()=>{
    if(!target){
      let buffer=styleBuffers.get(host.ownerDocument);
      if(!buffer){buffer=host.ownerDocument.createElement('div');styleBuffers.set(host.ownerDocument,buffer);}
      target=buffer.style;target.cssText=before;
    }
    return target;
  };
  for(const [key,baseline] of saved){
    if(fields.has(key))continue;
    if(!host.style.getPropertyValue(key)&&baseline.value)declaration().setProperty(key,baseline.value,baseline.priority);
    saved.delete(key);
  }
  // Iterate actual inline keys when rare Legacy remnants are present instead
  // of allocating a full theme-sized set of values for every ordinary host.
  for(let i=0;i<host.style.length;i++){
    const key=host.style.item(i);
    if(!fields.has(key))continue;
    const value=host.style.getPropertyValue(key);
    if(!value)continue;
    saved.set(key,{value,priority:host.style.getPropertyPriority(key)});
    declaration().removeProperty(key);
  }
  if(target&&target.cssText!==before)host.style.cssText=target.cssText;
}
function syncProjected(host:HTMLElement,state:OwnedFields,view:string,shared:Fields,local:Fields,delta:Fields,styles:Fields,attrs:Fields){
  // Share a scope delta as a block. Independent paint values are separately
  // interned: 1000 differing fills don't replicate 1000 complete border or
  // control style sets. The static CSS selectors declare these longhands once.
  const groups:Fields[]=[delta];
  for(const [key,value] of Object.entries(styles))groups.push({[paintVar(key)]:value});
  const previous=state.rules;
  const next=bindThemeRules(host.ownerDocument,view,groups,previous);
  const projectedAttrs:Record<string,string>={...attrs};
  if(next)projectedAttrs['data-next-rule']=next.blocks.map(b=>b.id).join(' ');
  if(Object.keys(styles).length)projectedAttrs['data-next-paint']=Object.keys(styles).join(' ');
  // Suppress only declared and consumed conflicting keys, not arbitrary styles.
  const conflictKeys=host.style.length||state.suppressed.size?new Set([...Object.keys(shared),...Object.keys(local),...Object.keys(styles)]):new Set<string>();
  if(conflictKeys.has('background-position')){conflictKeys.add('background-position-x');conflictKeys.add('background-position-y');}
  if(conflictKeys.has('border-color'))for(const side of ['top','right','bottom','left'])conflictKeys.add('border-'+side+'-color');
  if(conflictKeys.has('border-radius'))for(const corner of ['top-left','top-right','bottom-left','bottom-right'])conflictKeys.add('border-'+corner+'-radius');
  try {
    suppressInline(host,state,conflictKeys);
    sync(host,state,{},projectedAttrs);
  }catch(error){if(next!==previous)next?.release();throw error;}
  state.rules=next;
  if(next!==previous&&previous)state.retiring.push(previous);
  while(state.retiring.length){state.retiring[0].release();state.retiring.shift();}
}
function releaseProjected(host:HTMLElement,state:OwnedFields){
  state.rules?.release();state.rules=undefined;
  while(state.retiring.length){state.retiring[0].release();state.retiring.shift();}
  suppressInline(host,state,new Set());
  sync(host,state,{},{});
}

const nodeKey=(d:DecorationPlan)=>JSON.stringify([d.layerId,d.kind]);
function mountChildren(parent:HTMLElement,mount:Map<string,DecorMount>,plans:readonly DecorationPlan[]){
  const keep=new Set(plans.map(nodeKey));
  for(const [id,d] of mount)if(!keep.has(id)){d.node.remove();mount.delete(id);}
  for(let i=0;i<plans.length;i++){
    const p=plans[i],key=nodeKey(p);
    let d=mount.get(key);
    if(!d){
      const existing=Array.from(parent.children).find(e=>e.getAttribute('data-next-decoration')===key) as HTMLElement|undefined;
      const node=existing??parent.ownerDocument.createElement('div');
      d={node,owned:owned(),children:new Map()};
      mount.set(key,d);
    }
    sync(d.node,d.owned,p.styles,{'data-next-decoration':key,'aria-hidden':'true'});
    mountChildren(d.node,d.children,p.children);
    // All decoration elements precede content and maintain a stable order. Move only on change.
    if(parent.children[i]!==d.node)parent.insertBefore(d.node,parent.children[i]??null);
  }
}
const plateOwners=new WeakMap<HTMLElement,Mount>();
function releasePlate(mount:Mount,el:HTMLElement){
  const fields=mount.plates.get(el);
  if(!fields)return;
  releaseProjected(el,fields);
  mount.plates.delete(el);
  plateOwners.delete(el);
}
function surfaceOwner(el:HTMLElement,plans?:Pick<ReadonlyMap<HTMLElement,RenderPlan>,'get'|'has'>){
  if(!plans)return el.closest('[data-next-surface]');
  for(let node:HTMLElement|null=el;node;node=node.parentElement){
    if(plans.has(node))return node;
  }
  return null;
}
function syncPlates(host:HTMLElement,mount:Mount,plan:RenderPlan,plans?:Pick<ReadonlyMap<HTMLElement,RenderPlan>,'get'|'has'>){
  const keep=new Set<HTMLElement>();
  if(plan.attrs['data-next-surface']!==undefined&&plan.attrs['data-next-control-own']===undefined){
    // Callers explicitly identify the text-bearing region. Do not add a full-host white scrim.
    for(const el of Array.from(host.querySelectorAll<HTMLElement>('[data-next-ink]'))){
      if(surfaceOwner(el,plans)!==host)continue;
      const region=el.dataset.nextInk;
      if(region!=='body'&&region!=='muted'&&region!=='icon'&&region!=='edge')continue;
      const values=plan.localVars??plan.vars;
      const ink=values['--next-surface-'+region+'-ink'];
      if(!ink)continue;
      const plate=values['--next-surface-'+region+'-plate'];
      keep.add(el);
      const previous=plateOwners.get(el);
      if(previous && previous!==mount)releasePlate(previous,el);
      plateOwners.set(el,mount);
      const old=mount.plates.get(el)??owned();
      mount.plates.set(el,old);
      syncProjected(el,old,plan.key.viewId,{},{},{},region==='edge'
        ? {'border-color':'var(--next-surface-edge-ink)',...(plate?{'box-shadow':'inset 0 0 0 2px var(--next-surface-edge-plate)'}:{})}
        : {color:'var(--next-surface-'+region+'-ink)',...(plate?{'background-color':'var(--next-surface-'+region+'-plate)','border-radius':'4px','box-decoration-break':'clone'}:{})},
        {'data-next-drawn-part':region,...(region==='edge'?{'data-next-functional-edge':''}:{})});
    }
  }
  for(const el of mount.plates.keys())if(!keep.has(el))releasePlate(mount,el);
}
export function applyPlan(host:HTMLElement,plan:RenderPlan,plans?:Pick<ReadonlyMap<HTMLElement,RenderPlan>,'get'|'has'>):void{
  let mount=mounts.get(host);
  if(mount&&surfaceKeyId(mount.plan.key)!==surfaceKeyId(plan.key)){clearPlan(host);mount=undefined;}
  if(!mount){mount={plan,owned:owned(),children:new Map(),plates:new Map()};mounts.set(host,mount);}
  const values=maps(plan),inherit=inheritedValues(host,plan,plans);
  const customOwn=plan.attrs['data-next-control-own']!==undefined;
  const delta=scopeDelta(values,customOwn?undefined:inherit);
  syncProjected(host,mount.owned,plan.key.viewId,values.shared,values.local,delta,plan.styles,plan.attrs);
  // Fresh anchors and DOM reparenting still update ownership even for an
  // unchanged plan. Decoration nodes remain keyed and mounted in place.
  mountChildren(host,mount.children,plan.children);
  syncPlates(host,mount,plan,plans);
  mount.plan=plan;
}
/** Return exactly the host fields to the pre-Next writer state, not a guessed default. */
export function clearPlan(host:HTMLElement):void{
  const mount=mounts.get(host);if(!mount)return;
  for(const el of mount.plates.keys())releasePlate(mount,el);
  for(const d of mount.children.values())d.node.remove();
  releaseProjected(host,mount.owned);
  mounts.delete(host);
}
export function planToStyle(plan:RenderPlan):string{
  return Object.entries({...plan.vars,...plan.styles}).map(([key,value])=>key+':'+value).join(';');
}
const escapeAttribute=(s:string)=>s.replace(/[&"<>]/g,ch=>({'&':'&amp;','"':'&quot;','<':'&lt;','>':'&gt;'}[ch]!));
/** For initial string templates; subsequent change-only application takes ownership and reuses these keyed nodes. */
export function planDecorationHtml(plan:RenderPlan):string{
  const render=(d:DecorationPlan):string=>'<div aria-hidden="true" data-next-decoration="'+escapeAttribute(nodeKey(d))+'" style="'+escapeAttribute(Object.entries(d.styles).map(([k,v])=>k+':'+v).join(';'))+'">'+d.children.map(render).join('')+'</div>';
  return plan.children.map(render).join('');
}
