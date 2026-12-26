import type { PanelState } from './panel-state';
import type { resolveStoryPresentationSession } from './story-presentation-session';
import type { WorkspaceRoute } from './workspace-router';

import {captureNextScrolls,restoreNextScrolls} from './next-scroll';
export {nextPlayOwnerKey} from './next-scroll';

import type { NextPlayScene } from './next-play-scene-contract';
export function nextPlayScene(owner:string,areaId:string|null|undefined,route:WorkspaceRoute,state:Pick<PanelState,'nextAreaSpotId'|'conversationVariantId'>&Partial<Pick<PanelState,'selectedVariantId'|'workspace'|'storyReplay'|'nextAreaEnhancementId'>>,session?:ReturnType<typeof resolveStoryPresentationSession>):NextPlayScene{
  const mode=route.kind==='area'?'area':route.kind==='contacts'?'contacts':'chat';
  const contacts=mode==='contacts'&&state.workspace?.type==='contacts'?state.workspace:undefined;
  const chatOwner=contacts?contacts.conversationVariantId??null:state.conversationVariantId;
  const presentation=session?(session.kind==='ordinary'?undefined:session):state.storyReplay?.owner===chatOwner?state.storyReplay:undefined;
  return {owner,areaId:areaId??'',mode,focusId:mode==='area'?state.nextAreaSpotId??state.nextAreaEnhancementId??'':'',focusKind:mode==='area'&&state.nextAreaEnhancementId&&!state.nextAreaSpotId?'enhancement':undefined,chatOwner:contacts?contacts.conversationVariantId??'':state.conversationVariantId??'',chatChannel:presentation?.replayId,presentationRunId:presentation?.runId,presentationAreaId:presentation?.context?.type==='area'&&!(state.storyReplay?.completed)?presentation.context.areaId:undefined,selectedVariantId:mode==='contacts'?(contacts?contacts.selectedVariantId??'':state.selectedVariantId??''):undefined};
}
export function compareNextPlayScenes(previous:NextPlayScene|undefined,target:NextPlayScene){
  const sameOwner=previous?.owner===target.owner;
  const areaChanged=!sameOwner||previous?.areaId!==target.areaId;
  const modeChanged=!sameOwner||previous?.mode!==target.mode;
  const focusChanged=areaChanged||modeChanged||previous?.focusId!==target.focusId||previous?.focusKind!==target.focusKind;
  const presentationChanged=previous?.presentationAreaId!==target.presentationAreaId;
  const chatChanged=!sameOwner||previous?.chatOwner!==target.chatOwner||previous?.chatChannel!==target.chatChannel||previous?.presentationRunId!==target.presentationRunId||presentationChanged;
  const selectionChanged=previous?.selectedVariantId!==target.selectedVariantId;
  return {sameOwner,areaChanged,modeChanged,focusChanged,chatChanged,presentationChanged,selectionChanged,sceneChanged:areaChanged||modeChanged||focusChanged||chatChanged||selectionChanged};
}
/** A different play context receives the normal transition; facts and dialogue
 * progress within that context do not. A right-column Switch is not a scene. */
export type NextPlayTransition = 'ripple' | 'none';
export function nextPlayTransition(previous:NextPlayScene|undefined,target:NextPlayScene):NextPlayTransition{
  if(!previous||previous.owner!==target.owner)return 'none';
  if(previous.areaId!==target.areaId||previous.mode!==target.mode||previous.focusId!==target.focusId||previous.focusKind!==target.focusKind)return 'ripple';
  if(target.mode==='contacts'&&(previous.selectedVariantId!==target.selectedVariantId||previous.chatOwner!==target.chatOwner))return 'ripple';
  return 'none';
}

/** Separate side scroll per physical Area and the center overview/facility slots. */
export function nextPlayScrollKey(scene:NextPlayScene,part:string):string{
  return JSON.stringify([scene.owner,scene.areaId,part,part==='next-area-detail'?[scene.focusKind??'spot',scene.focusId]:part==='next-contacts-right'?scene.selectedVariantId??'':'']);
}

export function captureNextPlayScrolls(root:ParentNode,scene:NextPlayScene,positions:Map<string,number>):void{
  captureNextScrolls(root,positions,node=>nextPlayScrollKey(scene,node.dataset.uiScrollKey!));
}
export function restoreNextPlayScrolls(root:ParentNode,scene:NextPlayScene,positions:ReadonlyMap<string,number>):void{
  restoreNextScrolls(root,positions,node=>nextPlayScrollKey(scene,node.dataset.uiScrollKey!),'[data-ui-scroll-key]',true);
}
