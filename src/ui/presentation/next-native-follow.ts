import type {SurfaceState} from '../../engine/theme-next/surface-contract';
import {bindRenderParts,createRenderPlan,type RenderPlan} from './next-render-plan';
import type {ResolvedSurface} from './next-surfaces';

export const finiteStates=['default','inactive','hover','active','disabled'] as const satisfies readonly SurfaceState[];
const regions=['body','muted','icon','edge'] as const;

/** A finite follow painter must not sample a moving backing to choose its
 * colors. Restrict the first native template to a fully opaque ordinary fill.
 * More complicated legitimate presentations keep the normal theme evaluator. */
export function canPrecomputeFollow(value:ResolvedSurface):boolean {
  const layer=value.stack[0];
  return value.ownership?.mode==='follow'&&value.ownership.controlParts.length===0&&
    value.ownership.requestedRoles.length===0&&value.controlKind==='button'&&
    value.stack.length===1&&layer.paint.kind==='solid'&&layer.paint.color.a===1&&
    layer.opacity===1&&layer.size==='cover'&&layer.scale===1&&layer.rotation%360===0&&
    layer.position.every(v=>v===.5)&&layer.blendMode==='normal'&&value.opacity===1&&
    value.samples.confidence==='known'&&!value.decoration&&value.geometry.skewXDeg===0;
}

/** Convert five ordinary, already resolved plans into one fixed painter.
 * Only compiler-owned colour/opacity variables can vary. Geometry, ownership,
 * derived scheme and anchors remain exactly those of the normal writer. */
export function compileNativeFollow(states:Readonly<Record<SurfaceState,RenderPlan>>):RenderPlan|undefined {
  const base=states.default,scopeVars=base.scopeVars??{},local:Record<string,string>={...base.localVars};
  if(base.authority.kind!=='surface'||!base.authority.parts.includes('background')||!base.authority.parts.includes('protection'))return;
  const stable=(p:RenderPlan)=>Object.fromEntries(Object.entries(p.styles)
    .filter(([key])=>!['background-color','box-shadow'].includes(key)));
  const stableAttrs=(p:RenderPlan)=>Object.fromEntries(Object.entries(p.attrs).filter(([key])=>key!=='data-next-surface-state'));
  const plateRegions=new Set<string>();
  for(const state of finiteStates){
    const plan=states[state],vars=plan.localVars??plan.vars;
    if(plan.children.length||plan.styles['background-image']!=='none'||!plan.styles['background-color']||
       plan.attrs['data-next-control-own']!==undefined||JSON.stringify(plan.scopeVars??{})!==JSON.stringify(scopeVars)||
       JSON.stringify(stable(plan))!==JSON.stringify(stable(base))||JSON.stringify(stableAttrs(plan))!==JSON.stringify(stableAttrs(base)))return;
    const values:Record<string,string>={bg:plan.styles['background-color']};
    for(const region of regions){
      const ink=vars['--next-surface-'+region+'-ink'];
      if(!ink)return;
      values[region+'-ink']=ink;
      const plate=vars['--next-surface-'+region+'-plate'];
      if(plate)plateRegions.add(region);
      values[region+'-plate']=plate??'transparent';
    }
    for(const [name,value] of Object.entries(values))local['--ac-next-native-'+state+'-'+name]=value;
  }
  for(const region of regions){
    local['--next-surface-'+region+'-ink']='var(--ac-next-native-'+region+'-ink)';
    // A plate is mounted once only when at least one state actually needs it;
    // other states receive transparent instead of changing the anchor tree.
    if(plateRegions.has(region))local['--next-surface-'+region+'-plate']='var(--ac-next-native-'+region+'-plate)';
  }
  for(const name of ['--ink','--text','--ink-strong','--ink-on-panel'])local[name]='var(--next-surface-body-ink)';
  for(const name of ['--muted','--muted-on-panel'])local[name]='var(--next-surface-muted-ink)';
  const styles={...base.styles,'background-color':'var(--ac-next-native-bg)',
    ...(plateRegions.has('edge')?{'box-shadow':'inset 0 0 0 2px var(--next-surface-edge-plate)'}:{})};
  const attrs={...base.attrs,'data-next-native-follow':''};
  const plan=createRenderPlan(base.key,base.revision,Object.freeze({...base.authority,native:true}),scopeVars,local,styles,attrs,[],base.fingerprint);
  return bindRenderParts(plan,base.boundParts??[]);
}
