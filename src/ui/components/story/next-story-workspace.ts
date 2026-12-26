import {renderOverlayViewport} from '../../interaction/overlay-scrollbar';
import type { UIContext } from '../../runtime/context';
import type { PanelState } from '../../workspace/panel-state';
type DirectoryPanelState = Pick<PanelState, 'storyReplay' | 'studentChats' | 'chatEntries' | 'studentChatTexts' | 'chatTexts' | 'storyGate' | 'sendGate' | 'openingBanner' | 'workspace' | 'conversationVariantId'>;

import type { WorkspaceReturnContext } from '../../workspace/workspace-state';
import type { WorkspaceRoute } from '../../workspace/workspace-router';
import type { NextPageRefresh, NextPagePart } from '../../workspace/game-page-contracts';
import type { StoryDirectoryNode,StoryDirectoryEntry } from '../../../arona-clicker/contracts/story/story-directory-view';
import { storyDirectoryTrail,storyDirectoryEntryDetails,renderStoryDirectoryEntryDetails,renderStoryDirectoryOverview } from '../../columns/story-navigation';
import { renderNextGameHud } from '../shared/next-game-hud';
import { renderStoryDescription } from './story-directory-details';
import { renderStoryIdentityInline } from './story-identity';
import { renderStoryGate } from './story-gate';
import { renderChatContent } from '../../columns/chat-content';
import { renderConversationBody } from '../character/contacts';
import { resolveStoryPresentationSession } from '../../workspace/story-presentation-session';
import {captureNextScrolls,restoreNextScrolls,createNextScrollMemory,nextScrollOwner} from '../../workspace/next-scroll';
import { setText,updateRegion } from '../../workspace/next-region-patch';

function projection(ctx:UIContext,state:DirectoryPanelState){
  const w=state.workspace?.type==='story'?state.workspace:undefined;
  const roots=ctx.game.story.getStoryDirectory(),trail=storyDirectoryTrail(roots,w?.navPath??[]);
  const directory=trail[trail.length-1];
  // A directory placement and the active StoryEntry are separate identities.
  const selected=directory?.entries.find(row=>row.id===w?.directoryEntryId);
  const holder=w?.conversationOwner??null;
  const replay=state.storyReplay;
  const matches=!!w&&!!replay&&!!w.selectedEntryId&&w.selectedEntryId===replay.entryId;
  const session=resolveStoryPresentationSession(ctx.game,state,holder,matches);
  const active=w?.subroute==='overview'&&matches&&!replay?.completed;
  const live=active&&(session.kind==='formal'||session.kind==='replay');
  const unavailable=active&&session.kind==='unavailable';
  const completed=!!w&&matches&&replay?.completed===true;
  const archive=w?.subroute==='archive';
  // Before an actual channel is accepted there is only a directory/gate;
  // never project unrelated ordinary chat as the selected entry's history.
  const gate=!live&&!archive&&state.storyGate?.mode==='replay'&&selected?.id===state.storyGate.storyId
    ?state.storyGate:null;
  const path=JSON.stringify(trail.map(node=>node.id));
  const mode=archive?'archive':live?'playing':unavailable?'unavailable':'directory';
  return {w,roots,trail,directory,selected,session,live,unavailable,completed,archive,gate,path,mode};
}
type Projection=ReturnType<typeof projection>;
const empty=(text:string)=>'<p class="next-story-empty">'+text+'</p>';
function button(ctx:UIContext,label:string,attrs:string,extra=''):string{
  return '<button type="button" class="next-area-small '+extra+'" '+attrs+'><span>'+ctx.escapeHtml(label)+'</span></button>';
}
function directoryAction(ctx:UIContext,v:Projection,folder:StoryDirectoryNode):string{
  const e=ctx.escapeHtml,route=[...v.trail.map(node=>node.id),folder.id].map(encodeURIComponent).join(':');
  return '<button type="button" class="next-story-folder" data-ui-key="folder:'+e(folder.id)+'" data-story-nav="'+e(route)+'"><svg viewBox="0 0 24 24" aria-hidden="true"><path fill="none" stroke="currentColor" stroke-width="1.8" d="M3 6h7l2 2h9v12H3z"/></svg><span><strong>'+e(folder.title)+'</strong><small>已读 '+(folder.read??0)+' · 完成 '+(folder.completed??0)+'</small></span><b aria-hidden="true">›</b></button>';
}
function scrollPart(ctx:UIContext,part:string,key:string,body:string,extra=''):string{
  return renderOverlayViewport('next-story-scroll '+extra,'data-ui-scroll-key="'+ctx.escapeHtml('story:'+part+':'+key)+'"',body);
}
function left(ctx:UIContext,v:Projection):string{
  const e=ctx.escapeHtml,blocked=v.live||v.unavailable;
  const crumbs=['故事目录',...v.trail.map(node=>node.title)].map((title,depth)=>depth===v.trail.length||blocked
    ?'<span>'+e(title)+'</span>':button(ctx,title,'data-story-back="'+depth+'"')).join('<b aria-hidden="true">›</b>');
  const folders=v.directory?.children??v.roots;
  return scrollPart(ctx,'left',JSON.stringify([v.path,v.archive]),'<div class="next-story-path">'+crumbs+'</div>'+
    (blocked?'<p class="next-story-note">演出期间保留原目录位置。</p>':folders.map(folder=>directoryAction(ctx,v,folder)).join('')||empty(v.directory?'此目录没有子目录。':'暂无可浏览目录。'))+
    (!blocked&&!v.directory&&!v.archive?button(ctx,'故事档案','data-story-archive="1"'):''));
}
function entryRow(ctx:UIContext,row:StoryDirectoryEntry,path:string,selected?:string):string{
  const e=ctx.escapeHtml,details=storyDirectoryEntryDetails(ctx,row);
  return '<button type="button" class="next-story-entry'+(row.id===selected?' is-selected':'')+'" data-ui-key="entry:'+e(JSON.stringify([path,row.id]))+'" data-story-directory-entry="'+e(row.id)+'" aria-pressed="'+(row.id===selected)+'"><div class="next-story-entry-main"><strong>'+renderStoryIdentityInline(ctx,'entry',details.name)+'</strong>'+renderStoryDescription(ctx,details.description,true)+'</div><span>'+e(details.status)+'</span></button>';
}
function center(ctx:UIContext,v:Projection):string{
  const e=ctx.escapeHtml;
  if(v.live){
    const s=v.session;
    const body=s.owner?renderConversationBody(ctx,s.owner,s.entries,s.chatTexts,s.sendState,s.sendGate,s.storyGate,s.openingBanner,s.readOnly,s.replayId)
     :renderChatContent(ctx,s.entries,s.chatTexts,s.sendState,s.sendGate,s.storyGate,s.openingBanner,s.readOnly,s.replayId);
    return '<header class="next-area-chat-title"><strong>剧情演出</strong><small>'+(s.kind==='replay'?'重读 · 不写入正式进度':'正式演出')+'</small></header><div class="next-story-flow next-contact-thread">'+body+'</div>';
  }
  if(v.unavailable)return '<header class="next-story-bar">演出已变化</header>'+scrollPart(ctx,'center',v.path,empty('当前演出通道已失效。请返回来源，不会将操作提交到其他对话。'));
  if(v.archive)return '<header class="next-story-bar">故事档案</header>'+scrollPart(ctx,'center','archive',empty('独立故事档案尚未提供。已阅读记录仍在相应的故事目录中。')+button(ctx,'返回目录','data-story-archive-back'));
  const entries=v.directory?.entries??[];
  const listing=entries.map(row=>entryRow(ctx,row,v.path,v.selected?.id)).join('');
  return '<header class="next-story-bar">'+e(v.directory?.title??'故事目录')+'</header>'+
    scrollPart(ctx,'center',v.path,renderStoryDirectoryOverview(ctx,v.directory)+
    (v.directory?'<h3>本目录故事</h3>':'')+(v.directory?listing||empty('此目录尚无已公开的故事。'):empty('在左侧选择故事目录。')))+
    (v.gate?renderStoryGate(ctx,v.gate):'');
}
function right(ctx:UIContext,v:Projection):string{
  const row=v.selected,e=ctx.escapeHtml;
  let detail='';
  if(v.archive)detail=empty('此页不生成额外的历史记录。');
  else if(row){
    const allowed=!row.historical&&row.canReplay===true&&ctx.game.story.getStoryReplayStatus(row.id)?.allowed===true;
    detail=renderStoryDirectoryEntryDetails(ctx,row,v.directory)+
      (v.completed?'<p class="next-story-replay-status">本次重读结束。已回到原目录。</p>':'')+
      (!v.live&&!v.unavailable&&allowed?button(ctx,'重读故事','data-replay-story="'+e(row.id)+'"','next-story-primary'):'')+
      (!v.live&&!v.unavailable&&!allowed?'<p class="next-story-note">'+(row.historical?'此记录的内容目前未装载。':'此条目目前不可重读。')+'</p>':'');
  }else if(v.live)detail='<p class="next-story-note">正在播放当前演出。请按照中栏提示推进。</p>';
  else detail=empty('从目录中选择一条故事，查看公开内容与可用操作。');
  return '<header class="next-story-bar">故事详情</header>'+scrollPart(ctx,'right',JSON.stringify([v.path,row?.id??null,v.archive]),detail);
}
function centerIdentity(v:Projection):string{
  return JSON.stringify([v.mode,v.path,v.live?v.session.owner:null,v.live?v.session.replayId:null,v.live?v.session.runId:null,v.gate?.storyId??null]);
}
export function renderNextStoryWorkspace(ctx:UIContext,state:DirectoryPanelState,_route:WorkspaceRoute):string{
  const v=projection(ctx,state),e=ctx.escapeHtml;
  return '<main class="next-area-page next-story-workspace" data-next-story-workspace data-next-story-center-identity="'+e(centerIdentity(v))+'">'+
    renderNextGameHud('故事目录',{back:{label:'返回来源',attrs:'data-story-workspace-leave data-next-wave-navigation'}})+
    '<div class="next-area-layout next-story-layout"><aside class="next-area-column" data-next-story-left data-next-motion-clip="story-left">'+left(ctx,v)+'</aside>'+
    '<section class="next-area-column next-area-center next-story-center" data-next-story-center data-next-motion-clip="story-center">'+center(ctx,v)+'</section>'+
    '<aside class="next-area-column" data-next-story-right data-next-motion-clip="story-right">'+right(ctx,v)+'</aside></div></main>';
}
// Keep only view position, keyed by the real source object and exact directory placement.
const scrollMemory=createNextScrollMemory<WorkspaceReturnContext>();
const scrollSelector='.next-story-scroll[data-ui-scroll-key]';
export function bindNextStoryWorkspace(root:HTMLElement,source:WorkspaceReturnContext|undefined,owner:string):()=>void{
  if(!source)return ()=>{};
  const map=scrollMemory(source,owner);
  restoreNextScrolls(root,map,undefined,scrollSelector,true);
  return ()=>captureNextScrolls(root,map,undefined,scrollSelector);
}
export function refreshNextStoryWorkspace(root:HTMLElement,ctx:UIContext,update:NextPageRefresh):void{
  const v=projection(ctx,update.state);
  if(!v.w)return;
  const map=scrollMemory(v.w.returnContext,nextScrollOwner(ctx.game));captureNextScrolls(root,map,undefined,scrollSelector);
  const identity=centerIdentity(v),changed=root.dataset.nextStoryCenterIdentity!==identity;
  const previousPane=root.querySelector('[data-next-story-center] .chat-pane');
  const parts=new Set<NextPagePart>(update.parts??['left','center','right']);
  if(changed){parts.add('center');parts.add('left');parts.add('right');}
  // Classic flow owns live continuation/choice/typing updates. Exchange the
  // center only when its actual owner/channel changes, never on a fact tick.
  for(const name of parts){
    const host=root.querySelector<HTMLElement>('[data-next-story-'+name+']');
    if(name==='center'&&v.live&&previousPane&&!changed)continue;
    if(name==='center'&&host&&changed&&v.live){
      const next=root.ownerDocument.createElement('template');next.innerHTML=center(ctx,v);
      update.beforeRemove(host);host.replaceChildren(next.content);update.bindRegion(host);
    }else updateRegion(host,name==='left'?left(ctx,v):name==='center'?center(ctx,v):right(ctx,v),update,undefined,false,false);
  }
  root.dataset.nextStoryCenterIdentity=identity;
  setText(root.querySelector('[data-next-hud-title]'),'故事目录');
  restoreNextScrolls(root,map,undefined,scrollSelector,true);
}
