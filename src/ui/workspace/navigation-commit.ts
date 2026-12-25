import type { PanelState } from './panel-state';
import type { WorkspaceRoute } from './workspace-router';
import { sameWorkspaceRoute } from './workspace-router';
import { captureNavigationProjection, currentWorkspaceRoute, type NavigationProjection } from './workspace-navigation';
import type { SelectorNodeKind, SelectorMountIdentity } from '../navigation/selector-contracts';

export interface NavigationAttempt<Details> {
  readonly id:number;
  readonly owner:string;
  readonly source:NavigationProjection;
  readonly details:Details;
  target?:WorkspaceRoute;
  selectorTarget?:SelectorNodeKind;
  readonly after:Array<()=>void>;
  readonly undo:Array<()=>void>;
}

/** Owns one pending conversion. The projection can prepare the target using the
 * UI fields, but external page identity remains the accepted source until the
 * actual mount acknowledges the matching target and instance. */
export class NavigationCommit<Details> {
  private sequence=0;
  private active?:NavigationAttempt<Details>;
  get pending(){return this.active;}

  current(state:PanelState):WorkspaceRoute{
    return currentWorkspaceRoute(this.active?.source??state);
  }

  begin(state:PanelState,owner:string,details:Details):NavigationAttempt<Details>{
    if(this.active)throw Error('导航候选仍未完成');
    return this.active={id:++this.sequence,owner,source:captureNavigationProjection(state),details,after:[],undo:[]};
  }

  seal(state:PanelState):void{
    if(this.active)this.active.target=currentWorkspaceRoute(state);
  }

  verify(owner:string,route:WorkspaceRoute|undefined,selector:SelectorMountIdentity|undefined):void{
    const pending=this.active;
    if(!pending)return;
    if(pending.owner!==owner)throw Error('页面所属运行实例已变更');
    if(pending.selectorTarget){
      if(selector?.currentKind!==pending.selectorTarget)throw Error('选择页挂载目标不符');
    }else if(pending.target&&(!route||!sameWorkspaceRoute(pending.target,route)))throw Error('挂载页面目标不符');
  }

  /** Clear before deferred actions, since a committed notification may request a new page. */
  take():NavigationAttempt<Details>|undefined{
    const pending=this.active;
    this.active=undefined;
    return pending;
  }

  cancel(state:PanelState):NavigationAttempt<Details>|undefined{
    const pending=this.take();
    if(pending)Object.assign(state,pending.source);
    return pending;
  }
}
