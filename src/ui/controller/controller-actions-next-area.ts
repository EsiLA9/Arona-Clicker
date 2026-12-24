import type {UIController} from './controller';
import type {NextGamePageScope} from '../workspace/next-page-host';
import {resolveAppRoute} from '../components/shared/app-shell';
import {createUIContext} from '../runtime/context';
import {nextPlayScrollKey} from '../workspace/next-play-scene';
import {nextVisibleEnhancementIds} from '../components/world/next-area-enhancements';
import {getForegroundInteractionStatus} from '../workspace/foreground-interaction';
import {getSpotReveal} from '../components/tooltip/tooltip';

/** Only new view intents; all play commands/stream inputs remain the existing action bindings. */
export function bindNextAreaActions(ctrl:UIController,root:HTMLElement,scope:NextGamePageScope):()=>void {
  const click=(event:MouseEvent)=>{
    const el=event.target instanceof Element?event.target.closest<HTMLButtonElement>('button[data-next-spot-focus],button[data-next-spot-back],button[data-workspace-navigation="contacts"],button[data-workspace-navigation="story"],button[data-next-legacy-tool],button[data-next-area-right-tab],button[data-next-enhancement-open]'):null;
    if(scope.root!==root||!el||!root.contains(el)||!el.isConnected||el.disabled||el.getAttribute('aria-disabled')==='true')return;
    const route=resolveAppRoute(ctrl.panelState);
    if(el.dataset.nextAreaRightTab){
      const tab=el.dataset.nextAreaRightTab;
      if((tab!=='spot'&&tab!=='enh')||ctrl.panelState.rightTab===tab)return;
      const scroll=root.querySelector<HTMLElement>('[data-next-area-right-scroll]');
      if(scope.scene&&scroll)scope.scrolls.set(nextPlayScrollKey(scope.scene,scroll.dataset.uiScrollKey!),scroll.scrollTop);
      ctrl.panelState.rightTab=tab;
      ctrl.refreshMountedNextGamePage(undefined,['right']);
      const updated=root.querySelector<HTMLElement>('[data-next-area-right-scroll]');
      if(updated&&scope.scene)updated.scrollTop=scope.scrolls.get(nextPlayScrollKey(scope.scene,updated.dataset.uiScrollKey!))??0;
      scope.motion?.playLocal(updated);return;
    }
    if(el.dataset.nextEnhancementOpen){
      const id=el.dataset.nextEnhancementOpen;
      if(ctrl.panelState.rightTab!=='enh'||!nextVisibleEnhancementIds(createUIContext(ctrl.game)).includes(id))return;
      ctrl.panelState.nextAreaEnhancementId=ctrl.panelState.nextAreaEnhancementId===id?undefined:id;
      ctrl.panelState.nextAreaEnhancementFeedback=undefined;
      ctrl.refreshMountedNextGamePage(undefined,['right']);
      scope.motion?.playLocal(root.querySelector<HTMLElement>('[data-next-enhancement-detail]'));
      return;
    }
    if(el.hasAttribute('data-next-spot-back')){
      if(route.kind==='area'&&ctrl.panelState.nextAreaSpotId){ctrl.panelState.nextAreaSpotId=undefined;ctrl.render();}
      return;
    }
    if(el.dataset.nextLegacyTool){
      if(route.kind==='area')ctrl.returnFromAreaWorkspace();
      const tool=el.dataset.nextLegacyTool;
      if(tool==='log')ctrl.panelState.centerTab='log';
      else if(['character','other'].includes(tool))ctrl.panelState.rightTab=tool;
      else return;
      ctrl.render();return;
    }
    if(!getForegroundInteractionStatus(ctrl.game,ctrl.panelState,'openAreaOverview',{confirmation:ctrl.modal.isOpen()}).allowed)return;
    if(el.dataset.workspaceNavigation==='story'){ctrl.openStoryWorkspace();ctrl.render();return;}
    if(el.dataset.workspaceNavigation==='contacts'){
      ctrl.openContactsWorkspace();ctrl.render();return;
    }
    const areaId=ctrl.game.getView().currentAreaId, spot=ctrl.game.world.spots.get(el.dataset.nextSpotFocus??'');
    if(!areaId||!spot||spot.areaId!==areaId||getSpotReveal(createUIContext(ctrl.game),spot).stage==='invisible')return;
    if(route.kind!=='area')ctrl.enterWorkspaceRoute({kind:'area',areaId});
    if(resolveAppRoute(ctrl.panelState).kind!=='area')return;
    if(ctrl.panelState.nextAreaSpotId===spot.id)return;
    ctrl.panelState.nextAreaSpotId=spot.id;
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
      const returning=target.hasAttribute('data-contacts-workspace-leave')&&ctrl.panelState.workspace?.type==='contacts'?ctrl.panelState.workspace.returnContext:undefined;
      const returningArea=returning&&typeof returning.route==='object'&&returning.route.kind==='area';
      const mode=target.dataset.workspaceNavigation==='contacts'||target.hasAttribute('data-select-variant')?'contacts':returning?returningArea?'area':'chat':target.hasAttribute('data-area-workspace-leave')?'chat':'area';
      scope.origin={...point,kind:'scene',mode,focusId:returningArea?returning.nextAreaSpotId??'':target.dataset.nextSpotFocus??'',selectedVariantId:target.dataset.selectVariant};
    }
  };
  root.addEventListener('click',capture,true);root.addEventListener('click',click);
  return ()=>{root.removeEventListener('click',capture,true);root.removeEventListener('click',click);};
}
