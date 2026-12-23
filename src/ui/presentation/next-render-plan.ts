import { css } from '../../engine/theme-next/color';
import type { Color } from '../../engine/theme-next/types';
import type { SurfaceKey } from '../../engine/theme-next/surface-contract';
import { nextThemeVars } from './next-theme-vars';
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
export function compilePlan(surface:ResolvedSurface,options:{paint?:boolean}={}):RenderPlan{
  const styles:Record<string,string>={},attrs:Record<string,string>={},children:DecorationPlan[]=[];
  const vars={...nextThemeVars(surface.scheme,surface.ink)};
  if(options.paint===false){vars['--ink-on-canvas']=css(surface.ink.body.color);vars['--muted-on-canvas']=css(surface.ink.muted.color);}
  for(const [region,ink] of Object.entries(surface.ink)){
    if(ink.plate)vars['--next-surface-'+region+'-plate']=css(ink.plate);
  }
  if(options.paint!==false){
    attrs['data-next-surface']=surfaceKeyId(surface.key);
    attrs['data-next-surface-state']=surface.state;
    styles['border-radius']=surface.geometry.cornerRadius+'px';
    // The functional edge is separate from any authored decorative stroke.
    if(/\.(button|action|tab)$/.test(surface.key.hostId)){
      const edge=surface.ink.edge;
      styles['border-color']=css(edge.color);
      styles['border-style']='solid';
      styles['border-width']='1px';
      if(edge.plate)styles['box-shadow']='inset 0 0 0 2px '+css(edge.plate);
      if(surface.state==='disabled')styles.opacity='1';
    }
    const layers=surface.stack.filter(l=>l.paint.kind!=='empty'&&l.opacity>0&&surface.opacity>0);
    const skew=surface.geometry.skewXDeg;
    if(skew===0&&surface.opacity===1&&layers.every(flattenable)){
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
        const reason=[surface.opacity!==1?'group-opacity':'',skew!==0?'shape-transform':'',
          layers.some(l=>l.rotation%360||l.scale!==1)?'layer-transform':'',
          layers.some(l=>l.paint.kind==='image'&&l.opacity!==1)?'image-opacity':'',
          layers.some(l=>l.blendMode!=='normal')?'blend-mode':''].filter(Boolean).join(',');
        const members=layers.map((l,index)=>decoration(l.id,l.paint.kind==='image'?'asset':'background',
          {...layerStyles(l),'z-index':String(index)},'independent-layer',[],l.paint.kind==='image'?l.paint.picId:undefined));
        children.push(decoration('@stack','background',{...baseStyle,'z-index':'-1',overflow:'hidden',
          isolation:'isolate',opacity:String(surface.opacity),transform:'skewX('+skew+'deg)'},reason,members));
      }
    }
    const d=surface.decoration;
    if(d&&d.width>0&&d.opacity>0){
      children.push(decoration('@stroke','stroke',{...baseStyle,inset:d.inset+'px','z-index':'1',
        border:d.width+'px '+d.style+' '+css(d.color),opacity:String(d.opacity),transform:'skewX('+skew+'deg)'},'independent-stroke'));
    }
    if(children.length){
      styles.isolation='isolate';
      if(!surface.geometry.positioned)styles.position='relative';
    }
  }
  // Identity includes dependency samples and revisions; reuse of an equal plan still checks every owned value.
  const revision=surface.resourceRevision??'';
  const fingerprint=JSON.stringify([surfaceKeyId(surface.key),surface.state,revision,surface.samples,vars,styles,children]);
  return Object.freeze({key:surface.key,fingerprint,revision,vars:Object.freeze(vars),attrs:Object.freeze(attrs),
    styles:Object.freeze(styles),children:Object.freeze(children)});
}

interface SavedStyle { value:string; priority:string; }
interface OwnedFields {
  originalStyles:Map<string,SavedStyle>;originalAttrs:Map<string,string|null>;
  styles:Fields;attrs:Fields;writtenStyles:Map<string,SavedStyle>;
}
interface DecorMount {node:HTMLElement;owned:OwnedFields;children:Map<string,DecorMount>;}
interface Mount {plan:RenderPlan;owned:OwnedFields;children:Map<string,DecorMount>;plates:Map<HTMLElement,OwnedFields>;}
const owned=():OwnedFields=>({originalStyles:new Map(),originalAttrs:new Map(),styles:{},attrs:{},writtenStyles:new Map()});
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
  sync(el,fields,{},{});
  mount.plates.delete(el);
  plateOwners.delete(el);
}
function surfaceOwner(el:HTMLElement,plans?:ReadonlyMap<HTMLElement,RenderPlan>){
  if(!plans)return el.closest('[data-next-surface]');
  for(let node:HTMLElement|null=el;node;node=node.parentElement){
    if(plans.get(node)?.attrs['data-next-surface'])return node;
  }
  return null;
}
function syncPlates(host:HTMLElement,mount:Mount,plan:RenderPlan,plans?:ReadonlyMap<HTMLElement,RenderPlan>){
  const keep=new Set<HTMLElement>();
  if(plan.attrs['data-next-surface']){
    // Callers explicitly identify the text-bearing region. Do not add a full-host white scrim.
    for(const el of Array.from(host.querySelectorAll<HTMLElement>('[data-next-ink]'))){
      if(surfaceOwner(el,plans)!==host)continue;
      const region=el.dataset.nextInk;
      if(region!=='body'&&region!=='muted'&&region!=='icon'&&region!=='edge')continue;
      const plate=plan.vars['--next-surface-'+region+'-plate'];
      const ink=plan.vars['--next-surface-'+region+'-ink'];
      keep.add(el);
      const previous=plateOwners.get(el);
      if(previous && previous!==mount)releasePlate(previous,el);
      plateOwners.set(el,mount);
      const old=mount.plates.get(el)??owned();
      mount.plates.set(el,old);
      sync(el,old,region==='edge'
        ? {'border-color':ink,'border-style':'solid','border-width':'1px',...(plate?{'box-shadow':'inset 0 0 0 2px '+plate}:{})}
        : {color:ink,...(plate?{'background-color':plate,'border-radius':'4px','box-decoration-break':'clone'}:{})},{});
    }
  }
  for(const el of mount.plates.keys())if(!keep.has(el))releasePlate(mount,el);
}
function same(a:RenderPlan,b:RenderPlan):boolean{
  return a===b||(a.fingerprint===b.fingerprint&&a.revision===b.revision&&surfaceKeyId(a.key)===surfaceKeyId(b.key)
    &&JSON.stringify(a.vars)===JSON.stringify(b.vars)&&JSON.stringify(a.styles)===JSON.stringify(b.styles)
    &&JSON.stringify(a.attrs)===JSON.stringify(b.attrs)&&JSON.stringify(a.children)===JSON.stringify(b.children));
}
export function applyPlan(host:HTMLElement,plan:RenderPlan,plans?:ReadonlyMap<HTMLElement,RenderPlan>):void{
  let mount=mounts.get(host);
  if(mount&&surfaceKeyId(mount.plan.key)!==surfaceKeyId(plan.key)){clearPlan(host);mount=undefined;}
  if(!mount){mount={plan,owned:owned(),children:new Map(),plates:new Map()};mounts.set(host,mount);}
  else if(same(mount.plan,plan)) {
    // Fresh business text anchors may have been mounted without changing the visual plan.
    syncPlates(host,mount,plan,plans);
    return;
  }
  sync(host,mount.owned,{...plan.vars,...plan.styles},plan.attrs);
  mountChildren(host,mount.children,plan.children);
  syncPlates(host,mount,plan,plans);
  mount.plan=plan;
}
/** Return exactly the host fields to the pre-Next writer state, not a guessed default. */
export function clearPlan(host:HTMLElement):void{
  const mount=mounts.get(host);if(!mount)return;
  for(const el of mount.plates.keys())releasePlate(mount,el);
  for(const d of mount.children.values())d.node.remove();
  sync(host,mount.owned,{},{});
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
