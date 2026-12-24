import type { PanelState } from '../components/shared/app-shell';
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
  mode:'chat'|'area';
  focusId:string;
  chatOwner:string;
}
export function nextPlayScene(owner:string,areaId:string|null|undefined,route:WorkspaceRoute,state:Pick<PanelState,'nextAreaSpotId'|'conversationVariantId'>):NextPlayScene{
  const mode=route.kind==='area'?'area':'chat';
  return {owner,areaId:areaId??'',mode,focusId:mode==='area'?state.nextAreaSpotId??'':'',chatOwner:state.conversationVariantId??''};
}
export function compareNextPlayScenes(previous:NextPlayScene|undefined,target:NextPlayScene){
  const sameOwner=previous?.owner===target.owner;
  const areaChanged=!sameOwner||previous?.areaId!==target.areaId;
  const modeChanged=!sameOwner||previous?.mode!==target.mode;
  const focusChanged=areaChanged||modeChanged||previous?.focusId!==target.focusId;
  const chatChanged=!sameOwner||previous?.chatOwner!==target.chatOwner;
  return {sameOwner,areaChanged,modeChanged,focusChanged,chatChanged,sceneChanged:areaChanged||modeChanged||focusChanged||chatChanged};
}
/** Separate side scroll per physical Area and the center overview/facility slots. */
export function nextPlayScrollKey(scene:NextPlayScene,part:string):string{
  return JSON.stringify([scene.areaId,part,part==='next-area-detail'?scene.focusId:'']);
}
