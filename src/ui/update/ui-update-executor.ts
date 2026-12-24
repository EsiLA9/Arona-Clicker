import type { UIUpdate, UIUpdateApplyResult, UIElementTarget } from './ui-update-types';

type RegionUpdate = Extract<UIUpdate, {type:'region'}>;
type ElementUpdate = Extract<UIUpdate, {type:'element'}>;
type BehaviorUpdate = Extract<UIUpdate, {type:'behavior'}>;
export type UpdateMetric = 'behaviorPatches' | 'behaviorMisses' | 'elementRefreshes' | 'elementMisses' | 'regionRefreshes';
export interface RegionReceipt {
  outcome:UIUpdateApplyResult;
  reason?:string;
  metric?:UpdateMetric;
  publish?:boolean;
  record?:boolean;
}
type RegionHandler = (update:RegionUpdate)=>RegionReceipt;
export function regionReceipt(applied:boolean, reason?:string, report=true):RegionReceipt {
  return {outcome:applied?'applied':'not-found',reason,metric:applied?'regionRefreshes':undefined,publish:report};
}

/** Execute the dispatcher-approved write. Domain owners register explicit destinations,
 * no app state, runtime object, or second scheduling queue enters this executor. */
export class UIUpdateExecutor {
  private readonly regions:Array<{matches:(update:RegionUpdate)=>boolean;handler:RegionHandler}>=[];
  private readonly elements=new Map<UIElementTarget,(update:ElementUpdate)=>boolean>();
  constructor(private readonly effects:{
    blocked():boolean;
    behavior(update:BehaviorUpdate):boolean;
    structure():void;
    metric(metric:UpdateMetric):void;
    publish():void;
    observe(update:UIUpdate,outcome:UIUpdateApplyResult,reason?:string):void;
  }){}
  region(matches:(update:RegionUpdate)=>boolean, handler:RegionHandler):void {
    this.regions.push({matches,handler});
  }
  element(target:UIElementTarget,handler:(update:ElementUpdate)=>boolean):void {
    this.elements.set(target,handler);
  }
  apply(update:UIUpdate):UIUpdateApplyResult {
    if(this.effects.blocked())return 'not-found';
    let receipt:RegionReceipt;
    if(update.type==='behavior'){
      const applied=this.effects.behavior(update);
      receipt={outcome:applied?'applied':'not-found',metric:applied?'behaviorPatches':'behaviorMisses',publish:true,reason:applied?undefined:'behavior-target-missing'};
    }else if(update.type==='element'){
      const applied=this.elements.get(update.target)?.(update)??false;
      receipt={outcome:applied?'applied':'not-found',metric:applied?'elementRefreshes':'elementMisses',publish:true,reason:applied?undefined:'element-target-missing'};
    }else if(update.type==='region'){
      receipt=this.regions.find(binding=>binding.matches(update))?.handler(update)??{outcome:'unsupported',reason:'region-host-unsupported'};
    }else{
      this.effects.structure();
      receipt={outcome:'applied'};
    }
    if(receipt.metric)this.effects.metric(receipt.metric);
    if(receipt.publish)this.effects.publish();
    if(receipt.record!==false)this.effects.observe(update,receipt.outcome,receipt.reason);
    return receipt.outcome;
  }
}

export interface UIRefreshObservation {
  scope:'behavior'|'element'|'region'|'workspace'|'app';
  reason:string;
  surfaceKey:string;
  generation:number;
  outcome:UIUpdateApplyResult|'dropped'|'merged';
  fallbackReason?:string;
}

/** Bounded diagnostics, with no DOM side effects for dropped updates. */
export class UIUpdateObservations {
  private readonly entries:UIRefreshObservation[]=[];
  record(update:UIUpdate,outcome:UIRefreshObservation['outcome'],fallbackReason?:string):void {
    this.entries.push({
      scope:update.type==='structure'?update.scope:update.type,
      reason:update.reason,surfaceKey:update.token.key,generation:update.token.generation,outcome,
      ...(fallbackReason?{fallbackReason}:{}),
    });
    if(this.entries.length>200)this.entries.shift();
  }
  snapshot():UIRefreshObservation[]{return this.entries.map(entry=>({...entry}));}
}
