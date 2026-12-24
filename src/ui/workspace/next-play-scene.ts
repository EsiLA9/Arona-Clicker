import type { PanelState } from '../components/shared/app-shell';
import type { resolveStoryPresentationSession } from './story-presentation-session';
import type { WorkspaceRoute } from './workspace-router';

/** An actual run/content lifetime, not navigation and not an Area ID. */
export function nextPlayOwnerKey(input:{
  progressId?:string; worldProgressId?:string; activeInit?:string; generation:string; revision?:string|number;
}):string{
  return JSON.stringify([input.progressId??'',input.worldProgressId??'',input.activeInit??'',input.generation,input.revision??null]);
}
export interface NextPlayScene {
  owner:string;
  areaId:string;
  mode:'chat'|'area'|'contacts';
  selectedVariantId?:string;
  focusId:string;
  chatOwner:string;
  chatChannel?:string;
  presentationAreaId?:string;
  presentationRunId?:string;
}
export function nextPlayScene(owner:string,areaId:string|null|undefined,route:WorkspaceRoute,state:Pick<PanelState,'nextAreaSpotId'|'conversationVariantId'>&Partial<Pick<PanelState,'selectedVariantId'|'workspace'|'storyReplay'>>,session?:ReturnType<typeof resolveStoryPresentationSession>):NextPlayScene{
  const mode=route.kind==='area'?'area':route.kind==='contacts'?'contacts':'chat';
  const contacts=mode==='contacts'&&state.workspace?.type==='contacts'?state.workspace:undefined;
  const chatOwner=contacts?contacts.conversationVariantId??null:state.conversationVariantId;
  const presentation=session?(session.kind==='ordinary'?undefined:session):state.storyReplay?.owner===chatOwner?state.storyReplay:undefined;
  return {owner,areaId:areaId??'',mode,focusId:mode==='area'?state.nextAreaSpotId??'':'',chatOwner:contacts?contacts.conversationVariantId??'':state.conversationVariantId??'',chatChannel:presentation?.replayId,presentationRunId:presentation?.runId,presentationAreaId:presentation?.context?.type==='area'&&!(state.storyReplay?.completed)?presentation.context.areaId:undefined,selectedVariantId:mode==='contacts'?(contacts?contacts.selectedVariantId??'':state.selectedVariantId??''):undefined};
}
export function compareNextPlayScenes(previous:NextPlayScene|undefined,target:NextPlayScene){
  const sameOwner=previous?.owner===target.owner;
  const areaChanged=!sameOwner||previous?.areaId!==target.areaId;
  const modeChanged=!sameOwner||previous?.mode!==target.mode;
  const focusChanged=areaChanged||modeChanged||previous?.focusId!==target.focusId;
  const presentationChanged=previous?.presentationAreaId!==target.presentationAreaId;
  const chatChanged=!sameOwner||previous?.chatOwner!==target.chatOwner||previous?.chatChannel!==target.chatChannel||previous?.presentationRunId!==target.presentationRunId||presentationChanged;
  const selectionChanged=previous?.selectedVariantId!==target.selectedVariantId;
  return {sameOwner,areaChanged,modeChanged,focusChanged,chatChanged,presentationChanged,selectionChanged,sceneChanged:areaChanged||modeChanged||focusChanged||chatChanged||selectionChanged};
}
/** Separate side scroll per physical Area and the center overview/facility slots. */
export function nextPlayScrollKey(scene:NextPlayScene,part:string):string{
  return JSON.stringify([scene.owner,scene.areaId,part,part==='next-area-detail'?scene.focusId:part==='next-contacts-right'?scene.selectedVariantId??'':'']);
}

export function captureNextPlayScrolls(root: ParentNode, scene: NextPlayScene, positions: Map<string,number>):void {
  for (const node of root.querySelectorAll<HTMLElement>('[data-ui-scroll-key]'))
    positions.set(nextPlayScrollKey(scene,node.dataset.uiScrollKey!),node.scrollTop);
}

export function restoreNextPlayScrolls(root: ParentNode, scene: NextPlayScene, positions: ReadonlyMap<string,number>):void {
  for (const node of root.querySelectorAll<HTMLElement>('[data-ui-scroll-key]'))
    node.scrollTop=positions.get(nextPlayScrollKey(scene,node.dataset.uiScrollKey!))??0;
}
