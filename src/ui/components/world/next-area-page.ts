import { resolveStoryPresentationSession } from '../../workspace/story-presentation-session';
import { renderNextContactRegions } from '../character/next-contacts-page';
import type { UIContext } from '../../runtime/context';
import type { PanelState } from '../../workspace/panel-state';
import type { WorkspaceRoute } from '../../workspace/workspace-router';
import type { NextPagePart } from '../../workspace/game-page-contracts';
import { renderNextGameHud } from '../shared/next-game-hud';
import { renderChatContent } from '../../columns/chat-content';
import { renderResourceStrip } from '../shared/header';
import { renderSpotServiceActions } from '../shared/production';
import { buildNextAreaModel, type NextAreaSpot } from './next-area-model';
import { renderNextAreaEnhancements } from './next-area-enhancements';
import { formatEconomyAmount } from '../tooltip/economy-format';
import { getSpotReveal,conditionMet,describeCondition } from '../tooltip/tooltip';
import { renderGrowth } from '../tooltip/spot-growth-detail';
import { unlockCondition,existenceCondition } from '../../../engine/visibility/reveal';
import { buildConditionView,renderConditionTree } from '../../presentation/condition-presentation';
import { renderEntityPresentationOptions } from '../presentation/entity-presentation';

type Model = ReturnType<typeof buildNextAreaModel>;
const paths = {
  pin:'M19 10c0 6-7 12-7 12S5 16 5 10a7 7 0 1 1 14 0M15 10a3 3 0 1 1-6 0 3 3 0 1 1 6 0',
  people:'M15 8a4 4 0 1 1-8 0 4 4 0 1 1 8 0M3 21q0-6 8-6t8 6M18 5q5 4 0 7m1 3q4 1 4 5',
  right:'M9 5l7 7-7 7',
  back:'M20 12H4l7-7M4 12l7 7',
  chat:'M3 4h18v13H11l-6 4v-4H3Zm4 5h10m-10 4h6',
  list:'M8 6h13M8 12h13M8 18h13M3 6h1M3 12h1M3 18h1',
  spot:'M3 9 12 4l9 5v10l-9 4-9-4Zm0 0 9 4 9-4m-9 4v10M7 7l10 5',
  lock:'M5 10h14v11H5Zm3 0V7a4 4 0 0 1 8 0v3m-4 4v3',
} as const;
function icon(name:keyof typeof paths):string {
  return `<svg class="next-area-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true"><path d="${paths[name]}"/></svg>`;
}
/** Neutral geometric art for content without an actual revealed picture; no scene facts asserted. */
export function visualOwner(ctx:UIContext,kind:'area'|'spot',id:string,host:string):string {
  return id?`data-next-visual-owner-kind="${kind}" data-next-visual-owner-id="${ctx.escapeHtml(id)}" data-next-visual-owner-host="${host}"`:'';
}
export function areaArt(ctx:UIContext,id:string,part:string):string {
  const fallback ='<svg class="next-area-art next-area-art--abstract" data-next-image-placeholder viewBox="0 0 500 200" preserveAspectRatio="xMaxYMid slice" aria-hidden="true"><path fill="currentColor" opacity=".1" d="M0 200 210 0h150L160 200Z"/><path fill="currentColor" opacity=".2" d="m260 200 160-200h100L360 200Z"/><g fill="currentColor" opacity=".38"><path d="M297 200V86l65-28v142Zm78 0V36l42-18v182Zm55 0V72l70-24v152Z"/><path d="M230 200v-62l55-22v84Z" opacity=".7"/></g><g stroke="currentColor" fill="none" opacity=".42" stroke-width="2"><path d="M0 183 362 0M180 200 500 18M0 109 265 0"/><path d="M322 98v87m17-96v96m80-127 56-24M438 102l62-25m-62 49 62-25m-62 49 62-25m-62 49 62-25"/></g><path fill="currentColor" opacity=".62" d="M225 22l4 10 10 4-10 4-4 10-4-10-10-4 10-4Z"/></svg>';
  return `<span class="next-area-image-slot next-area-image-slot--area" ${id?`data-next-image-part="${part}" data-next-image-entity="area:${ctx.escapeHtml(id)}" data-next-image-fallback="geometry"`:''} aria-hidden="true">${fallback}</span>`;
}
const disabled=(condition:boolean)=>condition?' disabled':'';
const selected=(condition:boolean)=>condition?' aria-current="true"':'';
function button(label:string,svg:keyof typeof paths,attrs:string,blocked=false):string {
  return `<button type="button" class="next-area-small" ${attrs}${disabled(blocked)}><span>${icon(svg)}${label}</span></button>`;
}
function mapButton(ctx:UIContext,model:Model):string {
  if (model.map) return button('校园地图','pin',`data-area-map-open="${ctx.escapeHtml(model.map.areaId)}" data-next-wave-navigation`,model.map.blocked);
  if (model.collectedMapIndex!==undefined&&model.collectedMapIndex>=0)
    return button('地图册','pin',`data-area-map-open-collected="${model.collectedMapIndex}" data-next-wave-navigation`,!!model.collectedMapBlocked);
  return '';
}

function renderLeft(ctx:UIContext,model:Model,mode:'chat'|'area'):string {
  const e=ctx.escapeHtml,a=model.area;
  const heroTitle=a?.name??'当前区域';
  const intro=a?.initName??'区域';
  const heroButton=a
    ? `<button type="button" class="next-area-hero-open" data-area-workspace-open="${e(a.id)}" aria-label="打开区域概览：${e(heroTitle)}"${disabled(!model.overviewAllowed||mode==='area')}><span><small>${e(intro)}</small><strong>${e(heroTitle)} ${icon('right')}</strong></span></button>`
    : `<div class="next-area-hero-open"><span><small>${e(intro)}</small><strong>${e(heroTitle)}</strong></span></div>`;
  const destinations=model.destinations.map(row=>{
    const info=row.current?'当前':row.locked?(row.reason??'暂不可前往'):(row.method==='mapDirect'?'导览直达':row.method==='transit'?'交通':row.method==='visited'?'已探索通路':'相邻通路');
    return `<button type="button" class="next-area-place${row.current?' is-current':''}" data-ui-key="area:${e(row.id)}" data-ui-area-nav="reachable:${e(row.id)}" data-ui-area-nav-kind="reachable" data-area="${e(row.id)}"${selected(row.current)} aria-disabled="${row.current||row.locked}"${row.locked?' data-locked':''}>${icon(row.locked?'lock':'pin')}<strong>${e(row.name)}</strong><small>${e(info)}</small>${row.current?'':icon('right')}</button>`;
  }).join('');
  const quickStories=mode==='chat'&&model.stories.length
    ? `<div class="next-area-quick-stories"><h3>区域故事</h3>${model.stories.slice(0,5).map(story=>`<button type="button" class="next-area-place" data-area-story-quick-enter="${e(story.id)}"${disabled(story.blocked)}>${icon('chat')}<strong>${e(story.title)}</strong>${icon('right')}</button>`).join('')}</div>` : '';
  return `<div class="next-area-left-scroll" data-next-area-left-scroll data-next-motion-clip="area-left-list" data-ui-scroll-key="next-area-left">
    <div class="next-area-hero" ${visualOwner(ctx,'area',a?.utilityKnown?a.id:'','left.panel')}>${areaArt(ctx,a?.utilityKnown?a.id:'','area-cover')}${heroButton}
      <div class="next-area-corner">${button('通讯录','people','data-workspace-navigation="contacts"')}</div>
    </div>
    <div class="next-area-places"><h3>当前区域</h3>${destinations||'<p class="next-area-empty">暂无可达地点</p>'}
      ${mode==='chat'&&mapButton(ctx,model)?`<div class="next-area-left-map">${mapButton(ctx,model)}</div>`:''}
      ${quickStories}
    </div>
  </div>`;
}
/** General device silhouette for a revealed facility without authored art; no ID-specific fiction. */
const deviceArt='<svg class="next-area-device-art" viewBox="0 0 80 64" aria-hidden="true" focusable="false"><ellipse cx="40" cy="55" rx="34" ry="6" fill="currentColor" opacity=".13"/><g stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"><path d="M8 26 49 12 72 24 32 39Z" fill="currentColor" opacity=".17"/><path d="M8 26V45L32 58V39L72 24V43L32 58Z" fill="currentColor" opacity=".34"/><path d="M19 28 40 32 62 24 42 20Z" fill="none"/><path d="M14 35 26 41v8l-12-7Z" fill="currentColor" opacity=".65"/><path d="M40 42 62 34m-22 13 22-8m-22 13 22-8" fill="none"/></g></svg>';

export function facilityPurchaseFacts(ctx:UIContext,spot:NextAreaSpot):{text:string;detail?:string;enabled:boolean}|undefined {
  const purchase=spot.purchase;
  if(!purchase)return;
  const action=purchase.action==='upgrade'?'升级':'获取';
  const available=purchase.options.filter(option=>option.status==='available');
  const quote=available.length===1?available[0]:purchase.options.length===1?purchase.options[0]:undefined;
  const price=quote && quote.status!=='invalid'
    ? quote.costs.length?quote.costs.map(cost=>formatEconomyAmount(cost.required)+' '+ctx.nameOf(cost.type,cost.id)).join(' · '):'免费'
    : purchase.options.length>1?'选择支付方式':'查看支付方式';
  const shortages=quote?.costs.filter(cost=>cost.missing>0)
    .map(cost=>formatEconomyAmount(cost.missing)+' '+ctx.nameOf(cost.type,cost.id));
  const detail=!purchase.enabled ? shortages?.length && purchase.blockedReason==='支付材料不足'
    ? '还差 '+shortages.join(' · ') : purchase.blockedReason : undefined;
  return {text:action+' · '+price,detail,enabled:purchase.enabled};
}
function renderPurchase(ctx:UIContext,spot:NextAreaSpot):string {
  const facts=facilityPurchaseFacts(ctx,spot),e=ctx.escapeHtml;
  if(!facts)return '';
  return `<div class="next-area-facility-purchase"><button type="button" class="next-area-small next-area-facility-price" data-upgrade="${e(spot.id)}" aria-label="${e(facts.text)}"${disabled(!facts.enabled)}><span>${e(facts.text)}</span></button><small class="next-area-facility-shortage"${facts.detail?'':' hidden'}>${e(facts.detail??'')}</small></div>`;
}
export function facilityOutput(ctx:UIContext,spot:NextAreaSpot):string {
  return spot.outputs?.length?'产出 '+spot.outputs.map(row=>formatEconomyAmount(row.amount)+' '+ctx.nameOf('resource',row.resource)+'/t').join(' · '):'';
}
/** A service structure can change on unlock/conditions, independently of price. */
export function facilityServiceStamp(ctx:UIContext,spot:NextAreaSpot):string {
  const definition=ctx.game.world.spots.get(spot.id);
  if(!definition||!spot.utilityKnown)return '';
  const sys=ctx.game.spotFunctionalitySystem;
  return JSON.stringify([sys.functionalitiesOf(definition,ctx.game.state).map(fn=>[fn.id,fn.kind]),sys.definitionsOf(definition,ctx.game.state).filter(fn=>fn.kind==='clickYield').map(fn=>fn.id)]);
}
export function facilityFactShape(ctx:UIContext,spot:NextAreaSpot):string {
  return JSON.stringify([spot.utilityKnown,spot.level!==undefined,!!spot.purchase,!!facilityOutput(ctx,spot),facilityServiceStamp(ctx,spot)]);
}
export function renderFacilityRow(ctx:UIContext,model:Model,state:Pick<PanelState,'nextAreaSpotId'>,spot:NextAreaSpot,detailsOnly=false):string {
  const e=ctx.escapeHtml, definition=ctx.game.world.spots.get(spot.id);
  const controls=!detailsOnly&&definition&&spot.utilityKnown?renderSpotServiceActions(ctx,definition,true):undefined;
  const links=[controls?.basic.trim(), controls?.operation, controls?.map].filter(Boolean).join('');
  const price=detailsOnly?'':renderPurchase(ctx,spot);
  const output=facilityOutput(ctx,spot);
  const badge=links&&!spot.purchase&&!output?'<b class="next-area-facility-badge">公共服务</b>':'';
  return `<article class="next-area-facility${spot.id===state.nextAreaSpotId?' is-selected':''}" data-ui-key="spot:${e(spot.id)}" data-next-motion-piece="ledger-spot:${e(spot.id)}" data-next-facility-shape="${e(facilityFactShape(ctx,spot))}" ${visualOwner(ctx,'spot',spot.utilityKnown?spot.id:'','card')}>
    <button type="button" class="next-area-facility-head" ${detailsOnly?'data-next-map-spot':'data-next-spot-focus'}="${e(spot.id)}"${detailsOnly?" data-next-wave-navigation":""} aria-pressed="${spot.id===state.nextAreaSpotId}"${disabled(!model.overviewAllowed)}>
      <span class="next-area-facility-symbol next-area-image-slot" ${spot.utilityKnown?`data-next-image-part="spot:${e(spot.id)}" data-next-image-entity="spot:${e(spot.id)}" data-next-image-fallback="device"`:''}><span data-next-image-placeholder>${spot.utilityKnown?deviceArt:icon('lock')}</span></span>
      <span class="next-area-facility-facts"><span class="next-area-facility-title"><strong data-next-spot-name>${e(spot.name)}</strong>${spot.level===undefined?'':`<b data-next-spot-level>Lv.${spot.level}</b>`}</span><small class="next-area-facility-output"${output?'':' hidden'}>${e(output)}</small><small data-next-spot-status>${e(spot.status)}</small></span>
      ${icon('right')}
    </button>
    ${links||price||badge?`<div class="next-area-facility-actions">${links?`<fieldset class="next-area-facility-links"${disabled(!model.overviewAllowed)} aria-label="设施服务">${links}</fieldset>`:''}${price}${badge}</div>`:''}
  </article>`;
}
function renderRight(ctx:UIContext,model:Model,state:Pick<PanelState,'rightTab'|'nextAreaSpotId'|'nextAreaEnhancementId'|'nextAreaEnhancementFeedback'>):string {
  const enh=state.rightTab==='enh';
  return `<header class="next-area-facility-tabs" role="tablist" aria-label="区域服务"><button type="button" role="tab" data-next-area-right-tab="spot" aria-selected="${!enh}">生产设施</button><button type="button" role="tab" data-next-area-right-tab="enh" aria-selected="${enh}">强化</button></header>
    <div class="next-area-right-scroll" data-next-area-right-scroll data-next-motion-clip="area-right-list" data-ui-scroll-key="${enh?'next-area-right-enh':'next-area-right'}">
      ${renderResourceStrip(ctx)}
      ${enh?renderNextAreaEnhancements(ctx,state,model.sources):`<div class="next-area-facilities">${model.spots.map(spot=>renderFacilityRow(ctx,model,state,spot)).join('')||'<p class="next-area-empty">当前没有已揭示的设施</p>'}</div>`}
    </div>`;
}
function spotIllustration(ctx:UIContext,spot:NextAreaSpot,part:'spot-gallery'|'spot-detail'):string{
  const e=ctx.escapeHtml;
  return `<span class="next-area-spot-art next-area-image-slot" data-next-image-part="${part}:${e(spot.id)}" data-next-image-entity="spot:${e(spot.id)}" data-next-image-fallback="${spot.utilityKnown?'device':'locked'}" aria-hidden="true"><span data-next-image-placeholder>${spot.utilityKnown?deviceArt:icon('lock')}</span></span>`;
}
function renderSpotGallery(ctx:UIContext,model:Model):string{
  const e=ctx.escapeHtml;
  return `<h3>这里的设施</h3><div class="next-area-spot-gallery">${model.spots.map(spot=>{
    const output=facilityOutput(ctx,spot);
    return `<article class="next-area-gallery-card" data-ui-key="gallery:${e(spot.id)}" data-next-motion-piece="gallery-spot:${e(spot.id)}" ${visualOwner(ctx,'spot',spot.utilityKnown?spot.id:'','card')}>
      <button type="button" class="next-area-gallery-open" data-next-spot-focus="${e(spot.id)}"${disabled(!model.overviewAllowed)}>
        ${spotIllustration(ctx,spot,'spot-gallery')}
        <span class="next-area-gallery-copy"><span class="next-area-gallery-title"><strong data-next-spot-name>${e(spot.name)}</strong>${spot.level===undefined?'':`<b data-next-spot-level>Lv.${spot.level}</b>`}</span>
        <small class="next-area-gallery-desc">${e(spot.description||(spot.utilityKnown?'区域服务':'效用尚未揭示'))}</small>
        <span class="next-area-gallery-bottom"><span data-next-gallery-output>${e(output||spot.status)}</span><span class="next-area-gallery-arrow">详情 ${icon('right')}</span></span></span>
      </button>
    </article>`;
  }).join('')||'<p class="next-area-empty">这里目前没有已揭示的设施。</p>'}</div>`;
}
function renderSpotInspector(ctx:UIContext,model:Model,spot:NextAreaSpot):string{
  const e=ctx.escapeHtml,def=ctx.game.world.spots.get(spot.id);
  if(!def)return '<p class="next-area-empty">该设施已不存在。</p>';
  const reveal=getSpotReveal(ctx,def);
  const preview=spot.utilityKnown?ctx.game.spot.getGrowthPreview(spot.id):null;
  const max=spot.utilityKnown?ctx.game.spot.getEffectiveMaxLevel(spot.id):undefined;
  const services=spot.utilityKnown?renderSpotServiceActions(ctx,def,true):undefined;
  const links=[services?.basic.trim(),services?.operation,services?.map].filter(Boolean).join('');
  const condition=reveal.conditionKnown?renderConditionTree(buildConditionView(unlockCondition(def.revealTriggers)??existenceCondition(def.revealTriggers),{
    nameOf:ctx.nameOf,formatNumber:ctx.formatNumber,style:'ui',evaluate:c=>conditionMet(c,ctx.game)
  }),e,true):'';
  const functionality=spot.utilityKnown?ctx.game.spotFunctionalitySystem.functionalitiesOf(def,ctx.game.state):[];
  const rules=new Map<string,number>();
  for(const fn of functionality.filter(fn=>fn.kind==='linearYield')){
    const line='每级基础产出 '+formatEconomyAmount(fn.amountPerLevel??0)+' '+ctx.nameOf('resource',fn.resource??'')
      +(fn.condition?' · '+describeCondition(fn.condition,ctx.nameOf):'');
    rules.set(line,(rules.get(line)??0)+1);
  }
  const passiveRules=[...rules].map(([line,count])=>`<li>${e(line)}${count>1?' · '+count+' 条规则':''}</li>`).join('');
  const tags=spot.utilityKnown?ctx.world.effectiveSpotTags(spot.id,ctx.game.state.spotTagOverrides):[];
  const output=facilityOutput(ctx,spot);
  return `<div class="next-area-spot-detail next-area-inspector" data-next-detail-id="${e(spot.id)}" data-next-detail-shape="${e(facilityFactShape(ctx,spot))}" ${visualOwner(ctx,'spot',spot.utilityKnown?spot.id:'','card')}>
    <header class="next-area-inspector-head">
      ${spotIllustration(ctx,spot,'spot-detail')}<div><small>区域设施 · ${e(spot.status)}</small><h2>${e(spot.name)} ${spot.level===undefined?'':`<b>Lv.${spot.level}</b>`}</h2>
      ${spot.description?`<p>${e(spot.description)}</p>`:''}<strong class="next-area-inspector-output">${e(output||(spot.utilityKnown?'无持续产出':'效用尚未揭示'))}</strong></div>
    </header>
    <div class="next-area-inspector-actions">${renderPurchase(ctx,spot)}${links?`<fieldset class="next-area-facility-links"${disabled(!model.overviewAllowed)}>${links}</fieldset>`:''}</div>
    ${max!==undefined?`<div class="next-area-inspector-line"><span>有效等级上限</span><strong>Lv.${max}</strong></div>`:''}
    ${condition?`<section class="next-area-inspector-section"><h3>获取条件</h3>${condition}</section>`:''}
    ${spot.utilityKnown?`<section class="next-area-inspector-section"><h3>实际持续产出</h3>
      ${spot.outputs?.length?spot.outputs.map(row=>`<div class="next-area-inspector-line"><span>${e(ctx.nameOf('resource',row.resource))}</span><strong>${e(formatEconomyAmount(row.amount))} / Tick</strong></div>`).join(''):'<p>该设施没有持续产出，可查看其提供的服务。</p>'}
      ${passiveRules?`<h4>已知生产规则</h4><ul>${passiveRules}</ul>`:''}</section>`:''}
    ${preview?`<section class="next-area-inspector-section next-area-growth"><h3>成长与费用</h3>${renderGrowth(ctx,preview)}</section>`:''}
    ${tags.length?`<section class="next-area-inspector-section"><h3>设施标签</h3>${tags.map(tag=>`<div class="next-area-inspector-line"><span>${e(ctx.world.tagNameForSpotTag?.(spot.id,tag)??ctx.world.tagName(tag))}</span><small>${e(ctx.world.tagDescriptionForSpotTag?.(spot.id,tag)??ctx.world.tagDescription(tag)??'')}</small></div>`).join('')}</section>`:''}
    ${spot.utilityKnown?renderEntityPresentationOptions(ctx,'spot',spot.id):''}
  </div>`;
}
function renderMiddle(ctx:UIContext,model:Model,state:Pick<PanelState,'storyReplay'|'studentChats'|'chatEntries'|'studentChatTexts'|'chatTexts'|'storyGate'|'sendGate'|'openingBanner'|'workspace'|'conversationVariantId'|'nextAreaSpotId'>,mode:'chat'|'area'):string {
  const e=ctx.escapeHtml,a=model.area,title=a?.name??'当前区域';
  if(mode==='chat'){
    const session=resolveStoryPresentationSession(ctx.game,state,null);
    const isolated=session.kind!=='ordinary';
    const badge=session.kind==='replay'?'剧情重播':session.kind==='formal'?'正式演出':session.kind==='unavailable'?'演出暂不可用':'区域会话';
    return `<div class="next-area-chat-title">${icon('chat')}<strong data-next-area-chat-title>${e(title)}</strong><small data-next-story-session="${session.kind}">${badge}</small>${isolated?'':button('会话记录','list','data-next-legacy-tool="log"')}</div>
      ${session.kind==='unavailable'?'<p class="next-area-empty">当前演出通道已失效，请返回或等待演出恢复。</p>':''}
      ${renderChatContent(ctx,session.entries,session.chatTexts,session.sendState,session.sendGate,session.storyGate,session.openingBanner,session.readOnly,session.replayId)}`;
  }
  const spot=model.spots.find(row=>row.id===state.nextAreaSpotId);
  const services=renderSpotGallery(ctx,model);
  const stories=model.stories.length?`<h3>待接取故事</h3><div class="next-area-stories">${model.stories.map(story=>`<div class="next-area-story"><strong>${e(story.title)}</strong>${button('接取','chat',`data-area-story-accept="${e(story.id)}"`,story.blocked)}</div>`).join('')}</div>`:'<p class="next-area-empty">这个区域目前没有待接取的故事。</p>';
  return `<div class="next-area-detail-scroll" data-next-area-detail-scroll data-next-motion-clip="area-detail" data-ui-scroll-key="next-area-detail">
    <div class="next-area-mast" ${visualOwner(ctx,'area',a?.utilityKnown?a.id:'','centerPanel.area.main')}>${areaArt(ctx,a?.utilityKnown?a.id:'','area-panorama')}
      <div class="next-area-mast-tools">${spot?button('返回区域','back','data-next-spot-back'):button('回聊天','back','data-area-workspace-leave')}${mapButton(ctx,model)}</div>
      <div class="next-area-mast-caption"><small>${e(a?.initName??'区域')}　/　区域手册</small><h2>${e(title)}</h2>${a?.description?`<p>${e(a.description)}</p>`:''}</div>
    </div>
    <div class="next-area-detail-body">${spot
      ? renderSpotInspector(ctx,model,spot)
      : services+stories}</div>
  </div>`;
}

export interface NextAreaRegions {
  model:Model;areaId:string;title:string;mode:'chat'|'area'|'contacts';left:string;center:string;right:string;
}
/** Fragments for the host's selective update; chat fragment is never a second conversation implementation. */
export function renderNextAreaRegions(ctx:UIContext,state:PanelState,route:WorkspaceRoute,includeChat=true,parts?:readonly NextPagePart[]):NextAreaRegions {
  if(route.kind==='contacts')return renderNextContactRegions(ctx,state,includeChat,parts);
  return renderNextAreaRegionsFromModel(ctx,state,route,buildNextAreaModel(ctx,state,{parts:state.storyReplay?[]:parts}),includeChat,parts);
}
export function renderNextAreaRegionsFromModel(ctx:UIContext,state:PanelState,route:WorkspaceRoute,model:Model,includeChat=true,parts?:readonly NextPagePart[]):NextAreaRegions {
  const title=model.area?.name??'当前区域';
  const mode=route.kind==='area'?'area':'chat';
  const wants=(part:NextPagePart)=>!parts||parts.includes(part);
  const isolated=!!state.storyReplay&&mode==='chat';
  const left=isolated
    ? `<div class="next-area-left-scroll" data-ui-scroll-key="next-area-left"><div class="next-area-hero" ${visualOwner(ctx,'area',model.area?.utilityKnown?model.area.id:'','left.panel')}>${areaArt(ctx,model.area?.utilityKnown?model.area.id:'','area-cover')}<div class="next-area-hero-open"><span><small>演出地点</small><strong>${ctx.escapeHtml(title)}</strong></span></div></div><div class="next-area-places"><p class="next-area-empty">演出完成后继续探索区域。</p></div></div>`
    :wants('left')?renderLeft(ctx,model,mode):'';
  const right=isolated
    ? '<header class="next-area-facility-tabs"><strong>演出进行中</strong></header><div class="next-area-right-scroll"><p class="next-area-empty">当前仅显示演出内容。实际游戏地点与设施操作由原游戏流程管理。</p></div>'
    :wants('right')?renderRight(ctx,model,state):'';
  return {model,areaId:model.area?.id??'',title,mode,left:wants('left')?left:'',center:wants('center')&&(mode!=='chat'||includeChat)?renderMiddle(ctx,model,state,mode):'',right:wants('right')?right:''};
}
export function renderNextAreaPage(ctx:UIContext,state:PanelState,route:WorkspaceRoute):string {
  const parts=renderNextAreaRegions(ctx,state,route);
  return `<main class="next-area-page" data-next-area-page data-next-area-id="${ctx.escapeHtml(parts.areaId)}" data-next-area-mode="${parts.mode}">
    ${renderNextGameHud(parts.title,{worldLines:true})}
    <div class="next-area-layout">
      <aside class="next-area-column next-area-left" data-next-area-left data-next-motion-clip="left">${parts.left}</aside>
      <section class="next-area-column next-area-center" data-next-area-center data-next-motion-clip="center" data-flow-scroll-instance="game/activity">${parts.center}</section>
      <aside class="next-area-column next-area-right" data-next-area-right data-next-motion-clip="right">${parts.right}</aside>
    </div>
  </main>`;
}
