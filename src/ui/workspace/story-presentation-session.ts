import type { StoryQueryPort } from '../../arona-clicker/contracts/story/story-query';
import type { SendState } from '../../arona-clicker/contracts/runtime/results';
import type { PanelState } from './panel-state';
export type StoryPresentationState = Pick<PanelState, 'storyReplay' | 'studentChats' | 'chatEntries' | 'studentChatTexts' | 'chatTexts' | 'storyGate' | 'sendGate' | 'openingBanner' | 'workspace' | 'conversationVariantId'>;


/** A mounted Story display is either an ordinary owner stream or one exact
 * authoritative isolated channel. An invalid channel is never an invitation
 * to send into the ordinary owner. This projection does not change game state. */
export interface StoryPresentationReadPort {readonly story:Pick<StoryQueryPort,'getSendState'|'getPlaybackView'|'getReplayPlaybackView'|'getReplaySendState'>;}
export function resolveStoryPresentationSession(game:StoryPresentationReadPort,state:StoryPresentationState,owner:string|null,includeChannel=true){
  const replay=includeChannel?state.storyReplay:undefined;
  const ordinaryEntries=owner?state.studentChats[owner]??[]:state.chatEntries;
  const ordinaryTexts=owner?state.studentChatTexts[owner]??[]:state.chatTexts;
  const gates={storyGate:state.storyGate?.owner===owner?state.storyGate:null,sendGate:state.sendGate??null,openingBanner:state.openingBanner??null};
  if(!replay)return {kind:'ordinary' as const,owner,entries:ordinaryEntries,chatTexts:ordinaryTexts,readOnly:false,
    sendState:game.story.getSendState(owner),...gates,replayId:undefined,runId:game.story.getPlaybackView(owner).runId,context:undefined};
  const channel=replay.replayId,playback=channel?game.story.getReplayPlaybackView(channel):null;
  // A channel can move to a different presentation owner than its engine
  // source owner. The accepted event's context identifies the visible owner.
  const expected=replay.context?.type==='chara'?replay.context.characterId:replay.context?.type==='area'?null:replay.owner;
  const valid=!!channel&&!!playback&&replay.owner===owner&&expected===owner&&playback.replayId===channel&&
    (replay.completed?playback.phase==='idle':!!replay.runId&&playback.runId===replay.runId);
  if(!valid)return {kind:'unavailable' as const,owner,replayId:channel,runId:undefined,context:undefined,
    entries:[],chatTexts:[],sendState:{mode:'idle',reason:'noAvailable'} as SendState,readOnly:true,storyGate:null,sendGate:null,openingBanner:null};
  const privateReplay=replay.isReplay!==false;
  return {kind:privateReplay?'replay' as const:'formal' as const,owner,replayId:channel,runId:playback.runId,context:replay.context,
    entries:privateReplay?replay.entries:ordinaryEntries,chatTexts:replay.chatTexts,sendState:game.story.getReplaySendState(channel!),
    readOnly:!!replay.completed||playback.phase==='idle',...gates};
}
export function currentStoryPresentation(game:StoryPresentationReadPort,state:StoryPresentationState){
  return resolveStoryPresentationSession(game,state,state.workspace?.type==='contacts'?state.workspace.conversationVariantId:state.workspace?.type==='story'?state.workspace.conversationOwner:state.conversationVariantId);
}