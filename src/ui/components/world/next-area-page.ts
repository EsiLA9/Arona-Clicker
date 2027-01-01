import { areaPlayView } from '../../workspace/play-view';
import {renderOverlayScrollbar,renderOverlayViewport} from '../../interaction/overlay-scrollbar';
import {areaFallback,renderFallbackArt,renderFallbackIconSlot} from './entity-fallback-art';
import { resolveStoryPresentationSession } from '../../workspace/story-presentation-session';
import { renderNextContactRegions } from '../character/next-contacts-page';
import type { UIContext } from '../../runtime/context';
import type { PanelState } from '../../workspace/panel-state';
import { areaSpotReturnsToFlow,type WorkspaceRoute } from '../../workspace/workspace-router';
import type { NextPagePart } from '../../workspace/game-page-contracts';
import { renderNextGameHud } from '../shared/next-game-hud';
import { renderChatContent } from '../../columns/chat-content';
import { renderResourceStrip } from '../shared/header';
import { renderSpotServiceActions } from '../shared/production';
import { buildNextAreaModel, type NextAreaSpot } from './next-area-model';
import { renderNextAreaEnhancements,renderNextEnhancementPurchase,renderNextEnhancementInspector } from './next-area-enhancements';
import { formatEconomyAmount } from '../tooltip/economy-format';
import { getSpotReveal,conditionMet } from '../tooltip/tooltip';
import { renderAreaDetailHeader,detailMetric } from './next-area-detail';
import { unlockCondition,existenceCondition } from '../../../engine/visibility/reveal';
import { buildConditionView,renderConditionTree } from '../../presentation/condition-presentation';
import { renderEntityPresentationOptions } from '../presentation/entity-presentation';
import { entityKeyOf,renderEntityThemeOptions } from '../presentation/entity-theme-options';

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
  const fallback=areaFallback(id?ctx.game.world.areas.get(id):undefined);
  return `<span class="next-area-image-slot next-area-image-slot--area" data-next-typed-fallback ${id?`data-next-image-part="${part}" data-next-image-entity="area:${ctx.escapeHtml(id)}" data-next-image-fallback="${fallback}"`:''} aria-hidden="true">${renderFallbackArt(fallback,'banner',id?undefined:ctx.game.pics)}</span>`;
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

export function renderAreaLeft(ctx:UIContext,model:Model,mode:'chat'|'area'|'map',extra=''):string {
  const e=ctx.escapeHtml,a=model.area;
  const heroTitle=a?.name??'当前区域';
  const intro=a?.initName??'区域';
  const heroButton=a
    ? `<button type="button" class="next-area-hero-open" data-area-workspace-open="${e(a.id)}" aria-label="打开区域概览：${e(heroTitle)}"${disabled(!model.overviewAllowed||mode!=='chat')}><span><small>${e(intro)}</small><strong>${e(heroTitle)} ${icon('right')}</strong></span></button>`
    : `<div class="next-area-hero-open"><span><small>${e(intro)}</small><strong>${e(heroTitle)}</strong></span></div>`;
  const destinations=model.destinations.map(row=>{
    const info=row.current?'当前':row.locked?(row.reason??'暂不可前往'):(row.method==='mapDirect'?'导览直达':row.method==='transit'?'交通':row.method==='visited'?'已探索通路':'相邻通路');
    return `<button type="button" class="next-area-place${row.current?' is-current':''}" data-ui-key="area:${e(row.id)}" data-ui-area-nav="reachable:${e(row.id)}" data-ui-area-nav-kind="reachable" data-area="${e(row.id)}"${mode==='map'?' data-next-wave-navigation':''}${selected(row.current)} aria-disabled="${row.current||row.locked}"${row.locked?' data-locked':''} data-next-area-nav-art="${row.fallbackArt??''}">${renderFallbackIconSlot(row.fallbackArt??'area:generic','next-area-icon next-area-entity-icon',row.fallbackArt?{part:'area-icon:'+e(row.id),entity:'area:'+e(row.id)}:undefined,ctx.game.pics)}${row.locked?`<span class="next-area-place-lock">${icon('lock')}</span>`:''}<strong>${e(row.name)}</strong><small>${e(info)}</small>${row.current?'':icon('right')}</button>`;
  }).join('');
  const areaStories=model.stories.filter(story=>!story.spotId);
  const quickStories=mode==='chat'&&areaStories.length
    ? `<div class="next-area-quick-stories"><h3>区域故事</h3>${areaStories.slice(0,5).map(story=>`<button type="button" class="next-area-place" data-area-story-quick-enter="${e(story.id)}"${disabled(story.blocked)}>${icon('chat')}<strong>${e(story.title)}</strong>${icon('right')}</button>`).join('')}</div>` : '';
  return renderOverlayScrollbar(`<div class="next-area-left-scroll overlay-scrollbar__viewport overlay-scrollbar__fill" data-next-area-left-scroll data-next-motion-clip="area-left-list" data-ui-scroll-key="next-area-left">
    <div class="next-area-hero" ${mode==='map'?`data-next-map-current="${e(a?.id??'')}"`:''} ${visualOwner(ctx,'area',a?.utilityKnown?a.id:'','left.panel')}>${areaArt(ctx,a?.utilityKnown?a.id:'','area-cover')}${heroButton}
      <div class="next-area-corner">${button('通讯录','people','data-workspace-navigation="contacts"')}</div>
    </div>
    <div class="next-area-places"><h3>当前区域</h3>${destinations||'<p class="next-area-empty">暂无可达地点</p>'}
      ${mode==='chat'&&mapButton(ctx,model)?`<div class="next-area-left-map">${mapButton(ctx,model)}</div>`:''}
      ${quickStories}
    </div>
    ${extra}
  </div>`);
}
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
  return JSON.stringify(sys.actionsOf(definition,ctx.game.state,true).filter(({definition:f})=>['parkInit','retireInitRun','gacha','shop','mapEntry','clickYield'].includes(f.kind)).map(({definition:f,ready})=>ready?[f.kind,f.id]:[f.kind,false]));
}
export function facilityFactShape(ctx:UIContext,spot:NextAreaSpot):string {
  return JSON.stringify([spot.utilityKnown,spot.fallbackArt,spot.level!==undefined,!!spot.purchase,!!facilityOutput(ctx,spot),facilityServiceStamp(ctx,spot)]);
}
export function renderFacilityRow(ctx:UIContext,model:Model,state:Pick<PanelState,'nextAreaSpotId'>,spot:NextAreaSpot,detailsOnly=false):string {
  const e=ctx.escapeHtml, definition=ctx.game.world.spots.get(spot.id);
  const controls=!detailsOnly&&definition&&spot.utilityKnown?renderSpotServiceActions(ctx,definition,true):undefined;
  const links=[controls?.basic.trim(), controls?.map].filter(Boolean).join('');
  const showGrowth = !detailsOnly && spot.utilityKnown;
  const price=detailsOnly?'':renderPurchase(ctx,spot);
  const output=facilityOutput(ctx,spot);
  const badge=links&&!spot.purchase&&!output?'<b class="next-area-facility-badge">公共服务</b>':'';
  return `<article class="next-area-facility${showGrowth?' hover-wrap':''}${spot.id===state.nextAreaSpotId?' is-selected':''}" ${showGrowth?`data-tooltip="spot:${e(spot.id)}"`:''} data-ui-key="spot:${e(spot.id)}" data-next-motion-piece="ledger-spot:${e(spot.id)}" ${detailsOnly?'':'data-next-card-select data-next-motion-retain'} data-next-facility-shape="${e(facilityFactShape(ctx,spot))}" ${visualOwner(ctx,'spot',spot.utilityKnown?spot.id:'','card')}>
    <button type="button" class="next-area-facility-head" ${detailsOnly?'data-next-map-spot':'data-next-spot-focus'}="${e(spot.id)}"${detailsOnly?" data-next-wave-navigation":""} aria-pressed="${spot.id===state.nextAreaSpotId}"${disabled(!model.overviewAllowed)}>
      ${spot.utilityKnown?renderFallbackIconSlot(spot.fallbackArt??'spot:generic','next-area-facility-symbol next-area-entity-icon',{part:'spot:'+e(spot.id),entity:'spot:'+e(spot.id)},ctx.game.pics):`<span class="next-area-facility-symbol">${icon('lock')}</span>`}
      <span class="next-area-facility-facts"><span class="next-area-facility-title"><strong data-next-spot-name>${e(spot.name)}</strong>${spot.level===undefined?'':`<b data-next-spot-level>Lv.${spot.level}</b>`}</span><small class="next-area-facility-output"${output?'':' hidden'}>${e(output)}</small><small data-next-spot-status>${e(spot.status)}</small></span>
      ${icon('right')}
    </button>
    ${links||price||badge?`<div class="next-area-facility-actions">${links?`<fieldset class="next-area-facility-links"${disabled(!model.overviewAllowed)} aria-label="设施服务">${links}</fieldset>`:''}${price}${badge}</div>`:''}
  </article>`;
}
function renderRight(ctx:UIContext,model:Model,state:Pick<PanelState,'rightTab'|'nextAreaSpotId'|'nextAreaEnhancementId'|'nextAreaEnhancementFeedback'>):string {
  const enh=state.rightTab==='enh';
  return `<header class="next-area-facility-tabs" role="tablist" aria-label="区域服务"><button type="button" role="tab" data-next-area-right-tab="spot" aria-selected="${!enh}">生产设施</button><button type="button" role="tab" data-next-area-right-tab="enh" aria-selected="${enh}">强化</button></header>
    ${renderOverlayScrollbar(`<div class="next-area-right-scroll overlay-scrollbar__viewport overlay-scrollbar__fill" data-next-area-right-scroll data-next-motion-clip="area-right-list" data-ui-scroll-key="${enh?'next-area-right-enh':'next-area-right'}">
      ${renderResourceStrip(ctx)}
      ${enh?renderNextAreaEnhancements(ctx,state,model.sources,model.overviewAllowed):`<div class="next-area-facilities">${model.spots.map(spot=>renderFacilityRow(ctx,model,state,spot)).join('')||'<p class="next-area-empty">当前没有已揭示的设施</p>'}</div>`}
    </div>`)}`;
}
function spotIllustration(ctx:UIContext,spot:NextAreaSpot,part:'spot-gallery'|'spot-detail'):string{
  const e=ctx.escapeHtml;
  return spot.utilityKnown?renderFallbackIconSlot(spot.fallbackArt??'spot:generic','next-area-spot-art',{part:part+':'+e(spot.id),entity:'spot:'+e(spot.id)},ctx.game.pics):`<span class="next-area-spot-art" aria-hidden="true">${icon('lock')}</span>`;
}
// The entry identifies the story. Only its current delivery can authorize acceptance.
export function renderAreaStoryEntry(ctx:UIContext,story:Model['stories'][number]):string{
  const e=ctx.escapeHtml;
  return `<button type="button" class="next-area-story" data-area-story-entry="${e(story.entryId)}" data-area-story-accept="${e(story.id)}"${story.spotId?` data-area-story-spot="${e(story.spotId)}"`:''}${disabled(story.blocked)}>
    ${icon('chat')}<span><small>${story.spotId?'设施故事':'区域故事'}</small><strong>${e(story.title)}</strong></span>${icon('right')}
  </button>`;
}
export function renderSpotPurchaseActions(ctx:UIContext,spot:NextAreaSpot):string{
  const purchase=renderPurchase(ctx,spot);
  const enhancements=(spot.enhancements??[]).map(request=>renderNextEnhancementPurchase(ctx,request,true)).join('');
  return `<div class="next-area-facility-actions next-area-gallery-actions" data-next-spot-purchase-actions${purchase||enhancements?'':' hidden'}>${purchase}${enhancements}</div>`;
}
function renderSpotGallery(ctx:UIContext,model:Model):string{
  const e=ctx.escapeHtml;
  return `<h3>这里可以做什么</h3><div class="next-area-spot-gallery">${model.spots.map(spot=>{
    const output=facilityOutput(ctx,spot);
    const def=ctx.game.world.spots.get(spot.id);
    const actions=def&&spot.utilityKnown?renderSpotServiceActions(ctx,def,true):undefined;
    const links=[actions?.basic.trim(),actions?.map].filter(Boolean).join('');
    const stories=model.stories.filter(story=>story.spotId===spot.id).map(story=>renderAreaStoryEntry(ctx,story)).join('');
    return `<article class="next-area-gallery-card${actions?.map?' is-major':''}" data-gallery-services="${e(facilityServiceStamp(ctx,spot))}" data-ui-key="gallery:${e(spot.id)}" data-next-motion-piece="gallery-spot:${e(spot.id)}" data-next-card-select ${visualOwner(ctx,'spot',spot.utilityKnown?spot.id:'','card')}>
      <button type="button" class="next-area-gallery-open" data-next-spot-focus="${e(spot.id)}"${disabled(!model.overviewAllowed)}>
        ${spotIllustration(ctx,spot,'spot-gallery')}
        <span class="next-area-gallery-copy"><span class="next-area-gallery-title"><strong data-next-spot-name>${e(spot.name)}</strong>${spot.level===undefined?'':`<b data-next-spot-level>Lv.${spot.level}</b>`}</span>
        <small class="next-area-gallery-desc">${e(spot.description||(spot.utilityKnown?'区域服务':'效用尚未揭示'))}</small>
        <span class="next-area-gallery-bottom"><span data-next-gallery-output>${e(output||spot.status)}</span><span class="next-area-gallery-arrow">详情 ${icon('right')}</span></span></span>
      </button>
      ${renderSpotPurchaseActions(ctx,spot)}
      ${links?`<fieldset class="next-area-facility-links" aria-label="${e(spot.name)}的服务"${disabled(!model.overviewAllowed)}>${links}</fieldset>`:''}
      ${stories?`<div class="next-area-spot-stories">${stories}</div>`:''}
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
  const links=[services?.basic.trim(),services?.map].filter(Boolean).join('');
  const stories=model.stories.filter(story=>story.spotId===spot.id).map(story=>renderAreaStoryEntry(ctx,story)).join('');
  const condition=reveal.conditionKnown?renderConditionTree(buildConditionView(unlockCondition(def.revealTriggers)??existenceCondition(def.revealTriggers),{
    nameOf:ctx.nameOf,formatNumber:ctx.formatNumber,style:'ui',evaluate:c=>conditionMet(c,ctx.game)
  }),e,true):'';
  const target=preview&&preview.blockedBy!=='cap'&&(preview.action==='unlock'?'获取 Lv.1':`升级至 Lv.${preview.targetLevel}`);
  const blocker=preview?.blockedBy==='cap'?'已达最高等级':preview?.blockedBy==='condition'?'升级条件未满足':preview?.blockedBy==='no-route'?'没有可用的购买途径':'';
  const level=spot.level??0;
  const progression=max!==undefined&&Number.isFinite(max)&&max>0?`<div class="next-area-detail-level"><span>设施等级</span><strong>Lv.${level} / ${max}</strong><progress max="${max}" value="${Math.min(max,level)}"></progress></div>`:'';
  const quotes=preview?.options.map(({quote,estimate})=>`<div class="next-area-detail-offer"><header><b>${e(quote.label)}</b><small>${e(estimate.kind==='ready'?'可以支付':estimate.kind==='ticks'?'约 '+formatEconomyAmount(estimate.milliseconds/1000)+' 秒后':'暂不可支付')}</small></header>
    <div class="next-area-detail-metrics">${quote.costs.map(cost=>detailMetric(ctx,ctx.nameOf(cost.type,cost.id),formatEconomyAmount(cost.required),'持有 '+formatEconomyAmount(cost.owned)+(cost.missing>0?' · 还差 '+formatEconomyAmount(cost.missing):''))).join('')||detailMetric(ctx,'所需资源',quote.affordable?'免费':'费用未确认')}</div></div>`).join('')??'';
  const next=preview?.nextYields?.filter(row=>row.delta!==0).map(row=>detailMetric(ctx,ctx.nameOf('resource',row.resourceId),formatEconomyAmount(row.current)+' → '+formatEconomyAmount(row.next),(row.delta>0?'+':'')+formatEconomyAmount(row.delta)+' / Tick')).join('');
  return `<div class="next-area-spot-detail next-area-inspector" data-next-detail-id="${e(spot.id)}" data-next-detail-shape="${e(facilityFactShape(ctx,spot))}" ${visualOwner(ctx,'spot',spot.utilityKnown?spot.id:'','card')}>
    ${renderAreaDetailHeader(ctx,{art:spotIllustration(ctx,spot,'spot-detail'),label:'区域设施',name:spot.name,status:spot.status,description:spot.description,badge:spot.level===undefined?undefined:'Lv.'+spot.level})}
    ${progression}
    ${spot.utilityKnown?`<section class="next-area-inspector-section"><h3>实际持续产出</h3>
      ${spot.outputs?.length?`<div class="next-area-detail-metrics">${spot.outputs.map(row=>detailMetric(ctx,ctx.nameOf('resource',row.resource),formatEconomyAmount(row.amount),'每 Tick')).join('')}</div>`:'<p>该设施没有持续产出。</p>'}</section>`:''}
    ${preview||spot.purchase||spot.enhancements?.length?`<section class="next-area-inspector-section next-area-detail-payment"><h3>成长与费用</h3>
      ${target?`<div class="next-area-detail-quote"><div><small>下一阶段</small><strong>${e(target)}</strong></div></div>`:''}
      ${blocker?`<p>${e(blocker)}</p>`:''}${quotes}
      ${next?`<h4>升级后的产出变化</h4><div class="next-area-detail-metrics">${next}</div>`:''}
      ${renderSpotPurchaseActions(ctx,spot)}
    </section>`:''}
    ${links?`<section class="next-area-inspector-section"><h3>设施服务</h3><fieldset class="next-area-facility-links"${disabled(!model.overviewAllowed)}>${links}</fieldset></section>`:''}
    ${condition?`<section class="next-area-inspector-section"><h3>获取条件</h3>${condition}</section>`:''}
    ${stories?`<section class="next-area-inspector-section"><h3>这里的故事</h3><div class="next-area-stories">${stories}</div></section>`:''}
    ${spot.utilityKnown?renderEntityPresentationOptions(ctx,'spot',spot.id):''}
  </div>`;
}
export function renderAreaAppearances(ctx:UIContext,a:Model['area']):string{
  if(!a?.utilityKnown)return '';
  const def=ctx.game.world.areas.get(a.id);
  if(!def)return '';
  const key=entityKeyOf('area',a.id);
  const presentation=ctx.entityPresentation?.options(ctx.game.state,`area:${a.id}`).some(option=>option.available)
    ? renderEntityPresentationOptions(ctx,'area',a.id):'';
  const options=ctx.game.colorSystem.entityThemeOptions(ctx.game.state,key,{declaredTheme:def.theme});
  if(options.some(option=>option.kind!=='default'&&option.owned)&&!options.some(option=>option.kind==='default')){
    options.unshift({kind:'default',name:'区域默认',owned:true,active:!ctx.game.state.entityThemeSlots?.[key]});
  }
  const designs=options.filter(option=>option.owned).length>1?renderEntityThemeOptions(ctx,key,options):'';
  return presentation||designs?`<section class="next-area-inspector-section next-area-appearances"><h3>区域外观</h3>${presentation}${designs?'<h4>场景配色</h4>'+designs:''}</section>`:'';
}
export function renderAreaChatTitle(ctx:UIContext,model:Model,kind:string,badge:string):string {
 const slot=areaPlayView(ctx,model.area?.id,!!model.area?.utilityKnown).slots['center.header'];
 const title=slot.kind==='areaTitle'?(slot.title??model.area?.name??'当前区域'):'';
 return `<div class="next-area-chat-title" data-play-header-kind="${slot.kind}"${slot.kind==='hidden'?' hidden':''}>${icon('chat')}<strong data-next-area-chat-title>${ctx.escapeHtml(title)}</strong><small data-next-story-session="${ctx.escapeHtml(kind)}">${ctx.escapeHtml(badge)}</small></div>`;
}

function renderMiddle(ctx:UIContext,model:Model,state:Pick<PanelState,'storyReplay'|'studentChats'|'chatEntries'|'studentChatTexts'|'chatTexts'|'storyGate'|'sendGate'|'openingBanner'|'workspace'|'workspaceNavigation'|'conversationVariantId'|'nextAreaSpotId'|'nextAreaEnhancementId'|'nextAreaEnhancementFeedback'>,mode:'chat'|'area'):string {
  const e=ctx.escapeHtml,a=model.area,title=a?.name??'当前区域';
  if(mode==='chat'){
    const session=resolveStoryPresentationSession(ctx.game,state,null);
    const badge=session.kind==='replay'?'剧情重播':session.kind==='formal'?'正式演出':session.kind==='unavailable'?'演出暂不可用':'区域会话';
    return `${renderAreaChatTitle(ctx,model,session.kind,badge)}
      ${session.kind==='unavailable'?'<p class="next-area-empty">当前演出通道已失效，请返回或等待演出恢复。</p>':''}
      ${renderChatContent(ctx,session.entries,session.chatTexts,session.sendState,session.sendGate,session.storyGate,session.openingBanner,session.readOnly,session.replayId)}`;
  }
  const spot=model.spots.find(row=>row.id===state.nextAreaSpotId);
  const areaStories=model.stories.filter(story=>!story.spotId);
  const focused=!!(spot||state.nextAreaEnhancementId);
  const services=focused?'':renderAreaAppearances(ctx,a)+renderSpotGallery(ctx,model);
  const stories=areaStories.length?`<h3>这里的故事</h3><div class="next-area-stories">${areaStories.map(story=>renderAreaStoryEntry(ctx,story)).join('')}</div>`:'';
  return renderOverlayScrollbar(`<div class="next-area-detail-scroll overlay-scrollbar__viewport overlay-scrollbar__fill" data-next-area-detail-scroll data-next-motion-clip="area-detail" data-ui-scroll-key="next-area-detail">
    <div class="next-area-mast" ${visualOwner(ctx,'area',a?.utilityKnown?a.id:'','centerPanel.area.main')}>${areaArt(ctx,a?.utilityKnown?a.id:'','area-panorama')}
      <div class="next-area-mast-tools">${focused?button(areaSpotReturnsToFlow(state.workspaceNavigation)?'回聊天':'返回区域','back','data-next-spot-back'):button('回聊天','back','data-area-workspace-leave')}${mapButton(ctx,model)}</div>
      <div class="next-area-mast-caption"><small>${e(a?.initName??'区域')}　/　区域手册</small><h2>${e(title)}</h2>${a?.description?`<p>${e(a.description)}</p>`:''}</div>
    </div>
    <div class="next-area-detail-body">${spot
      ? renderSpotInspector(ctx,model,spot)
      : state.nextAreaEnhancementId?renderNextEnhancementInspector(ctx,state,model.overviewAllowed):services+stories}</div>
  </div>`);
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
    ? renderOverlayScrollbar(`<div class="next-area-left-scroll overlay-scrollbar__viewport overlay-scrollbar__fill" data-ui-scroll-key="next-area-left"><div class="next-area-hero" ${visualOwner(ctx,'area',model.area?.utilityKnown?model.area.id:'','left.panel')}>${areaArt(ctx,model.area?.utilityKnown?model.area.id:'','area-cover')}<div class="next-area-hero-open"><span><small>演出地点</small><strong>${ctx.escapeHtml(title)}</strong></span></div></div><div class="next-area-places"><p class="next-area-empty">演出完成后继续探索区域。</p></div></div>`)
    :wants('left')?renderAreaLeft(ctx,model,mode):'';
  const right=isolated
    ? '<header class="next-area-facility-tabs"><strong>演出进行中</strong></header>'+renderOverlayViewport('next-area-right-scroll','','<p class="next-area-empty">当前仅显示演出内容。实际游戏地点与设施操作由原游戏流程管理。</p>')
    :wants('right')?renderRight(ctx,model,state):'';
  return {model,areaId:model.area?.id??'',title,mode,left:wants('left')?left:'',center:wants('center')&&(mode!=='chat'||includeChat)?renderMiddle(ctx,model,state,mode):'',right:wants('right')?right:''};
}
export function renderNextAreaPage(ctx:UIContext,state:PanelState,route:WorkspaceRoute):string {
  const parts=renderNextAreaRegions(ctx,state,route);
  return `<main class="next-area-page" data-next-area-page data-next-area-id="${ctx.escapeHtml(parts.areaId)}" data-next-area-mode="${parts.mode}">
    ${renderNextGameHud(parts.title,{worldLines:true,areaBack:parts.mode==='contacts'?'contacts':parts.mode==='area'?(state.nextAreaSpotId||state.nextAreaEnhancementId)&&!areaSpotReturnsToFlow(state.workspaceNavigation)?'spot':'overview':undefined})}
    <div class="next-area-layout">
      <aside class="next-area-column next-area-left" data-next-area-left data-next-motion-clip="left">${parts.left}</aside>
      <section class="next-area-column next-area-center" data-next-area-center data-next-motion-clip="center" data-flow-scroll-instance="game/activity">${parts.center}</section>
      <aside class="next-area-column next-area-right" data-next-area-right data-next-motion-clip="right">${parts.right}</aside>
    </div>
  </main>`;
}
