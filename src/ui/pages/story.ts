import {regionReceipt,type UIUpdateExecutor} from '../update/ui-update-executor';
import type { RuntimeUiReadModel } from '../../arona-clicker/contracts/runtime/ui-read-model';
import type { GameCommands } from '../../arona-clicker/contracts/runtime/runtime';
import type { createRuntimeUiHost } from '../../arona-clicker/runtime/runtime-ui-host';
import type { StoryStartContext } from '../../data-services/contracts/story-node';
import type { PanelState } from '../workspace/panel-state';
import type { StoryWorkspaceState } from '../workspace/workspace-state';
import type { WorkspaceLocation,WorkspaceRoute } from '../workspace/workspace-router';
import type { UISurfaceToken } from '../update/ui-surface';
import type { ChatStream } from '../presentation/chat-stream';
import { characterFacts } from '../presentation/character-facts';
import { restoreFormalStoryChannel } from '../presentation/chat-surface-coordinator';
import { resolveStoryPresentationSession } from '../workspace/story-presentation-session';
import { bindNextStoryWorkspace } from '../components/story/next-story-workspace';
import { bindStoryActions,type StoryActionPort } from './story-actions';
import { runConfirmedStoryReplay,deferReplayPresentation } from './story-replay-delivery';

export interface OpenStoryWorkspaceOptions {
  selectedEntryId?:string|null;
  conversationOwner?:string|null;
  mode?:StoryWorkspaceState['mode'];
  origin?:StoryWorkspaceState;
}
type StoryPresentationState=Pick<PanelState,
  'workspace'|'workspaceNavigation'|'service'|'leftTab'|'centerTab'|'rightTab'|'selectedVariantId'|'conversationVariantId'|
  'storyReplay'|'storyGate'|'storyNavPath'|'sendGate'|'openingBanner'|'chatEntries'|'chatTexts'|'studentChats'|'studentChatTexts'>;
type Observe=ReturnType<typeof createRuntimeUiHost>['events']['observe'];

interface StoryPagePort {
  root:HTMLElement;
  state():StoryPresentationState;
  read():RuntimeUiReadModel;
  commands:StoryActionPort['commands']&Pick<GameCommands,'replayStory'|'activateStorySpace'|'cancelReplayStory'>;
  chat:Pick<ChatStream,'bannerBlocking'|'activeGate'|'endRun'|'push'|'syncCurrentStory'>;
  surface():UISurfaceToken;
  current(token:UISurfaceToken):boolean;
  supersede():void;
  enter(route:WorkspaceRoute):boolean;
  replace(route:WorkspaceRoute):boolean;
  enterOrigin(route:WorkspaceRoute,source:WorkspaceLocation):boolean;
  returnContext():WorkspaceLocation;
  seal():void;
  afterMount(action:()=>void):void;
  openContact(id:string,activate:boolean):boolean;
  game(activate:boolean):boolean;
  disposeWorkspace():void;
  refreshPanels:StoryActionPort['refreshPanels'];
  refreshChatPanel():void;
  flushUIUpdates():void;
  deliverPendingRewardsBeforeStory():void;
  scheduleRender():void;
  render():void;
  started():boolean;
  refreshPlayback(surface:UISurfaceToken):void;
  toast:StoryActionPort['toast'];
}

/** Owns the presentation channel and Story workspace. The formal StoryService
 * still owns runs, rewards, input authority and saved playback. */
export class StoryPageOwner {
  constructor(private readonly port:StoryPagePort){}
  mayCloseWorkspace():boolean {
    const replay=this.port.state().storyReplay;
    if(!replay||replay.completed)return true;
    if(replay.isReplay===true&&replay.replayId)this.port.commands.cancelReplayStory(replay.replayId);
    return false;
  }
  stageCompletedReplay():void {
    const state=this.port.state(),replay=state.storyReplay;
    if(!replay?.completed)return;
    state.storyReplay=undefined;
    if(replay.replayId){const id=replay.replayId;this.port.afterMount(()=>this.port.commands.cancelReplayStory(id));}
  }
  registerRegions(executor:UIUpdateExecutor):void{
    executor.region(update=>update.hostId==='workspace.observations.chat-playback',()=>{this.port.refreshChatPanel();return {outcome:'applied'};});
    executor.region(update=>!this.port.state().workspace&&this.port.state().service==='game'&&update.hostId==='centerPanel.chat',()=>{this.port.refreshChatPanel();return regionReceipt(true);});
  }

  activeVariantPresentation(id:string):boolean|undefined{
    const w=this.port.state().workspace;if(w?.type==='story'&&w.conversationOwner===id){this.port.render();return true;}
  }
  refreshVisibleSpeaker(id:string):void{
    const p=this.port;if(p.state().conversationVariantId===id||[...p.root.querySelectorAll<HTMLElement>('[data-story-speaker-variant]')].some(row=>row.dataset.storySpeakerVariant===id))p.refreshChatPanel();
  }
  open(options:OpenStoryWorkspaceOptions={}):StoryWorkspaceState|undefined {
    const p=this.port;p.supersede();const state=p.state();
    const current=options.origin??(state.workspace?.type==='story'?state.workspace:undefined);
    const owner=options.conversationOwner===undefined?current?.conversationOwner??null:options.conversationOwner;
    const workspace:StoryWorkspaceState={type:'story',navPath:current?.navPath.slice()??[],directoryEntryId:current?.directoryEntryId,
      subroute:'overview',selectedEntryId:options.selectedEntryId===undefined?current?.selectedEntryId??null:options.selectedEntryId,
      conversationOwner:owner,mode:options.mode??current?.mode??'overview',returnContext:current?.returnContext??p.returnContext()};
    const route={kind:'story',sessionId:owner??undefined} as const;
    if(options.origin){if(!p.enterOrigin(route,options.origin.returnContext))return;}
    else if(!(current?p.replace(route):p.enter(route)))return;
    workspace.returnContext=state.workspaceNavigation?.returnTo??workspace.returnContext;
    state.workspace=workspace;state.leftTab='area';state.centerTab='chat';state.rightTab='spot';
    state.storyNavPath=workspace.navPath.slice();state.conversationVariantId=owner;state.storyGate=null;p.seal();
    return workspace;
  }
  routeContext(context:StoryStartContext,isolated=false):boolean {
    const p=this.port;
    if(context.type==='chara')return p.openContact(context.characterId,!isolated);
    if(!p.game(!isolated))return false;
    const state=p.state();
    state.leftTab='area';state.centerTab='chat';state.rightTab='spot';state.selectedVariantId=null;state.conversationVariantId=null;
    return true;
  }
  private contextLabel(context:StoryStartContext):string {
    const game=this.port.read();
    return context.type==='area'
      ? `Area · ${game.registry.areas.get(context.areaId)?.name??context.areaId}`
      : `通讯录 · ${characterFacts(game,{kind:'variant',id:context.characterId},'scene')?.name??'学生'}`;
  }
  restoreChannel():void {
    const p=this.port;
    restoreFormalStoryChannel({current:()=>p.state().storyReplay,channel:()=>p.read().story.getActiveStoryChannel(),
      set:value=>{p.state().storyReplay=value;},route:context=>this.routeContext(context,true),
      activate:(owner,replayId)=>p.afterMount(()=>p.commands.activateStorySpace(owner,replayId))});
  }
  actions():StoryActionPort {
    const p=this.port;
    return {root:p.root,conversationOwner:()=>p.state().conversationVariantId,
      selectConversation:owner=>{p.state().conversationVariantId=owner;},gate:{get:()=>p.state().storyGate,set:value=>{p.state().storyGate=value;}},
      workspace:()=>{const w=p.state().workspace;return w?.type==='story'?w:undefined;},
      hasActiveReplay:()=>!!p.state().storyReplay&&!p.state().storyReplay?.completed,
      allowedChannel:(owner,replayId)=>{
        const state=p.state();
        if(!state.storyReplay||state.storyReplay.completed)return !replayId;
        const session=resolveStoryPresentationSession(p.read(),state,owner);
        return !!replayId&&session.replayId===replayId&&session.kind!=='unavailable'&&!session.readOnly;
      },
      bannerBlocking:(owner,replayId)=>p.chat.bannerBlocking({...p.state(),conversationVariantId:owner},replayId),
      activeGate:(owner,replayId)=>!!p.chat.activeGate({...p.state(),conversationVariantId:owner},replayId),
      surface:p.surface,isCurrent:p.current,worldGeneration:()=>p.read().getWorldGeneration(),
      storyEntry:id=>p.read().registry.storyEntries.get(id),startContext:id=>p.read().registry.stories.get(id)?.startContext,
      playback:owner=>p.read().story.getPlaybackView(owner),replayPlayback:id=>p.read().story.getReplayPlaybackView(id),
      replayView:id=>p.read().story.getReplayStoryView(id),storyView:owner=>owner?p.read().getStoryView(owner):p.read().getView().currentStory,
      replayStatus:id=>p.read().story.getStoryReplayStatus(id),storyDirectory:()=>p.read().story.getStoryDirectory(),
      activeInit:()=>p.read().getView().activeInit??undefined,commands:p.commands,
      confirmReplay:(id,owner)=>runConfirmedStoryReplay(this,p.deliverPendingRewardsBeforeStory,()=>p.commands.replayStory(id,owner)),
      disposeWorkspace:p.disposeWorkspace,openStoryWorkspace:options=>!!this.open(options),refreshPanels:p.refreshPanels,
      refreshChatPanel:p.refreshChatPanel,flushUIUpdates:p.flushUIUpdates,deliverPendingRewardsBeforeStory:p.deliverPendingRewardsBeforeStory,
      render:p.render,toast:p.toast};
  }
  bind(root:ParentNode):void{bindStoryActions(this.actions(),root);}
  mount(root:HTMLElement,owner:string):()=>void {
    const w=this.port.state().workspace;
    return bindNextStoryWorkspace(root,w?.type==='story'?w.returnContext:undefined,owner);
  }
  /** PlaybackChanged is a wake-up. Every isolated write is scoped to its run. */
  private accepts(event:{type:string;replayId?:string;runId?:string}):boolean {
    const p=this.port,channel=event.replayId;
    if(!channel||event.type==='storyPlaybackChanged')return true;
    if(!event.runId)return false;
    const current=p.read().story.getReplayPlaybackView(channel)?.runId;
    if(event.type==='storyTriggered')return current===event.runId;
    const mounted=p.state().storyReplay;
    if(mounted?.replayId!==channel||mounted.runId!==event.runId)return false;
    return event.type==='storyRunEnded'?(!current||current===event.runId):current===event.runId;
  }
  present(event:{type:string;replayId?:string;runId?:string},live:()=>boolean,apply:()=>void):void {
    if(!live())return;
    const channel=event.replayId;
    if(channel&&deferReplayPresentation(this,channel,this.port.state().storyReplay?.replayId,()=>{if(live()&&this.accepts(event))apply();}))return;
    if(this.accepts(event))apply();
  }
  bindLifecycle(on:Observe,live:()=>boolean,scheduleStoryMovementRefresh:()=>void):()=>void {
    const p=this.port;
    const playbackOwners=new Set<string|null>(),playbackReplays=new Set<string>();
    let playbackRefreshQueued=false;
  // Presentation navigation that can call back into StoryService must not run
  // while notifying a just-committed domain mutation.
  const activateStorySpace = (owner: string | null, channel: string,runId?:string): void => {
    queueMicrotask(() => {
      const replay=p.state().storyReplay;
      if (live() && runId && replay?.replayId===channel && replay.runId===runId && p.read().story.getReplayPlaybackView(channel)?.runId === runId) {
        p.commands.activateStorySpace(owner, channel);
      }
    });
  };
  const closeStorySpace = (channel: string, runId?: string): void => {
    queueMicrotask(() => {
      if (!live()) return;
      const current = p.read().story.getReplayPlaybackView(channel);
      if (current && (!current.runId || current.runId === runId)) p.commands.cancelReplayStory(channel);
    });
  };
  on('storyTriggered', event => { if (event.type === 'storyTriggered' && !event.replayId) scheduleStoryMovementRefresh(); });
  on('storyTriggered', event => {
    if (event.type !== 'storyTriggered') return;
    const state=p.state();
    if (!event.replayId && state.storyReplay?.completed) {
      if (state.storyReplay.replayId) closeStorySpace(state.storyReplay.replayId, state.storyReplay.runId);
      state.storyReplay = undefined;
    }
    const entry = p.read().registry.storyEntries.get(event.storyId);
    const context = event.context ?? (entry ? p.read().registry.stories.get(entry.storyId)?.startContext : undefined);
    if (event.isolated && event.replayId) {
      const previous = state.storyReplay;
      if (previous?.completed && previous.replayId && previous.replayId !== event.replayId) {
        closeStorySpace(previous.replayId, previous.runId);
      }
      const returnWorkspace=previous?.replayId===event.replayId?previous.returnWorkspace:
        event.isReplay===true&&state.workspace?.type==='story'?state.workspace:undefined;
      state.storyReplay = { entryId: event.storyId, owner: event.owner ?? null, context, replayId: event.replayId, runId: event.runId, isReplay: event.isReplay, returnWorkspace, entries: [], chatTexts: [] };
    }
    const replay = state.storyReplay;
    if (event.replayId && replay?.entryId === event.storyId && replay.owner === (event.owner ?? null)) {
      replay.replayId = event.replayId;
      replay.runId = event.runId;
    }
    if (context && (event.replayId || entry?.travelToStartContext)) {
      if (event.replayId && replay?.replayId === event.replayId) {
        replay.context = context;
        replay.owner = context.type === 'chara' ? context.characterId : null;
      }
      if (!this.routeContext(context, !!event.replayId)) return;
      if (event.replayId) p.afterMount(()=>activateStorySpace(event.owner ?? null, event.replayId!,event.runId));
      if (event.replayId && replay?.replayId === event.replayId && replay.isReplay !== false) p.chat.push(state, { kind: 'system', text: `演出场景：${this.contextLabel(context)}` });
      p.scheduleRender();
    }
  });
  on('storyContextMoved', event => {
    if (event.type !== 'storyContextMoved') return;
    if (event.replayId) {
      const replay = p.state().storyReplay;
      if (!replay || replay.replayId !== event.replayId) return;
      replay.context = event.context;
      replay.owner = event.owner;
    }
    if (!this.routeContext(event.context, !!event.replayId)) return;
    if (event.replayId) p.afterMount(()=>activateStorySpace(event.owner ?? null, event.replayId!,event.runId));
    if (event.replayId && p.state().storyReplay?.isReplay !== false) p.chat.push(p.state(), { kind: 'system', text: `演出移动：${this.contextLabel(event.context)}` });
    p.scheduleRender();
  });
  on('storyRunEnded', event => {
    if (event.type !== 'storyRunEnded') return;
    // Clear this run's overlays before dropping its channel; no second subscription
    // can mistake a now-unmounted channel for the ordinary stream.
    p.chat.endRun(p.state(),event.owner,event.runId,event.replayId);
    scheduleStoryMovementRefresh();
    const replay = p.state().storyReplay;
    if (event.replayId && replay?.replayId === event.replayId && replay.runId === event.runId) {
      if (event.reason === 'replaced' && p.read().story.getReplayPlaybackView(event.replayId)?.runId) return;
      if (event.isReplay === false) {
        p.state().storyReplay = undefined;
        closeStorySpace(event.replayId, event.runId);
        p.scheduleRender();
        return;
      }
      if (event.reason === 'completed') {
        replay.completed = true;
        if (event.isReplay === true) this.open({ selectedEntryId: replay.returnWorkspace?.selectedEntryId??replay.entryId, conversationOwner: replay.returnWorkspace?replay.returnWorkspace.conversationOwner:replay.owner, mode: 'overview', origin:replay.returnWorkspace });
      } else {
        closeStorySpace(event.replayId, event.runId);
        p.state().storyReplay = undefined;
        if(event.isReplay===true&&replay.returnWorkspace)this.open({selectedEntryId:replay.returnWorkspace.selectedEntryId,conversationOwner:replay.returnWorkspace.conversationOwner, mode:'overview',origin:replay.returnWorkspace});
      }
      p.scheduleRender();
      return;
    }
    if (replay?.replayId || !replay?.runId || replay.runId !== event.runId) return;
    if (event.reason === 'completed') {
      replay.completed = true;
      if (event.isReplay === true) this.open({ selectedEntryId: replay.returnWorkspace?.selectedEntryId??replay.entryId, conversationOwner: replay.returnWorkspace?replay.returnWorkspace.conversationOwner:replay.owner, mode: 'overview', origin:replay.returnWorkspace });
    } else p.state().storyReplay = undefined;
    p.scheduleRender();
  });
  on('storyPlaybackChanged', event => {
    if (event.type !== 'storyPlaybackChanged') return;
    if (event.replayId) playbackReplays.add(event.replayId);
    else playbackOwners.add(event.owner);
    if (playbackRefreshQueued) return;
    playbackRefreshQueued = true;
    const surface = p.surface();
    queueMicrotask(() => {
      if (!live()) return;
      playbackRefreshQueued = false;
      for (const owner of playbackOwners) p.chat.syncCurrentStory({ ...p.state(), conversationVariantId: owner }, p.read());
      playbackOwners.clear();
      for (const replayId of playbackReplays) {
        const replay = p.state().storyReplay;
        if (replay?.replayId===replayId) p.chat.syncCurrentStory({ ...p.state(), conversationVariantId: replay.owner }, p.read(), replayId);
      }
      playbackReplays.clear();
      if (p.started()) p.refreshPlayback(surface);
      scheduleStoryMovementRefresh();
    });
  });

    return ()=>{playbackOwners.clear();playbackReplays.clear();};
  }
}
