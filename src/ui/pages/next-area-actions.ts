import type {PanelState} from '../workspace/panel-state';
import {areaSpotReturnsToFlow,type WorkspaceRoute} from '../workspace/workspace-router';
import type {NextGamePageScope} from '../workspace/next-page-host';
import {nextPlayScrollKey} from '../workspace/next-play-scene';

/** Only new view intents; all play commands/stream inputs remain the existing action bindings. */
export interface NextAreaIntentPort {
  state: Pick<PanelState,'rightTab'|'centerTab'|'nextAreaEnhancementId'|'nextAreaEnhancementFeedback'|'nextAreaSpotId'|'workspace'|'workspaceNavigation'>;
  route():WorkspaceRoute;
  refreshRight():void;
  visibleEnhancement(id:string):{id:string;areaId:string}|null;
  returnFromArea():boolean;
  canOpenArea():boolean;
  openStory():boolean;
  openContacts():boolean;
  visibleSpot(id:string):{id:string;areaId:string}|null;
  enterArea(areaId:string):boolean;
  render():void;
}
export function bindNextAreaActions(ctrl:NextAreaIntentPort,root:HTMLElement,scope:NextGamePageScope):()=>void {
  // Reuse the active pane's guarded return action. Keep the actual pointer origin for the wave.
  const areaBackTarget=(event:MouseEvent)=>{
    const button=event.target instanceof Element?event.target.closest<HTMLButtonElement>('button[data-next-area-back]'):null;
    if(!button||button.disabled||button.hidden||!root.contains(button))return;
    const route=ctrl.route();
    const selector=route.kind==='contacts'?'[data-contacts-workspace-leave]':
      route.kind==='area'?(ctrl.state.nextAreaSpotId||ctrl.state.nextAreaEnhancementId)?'[data-next-spot-back]':'[data-area-workspace-leave]':null;
    return selector?root.querySelector<HTMLButtonElement>(selector):null;
  };
  // The enclosing card is the pointer target, but it contains independent real
  // buttons. Delegate only its non-interactive space to the canonical selector.
  const cardTarget=(event:MouseEvent):HTMLButtonElement|null=>{
    const target=event.target instanceof Element?event.target:null;
    if(!target)return null;
    const button=target.closest<HTMLButtonElement>('button[data-next-spot-focus],button[data-next-enhancement-open]');
    if(button)return button;
    if(target.closest('button,a,input,select,textarea,label,summary,[role="button"],[contenteditable="true"],[data-next-enhancement-detail]'))return null;
    return target.closest('[data-next-card-select]')?.querySelector<HTMLButtonElement>(':scope > button[data-next-spot-focus],:scope > button[data-next-enhancement-open]')??null;
  };
  const click=(event:MouseEvent)=>{
    if(scope.root!==root)return;
    const back=areaBackTarget(event);
    if(back){back.click();return;}
    const el=cardTarget(event)??(event.target instanceof Element?event.target.closest<HTMLButtonElement>('button[data-next-spot-back],button[data-workspace-navigation="contacts"],button[data-workspace-navigation="story"],button[data-next-area-right-tab]'):null);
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
      // This is an explicit in-column Switch, not a new play context.
      return;
    }
    if(el.dataset.nextEnhancementOpen){
      const id=el.dataset.nextEnhancementOpen,enhancement=ctrl.visibleEnhancement(id);
      if(ctrl.state.rightTab!=='enh'||!enhancement||!ctrl.canOpenArea())return;
      if(route.kind!=='area'&&!ctrl.enterArea(enhancement.areaId))return;
      if(ctrl.state.nextAreaEnhancementId===id)return;
      ctrl.state.nextAreaSpotId=undefined;
      ctrl.state.nextAreaEnhancementId=id;
      ctrl.state.nextAreaEnhancementFeedback=undefined;
      ctrl.render();
      return;
    }
    if(el.hasAttribute('data-next-spot-back')){
      if(route.kind==='area'&&(ctrl.state.nextAreaSpotId||ctrl.state.nextAreaEnhancementId)){
        if(areaSpotReturnsToFlow(ctrl.state.workspaceNavigation)){if(ctrl.returnFromArea())ctrl.render();}
        else{ctrl.state.nextAreaSpotId=undefined;ctrl.state.nextAreaEnhancementId=undefined;ctrl.state.nextAreaEnhancementFeedback=undefined;ctrl.render();}
      }
      return;
    }
    if(!ctrl.canOpenArea())return;
    if(el.dataset.workspaceNavigation==='story'){if(ctrl.openStory())ctrl.render();return;}
    if(el.dataset.workspaceNavigation==='contacts'){
      if(route.kind!=='contacts'&&ctrl.openContacts())ctrl.render();return;
    }
    const spot=ctrl.visibleSpot(el.dataset.nextSpotFocus??'');
    if(!spot)return;
    if(route.kind!=='area'&&!ctrl.enterArea(spot.areaId))return;
    if(ctrl.state.nextAreaSpotId===spot.id)return;
    ctrl.state.nextAreaSpotId=spot.id;
    ctrl.state.nextAreaEnhancementId=undefined;
    ctrl.state.nextAreaEnhancementFeedback=undefined;
    ctrl.render();
  };
  const capture=(event:MouseEvent)=>{
    if(scope.root!==root||!event.isTrusted)return;
    scope.origin=undefined;
    const target=areaBackTarget(event)??cardTarget(event)??(event.target instanceof Element?event.target.closest<HTMLButtonElement>('button[data-next-spot-back],button[data-area-workspace-open],button[data-area-workspace-leave],button[data-area],button[data-workspace-navigation="contacts"],button[data-contacts-workspace-leave],button[data-select-variant],button[data-area-story-accept],button[data-entity-presentation-select]'):null);
    if(!target||target.disabled||target.getAttribute('aria-disabled')==='true'||event.detail===0)return;
    const point={x:event.clientX,y:event.clientY,expiresAt:Date.now()+1500};
    // The game batches visible updates after a command. Clear on the next
    // actual pointer intent or matching scene commit, not the first microtask.
    if(target.dataset.area)scope.origin={...point,kind:'travel',areaId:target.dataset.area};
    else if(target.hasAttribute('data-entity-presentation-select'))scope.origin={...point,kind:'appearance'};
    else{
      const returning=target.hasAttribute('data-contacts-workspace-leave')&&ctrl.state.workspace?.type==='contacts'?ctrl.state.workspace.returnContext:undefined;
      const returningArea=returning&&typeof returning.route==='object'&&returning.route.kind==='area';
      const mode=target.dataset.workspaceNavigation==='contacts'||target.hasAttribute('data-select-variant')?'contacts':returning?returningArea?'area':'chat':target.hasAttribute('data-area-workspace-leave')||target.hasAttribute('data-area-story-accept')||target.hasAttribute('data-next-spot-back')&&areaSpotReturnsToFlow(ctrl.state.workspaceNavigation)?'chat':'area';
      scope.origin={...point,kind:'scene',mode,focusId:returningArea?returning.nextAreaSpotId??returning.nextAreaEnhancementId??'':target.dataset.nextSpotFocus??target.dataset.nextEnhancementOpen??'',selectedVariantId:target.dataset.selectVariant};
    }
  };
  root.addEventListener('click',capture,true);root.addEventListener('click',click);
  return ()=>{root.removeEventListener('click',capture,true);root.removeEventListener('click',click);};
}
