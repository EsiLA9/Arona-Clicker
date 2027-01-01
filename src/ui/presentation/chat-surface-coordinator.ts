import {FLOW_ENTRY_KEY_ATTRIBUTE,FLOW_STREAM_KEY_ATTRIBUTE,type ChatEntry} from '../flow/flow-entry';
import type { ChatStream } from './chat-stream';
import type { ScrollManager } from '../interaction/scroll';
import type { StoryQueryPort } from '../../arona-clicker/contracts/story/story-query';
import type { PanelState } from '../workspace/panel-state';
import type { StoryPresentationState } from '../workspace/story-presentation-session';
import type { UIContext } from '../runtime/context';
import { currentStoryPresentation, resolveStoryPresentationSession } from '../workspace/story-presentation-session';
import { renderConversationBody } from '../components/character/contacts';
import { renderChatContent } from '../columns/chat-content';
import { captureFocusWithin, restoreFocusWithin } from '../interaction/focus';

export type OwnedNotice = string | {text:string;owner:string|null;timestamp?:number;afterStoryOutput?:ChatEntry['afterStoryOutput']};
type ChatState = StoryPresentationState & Pick<PanelState,'centerTab'>;
export interface ChatSurfacePorts {
  root:HTMLElement;
  state():ChatState;
  story:Pick<StoryQueryPort,'getSendState'|'getPlaybackView'|'getReplayPlaybackView'|'getReplaySendState'>;
  hasStory(owner:string|null):boolean;
  readonly chat:ChatStream;
  readonly scroll:Pick<ScrollManager,'captureChat'|'releaseChat'|'restoreChat'|'observeChatStream'>;
  scheduleRefresh():void;
  destroyed():boolean;
  context():UIContext;
  mountedChatRoots():HTMLElement[];
  nextChatRoots(targetVariantId?:string):HTMLElement[];
  mapEntryGate():void;
  dismissBeforeMutation(pane:HTMLElement):void;
  bindStory(pane:HTMLElement):void;
  applyTheme():void;
  setPresentation(gate:PanelState['sendGate'],banner:PanelState['openingBanner']):void;
}

/** Owns queued notices and their timer; projects each mounted owner from its exact channel. */
export class ChatSurfaceCoordinator {
  readonly rewards:OwnedNotice[]=[];
  readonly travel:OwnedNotice[]=[];
  private timer:ReturnType<typeof setTimeout>|null=null;
  constructor(private readonly port:ChatSurfacePorts, private readonly delay=800){}
  private deliver(notice:OwnedNotice):void{
    this.port.chat.pushToOwner(this.port.state(),typeof notice==='string'?undefined:notice.owner,{
      kind:'reward',text:typeof notice==='string'?notice:notice.text,
      ...(typeof notice!=='string'&&notice.timestamp!==undefined?{timestamp:notice.timestamp}:{}),
      ...(typeof notice!=='string'&&notice.afterStoryOutput?{afterStoryOutput:notice.afterStoryOutput}:{}),
    });
  }
  dispose():void{if(this.timer!==null)clearTimeout(this.timer);this.timer=null;}
  flushRewards():void{this.dispose();for(const notice of this.rewards)this.deliver(notice);this.rewards.length=0;}
  scheduleRewards():void{
    if(this.port.destroyed()||!this.rewards.length||this.timer!==null)return;
    this.timer=setTimeout(()=>{
      this.timer=null;
      const waiting:OwnedNotice[]=[];
      for(const notice of this.rewards){
        const owner=typeof notice==='string'?this.port.state().conversationVariantId:notice.owner;
        if(this.port.hasStory(owner))waiting.push(notice);else this.deliver(notice);
      }
      this.rewards.splice(0,this.rewards.length,...waiting);
      this.scheduleRewards();this.port.scheduleRefresh();
    },this.delay);
  }
  sync(includeMountedOwners=false):void{
    for(const notice of this.travel)this.deliver(notice);
    this.travel.length=0;
    const p=this.port,state=p.state(),game={story:p.story};
    const active=currentStoryPresentation(game,state);
    if(active.kind!=='unavailable')p.chat.syncCurrentStory(state,game,active.replayId);
    if(includeMountedOwners){
      const owners=new Set([...p.root.querySelectorAll<HTMLElement>('[data-chat-owner]:not([data-story-replay-id])')].map(pane=>pane.dataset.chatOwner||null));
      for(const owner of owners)if(owner!==state.conversationVariantId)p.chat.syncCurrentStory({...state,conversationVariantId:owner},game);
    }
    p.setPresentation(p.chat.bannerBlocking(state,active.replayId)?'pause':p.chat.activeGate(state,active.replayId),p.chat.activeBanner(state,active.replayId));
    this.scheduleRewards();
  }
  refresh(targetVariantId?:string):void{
    const p=this.port;
    this.sync(true);
    const roots=p.mountedChatRoots();
    p.mapEntryGate();
    roots.push(...p.nextChatRoots(targetVariantId));
    if(!roots.length)return;
    p.scroll.captureChat(p.root);
    const context=p.context();
    for(const root of roots){
      const pane=root.querySelector<HTMLElement>('[data-chat-owner]');
      if(!pane)continue;
      const owner=pane.dataset.chatOwner||null,replayId=pane.dataset.storyReplayId||undefined;
      const state=p.state();
      const session=resolveStoryPresentationSession({story:p.story},state,owner,!!replayId);
      const ownerState={...state,conversationVariantId:owner};
      const valid=!replayId||session.replayId===replayId&&session.kind!=='unavailable';
      const readOnly=!valid||session.readOnly,entries=valid?session.entries:[],texts=valid?session.chatTexts:[];
      const sendState=valid?session.sendState:{mode:'idle' as const,reason:'noAvailable' as const};
      const ownerGate=valid?p.chat.bannerBlocking(ownerState,replayId)?'pause':p.chat.activeGate(ownerState,replayId):null;
      const ownerBanner=valid?p.chat.activeBanner(ownerState,replayId):null;
      const markup=owner?renderConversationBody(context,owner,entries,texts,sendState,ownerGate,valid?session.storyGate:null,ownerBanner,readOnly,replayId)
        :renderChatContent(context,entries,texts,sendState,ownerGate,valid?session.storyGate:null,ownerBanner,readOnly,replayId);
      const template=document.createElement('template');template.innerHTML=markup;
      const nextPane=template.content.querySelector<HTMLElement>('[data-chat-owner]');
      if(!nextPane)continue;
      const focus=captureFocusWithin(pane);
      let dismissed=false;
      const before=()=>{if(!dismissed){dismissed=true;p.dismissBeforeMutation(pane);}};
      const result=reconcileStoryChatPane(pane,nextPane,before);
      if(result==='replace'){
        before();p.scroll.releaseChat(pane);pane.replaceWith(nextPane);p.bindStory(nextPane);restoreFocusWithin(nextPane,focus);
      }else if(result==='patch'){
        p.bindStory(pane);restoreFocusWithin(pane,focus);
      }

    }
    const state=p.state();
    p.scroll.restoreChat(p.root,{centerTab:state.centerTab,conversationVariantId:state.conversationVariantId,activeStreamLength:p.chat.activeStream(state).length});
    p.scroll.observeChatStream(p.root);p.applyTheme();
  }
}


/** Same pane and flow identities retain the scroll container. Input identity is
 * independent: old leased controls must be disconnected when the run/token changes. */
export function reconcileStoryChatPane(pane:HTMLElement,next:HTMLElement,before:()=>void):'unchanged'|'patch'|'replace'{
  const stream=pane.querySelector<HTMLElement>('['+FLOW_STREAM_KEY_ATTRIBUTE+']');
  const wanted=next.querySelector<HTMLElement>(':scope > ['+FLOW_STREAM_KEY_ATTRIBUTE+']');
  const retained=stream?.parentElement===pane?stream:stream?.parentElement?.matches('.flow-scroll-region')&&stream.parentElement.parentElement===pane?stream.parentElement:undefined;
  if(!stream||!retained||!wanted||stream.getAttribute(FLOW_STREAM_KEY_ATTRIBUTE)!==wanted.getAttribute(FLOW_STREAM_KEY_ATTRIBUTE)||
    pane.dataset.chatOwner!==next.dataset.chatOwner||pane.dataset.storyReplayId!==next.dataset.storyReplayId)return 'replace';
  const inputChanged=pane.dataset.chatInputOwner!==next.dataset.chatInputOwner;
  let changed=false;
  const change=()=>{if(!changed){changed=true;before();}};
  const interactive=(node:Element)=>node.matches('button,[data-send],[data-story-token]')||!!node.querySelector('button,[data-send],[data-story-token]');
  const children=(current:HTMLElement,desired:HTMLElement,retained?:HTMLElement)=>{
    const remaining=new Set([...current.children]);
    let anchor=current.firstElementChild;
    for(const target of [...desired.children]){
      const key=target.getAttribute(FLOW_ENTRY_KEY_ATTRIBUTE);
      let actual=retained&&target===wanted?retained:[...remaining].find(old=>
        old!==retained&&(!inputChanged||!interactive(old))&&old.getAttribute(FLOW_ENTRY_KEY_ATTRIBUTE)===key&&old.isEqualNode(target));
      if(!actual){change();actual=target.cloneNode(true) as HTMLElement;current.insertBefore(actual,anchor);}
      else{
        remaining.delete(actual);
        if(actual!==anchor){change();current.insertBefore(actual,anchor);}
      }
      anchor=actual.nextElementSibling;
    }
    for(const child of remaining){change();child.remove();}
  };
  // The root is the authority boundary even when every label is identical.
  for(const name of ['data-story-readonly','data-chat-input-owner']){
    const value=next.getAttribute(name);
    if(pane.getAttribute(name)!==value){change();if(value===null)pane.removeAttribute(name);else pane.setAttribute(name,value);}
  }
  children(stream,wanted);
  children(pane,next,retained);
  return changed?'patch':'unchanged';
}

/** Restore only an engine-confirmed formal channel, never overwrite isolated replay. */
export function restoreFormalStoryChannel(port:{
  current():PanelState['storyReplay'];
  channel:StoryQueryPort['getActiveStoryChannel'];
  set(value:NonNullable<PanelState['storyReplay']>):void;
  route(context:NonNullable<NonNullable<PanelState['storyReplay']>['context']>):boolean|void;
  activate(owner:string|null,replayId:string):void;
}):void {
  const prior=port.current();
  if(prior&&prior.isReplay!==false)return;
  const channel=port.channel();
  if(!channel||prior?.replayId===channel.replayId&&prior.runId===channel.runId)return;
  const owner=channel.context.type==='chara'?channel.context.characterId:null;
  if(port.route(channel.context)===false)return;
  port.set({...channel,owner,isReplay:false,entries:[],chatTexts:[]});
  port.activate(channel.owner,channel.replayId);
}
