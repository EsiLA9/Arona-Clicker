import { createDefaultUIBehaviorRegistry,createUIBehaviorQueries } from './ui-behaviors';
import { UIUpdateExecutor,UIUpdateObservations,type UIRefreshObservation } from './ui-update-executor';
import { UIUpdateDispatcher,type UIUpdateSink } from './ui-update-dispatcher';
import type { UIUpdateRequest,UIUpdateApplyResult } from './ui-update-types';
import type { RuntimeUiReadModel } from '../../arona-clicker/contracts/runtime/ui-read-model';
interface UpdateRuntimePort extends Pick<UIUpdateSink,'getCurrentSurfaceToken'|'isSurfaceCurrent'|'isColumnCurrent'> {
  root:HTMLElement;game:RuntimeUiReadModel;blocked():boolean;render():void;
  register(executor:UIUpdateExecutor):void;
}
export interface UIRefreshStats {
  fullRenders: number;
  panelRefreshes: number;
  lightRefreshes: number;
  themeApplications: number;
  workspaceRenders: number;
  regionRefreshes: number;
  elementRefreshes: number;
  elementMisses: number;
  behaviorPatches: number;
  behaviorMisses: number;
  droppedUpdates: number;
}

/** One invalidation queue, one executor and bounded observation for this UI
 * lifetime. Business receipts never enter the queue. Page handlers are
 * installed by composition, not discovered from the current route. */
export class UIUpdateRuntime {
  private readonly stats:UIRefreshStats={
    fullRenders: 0,
    panelRefreshes: 0,
    lightRefreshes: 0,
    themeApplications: 0,
    workspaceRenders: 0,
    regionRefreshes: 0,
    elementRefreshes: 0,
    elementMisses: 0,
    behaviorPatches: 0,
    behaviorMisses: 0,
    droppedUpdates: 0,
  };
  private readonly observations=new UIUpdateObservations();
  private readonly behaviors=createDefaultUIBehaviorRegistry();
  private executor?:UIUpdateExecutor;
  private readonly dispatcher:UIUpdateDispatcher;
  constructor(private readonly port:UpdateRuntimePort){
    this.dispatcher=new UIUpdateDispatcher({
      getCurrentSurfaceToken:port.getCurrentSurfaceToken,isSurfaceCurrent:port.isSurfaceCurrent,isColumnCurrent:port.isColumnCurrent,
      apply:update=>this.getExecutor().apply(update),
      onDrop:(update,reason)=>{this.add('droppedUpdates');this.observations.record(update,'dropped',reason);},
      onMerge:(update,reason)=>this.observations.record(update,'merged',reason),
    });
  }
  private getExecutor():UIUpdateExecutor {
    if(this.executor)return this.executor;
    const p=this.port,queries=createUIBehaviorQueries(p.game);
    const executor=new UIUpdateExecutor({
      blocked:p.blocked,behavior:update=>this.behaviors.apply(update.behavior,{queries,root:p.root,token:update.token,key:update.key}),
      structure:p.render,metric:metric=>this.add(metric),publish:()=>this.publish(),
      observe:(update,outcome,reason)=>this.observations.record(update,outcome,reason),
    });
    p.register(executor);
    return this.executor=executor;
  }
  request(request:UIUpdateRequest):void{this.dispatcher.request(request);}
  applyNow(request:UIUpdateRequest):UIUpdateApplyResult{return this.dispatcher.applyNow(request);}
  flushNow():void{this.dispatcher.flushNow();}
  dispose():void{this.dispatcher.dispose();this.executor=undefined;}
  add(metric:keyof UIRefreshStats,count=1):void{this.stats[metric]+=count;}
  snapshot():UIRefreshStats{return {...this.stats};}
  observationSnapshot():UIRefreshObservation[]{return this.observations.snapshot();}
  publish():void{
    const data=this.port.root.dataset,keys:Record<keyof UIRefreshStats,string>={
      fullRenders:'uiRefreshFull',panelRefreshes:'uiRefreshPanels',lightRefreshes:'uiRefreshLight',
      themeApplications:'uiRefreshTheme',workspaceRenders:'uiRefreshWorkspace',regionRefreshes:'uiRefreshRegion',
      elementRefreshes:'uiRefreshElement',elementMisses:'uiRefreshElementMiss',behaviorPatches:'uiRefreshBehavior',
      behaviorMisses:'uiRefreshBehaviorMiss',droppedUpdates:'uiRefreshDropped',
    };
    for(const key of Object.keys(keys) as (keyof UIRefreshStats)[]){const name=keys[key],value=String(this.stats[key]);if(data[name]!==value)data[name]=value;}
  }
}
