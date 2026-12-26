import {renderOverlayScrollbar,renderOverlayViewport} from '../../interaction/overlay-scrollbar';
import {profileSky,affectionBadge,studentStars} from './next-student-banner';
import { resolveStoryPresentationSession } from '../../workspace/story-presentation-session';
import type { UIContext } from '../../runtime/context';
import type { PanelState } from '../../workspace/panel-state';
import type { NextAreaModel } from '../world/next-area-model';
import type { NextPagePart } from '../../workspace/game-page-contracts';
import { buildNextVariantAvatarStack } from '../world/next-visual-layers';
import { characterFacts } from '../../presentation/character-facts';
import { renderAvatarSvg } from '../../presentation/avatar-renderer';
import { getForegroundInteractionStatus } from '../../workspace/foreground-interaction';
import { lastPreview, renderContactThemes, renderConversationBody } from './contacts';

type Facts=NonNullable<ReturnType<typeof characterFacts>>;
const mail='<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.7"><rect x="3" y="5" width="18" height="14" rx="3"/><path d="m4 7 8 7 8-7"/></svg>';
const back='<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2"><path d="m15 5-7 7 7 7"/></svg>';
const hero='<svg class="next-contact-hero-art" viewBox="0 0 320 144" preserveAspectRatio="xMaxYMid slice" aria-hidden="true"><g fill="#fff" opacity=".45"><path d="m150 144 98-144h24l-97 144Z"/><path d="M225 144 310 0h10v36l-65 108Z"/></g><g transform="translate(249 94) rotate(-12)" stroke="#b65a7e" stroke-width="1.5"><rect x="-43" y="-23" width="85" height="53" rx="8" fill="#fff5f9"/><path d="m-40-17 40 25 40-25M-39 25l26-27M39 25 14-2" fill="none" opacity=".65"/><rect x="-10" y="-42" width="60" height="32" rx="8" fill="#fffafd"/><path d="M2-30h35M2-23h24" fill="none" opacity=".65"/></g></svg>';
export function nextContactBlocked(ctx:UIContext,state:Pick<PanelState,'conversationVariantId'|'storyGate'|'storyReplay'>):string{
  const s=getForegroundInteractionStatus(ctx.game,state,'openAreaOverview');
  return s.allowed?'':s.reason==='ChoicePending'?'请先完成当前剧情选择':s.reason==='ConfirmationPending'?'请先确认或取消当前操作':'请先完成当前剧情演出';
}
export function nextContactValid(ctx:UIContext,id:string|null|undefined):boolean{
  return !!id&&!!characterFacts(ctx.game,{kind:'variant',id},'owned');
}
/** A delivered story may address a student not yet recruited; only its actual output is visible. */
export function nextContactStoryVisible(ctx:UIContext,id:string):boolean{
  if(!ctx.game.rosterSystem.getVariant(id))return false;
  const playback=ctx.game.story.getPlaybackView(id);
  return !!playback.runId||playback.entries.length>0;
}
function avatar(ctx:UIContext,id:string,facts:Facts,part:string,sources:NextAreaModel['sources'],size:number):string{
  const e=ctx.escapeHtml, variant=ctx.game.rosterSystem.getVariant(id);
  const colors=facts.avatarColors;
  if(colors)return '<span class="next-contact-avatar">'+renderAvatarSvg(colors.composition,colors.colors,size)+'</span>';
  const fallback='<span data-next-image-placeholder>'+e(facts.baseName.slice(0,1))+'</span>';
  if(!variant?.avatar)return '<span class="next-contact-avatar">'+fallback+'</span>';
  const stack=buildNextVariantAvatarStack(ctx,id,part);
  if(!stack)return '<span class="next-contact-avatar">'+fallback+'</span>';
  sources.push(stack);
  return '<span class="next-contact-avatar next-area-image-slot" data-next-image-part="'+e(part)+'" data-next-image-entity="variant:'+e(id)+'" data-next-image-fallback="initial">'+fallback+'</span>';
}
export function renderNextContactRow(ctx:UIContext,state:Pick<PanelState,'workspace'|'getUnread'|'studentChats'>,variant:NonNullable<ReturnType<UIContext['game']['rosterSystem']['getVariant']>>,entry:NonNullable<ReturnType<UIContext['game']['rosterSystem']['getOwned']>>,facts:Facts,blocked:string,sources:NextAreaModel['sources']):string{
  const e=ctx.escapeHtml,workspace=state.workspace?.type==='contacts'?state.workspace:undefined;
  const selected=workspace?.selectedVariantId,owner=workspace?.conversationVariantId;
    const unread=state.getUnread?.(variant.id)??0, active=selected===variant.id;
    return '<button type="button" class="next-contact-row'+(active?' is-selected':'')+'" data-ui-key="variant:'+e(variant.id)+'" data-next-motion-piece="contact-row:'+e(variant.id)+'" data-next-motion-retain data-contact-rarity="'+e(variant.rarity)+'" data-select-variant="'+e(variant.id)+'" aria-pressed="'+active+'"'+(blocked&&owner!==variant.id?' disabled':'')+'>'+avatar(ctx,variant.id,facts,'contact-avatar:'+variant.id,sources,44)+'<span class="next-contact-row-facts"><span class="next-contact-name"><strong>'+e(facts.name)+'</strong><small data-contact-level="'+e(variant.id)+'">Lv.'+entry.level+'</small></span><small class="next-contact-preview">'+e(lastPreview(state.studentChats[variant.id]??[]))+'</small></span><span class="next-contact-badge" data-next-contact-unread="'+unread+'" '+(!unread?'hidden':'')+' title="待送达的交流 '+unread+' 条" aria-label="待送达的交流 '+unread+' 条">'+(unread>99?'99+':unread)+'</span></button>';
}
export function renderNextContactSummary(ctx:UIContext,selected:string|null,selectedFacts:Facts|undefined,blocked:string,sources:NextAreaModel['sources']):string{
  const e=ctx.escapeHtml;
  let body='<div class="next-contact-empty" data-next-contact-summary=""><strong>尚未选择学生</strong><p>从通讯录选择一名学生后，在这里查看其资料。</p></div>';
  if(selected&&selectedFacts){
    const variant=ctx.game.rosterSystem.getVariant(selected)!;
    const info=ctx.game.rosterSystem.cultivationOf(ctx.game.state,selected);
    const ownerAttr='data-next-visual-owner-kind="variant" data-next-visual-owner-id="'+e(selected)+'" data-next-visual-owner-host="card"';
    body='<article class="next-contact-profile" data-next-contact-summary="'+e(selected)+'" data-next-motion-piece="contact-summary:'+e(selected)+'" '+ownerAttr+' data-character-owner="'+e(selected)+'"><header class="next-contact-profile-art">'+
      profileSky+'<h2 class="next-contact-profile-caption">学生资料</h2>'+
      '<span class="next-contact-portrait">'+avatar(ctx,selected,selectedFacts,'contact-summary-avatar:'+selected,sources,132)+(info?affectionBadge(info.affectionLevel):'')+'</span>'+
      '<div class="next-contact-profile-heading"><h2>'+e(selectedFacts.name)+'</h2><small>'+e(variant.school)+'</small></div></header>'+
      (info?'<div class="next-contact-profile-stats"><div><span>等级</span><strong class="next-contact-level-value"><small>Lv.</small>'+info.level+'</strong></div><div><span>星级</span>'+studentStars(info.stars,info.starCap)+'</div></div>':'')+
      (selectedFacts.description||variant.description?'<p class="next-contact-bio">'+e(selectedFacts.description??variant.description)+'</p>':'')+'<button class="next-area-small next-contact-inspect" type="button" data-next-wave-navigation data-next-character-inspect="'+e(selected)+'"'+(blocked?' disabled':'')+'><span>角色资料 · 培养与装备 ›</span></button></article>';
  }
  return body;
}
export function renderNextContactRegions(ctx:UIContext,state:PanelState,includeChat=true,parts?:readonly NextPagePart[]){
  const e=ctx.escapeHtml, workspace=state.workspace?.type==='contacts'?state.workspace:undefined;
  const selected=workspace?.selectedVariantId??null, owner=workspace?.conversationVariantId??null;
  const session=resolveStoryPresentationSession(ctx.game,state,owner);
  const sceneContact=!!owner&&(session.kind==='formal'||session.kind==='replay'||nextContactStoryVisible(ctx,owner));
  const ownedOwner=nextContactValid(ctx,owner);
  const ownerFacts=(!parts||parts.includes('center'))&&includeChat&&owner?characterFacts(ctx.game,{kind:'variant',id:owner},sceneContact?'scene':'owned'):undefined;
  const selectedFacts=(!parts||parts.includes('right'))&&selected?characterFacts(ctx.game,{kind:'variant',id:selected},'owned'):undefined;
  const blocked=nextContactBlocked(ctx,state), wants=(part:NextPagePart)=>!parts||parts.includes(part);
  const model:NextAreaModel={sources:[],overviewAllowed:!blocked,destinations:[],spots:[],stories:[]};
  const groups=!wants('left')?[]:ctx.game.rosterSystem.contactGroups(ctx.game.state).map(group=>({...group,entries:group.entries.flatMap(({variant,entry})=>{
    const facts=characterFacts(ctx.game,{kind:'variant',id:variant.id},'owned');
    return facts&&entry?[{variant,entry,facts}]:[];
  })})).filter(g=>g.entries.length);
  const rows=wants('left')?groups.map(group=>'<section class="next-contact-group" data-ui-key="school:'+e(group.school)+'"><h3>'+e(group.school)+'</h3><div data-next-contact-rows>'+group.entries.map(({variant,entry,facts})=>{
    return renderNextContactRow(ctx,state,variant,entry,facts,blocked,model.sources);
  }).join('')+'</div></section>').join(''):'';
  const left=wants('left')?renderOverlayScrollbar('<div class="next-area-left-scroll next-contacts-left-scroll overlay-scrollbar__viewport overlay-scrollbar__fill" data-ui-scroll-key="next-contacts-left" data-next-motion-clip="contacts-left-list"><div class="next-contact-hero">'+hero+'<div><small>学生联络</small><h2>通讯录</h2></div><div class="next-area-corner"><button type="button" class="next-area-small" data-contacts-workspace-leave'+(blocked?' disabled':'')+'><span>'+back+'返回区域</span></button></div></div><div class="next-contact-roster" data-next-contacts-roster>'+ (rows||'<div class="next-contact-empty" data-ui-key="empty">'+mail+'<strong>通讯录暂时为空</strong><p>前往区域中的联络或招募设施，获得新的学生。</p></div>')+'</div><p class="next-contact-blocked" data-next-contact-blocked'+(!blocked?' hidden':'')+'>'+e(blocked)+'</p><details class="next-contact-themes"><summary>主题与外观</summary><div data-next-contact-themes>'+renderContactThemes(ctx)+'</div></details></div>'):'';
  const badge=session.kind==='replay'?'剧情重播':session.kind==='formal'?'正式演出':session.kind==='unavailable'?'演出暂不可用':ownerFacts?'对话空间':'选择学生';
  const center=wants('center')&&includeChat?'<div class="next-area-chat-title next-contact-thread-title">'+mail+'<strong>'+e(ownerFacts?.name??'私人会话')+'</strong><small data-next-story-session="'+session.kind+'">'+badge+'</small></div><div class="next-contact-thread" data-next-contact-thread="'+e(ownerFacts?owner??'':'')+'">'+(owner&&ownerFacts?renderConversationBody(ctx,owner,session.entries,session.chatTexts,session.sendState,session.sendGate,session.storyGate,session.openingBanner,session.readOnly||(!ownedOwner&&!session.runId),session.replayId,sceneContact):'<div class="next-contact-empty next-contact-thread-empty">'+mail+'<strong>'+ (session.kind==='unavailable'?'演出暂不可用':'这里是你的私人会话')+'</strong><p>从左侧选择一名学生，查看交流内容。</p></div>')+'</div>':'';
  const body=wants('right')?renderNextContactSummary(ctx,selected,selectedFacts,blocked,model.sources):'';
  return {model,areaId:ctx.view.currentAreaId??'',title:'通讯录',mode:'contacts' as const,left,center,right:wants('right')?renderOverlayViewport('next-area-right-scroll','aria-label="学生资料" data-ui-scroll-key="next-contacts-right" data-next-motion-clip="contacts-right-list"',body):''};
}
