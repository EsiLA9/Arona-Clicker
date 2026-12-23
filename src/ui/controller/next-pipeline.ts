import { applyPlan, clearPlan, type RenderPlan } from '../presentation/next-render-plan';

/** A candidate is just data. No current layout, stylesheet or legacy resolved values feed prepare. */
export type ThemeWrite = {host:HTMLElement;plan:RenderPlan};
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
  commit(candidate:ThemeCandidate,publish?:()=>void,partial=false):boolean {
    if(this.dead||candidate!==this.offered||candidate.epoch!==this.epoch)return false;
    this.offered=undefined;
    const touched:HTMLElement[]=[];
    try {
      for(const [host,plan] of candidate.plans){
        touched.push(host); this.write(host,plan,partial?this.current:candidate.plans);
      }
      if(!partial)for(const host of this.current.keys()) if(!candidate.plans.has(host)){
        touched.push(host);this.clear(host);
      }
      publish?.();
    } catch(error) {
      for(const host of touched.reverse()) {
        this.clear(host); const prior=this.current.get(host); if(prior)this.write(host,prior,this.current);
      }
      candidate.release();throw error;
    }
    if(partial)for(const [host,plan] of candidate.plans)this.current.set(host,plan);
    else this.current=new Map(candidate.plans);
    this.committedStamp={epoch:candidate.epoch,inputRevision:candidate.inputRevision,planCount:this.current.size};candidate.release();return true;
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
  reset():void { ++this.epoch;this.offered?.release();this.offered=undefined;this.committedStamp=undefined; for(const host of this.current.keys())this.clear(host);this.current.clear(); }
  dispose():void { if(this.dead)return;this.dead=true;this.reset(); }
}
