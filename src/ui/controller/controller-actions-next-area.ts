import type {PanelState} from '../workspace/panel-state';
import type {WorkspaceRoute} from '../workspace/workspace-router';
import type {NextGamePageScope} from '../workspace/next-page-host';
import {nextPlayScrollKey} from '../workspace/next-play-scene';

/** Only new view intents; all play commands/stream inputs remain the existing action bindings. */
export interface NextAreaIntentPort {
  state: Pick<PanelState,'rightTab'|'centerTab'|'nextAreaEnhancementId'|'nextAreaEnhancementFeedback'|'nextAreaSpotId'|'workspace'>;
  route():WorkspaceRoute;
  refreshRight():void;
  visibleEnhancements():readonly string[];
  returnFromArea():void;
  canOpenArea():boolean;
  openStory():boolean;
  openContacts():boolean;
  visibleSpot(id:string):{id:string;areaId:string}|null;
  enterArea(areaId:string):boolean;
  render():void;
}
export function bindNextAreaActions(ctrl:NextAreaIntentPort,root:HTMLElement,scope:NextGamePageScope):()=>void {
  const click=(event:MouseEvent)=>{
    const el=event.target instanceof Element?event.target.closest<HTMLButtonElement>('button[data-next-spot-focus],button[data-next-spot-back],button[data-workspace-navigation="contacts"],button[data-workspace-navigation="story"],button[data-next-legacy-tool],button[data-next-area-right-tab],button[data-next-enhancement-open]'):null;
    if(scope.root!==root||!el||!root.contains(el)||!el.isConnected||el.disabled||el.getAttribute('aria-disabled')==='true')return;
    const route=ctrl.route();
    if(el.dataset.nextAreaRightTab){
      const tab=el.dataset.nextAreaRightTab;
      if((tab!=='spot'&&tab!=='enh')||ctrl.state.rightTab===tab)return;
      const scroll=root.querySelector<HTMLElement>('[data-next-area-right-scroll]');
      if(scope.scene&&scroll)scope.scrolls.set(nextPlayScrollKey(scope.scene,scroll.dataset.uiScrollKey!),scroll.scrollTop);
      ctrl.state.rightTab=tab;
      ctrl.refreshRight();
      const updated=root.querySelector<HTMLElement>('[data-next-area-right-scroll]');
      if(updated&&scope.scene)updated.scrollTop=scope.scrolls.get(nextPlayScrollKey(scope.scene,updated.dataset.uiScrollKey!))??0;
      scope.motion?.playLocal(updated);return;
    }
    if(el.dataset.nextEnhancementOpen){
      const id=el.dataset.nextEnhancementOpen;
      if(ctrl.state.rightTab!=='enh'||!ctrl.visibleEnhancements().includes(id))return;
      ctrl.state.nextAreaEnhancementId=ctrl.state.nextAreaEnhancementId===id?undefined:id;
      ctrl.state.nextAreaEnhancementFeedback=undefined;
      ctrl.refreshRight();
      scope.motion?.playLocal(root.querySelector<HTMLElement>('[data-next-enhancement-detail]'));
      return;
    }
    if(el.hasAttribute('data-next-spot-back')){
      if(route.kind==='area'&&ctrl.state.nextAreaSpotId){ctrl.state.nextAreaSpotId=undefined;ctrl.render();}
      return;
    }
    if(el.dataset.nextLegacyTool){
      if(route.kind==='area')ctrl.returnFromArea();
      const tool=el.dataset.nextLegacyTool;
      if(tool==='log')ctrl.state.centerTab='log';
      else if(['character','other'].includes(tool))ctrl.state.rightTab=tool;
      else return;
      ctrl.render();return;
    }
    if(!ctrl.canOpenArea())return;
    if(el.dataset.workspaceNavigation==='story'){if(ctrl.openStory())ctrl.render();return;}
    if(el.dataset.workspaceNavigation==='contacts'){
      if(ctrl.openContacts())ctrl.render();return;
    }
    const spot=ctrl.visibleSpot(el.dataset.nextSpotFocus??'');
    if(!spot)return;
    if(route.kind!=='area')ctrl.enterArea(spot.areaId);
    if(ctrl.route().kind!=='area')return;
    if(ctrl.state.nextAreaSpotId===spot.id)return;
    ctrl.state.nextAreaSpotId=spot.id;
    ctrl.render();
  };
  const capture=(event:MouseEvent)=>{
    if(scope.root!==root||!event.isTrusted)return;
    scope.origin=undefined;
    const target=event.target instanceof Element?event.target.closest<HTMLButtonElement>('button[data-next-spot-focus],button[data-next-spot-back],button[data-area-workspace-open],button[data-area-workspace-leave],button[data-area],button[data-workspace-navigation="contacts"],button[data-contacts-workspace-leave],button[data-select-variant],button[data-entity-presentation-select]'):null;
    if(!target||target.disabled||target.getAttribute('aria-disabled')==='true'||event.detail===0)return;
    const point={x:event.clientX,y:event.clientY,expiresAt:Date.now()+1500};
    // The game batches visible updates after a command. Clear on the next
    // actual pointer intent or matching scene commit, not the first microtask.
    if(target.dataset.area)scope.origin={...point,kind:'travel',areaId:target.dataset.area};
    else if(target.hasAttribute('data-entity-presentation-select'))scope.origin={...point,kind:'appearance'};
    else{
      const returning=target.hasAttribute('data-contacts-workspace-leave')&&ctrl.state.workspace?.type==='contacts'?ctrl.state.workspace.returnContext:undefined;
      const returningArea=returning&&typeof returning.route==='object'&&returning.route.kind==='area';
      const mode=target.dataset.workspaceNavigation==='contacts'||target.hasAttribute('data-select-variant')?'contacts':returning?returningArea?'area':'chat':target.hasAttribute('data-area-workspace-leave')?'chat':'area';
      scope.origin={...point,kind:'scene',mode,focusId:returningArea?returning.nextAreaSpotId??'':target.dataset.nextSpotFocus??'',selectedVariantId:target.dataset.selectVariant};
    }
  };
  root.addEventListener('click',capture,true);root.addEventListener('click',click);
  return ()=>{root.removeEventListener('click',capture,true);root.removeEventListener('click',click);};
}
