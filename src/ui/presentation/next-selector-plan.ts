import { css, mixPerceptual, over } from '../../engine/theme-next/color';
import { checked, type Color, type Samples } from '../../engine/theme-next/types';
import { chooseInk } from '../../engine/theme-next/foreground';
import type { ResolvedSurface } from './next-surfaces';
import { createRenderPlan, type RenderPlan } from './next-render-plan';
import type { SelectorNodeState } from './selector-theme';

/** The star map owns geometry, shape, selection/fog and its SVG.  Its only
 * theme inputs are these concrete colours; CSS has no general-purpose palette. */
export type GraphPaint = Readonly<{
  kind: 'selector-node';
  fill: Color;
  edge: Color;
  ring: Color;
  icon?: Color;
  label?: Color;
  badge?: Color;
  check?: Color;
  badgeEdge?: Color;
  iconPlate?: Color;
  labelPlate?: Color;
}>;
const fieldNames = {
  fill:'fill',edge:'edge',ring:'ring',icon:'icon',label:'label',
  badge:'badge',check:'check',badgeEdge:'badge-edge',
  iconPlate:'icon-plate',labelPlate:'label-plate',
} as const satisfies Record<Exclude<keyof GraphPaint,'kind'>,string>;
export const selectorPaintFields=Object.freeze(Object.values(fieldNames).map(k=>'--ac-next-graph-'+k));
const blend=(a:Color,b:Color,t:number)=>checked(mixPerceptual(a,b,t));
function composite(samples:Samples,fill:Color):Samples {
  if(fill.a===1)return {colors:[fill],confidence:'known',causes:[]};
  return {...samples,colors:samples.colors.map(back=>checked(over(back,fill)))};
}
const graphStates=new Set<SelectorNodeState>(['owned','active','buyable','locked','fog']);
/** Inputs are resolved declaration results, not computed CSS or pixels. The
 * node fill is composed exactly once against the visible scene for icon ink;
 * label ink uses the visible scene itself. */
type GraphContext=Pick<ResolvedSurface,'key'|'scheme'|'samples'|'resourceRevision'>;
export function resolveGraphPaint(surface:GraphContext,state:SelectorNodeState,backdrop=false):GraphPaint {
  const {roles,recipe}=surface.scheme;
  const primary=roles.primary.value,panel=roles.panel.value,warning=roles.warning.value;
  const owned=state==='active'||state==='owned';
  const fill=owned?primary:state==='fog'?blend(panel,warning,backdrop ? .64 : .13):state==='buyable'?blend(panel,primary,.08):panel;
  const edge=state==='fog'?warning:backdrop?panel:state==='locked'?roles.line.value:primary;
  const common={kind:'selector-node' as const,fill,edge,ring:primary};
  if(backdrop)return Object.freeze(common);
  const icon=chooseInk(composite(surface.samples,fill),state==='fog'?warning:state==='locked'?roles.muted.value:roles.icon.value,recipe.textMin,false,'selector.icon');
  const label=chooseInk(surface.samples,roles.text.value,recipe.textMin,false,'selector.label');
  const check=owned?chooseInk(composite(surface.samples,primary),roles.icon.value,recipe.textMin,false,'selector.badge.check'):undefined;
  return Object.freeze({...common,
    icon:icon.color,label:label.color,
    ...(icon.plate?{iconPlate:icon.plate}:{}),
    ...(label.plate?{labelPlate:label.plate}:{}),
    ...(owned?{badge:check?.plate??primary,check:check!.color,badgeEdge:panel}:{})});
}
/** Trusted renderer adapter. Every optional field disappears on the next
 * candidate when no part consumes it. No full scheme, styles, or decoration
 * tree can enter this specialised paint route. */
export function compileSelectorNodePlan(surface:GraphContext,host:Element):RenderPlan {
  const state=host.getAttribute('data-selector-node-state') as SelectorNodeState;
  if(!host.classList.contains('selector-node')||(!host.querySelector('[data-selector-feedback]')&&host.getAttribute('data-map-hide-rings')!=='true')||!graphStates.has(state)){
    throw Error('星图节点缺少明确的绘制目标或状态：'+surface.key.instanceId);
  }
  const backdrop=host.classList.contains('is-backdrop');
  if(!backdrop&&(!host.querySelector('.selector-node-label')||!host.querySelector('.selector-node-glyph')
    ||!(state==='fog'||host.querySelector('[data-map-main-host]'))
    ||!host.querySelector('.selector-node-badge')||!host.querySelector('.selector-node-check'))){
    throw Error('星图节点模板缺少所需部件：'+surface.key.instanceId);
  }
  const paint=resolveGraphPaint(surface,state,backdrop);
  const vars:Record<string,string>={};
  for(const [key,name] of Object.entries(fieldNames)){
    const value=paint[key as keyof typeof fieldNames];
    if(value) vars['--ac-next-graph-'+name]=css(value);
  }
  const attrs={'data-next-selector-node':'','data-next-control-own':''};
  const revision=surface.resourceRevision??'';
  return createRenderPlan(surface.key,revision,Object.freeze({kind:'selector'}),Object.freeze({}),vars,{},attrs,[],[state,backdrop]);
}
