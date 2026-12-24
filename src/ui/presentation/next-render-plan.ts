import { css } from '../../engine/theme-next/color';
import type { Color, Ink, Samples, Scheme } from '../../engine/theme-next/types';
import type { PaintPart } from '../../engine/types/theme';
import { chooseInk } from '../../engine/theme-next/foreground';
import type { SurfaceOwnership } from './next-control-forest';
import type { LayerPosition, SurfaceKey } from '../../engine/theme-next/surface-contract';
import { schemeThemeVars, surfaceThemeVars } from './next-theme-vars';
import { bindThemeRules,paintVar,isSemanticThemeVariable,validateCssValue,validateThemeValue,type ThemeRuleBinding } from './next-theme-sheet';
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
export type InkPart='body'|'muted'|'icon'|'edge';
export type BoundPart=Readonly<{kind:InkPart;target:HTMLElement}>;
/** Trusted output type and effective authorization; neither comes from a pack. */
export type PlanAuthority=
  | Readonly<{kind:'scope'}>
  | Readonly<{kind:'content';part:InkPart;protection:boolean;scope:boolean}>
  | Readonly<{kind:'surface';parts:readonly PaintPart[];radius:boolean;scope:boolean;native?:boolean;ownBackground:boolean;shapeEdge?:number}>
  | Readonly<{kind:'own';background:boolean}>
  | Readonly<{kind:'selector'}>;
export interface RenderPlan {
  readonly authority:PlanAuthority;
  readonly contentInk?:Ink;
  readonly boundParts?:readonly BoundPart[];
  readonly styleParent?:HTMLElement;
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
const pos=(xy:LayerPosition)=>xy.map(x=>typeof x==='number'?x*100+'%':x).join(' ');
const alpha=(c:Color,opacity:number)=>css({...c,a:c.a*opacity});
const escapedUrl=(url:string)=>'url("'+url.replace(/\\/g,'\\\\').replace(/"/g,'\\"')+'")';
export function paintImage(p:ResolvedPaint,opacity=1):string{
  if(p.kind==='empty')return 'none';
  if(p.kind==='solid'){const c=alpha(p.color,opacity);return 'linear-gradient('+c+', '+c+')';}
  if(p.kind==='image')return escapedUrl(p.url);
  const geometry=p.geometry.kind==='linear'
    ?p.geometry.angle+'deg in srgb'
    :[p.geometry.shape,p.geometry.size,'at '+pos(p.geometry.center),'in srgb'].filter(Boolean).join(' ');
  return p.geometry.kind+'-gradient('+geometry+', '+p.stops.map(s=>alpha(s.color,opacity)+' '+(s.at*100)+'%').join(', ')+')';
}
const baseStyle:Fields={position:'absolute',inset:'0','pointer-events':'none','border-radius':'inherit','box-sizing':'border-box'};
const protectionShadow=(plate:string)=>'inset 0 0 0 2px '+plate;
const edgeProtection=protectionShadow('var(--next-surface-edge-plate)');
const shapeFallbackStyles=(skew:number):Fields=>({...baseStyle,'z-index':'1','border-width':'inherit',
  'border-style':'inherit','border-color':'var(--next-surface-edge-ink)',transform:'skewX('+skew+'deg)'});
export function layerStyles(l:ResolvedLayer):Fields{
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
const allParts=new Set<PaintPart>(['background','backgroundEffect','decoration','edge','body','muted','icon','protection']);
const noVars:Fields=Object.freeze({});
export function compilePlan(surface:ResolvedSurface,options:{scope?:boolean;controlKind?:'root'|'surface'|'button'|'selector-node'|'custom'|'portal'}={}):RenderPlan{
  if(surface.ownership?.mode==='own')return compileOwnPlan(surface.key,!!surface.ownership.hasOwnBackground,surface.resourceRevision);
  const scope=options.scope!==false;
  const styles:Record<string,string>={},attrs:Record<string,string>={},children:DecorationPlan[]=[];
  const controlKind=options.controlKind??surface.controlKind;
  const parts=surface.ownership?new Set<PaintPart>(surface.ownership.themeParts):allParts;
  const schemeVars=scope?schemeThemeVars(surface.scheme):noVars;
  const localVars=surfaceThemeVars(surface.ink,parts);
  const owned=(part:PaintPart)=>parts.has(part);
  const ownBackground=!!surface.ownership?.hasOwnBackground;
  const d=surface.decoration;
  const authorStroke=owned('decoration')&&d&&d.width>0&&d.opacity>0?d:undefined;
  const drawsEdge=owned('edge')&&(controlKind==='button'||Boolean(surface.ownership));
  // True component geometry is distinct from rotation/scale of an individual
  // image. A template-owned edge or a strip's bottom divider is also separate.
  const shapeEdge=drawsEdge&&owned('background')&&owned('backgroundEffect')
    &&surface.decorationEdge!=='bottom'&&surface.geometry.skewXDeg!==0?surface.geometry.skewXDeg:undefined;
  const edgePlate=owned('protection')&&surface.ink.edge.plate?edgeProtection:undefined;
  if(ownBackground)attrs['data-next-own-background']='';
  attrs['data-next-surface']=surfaceKeyId(surface.key);
  attrs['data-next-surface-state']=surface.state;
  {
    if((owned('background')||owned('edge'))&&surface.geometryAuthored!==false)
      styles['border-radius']=surface.geometry.cornerRadius+'px';
    if(drawsEdge){
      if(controlKind==='button')attrs['data-next-functional-edge']='';
      // Keep the physical host border width/style (layout, hit target and focus)
      // while moving only its visible ink onto the actual skewed contour.
      styles['border-color']=shapeEdge===undefined?'var(--next-surface-edge-ink)':'transparent';
      if(shapeEdge===undefined&&edgePlate)styles['box-shadow']=edgePlate;
    }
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
    if(authorStroke){
      // The author owns the primary visible stroke. Its opacity cannot dim an
      // independently resolved protection plate, so fold opacity into the
      // border colour when both use the same geometric outline.
      const protection=shapeEdge!==undefined?edgePlate:undefined;
      const stroke=authorStroke.width+'px '+authorStroke.style+' '+(protection?alpha(authorStroke.color,authorStroke.opacity):css(authorStroke.color));
      const edge:Fields=surface.decorationEdge==='bottom'
        ? {inset:'auto '+authorStroke.inset+'px '+authorStroke.inset+'px','border-radius':'0','border-bottom':stroke}
        : {inset:authorStroke.inset+'px',border:stroke};
      children.push(decoration('@stroke','stroke',{...baseStyle,...edge,'z-index':'1',
        opacity:protection?'1':String(authorStroke.opacity),transform:'skewX('+surface.geometry.skewXDeg+'deg)',
        ...(protection?{'box-shadow':protection}:{})},'independent-stroke'));
    }else if(shapeEdge!==undefined){
      // Without an author stroke, inherit the actual product border geometry.
      // This keeps a button's 1px border, asymmetric sides, or a truly borderless
      // template without reading computed layout or inventing a new width.
      children.push(decoration('@stroke','stroke',{...shapeFallbackStyles(shapeEdge),
        ...(edgePlate?{'box-shadow':edgePlate}:{})},'functional-shape-edge'));
    }
  }
  const revision=surface.resourceRevision??'';
  const authority=Object.freeze({kind:'surface' as const,parts:Object.freeze([...parts]),
    radius:surface.geometryAuthored!==false&&(owned('background')||owned('edge')),scope,ownBackground,shapeEdge});
  return createRenderPlan(surface.key,revision,authority,schemeVars,localVars,styles,attrs,children,
    [surface.state,surface.samples]);
}
export function compileScopePlan(key:SurfaceKey,scheme:Scheme):RenderPlan {
  return createRenderPlan(key,'',Object.freeze({kind:'scope'}),schemeThemeVars(scheme),noVars,noVars,noVars,[]);
}
/** Fixed/self-owned templates need only a boundary marker, never a generic draw. */
export function compileOwnPlan(key:SurfaceKey,background=false,revision=''):RenderPlan {
  return createRenderPlan(key,revision,Object.freeze({kind:'own',background}),noVars,noVars,noVars,
    {'data-next-control-own':'',...(background?{'data-next-own-background':''}:{})},[]);
}
function partPaint(part:InkPart,ink:string,plate:string|undefined):{styles:Fields;attrs:Fields}{
  return {
    styles:part==='edge'
      ? {'border-color':ink,...(plate?{'box-shadow':protectionShadow(plate)}:{})}
      : {color:ink,...(plate?{'background-color':plate,'border-radius':'4px','box-decoration-break':'clone'}:{})},
    attrs:{'data-next-drawn-part':part,...(part==='edge'?{'data-next-functional-edge':''}:{})}
  };
}
/** Select only the requested ink against the real backing. Never allocate surface geometry,
 * generic roles, state tables, a default paint or a complete Scheme CSS block for text. */
export function compileContentPlan(key:SurfaceKey,scheme:Scheme,samples:Samples,ownership:SurfaceOwnership,
  part:InkPart,requested?:Color,scope=false):RenderPlan|undefined{
  if(ownership.mode==='own'||!ownership.themeParts.includes(part))return;
  const desiredRole=part==='body'?'text':part;
  const fixed=part==='edge'?undefined:requested;
  const ink=chooseInk(samples,fixed??scheme.roles[desiredRole].value,
    part==='body'||part==='muted'?scheme.recipe.textMin:scheme.recipe.controlMin,!!fixed,part);
  const protection=ownership.themeParts.includes('protection');
  const values:Fields=Object.freeze({['--next-surface-'+part+'-ink']:css(ink.color),
    ...(protection&&ink.plate?{['--next-surface-'+part+'-plate']:css(ink.plate)}:{})});
  const paint=partPaint(part,values['--next-surface-'+part+'-ink'],values['--next-surface-'+part+'-plate']);
  return createRenderPlan(key,'',Object.freeze({kind:'content',part,protection,scope}),
    scope?schemeThemeVars(scheme):noVars,values,paint.styles,paint.attrs,[],samples,ink);
}
export function createRenderPlan(key:SurfaceKey,revision:string,authority:PlanAuthority,
  scopeVars:Fields,localVars:Fields,styles:Fields,attrs:Fields,children:readonly DecorationPlan[],detail?:unknown,contentInk?:Ink):RenderPlan {
  const fingerprint=JSON.stringify([surfaceKeyId(key),revision,authority,detail,contentInk,
    sharedSignature(scopeVars),localVars,styles,attrs,children]);
  let complete:Fields|undefined;
  const plan:RenderPlan=Object.freeze({key,fingerprint,revision,authority,contentInk,scopeVars,localVars:Object.freeze(localVars),
    get vars(){return complete??=Object.freeze({...scopeVars,...localVars});},
    attrs:Object.freeze(attrs),styles:Object.freeze(styles),children:Object.freeze(children)});
  validatePlan(plan);
  return plan;
}
/** Binding declares the targets. A plan never looks down its DOM to acquire parts.
 * This clone is separate from cached colour results; the binding index tracks target identity. */
export function bindRenderParts(plan:RenderPlan,parts:readonly BoundPart[],styleParent?:HTMLElement):RenderPlan{
  if(!parts.length&&!plan.boundParts?.length&&styleParent===plan.styleParent)return plan;
  const boundParts=Object.freeze(parts.map(part=>Object.freeze({...part})));
  const {key,revision,authority,contentInk,scopeVars,localVars,styles,attrs,children,fingerprint}=plan;
  const result={key,revision,authority,contentInk,scopeVars,localVars,styles,attrs,children,fingerprint,get vars(){return plan.vars;}};
  Object.defineProperties(result,{boundParts:{value:boundParts,enumerable:false},styleParent:{value:styleParent,enumerable:false}});
  return Object.freeze(result);
}
const signatures=new WeakMap<Fields,number>();
let signatureSerial=0;
function sharedSignature(vars:Fields):number{
  let signature=signatures.get(vars);
  if(signature===undefined){signature=++signatureSerial;signatures.set(vars,signature);}
  return signature;
}

const backgroundFields=new Set(['background-color','background-image','background-position','background-size','background-repeat','background-attachment','background-blend-mode']);
const inkAliases:Readonly<Record<InkPart,readonly string[]>>={
  body:['--ink','--text','--ink-strong','--ink-on-panel','--ink-on-canvas'],
  muted:['--muted','--muted-on-panel','--muted-on-canvas'],icon:[],edge:[]
};
const inkParts=['body','muted','icon','edge'] as const;
const surfaceInkVariable=(key:string,part:InkPart,protection:boolean)=>key==='--next-surface-'+part+'-ink'
  ||protection&&key==='--next-surface-'+part+'-plate';
const canScope=(a:PlanAuthority)=>a.kind==='scope'||(a.kind==='surface'||a.kind==='content')&&a.scope;
function permittedVariable(a:PlanAuthority,key:string,shared=false):boolean {
  if(shared)return canScope(a)&&isSemanticThemeVariable(key);
  if(a.kind==='scope')return isSemanticThemeVariable(key);
  if(a.kind==='selector')return /^--ac-next-graph-(fill|edge|ring|icon|label|badge|check|badge-edge|icon-plate|label-plate)$/.test(key);
  if(a.kind==='content')return surfaceInkVariable(key,a.part,a.protection);
  if(a.kind!=='surface')return false;
  if(a.native&&a.parts.includes('background')&&/^--ac-next-native-(default|inactive|hover|active|disabled)-bg$/.test(key))return true;
  const native=a.native&&/^--ac-next-native-(?:default|inactive|hover|active|disabled)-(body|muted|icon|edge)-(ink|plate)$/.exec(key);
  if(native)return a.parts.includes(native[1] as InkPart)&&(native[2]==='ink'||a.parts.includes('protection'));
  for(const part of inkParts)if(a.parts.includes(part)){
    if(surfaceInkVariable(key,part,a.parts.includes('protection'))||inkAliases[part].includes(key))return true;
  }
  return false;
}
function permittedStyle(a:PlanAuthority,key:string,value:string):boolean{
  switch(a.kind){
    case 'content':
      if(a.part==='edge')return key==='border-color'||a.protection&&key==='box-shadow';
      return key==='color'||a.protection&&(key==='background-color'||key==='border-radius'&&value==='4px'||key==='box-decoration-break'&&value==='clone');
    case 'surface':
      return a.parts.includes('background')&&backgroundFields.has(key)||key==='border-radius'&&a.radius
        ||key==='border-color'&&a.parts.includes('edge')&&(a.shapeEdge===undefined||value==='transparent')
        ||key==='box-shadow'&&a.parts.includes('edge')&&a.parts.includes('protection')&&a.shapeEdge===undefined
        ||key==='color'&&a.parts.includes('body');
    default:return false;
  }
}
function permittedAttr(a:PlanAuthority,key:string,value:string):boolean{
  switch(a.kind){
    case 'surface':return key==='data-next-surface'||key==='data-next-surface-state'
      ||key==='data-next-functional-edge'&&a.parts.includes('edge')&&value===''
      ||key==='data-next-native-follow'&&!!a.native&&value===''
      ||key==='data-next-own-background'&&a.ownBackground&&value==='';
    case 'content':return key==='data-next-drawn-part'&&value===a.part||key==='data-next-functional-edge'&&a.part==='edge'&&value==='';
    case 'own':return value===''&&(key==='data-next-control-own'||key==='data-next-own-background'&&a.background);
    case 'selector':return value===''&&(key==='data-next-control-own'||key==='data-next-selector-node');
    default:return false;
  }
}
const deny=(key:string):never=>{throw Error('Unauthorized Next visual output: '+key);};
const checkedShared=new WeakSet<Fields>();
function validateVars(a:PlanAuthority,fields:Fields,shared=false){
  if(shared&&!canScope(a)){if(Object.keys(fields).length)deny('scope');return;}
  if(shared&&checkedShared.has(fields))return;
  for(const [key,value] of Object.entries(fields)){
    if(!permittedVariable(a,key,shared))deny(key);
    validateThemeValue(key,value);
  }
  if(shared&&Object.isFrozen(fields))checkedShared.add(fields);
}
function validateStyleAttrs(a:PlanAuthority,styles:Fields,attrs:Fields){
  for(const [key,value] of Object.entries(styles)){
    if(!permittedStyle(a,key,value))deny(key);
    validateThemeValue(paintVar(key),value);
  }
  for(const [key,value] of Object.entries(attrs))if(!permittedAttr(a,key,value))deny(key);
}
const decorationFields=new Set([...backgroundFields,'position','inset','pointer-events','border-radius','box-sizing',
  'mix-blend-mode','opacity','transform','z-index','overflow','isolation','border','border-bottom']);
function validateDecoration(a:PlanAuthority,plan:DecorationPlan,topLevel=true){
  const fallback=plan.kind==='stroke'&&plan.reason==='functional-shape-edge';
  if(!topLevel&&a.kind==='surface'&&a.shapeEdge!==undefined&&plan.kind==='stroke')deny('nested shape edge');
  const shaped=topLevel&&a.kind==='surface'&&a.shapeEdge!==undefined&&plan.kind==='stroke'&&plan.layerId==='@stroke'
    &&plan.styles.transform==='skewX('+a.shapeEdge+'deg)';
  const protection=shaped&&a.kind==='surface'&&a.parts.includes('protection');
  if(fallback){
    // Edge permission can move the existing functional border only. It cannot
    // authorize arbitrary strokes, layer geometry or a decorative child tree.
    if(!shaped||a.kind!=='surface'||a.shapeEdge===undefined||plan.children.length)return deny('functional shape edge');
    const exact=shapeFallbackStyles(a.shapeEdge);
    if(Object.entries(exact).some(([k,v])=>plan.styles[k]!==v))deny('functional shape edge');
    for(const [key,value] of Object.entries(plan.styles)){
      if(!Object.prototype.hasOwnProperty.call(exact,key)&&!(key==='box-shadow'&&protection&&value===edgeProtection))deny(key);
      validateCssValue(key,value);
    }
    return;
  }
  if(a.kind!=='surface'||!(plan.kind==='stroke'?a.parts.includes('decoration')
    :(plan.kind==='asset'||plan.kind==='background')&&a.parts.includes('background')&&a.parts.includes('backgroundEffect')))deny(plan.kind);
  for(const [key,value] of Object.entries(plan.styles)){
    if(!(decorationFields.has(key)||key==='box-shadow'&&protection&&value===edgeProtection)
      ||key==='position'&&value!=='absolute'||key==='pointer-events'&&value!=='none')deny(key);
    validateCssValue(key,value);
  }
  for(const child of plan.children)validateDecoration(a,child,false);
}
export function validatePlan(plan:RenderPlan,host?:HTMLElement){
  const a=plan.authority;
  if(!a)deny('missing authority');
  const values=maps(plan);
  validateVars(a,values.shared,true);validateVars(a,values.local);
  validateStyleAttrs(a,plan.styles,plan.attrs);
  if(a.kind==='surface'&&a.shapeEdge!==undefined){
    const strokes=plan.children.filter(child=>child.kind==='stroke');
    if(!Number.isFinite(a.shapeEdge)||a.shapeEdge===0||Math.abs(a.shapeEdge)>=90
      ||!a.parts.includes('background')||!a.parts.includes('backgroundEffect')||!a.parts.includes('edge')
      ||plan.styles['border-color']!=='transparent'||strokes.length!==1||strokes[0].layerId!=='@stroke'
      ||strokes[0].styles.transform!=='skewX('+a.shapeEdge+'deg)'||strokes[0].styles['border-radius']!=='inherit'
      ||strokes[0].styles['border-bottom']!==undefined
      ||plan.children.some(child=>child.layerId==='@stack'&&child.styles.transform!==strokes[0].styles.transform))deny('shape edge authority');
  }
  for(const child of plan.children)validateDecoration(a,child);
  if(a.kind==='surface'&&plan.attrs['data-next-surface']!==surfaceKeyId(plan.key))deny('surface identity');
  if(host&&plan.styleParent&&(plan.styleParent.ownerDocument!==host.ownerDocument||plan.styleParent===host))deny('physical style provider');
  const seen=new Set<HTMLElement>();
  for(const part of plan.boundParts??[]){
    if(a.kind!=='surface'||!a.parts.includes(part.kind)||!inkParts.includes(part.kind)||seen.has(part.target)
      ||host&&(part.target===host||part.target.ownerDocument!==host.ownerDocument))deny('bound part '+part.kind);
    seen.add(part.target);
  }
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
const outputMarkers=new Set(['data-next-rule','data-next-paint','data-next-surface','data-next-surface-state',
  'data-next-control-own','data-next-own-background','data-next-drawn-part','data-next-functional-edge',
  'data-next-native-follow','data-next-selector-node']);
function assertOwnedMarkers(host:HTMLElement,state:OwnedFields){
  for(const key of host.getAttributeNames())if(outputMarkers.has(key)&&!(key in state.attrs))deny('unowned marker '+key);
}
function sync(el:HTMLElement,state:OwnedFields,styles:Fields,attrs:Fields){
  syncStyles(el,state,styles);state.styles=styles;
  // Journal each attribute as it is installed. If attribute n throws, the
  // previous n-1 are still known to clearPlan / rollback.
  const current:Record<string,string>={...state.attrs};
  state.attrs=current;
  for(const old of Object.keys(current)){
    if(old in attrs)continue;
    const baseline=state.originalAttrs.get(old);
    if(el.getAttribute(old)===current[old]||outputMarkers.has(old)){
      if(baseline==null)el.removeAttribute(old);else el.setAttribute(old,baseline);
    }
    state.originalAttrs.delete(old);delete current[old];
  }
  for(const [key,value] of Object.entries(attrs)){
    if(current[key]===value&&(!outputMarkers.has(key)||el.getAttribute(key)===value))continue;
    const actual=el.getAttribute(key);
    if(!state.originalAttrs.has(key)||!outputMarkers.has(key)&&actual!==current[key])state.originalAttrs.set(key,actual);
    try {el.setAttribute(key,value);}
    finally {if(el.getAttribute(key)===value)current[key]=value;}
  }
}
interface ValueMaps { shared:Fields; local:Fields; }
/** The lazy public receipt remains compatible with diagnostics; the writer
 * reads the immutable shared scheme and small local overlay directly. */
const maps=(plan:RenderPlan):ValueMaps=>({shared:plan.scopeVars??{},local:plan.localVars??plan.vars});
function inheritedValues(host:HTMLElement,plan:RenderPlan,plans?:Pick<ReadonlyMap<HTMLElement,RenderPlan>,'get'|'has'>):ValueMaps|undefined{
  let intervening:Record<string,string>|undefined,blocked=false;
  // A content-only provider supplies a few local values, not an entire shared
  // Scheme. Compare against the actual nearest value of each variable.
  for(let ancestor=host.parentElement;ancestor;ancestor=ancestor.parentElement){
    const parent=plans?plans.get(ancestor):mounts.get(ancestor)?.plan;
    if(!parent)continue;
    if(parent.key.viewId!==plan.key.viewId||parent.attrs['data-next-control-own']!==undefined){blocked=true;break;}
    const current=maps(parent);
    if(canScope(parent.authority))
      return intervening?{shared:current.shared,local:{...current.local,...intervening}}:current;
    intervening={...current.local,...intervening};
  }
  // A staged portal does not have its final DOM ancestry until publication.
  // The binding has already validated the intended physical provider.
  if(!blocked&&!host.isConnected&&plan.styleParent){
    const provider=plans?plans.get(plan.styleParent):mounts.get(plan.styleParent)?.plan;
    if(provider&&provider.key.viewId===plan.key.viewId&&canScope(provider.authority)){
      const current=maps(provider);
      return intervening?{shared:current.shared,local:{...current.local,...intervening}}:current;
    }
  }
  return intervening?{shared:noVars,local:intervening}:undefined;
}
function scopeDelta(value:ValueMaps,ancestor:ValueMaps|undefined,authority:PlanAuthority):Fields{
  if(!ancestor)return Object.freeze({...value.shared,...value.local});
  const delta:Record<string,string>={};
  const keys=new Set([...Object.keys(value.local),...Object.keys(ancestor.local)]);
  if(value.shared!==ancestor.shared)for(const key of Object.keys(value.shared))keys.add(key);
  for(const key of keys){
    const own=value.local[key]??value.shared[key];
    const inherited=ancestor.local[key]??ancestor.shared[key];
    if(own!==undefined&&own!==inherited)delta[key]=own;
    // Only an owned ink region may clear its inherited protective plate.
    // A scope or unrelated local projection cannot clear another region.
    else if(own===undefined&&inherited!==undefined&&/^--next-surface-.*-plate$/.test(key)
      &&permittedVariable(authority,key)&&value.local[key.replace(/-plate$/,'-ink')]!==undefined)delta[key]='initial';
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
function syncProjected(host:HTMLElement,state:OwnedFields,view:string,shared:Fields,local:Fields,delta:Fields,styles:Fields,attrs:Fields,authority:PlanAuthority){
  // Validate actual target output before creating/reusing a lease. The sheet's
  // global declaration whitelist alone cannot prove this host owns a field.
  assertOwnedMarkers(host,state);
  validateStyleAttrs(authority,styles,attrs);
  for(const key of Object.keys(delta))if(!permittedVariable(authority,key)&&!permittedVariable(authority,key,true))deny(key);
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
      // Only decorations created by this mount are ours to mutate/remove.
      const node=parent.ownerDocument.createElement('div');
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
  if(plateOwners.get(el)===mount)plateOwners.delete(el);
}
function syncPlates(mount:Mount,plan:RenderPlan){
  const keep=new Set<HTMLElement>();
  if(plan.authority.kind==='surface'){
    const values=plan.localVars??plan.vars;
    for(const {kind:region,target:el} of plan.boundParts??[]){
      const ink=values['--next-surface-'+region+'-ink'];
      if(!ink)continue;
      const protection=plan.authority.parts.includes('protection');
      const plate=protection?values['--next-surface-'+region+'-plate']:undefined;
      keep.add(el);
      const previous=plateOwners.get(el);
      if(previous && previous!==mount)releasePlate(previous,el);
      plateOwners.set(el,mount);
      const old=mount.plates.get(el)??owned();
      mount.plates.set(el,old);
      const paint=partPaint(region,ink,plate);
      syncProjected(el,old,plan.key.viewId,noVars,noVars,noVars,paint.styles,paint.attrs,
        {kind:'content',part:region,protection,scope:false});
    }
  }
  for(const el of mount.plates.keys())if(!keep.has(el))releasePlate(mount,el);
}
export function applyPlan(host:HTMLElement,plan:RenderPlan,plans?:Pick<ReadonlyMap<HTMLElement,RenderPlan>,'get'|'has'>):void{
  validatePlan(plan,host);
  let mount=mounts.get(host);
  if(mount&&surfaceKeyId(mount.plan.key)!==surfaceKeyId(plan.key)){clearPlan(host);mount=undefined;}
  if(!mount){mount={plan,owned:owned(),children:new Map(),plates:new Map()};mounts.set(host,mount);}
  const values=maps(plan),inherit=inheritedValues(host,plan,plans);
  const customOwn=plan.attrs['data-next-control-own']!==undefined;
  const delta=scopeDelta(values,customOwn?undefined:inherit,plan.authority);
  syncProjected(host,mount.owned,plan.key.viewId,values.shared,values.local,delta,plan.styles,plan.attrs,plan.authority);
  // Fresh anchors and DOM reparenting still update ownership even for an
  // unchanged plan. Decoration nodes remain keyed and mounted in place.
  mountChildren(host,mount.children,plan.children);
  syncPlates(mount,plan);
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
