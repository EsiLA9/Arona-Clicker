import type {ConsumerBinding} from './next-consumer-bindings';
import type {RenderPlan} from './next-render-plan';
import type {ResolvedSurface} from './next-surfaces';
import {canUseFixedNativeState} from './next-control-forest';

export interface IncrementalControlPatch {
  readonly surfaces:Map<ConsumerBinding,ResolvedSurface>;
  readonly plans:Map<ConsumerBinding,RenderPlan>;
  readonly visited:number;
}
const equal=(a:unknown,b:unknown)=>a===b||JSON.stringify(a)===JSON.stringify(b);
/** Only a known native fixed painter with no theme output/subscription or
 * dependents may leave pointer/disabled feedback entirely to CSS. Ordinary
 * buttons, subscribed custom renderers and backing producers still solve. */
export function nativeStateOnly(item:ConsumerBinding):boolean{
  if(item.nativePlans)return true;
  return canUseFixedNativeState(item.node,item.surface.ownership,item.backingChildren.length>0||item.styleChildren.length>0)
    &&Object.keys(item.plan.vars).length===0&&Object.keys(item.plan.styles).length===0&&item.plan.children.length===0;
}

/** State changes only invalidate real backing and CSS inheritance edges. The
 * committed logical source chains cannot change until a structural candidate. */
export function evaluateControlPatch(requests:ReadonlyMap<ConsumerBinding,boolean>):IncrementalControlPatch {
  const surfaces=new Map<ConsumerBinding,ResolvedSurface>(),plans=new Map<ConsumerBinding,RenderPlan>();
  const pending=new Set<ConsumerBinding>();
  let visited=0;
  for(const [item,force] of requests){
    visited++;if(force||!nativeStateOnly(item)&&item.state()!==item.surface.state)pending.add(item);
  }
  const depths=new Map<ConsumerBinding,number>();
  const depth=(item:ConsumerBinding):number=>{
    const old=depths.get(item);if(old!==undefined)return old;
    const value=item.backing?depth(item.backing)+1:0;depths.set(item,value);return value;
  };
  // Usually only two hovered controls. Parents precede descendants even when
  // pointer order is reversed or a changed opaque branch hides its parent's fill.
  while(pending.size){
    let item:ConsumerBinding|undefined;
    for(const candidate of pending)if(!item||depth(candidate)<depth(item))item=candidate;
    const current=item!;pending.delete(current);visited++;
    const backing=current.backing&&(surfaces.get(current.backing)??current.backing.surface);
    const value=current.solve(backing);
    if(value!==current.surface){
      surfaces.set(current,value);
      if(!equal(value.samples,current.surface.samples))for(const child of current.backingChildren)pending.add(child);
    }
    if(value!==current.surface||requests.get(current))plans.set(current,current.project(value));
  }
  // CSS delta is relative to the actual nearest variable provider, not the
  // logical source. Unchanged child plans may need a new restore point. Own
  // hosts provide no common variables, so re-entry beyond them must be visited.
  function restoreStyles(item:ConsumerBinding){
    for(const child of item.styleChildren){
      visited++;
      if(!plans.has(child))plans.set(child,child.plan);
      if(!Object.keys((plans.get(child)??child.plan).vars).length)restoreStyles(child);
    }
  }
  for(const [item,plan] of Array.from(plans))if(!equal(plan.vars,item.plan.vars))restoreStyles(item);
  return {surfaces,plans,visited};
}
