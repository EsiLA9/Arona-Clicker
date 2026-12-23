import type {ConsumerBinding} from './next-consumer-bindings';
import type {RenderPlan} from './next-render-plan';
import type {ResolvedSurface} from './next-surfaces';

export interface IncrementalControlPatch {
  readonly surfaces:Map<ConsumerBinding,ResolvedSurface>;
  readonly plans:Map<ConsumerBinding,RenderPlan>;
  readonly visited:number;
}
const equal=(a:unknown,b:unknown)=>a===b||JSON.stringify(a)===JSON.stringify(b);
/** State changes only invalidate real backing and CSS inheritance edges. The
 * committed logical source chains cannot change until a structural candidate. */
export function evaluateControlPatch(requests:ReadonlyMap<ConsumerBinding,boolean>):IncrementalControlPatch {
  const surfaces=new Map<ConsumerBinding,ResolvedSurface>(),plans=new Map<ConsumerBinding,RenderPlan>();
  const pending=new Set<ConsumerBinding>();
  let visited=0;
  for(const [item,force] of requests){
    visited++;if(force||item.state()!==item.surface.state)pending.add(item);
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
