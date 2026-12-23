import { applyPlan, clearPlan, type RenderPlan } from '../presentation/next-render-plan';

/** A candidate is just data. No current layout, stylesheet or legacy resolved values feed prepare. */
export type ThemeWrite = {host:HTMLElement;plan:RenderPlan};
type PlanLookup = Pick<ReadonlyMap<HTMLElement,RenderPlan>, 'has'|'get'>;
export interface ThemeCandidate {
  epoch:number; inputRevision:string; plans:ReadonlyMap<HTMLElement,RenderPlan>;
  ownedKeys:ReadonlySet<HTMLElement>; release():void;
}
export class NextPipeline {
  private epoch=0;
  private current = new Map<HTMLElement,RenderPlan>();
  private dead=false;
  private offered?:ThemeCandidate;
  private committedStamp?:Readonly<{epoch:number;inputRevision:string;planCount:number}>;
  get stamp(){return this.committedStamp;}
  receipt(host:HTMLElement) {
    const plan=this.current.get(host);
    return plan&&this.committedStamp?{...this.committedStamp,plan}:undefined;
  }
  constructor(private readonly write=applyPlan, private readonly clear=clearPlan) {}
  prepare(inputRevision:string, writes:readonly ThemeWrite[], release=()=>{}):ThemeCandidate {
    if(this.dead) {release();throw Error('主题窗口已关闭');}
    const plans=new Map<HTMLElement,RenderPlan>();
    for(const {host,plan} of writes) {
      if(plans.has(host)){release();throw Error('同一显示位置重复登记：'+plan.key.hostId);}
      plans.set(host,plan);
    }
    this.offered?.release();
    let freed=false;return this.offered={epoch:++this.epoch,inputRevision,plans,ownedKeys:new Set(plans.keys()),release:()=>{if(!freed){freed=true;release();}}};
  }
  /** A hover patch cannot add, remove or reparent surfaces. */
  patch(writes:readonly ThemeWrite[]){
    if(!this.committedStamp||this.offered||writes.some(w=>!this.current.has(w.host)))return false;
    return this.commit(this.prepare(this.committedStamp.inputRevision,writes),undefined,true);
  }
  /** Commit only the enumerated registrations and removals, keeping the untouched graph in place. */
  replace(inputRevision:string,writes:readonly ThemeWrite[],removed:ReadonlySet<HTMLElement>,publish?:()=>void){
    if(!this.committedStamp||this.offered)return false;
    return this.commit(this.prepare(inputRevision,writes),publish,true,removed);
  }
  commit(candidate:ThemeCandidate,publish?:()=>void,partial=false,removed?:ReadonlySet<HTMLElement>):boolean {
    if(this.dead||candidate!==this.offered||candidate.epoch!==this.epoch)return false;
    this.offered=undefined;
    const touched:HTMLElement[]=[];
    // A child resolving physical CSS inheritance must see its parent's candidate,
    // even if the writer visits it first. A pointer update must not copy the whole forest.
    const target:PlanLookup=partial?{
      has:host=>candidate.plans.has(host)||(!removed?.has(host)&&this.current.has(host)),
      get:host=>candidate.plans.get(host)??(removed?.has(host)?undefined:this.current.get(host)),
    }:candidate.plans;
    try {
      for(const [host,plan] of candidate.plans){
        touched.push(host); this.write(host,plan,target);
      }
      for(const host of partial?removed??[]:this.current.keys()) if(!candidate.plans.has(host)){
        touched.push(host);this.clear(host);
      }
      publish?.();
    } catch(error) {
      // A transferred ink target may displace its old owner before a later write throws.
      // Restore both owners, not just the loop prefix. Never re-run publish().
      const affected=new Set([...touched,...candidate.plans.keys(),...(partial?removed??[]:this.current.keys())]);
      try {this.restore([...affected],error);} finally {candidate.release();}
    }
    if(partial){for(const host of removed??[])this.current.delete(host);for(const [host,plan] of candidate.plans)this.current.set(host,plan);}
    else this.current=new Map(candidate.plans);
    this.committedStamp={epoch:candidate.epoch,inputRevision:candidate.inputRevision,planCount:this.current.size};candidate.release();return true;
  }
  private restore(touched:HTMLElement[],cause:unknown):never {
    const secondary:unknown[]=[];
    // Remove new leases first so old owners can reacquire their original targets.
    const order=[...touched.filter(h=>!this.current.has(h)).reverse(),...touched.filter(h=>this.current.has(h)).reverse()];
    for(const host of order){
      // Rebind the preceding known-good plan without tearing down unaffected
      // shared rules or erasing another component's post-commit edits.
      const prior=this.current.get(host);
      try {if(prior)this.write(host,prior,this.current);else this.clear(host);}
      catch(error){secondary.push(error);}
    }
    if(secondary.length)throw Object.assign(new Error('主题未能恢复全部控件；请重新打开此视图'),{cause,restoreErrors:secondary});
    throw cause;
  }
  /** Restore the previously committed plans, not a fresh solve against changed inputs. */
  suspend() {
    const previous=[...this.current].map(([host,plan])=>({host,plan})),stamp=this.committedStamp;
    this.reset();const suspendedAt=this.epoch;
    return ()=>{
      if(this.dead||this.epoch!==suspendedAt||!stamp)return false;
      if(!this.commit(this.prepare(stamp.inputRevision,previous)))return false;
      this.committedStamp=stamp;
      return true;
    };
  }
  reset():void {
    ++this.epoch;this.offered?.release();this.offered=undefined;
    const released:HTMLElement[]=[];
    try {for(const host of this.current.keys()){released.push(host);this.clear(host);}}
    catch(error){this.restore(released,error);}
    this.current.clear();this.committedStamp=undefined;
  }
  dispose():void { if(this.dead)return;this.reset();this.dead=true; }
}
