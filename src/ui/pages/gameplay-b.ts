import {withSurfaceStyles,type SurfaceStyleLoader} from '../utilities/surface-styles';
import type {UISurfaceToken} from '../update/ui-surface';
import { FieldTripInteraction } from './field-trip-interaction';
import { getSpotReveal } from '../components/tooltip/tooltip';
import type { GameCommands } from '../../arona-clicker/contracts/runtime/runtime';
import type { RuntimeUiReadModel } from '../../arona-clicker/contracts/runtime/ui-read-model';
import type { PanelState, MapEntrySourceBinding } from '../workspace/panel-state';
import type { WorkspaceRoute } from '../workspace/workspace-router';
import type { UIContext } from '../runtime/context';
import { createWorkspaceNavigation,backWorkspaceNavigation } from '../workspace/workspace-router';
import { returnFromMapEntry, returnFromRoute } from '../workspace/workspace-navigation';
import type { ModalManager } from '../interaction/modal';
import type { PopoverManager } from '../interaction/popovers';
import type { ToastService } from '../components/shared/toast';

interface GameplayBPagePort {
  root:HTMLElement;state():PanelState;read():RuntimeUiReadModel;
  commands:Pick<GameCommands,'startFieldTrip'|'aimFieldTrip'|'moveFieldTripSeat'|'swapFieldTrip'|'advanceFieldTrip'|'abandonFieldTrip'|'endHeldFieldTrip'>;
  readonly loadSurfaceStyles?:SurfaceStyleLoader;surface():UISurfaceToken;currentSurface(token:UISurfaceToken):boolean;
  context():UIContext;modal:ModalManager;popovers:PopoverManager;toast:ToastService;
  render():void;stageNavigation():void;afterNavigationMount(action:()=>void):void;
  enterWorkspaceRoute(route:WorkspaceRoute):boolean;replaceWorkspaceRoute(route:WorkspaceRoute):boolean;
  permitWorkspaceRoute(route:WorkspaceRoute):boolean;applyWorkspaceRoute(route:WorkspaceRoute,replace:boolean):void;setNavigationTarget(route:WorkspaceRoute):void;
  currentWorkspaceRoute():WorkspaceRoute;setWorkspaceRouteMirror(route:WorkspaceRoute):void;
}

/** Only the formal field trip route is executable. Spot admission and return
 * navigation remain with the application; round authority remains in MapRun. */
export class GameplayBPageOwner {
  private readonly trip:FieldTripInteraction;
  private readonly life=new AbortController();
  private bound=false;
  constructor(private readonly port:GameplayBPagePort){
    this.trip=new FieldTripInteraction({
      root:port.root, loadStyles:()=>port.loadSurfaceStyles?.('field-trip'),worldGeneration:()=>port.read().getWorldGeneration(), context:()=>port.context(),state:()=>port.state(),commands:{
        startFieldTrip:(...args)=>port.commands.startFieldTrip(...args),
        aimFieldTrip:(...args)=>port.commands.aimFieldTrip(...args),
        moveFieldTripSeat:(...args)=>port.commands.moveFieldTripSeat(...args),
        swapFieldTrip:(...args)=>port.commands.swapFieldTrip(...args),
        advanceFieldTrip:(...args)=>port.commands.advanceFieldTrip(...args),
        endHeldFieldTrip:()=>port.commands.endHeldFieldTrip(),
      },route:()=>port.currentWorkspaceRoute(),entryAvailable:id=>this.isMapEntrySourceAvailable(id),
      replaceRoute:r=>port.replaceWorkspaceRoute(r),permitRoute:r=>port.permitWorkspaceRoute(r),commitPermittedRoute:r=>{port.applyWorkspaceRoute(r,true);port.setNavigationTarget(r);},
      finish:id=>this.finishTrip(id),entry:(id,map)=>this.returnMapToEntry(id,map),render:()=>port.render(),
      beforeRemove:node=>port.popovers.dismissBeforeRootMutation(node),
      notify:text=>port.toast.show(text,'info'),
      confirmAbandon:action=>this.confirm('结束调查？','将结束本次旅程，随行物品和局内进度不会计入长期资产。','确认撤离',action),
      confirmHeld:action=>this.confirm('结束无法续玩的旧旅程？','旧版玩法进度无法继续。只结束这次旅程，不改变其他游戏进度或资产。','结束旧旅程',action),
    });
  }
  private confirm(title:string,body:string,label:string,action:()=>void):void{
    const e=this.port.context().escapeHtml;
    this.port.modal.open({title,body:`<p>${e(body)}</p>`,footer:`<button type="button" class="modal-close">取消</button><button type="button" class="primary-button" data-modal-action="trip-confirm">${e(label)}</button>`,onAction:id=>{if(id==='trip-confirm'){this.port.modal.close();action();}}});
  }
  private available(source:MapEntrySourceBinding):boolean {
    const game=this.port.read(),spot=game.world.spots.get(source.spotId);
    if(!spot||spot.areaId!==game.getView().currentAreaId||!getSpotReveal(this.port.context(),spot).utilityKnown)return false;
    if(!game.registry.maps.get(source.mapId)?.fieldTrip)return false;
    const fn=game.spotFunctionalitySystem.functionalitiesOf(spot,game.state)
      .find(f=>f.id===source.functionalityId&&f.kind==='mapEntry'&&f.mapId===source.mapId);
    return !!fn&&(!fn.condition||game.conditionSystem.evaluateGroup(fn.condition,game.state));
  }
  isMapEntrySourceAvailable(mapId:string):boolean {
    const source=this.port.state().mapEntrySource;
    return !!source&&source.mapId===mapId&&this.available(source);
  }
  enterMapEntry(source:MapEntrySourceBinding):boolean{
    if(!this.available(source)||!this.port.enterWorkspaceRoute({kind:'map-entry',mapId:source.mapId}))return false;
    this.port.state().mapEntrySource=Object.freeze({...source});return true;
  }
  returnMapToEntry(runId:string,mapId:string):boolean{
    const route=this.port.currentWorkspaceRoute(),run=this.port.read().mapRun.getFieldTrip(runId);
    if(route.kind!=='map'||route.runId!==runId||!run||run.mapId!==mapId||run.status!=='inProgress')return false;
    if(!this.isMapEntrySourceAvailable(mapId))return this.returnFromMapWorkspace(runId);
    this.trip.capturePosition();
    return this.port.replaceWorkspaceRoute({kind:'map-entry',mapId});
  }
  returnFromMapEntry():boolean{
    const route=this.port.currentWorkspaceRoute();
    if(route.kind!=='map-entry')return false;
    const navigation=this.port.state().workspaceNavigation??createWorkspaceNavigation(route);
    if(!this.port.permitWorkspaceRoute(backWorkspaceNavigation(navigation).current))return false;
    this.port.stageNavigation();
    const target=returnFromMapEntry(this.port.state());
    if(!target)return false;
    this.port.setWorkspaceRouteMirror(target);return true;
  }
  private finishTrip(runId:string):boolean{
    const route=this.port.currentWorkspaceRoute();
    if(route.kind!=='map'||route.runId!==runId||!this.port.read().mapRun.getFieldTrip(runId))return false;
    const navigation=this.port.state().workspaceNavigation??createWorkspaceNavigation(route);
    if(!this.port.permitWorkspaceRoute(backWorkspaceNavigation(navigation).current))return false;
    const result=this.port.commands.abandonFieldTrip(runId);
    if(result.status!=='committed'){
      this.port.toast.show('调查尚未结束，原进度仍保留。','info');return false;
    }
    return this.returnFromMapWorkspace(runId,true);
  }
  returnFromMapWorkspace(runId:string,alreadyPermitted=false):boolean{
    const route=this.port.currentWorkspaceRoute();
    if(route.kind!=='map'||route.runId!==runId)return false;
    const state=this.port.state(),navigation=state.workspaceNavigation??createWorkspaceNavigation(route);
    if(!alreadyPermitted&&!this.port.permitWorkspaceRoute(backWorkspaceNavigation(navigation).current))return false;
    this.trip.capturePosition();
    this.port.stageNavigation();
    this.port.setWorkspaceRouteMirror(returnFromRoute(state,navigation));state.mapEntrySource=undefined;return true;
  }
  requestMapEntryWorkspaceRefresh(_reason?:string):void{
    if(this.port.currentWorkspaceRoute().kind!=='map-entry')return;
    if(!this.trip.refresh())this.port.render();
  }
  refreshVariantPresentation(reason:string):boolean{
    const route=this.port.currentWorkspaceRoute();
    if(route.kind==='map'){if(!this.trip.refresh())this.port.render();return true;}
    if(route.kind==='map-entry'){this.requestMapEntryWorkspaceRefresh(reason);return true;}
    return false;
  }
  bind():void{
    if(!this.bound){
      this.bound=true;
      this.port.root.addEventListener('click',event=>{
        const button=event.target instanceof Element?event.target.closest<HTMLElement>('[data-map-entry-open],[data-map-entry-leave]'):null;
        if(!button||!button.isConnected||button.matches(':disabled'))return;
        if(button.hasAttribute('data-map-entry-leave')){
          if(this.returnFromMapEntry())this.port.render();return;
        }
        const source={spotId:button.dataset.mapEntrySpot??'',mapId:button.dataset.mapEntryMapId??'',functionalityId:button.dataset.mapEntryFunctionality??''};
        const state=this.port.state();
        if(state.workspace||state.service!=='game'||this.port.modal.isOpen()||state.sendGate||state.storyGate||state.openingBanner||this.port.read().story.isBlockingInteraction()){
          this.port.toast.show('请先完成当前对话或操作。','info');return;
        }
        if(button.dataset.mapEntryOpen!==source.mapId||!this.available(source))return;
        const route=this.port.currentWorkspaceRoute();
        if(route.kind==='map-entry'&&route.mapId===source.mapId)return;
        const origin=this.port.surface();
        withSurfaceStyles(this.port,'field-trip',button,()=>{
          const live=this.port.state();
          if(live.workspace||live.service!=='game'||live.sendGate||live.storyGate||live.openingBanner||this.port.modal.isOpen()||this.port.read().story.isBlockingInteraction()||!this.available(source))return;
          if(this.enterMapEntry(source))this.port.render();
        },()=>this.port.currentSurface(origin));
      },{signal:this.life.signal});
    }
    this.trip.reconcile();
  }
  reconcile():void{this.trip.reconcile();}
  reconcileEntry():void{
    const route=this.port.currentWorkspaceRoute();
    if(route.kind==='map-entry'&&!this.isMapEntrySourceAvailable(route.mapId))this.returnFromMapEntry();
  }
  stageRelease():void{this.trip.capturePosition();this.port.afterNavigationMount(()=>this.trip.reconcile());}
  disposeMapFlow():void{this.trip.release();}
  dispose():void{this.life.abort();this.trip.dispose();}
}
