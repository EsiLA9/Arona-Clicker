import type {ConsumerBinding} from './next-consumer-bindings';
import type {RenderPlan} from './next-render-plan';
import type {ResolvedSurface,SurfaceState} from './next-surfaces';
import type {Samples} from '../../engine/theme-next/types';
import {canUseFixedNativeState} from './next-control-forest';

export interface IncrementalControlPatch {
  readonly samples:Map<ConsumerBinding,Samples>;
  readonly surfaces:Map<ConsumerBinding,ResolvedSurface|undefined>;
  readonly plans:Map<ConsumerBinding,RenderPlan>;
  readonly committedStates:Map<ConsumerBinding,SurfaceState>;
  readonly visited:number;
}
const equal=(a:unknown,b:unknown)=>a===b||JSON.stringify(a)===JSON.stringify(b);
/** A structural carrier or a fixed native template has no pointer subscription.
 * It still participates in backing changes initiated by a registered ancestor. */
export function nativeStateOnly(item:ConsumerBinding):boolean{
  if(item.nativePlans||!item.stateDriven)return true;
  return canUseFixedNativeState(item.node,item.ownership,item.backingChildren.length>0||item.styleChildren.length>0)
    &&!Object.keys(item.plan?.vars??{}).length&&!Object.keys(item.plan?.styles??{}).length&&!item.plan?.children.length;
}

/** State changes invalidate real backing and CSS inheritance edges. Carrier
 * samples and render outputs are independent; neither invents a fake plan. */
export function evaluateControlPatch(requests:ReadonlyMap<ConsumerBinding,boolean>):IncrementalControlPatch {
  const samples=new Map<ConsumerBinding,Samples>(),surfaces=new Map<ConsumerBinding,ResolvedSurface|undefined>(),plans=new Map<ConsumerBinding,RenderPlan>(),committedStates=new Map<ConsumerBinding,SurfaceState>();
  const pending=new Set<ConsumerBinding>();
  let visited=0;
  for(const [item,force] of requests){
    visited++;if(force||!nativeStateOnly(item)&&item.state()!==item.committedState)pending.add(item);
  }
  const depths=new Map<ConsumerBinding,number>();
  const depth=(item:ConsumerBinding):number=>{
    const old=depths.get(item);if(old!==undefined)return old;
    const value=item.backing?depth(item.backing)+1:0;depths.set(item,value);return value;
  };
  while(pending.size){
    let item:ConsumerBinding|undefined;
    for(const candidate of pending)if(!item||depth(candidate)<depth(item))item=candidate;
    const current=item!;pending.delete(current);visited++;
    const backing=current.backing&&(samples.get(current.backing)??current.backing.samples);
    const value=current.solve(backing);
    if(!equal(value.samples,current.samples)){
      samples.set(current,value.samples);
      for(const child of current.backingChildren)pending.add(child);
    }
    if(value.surface!==current.surface)surfaces.set(current,value.surface);
    if(value.committedState!==current.committedState)committedStates.set(current,value.committedState);
    if(value.plan&&(value.plan.fingerprint!==current.plan?.fingerprint||requests.get(current)))plans.set(current,value.plan);
  }
  // A carrier contributes no local variables; do not turn it into a plan just
  // so a downstream provider can restore its delta.
  function restoreStyles(item:ConsumerBinding){
    for(const child of item.styleChildren){
      visited++;
      const plan=plans.get(child)??child.plan;
      if(plan&&!plans.has(child))plans.set(child,plan);
      if(!Object.keys(plan?.vars??{}).length)restoreStyles(child);
    }
  }
  for(const [item,plan] of Array.from(plans))if(!equal(plan.vars,item.plan?.vars))restoreStyles(item);
  return {samples,surfaces,plans,committedStates,visited};
}