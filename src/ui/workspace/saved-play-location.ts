import type {RuntimeUiReadModel} from '../../arona-clicker/contracts/runtime/ui-read-model';
import type {PanelState} from './panel-state';
import type {WorkspaceState} from './workspace-state';
import {captureWorkspaceLocation,type NextReturnSource} from './workspace-navigation';
import {createWorkspaceNavigation,normalizeWorkspaceRoute,type WorkspaceLocation,type WorkspaceRoute} from './workspace-router';
import {getForegroundInteractionStatus} from './foreground-interaction';
import {createUIContext} from '../runtime/context';
import {getSpotReveal} from '../components/tooltip/tooltip';
import {nextVisibleEnhancementIds} from '../components/world/next-area-enhancements';
import {nextContactValid,nextContactStoryVisible} from '../components/character/next-contacts-page';

type AreaLocation={mode:'flow'|'area';tab:'spot'|'enh';focus?:{kind:'spot'|'enhancement';id:string;fromFlow?:true}};
type ContactLocation={selected:string|null;conversation:string|null};
type WorldLocation={progressId:string;worldProgressId:string;initId:string;areaId:string};
/** Bounded serializable view hint: no workspace objects, runtime tokens, scroll
 * offsets, dialogs, playback cursors or uncommitted selections. */
export type SavedPlayLocation=WorldLocation & {
  page:'area'|'contacts'|'character';area:AreaLocation;contact?:ContactLocation;
  character?:{variantId:string;history?:true};
};
function world(game:RuntimeUiReadModel):WorldLocation|undefined{
  const {progressId,worldProgressId,activeInit,currentAreaId:areaId}=game.state;
  if(progressId&&worldProgressId&&activeInit&&areaId)return {progressId,worldProgressId,initId:activeInit,areaId};
}
export function sameSavedWorld(value:WorldLocation|undefined,game:RuntimeUiReadModel):boolean{
  const current=world(game);
  return !!current&&!!value&&current.progressId===value.progressId&&current.worldProgressId===value.worldProgressId
    &&current.initId===value.initId&&current.areaId===value.areaId;
}
function areaAt(location:WorkspaceLocation|undefined,areaId:string):AreaLocation{
  const route=normalizeWorkspaceRoute(location?.route),tab=location?.rightTab==='enh'?'enh':'spot';
  if(route.kind!=='area'||route.areaId!==areaId)return {mode:'flow',tab};
  const focus=location?.nextAreaSpotId?{kind:'spot' as const,id:location.nextAreaSpotId}:
    location?.nextAreaEnhancementId?{kind:'enhancement' as const,id:location.nextAreaEnhancementId}:undefined;
  return {mode:'area',tab,...(focus?{focus:{...focus,...(location?.areaReturn?.areaSpotFromFlow?{fromFlow:true as const}:{})}}:{})};
}
function contactAt(location:WorkspaceLocation):ContactLocation{
  return {selected:location.selectedVariantId,conversation:location.conversationVariantId};
}

/** Called only after the actual player page acknowledges its navigation. */
export function captureSavedPlayLocation(game:RuntimeUiReadModel,state:PanelState,route:WorkspaceRoute):SavedPlayLocation|undefined{
  const owner=world(game);
  if(!owner||state.storyReplay?.isReplay===true)return;
  const current=captureWorkspaceLocation(state);
  if(route.kind==='game'||route.kind==='area')return {...owner,page:'area',area:areaAt(current,owner.areaId)};
  const workspace=state.workspace;
  if(route.kind==='contacts'&&workspace?.type==='contacts'){
    return {...owner,page:'contacts',area:areaAt(workspace.returnContext,owner.areaId),contact:contactAt(current)};
  }
  if(route.kind==='character'&&workspace?.type==='character'&&workspace.variantId===route.variantId){
    const back=workspace.returnContext,contacts=normalizeWorkspaceRoute(back.route).kind==='contacts';
    return {...owner,page:'character',area:areaAt(contacts?back.contactsReturn:back,owner.areaId),
      ...(contacts?{contact:contactAt(back)}:{}),
      character:{variantId:route.variantId,...(workspace.history?{history:true as const}:{})}};
  }
}
const record=(v:unknown):v is Record<string,unknown>=>!!v&&typeof v==='object'&&!Array.isArray(v);
const id=(v:unknown):v is string=>typeof v==='string'&&v.length>0;
const optionalId=(v:unknown):v is string|null=>v===null||id(v);

function readHint(raw:unknown,game:RuntimeUiReadModel,state:PanelState):SavedPlayLocation|undefined{
  if(!record(raw)||!id(raw.progressId)||!id(raw.worldProgressId)||!id(raw.initId)||!id(raw.areaId))return;
  const owner={progressId:raw.progressId,worldProgressId:raw.worldProgressId,initId:raw.initId,areaId:raw.areaId};
  if(!sameSavedWorld(owner,game)||!record(raw.area))return;
  if(raw.page!=='area'&&raw.page!=='contacts'&&raw.page!=='character')return;
  const {mode,tab,focus}=raw.area;
  if((mode!=='area'&&mode!=='flow')||(tab!=='spot'&&tab!=='enh'))return;
  const ctx=createUIContext(game);
  let savedFocus:AreaLocation['focus'];
  if(focus!==undefined){
    if(mode!=='area'||!record(focus)||!id(focus.id)||(focus.kind!=='spot'&&focus.kind!=='enhancement'))return;
    if(focus.kind==='spot'){
      const spot=game.world.spots.get(focus.id);
      if(!spot||spot.areaId!==owner.areaId||getSpotReveal(ctx,spot).stage==='invisible')return;
    }else if(!nextVisibleEnhancementIds(ctx).includes(focus.id))return;
    savedFocus={kind:focus.kind,id:focus.id,...(focus.fromFlow===true?{fromFlow:true as const}:{})};
  }
  // Do not hide a restored mandatory Story behind an overview or student detail.
  if((mode==='area'||raw.page!=='area')&&!getForegroundInteractionStatus(game,state,'openAreaOverview').allowed)return;
  let contact:ContactLocation|undefined;
  if(raw.contact!==undefined){
    if(!record(raw.contact)||!optionalId(raw.contact.selected)||!optionalId(raw.contact.conversation))return;
    const {selected,conversation}=raw.contact;
    if(selected&&!nextContactValid(ctx,selected)||conversation&&!nextContactValid(ctx,conversation)&&!nextContactStoryVisible(ctx,conversation))return;
    contact={selected,conversation};
  }else if(raw.page==='contacts')return;
  let character:SavedPlayLocation['character'];
  if(raw.page==='character'){
    if(!record(raw.character)||!id(raw.character.variantId)||!nextContactValid(ctx,raw.character.variantId))return;
    character={variantId:raw.character.variantId,...(raw.character.history===true?{history:true as const}:{})};
  }
  return {...owner,page:raw.page,area:{mode,tab,...(savedFocus?{focus:savedFocus}:{})},contact,character};
}

/** Reconstruct only existing navigation return positions; the caller uses the
 * ordinary accepted-source restoration and mount transaction, not travel or
 * a Story start command. Unavailable metadata simply means the normal flow. */
export function prepareSavedPlayReturn(raw:unknown,game:RuntimeUiReadModel,state:PanelState,owner:string):NextReturnSource|undefined{
  const saved=readHint(raw,game,state);if(!saved)return;
  const {area,areaId,contact,character}=saved;
  const flow:WorkspaceLocation={route:{kind:'game'},leftTab:'area',centerTab:'chat',rightTab:area.tab,selectedVariantId:null,conversationVariantId:null};
  const areaLocation:WorkspaceLocation=area.mode==='flow'?flow:{
    ...flow,route:{kind:'area',areaId},
    nextAreaSpotId:area.focus?.kind==='spot'?area.focus.id:undefined,
    nextAreaEnhancementId:area.focus?.kind==='enhancement'?area.focus.id:undefined,
    areaReturn:{...flow,...(area.focus?.fromFlow?{areaSpotFromFlow:true}:{})},
  };
  const contactsLocation:WorkspaceLocation|undefined=contact?{
    ...flow,route:{kind:'contacts'},rightTab:'character',selectedVariantId:contact.selected,
    conversationVariantId:contact.conversation,contactsReturn:areaLocation,
  }:undefined;
  let position=areaLocation,workspace:WorkspaceState|undefined,returnTo=areaLocation.areaReturn;
  if(saved.page==='contacts'&&contact&&contactsLocation){
    position=contactsLocation;returnTo=areaLocation;
    workspace={type:'contacts',selectedVariantId:contact.selected,conversationVariantId:contact.conversation,returnContext:returnTo};
  }else if(saved.page==='character'&&character){
    returnTo=contactsLocation??areaLocation;
    position={...flow,route:{kind:'character',variantId:character.variantId},rightTab:'character',
      selectedVariantId:character.variantId,conversationVariantId:character.variantId};
    workspace={type:'character',mode:'training',variantId:character.variantId,conversationVariantId:character.variantId,
      returnContext:returnTo,history:character.history};
  }
  const {route,areaReturn,contactsReturn,...fields}=position;
  return {owner,navigation:createWorkspaceNavigation(normalizeWorkspaceRoute(route),returnTo),
    position:fields,workspace,areaMap:undefined,gacha:undefined};
}
