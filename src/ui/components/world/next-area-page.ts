import type { UIContext } from '../../runtime/context';
import type { PanelState } from '../shared/app-shell';
import type { WorkspaceRoute } from '../../workspace/workspace-router';
import { renderNextGameHud } from '../shared/next-game-hud';
import { renderChatContent } from '../../columns/chat-content';
import { renderResourceStrip } from '../shared/header';
import { renderSpotCard } from '../shared/production';
import { buildNextAreaModel } from './next-area-model';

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
function areaArt(ctx:UIContext, image?:{url:string,opacity?:number}):string {
  return image?.url
    ? `<img class="next-area-art" src="${ctx.escapeHtml(image.url)}" alt="" draggable="false" style="opacity:${Math.max(0,Math.min(1,image.opacity??1))}">`
    : '<svg class="next-area-art next-area-art--abstract" viewBox="0 0 500 200" preserveAspectRatio="xMaxYMid slice" aria-hidden="true"><path fill="currentColor" opacity=".1" d="M0 200 210 0h150L160 200Z"/><path fill="currentColor" opacity=".2" d="m260 200 160-200h100L360 200Z"/><g fill="currentColor" opacity=".38"><path d="M297 200V86l65-28v142Zm78 0V36l42-18v182Zm55 0V72l70-24v152Z"/><path d="M230 200v-62l55-22v84Z" opacity=".7"/></g><g stroke="currentColor" fill="none" opacity=".42" stroke-width="2"><path d="M0 183 362 0M180 200 500 18M0 109 265 0"/><path d="M322 98v87m17-96v96m80-127 56-24M438 102l62-25m-62 49 62-25m-62 49 62-25m-62 49 62-25"/></g><path fill="currentColor" opacity=".62" d="M225 22l4 10 10 4-10 4-4 10-4-10-10-4 10-4Z"/></svg>';
}
const disabled=(condition:boolean)=>condition?' disabled':'';
const selected=(condition:boolean)=>condition?' aria-current="true"':'';
function button(label:string,svg:keyof typeof paths,attrs:string,blocked=false):string {
  return `<button type="button" class="next-area-small" ${attrs}${disabled(blocked)}><span>${icon(svg)}${label}</span></button>`;
}
function mapButton(ctx:UIContext,model:Model):string {
  if (model.map) return button('校园地图','pin',`data-area-map-open="${ctx.escapeHtml(model.map.areaId)}"`,model.map.blocked);
  if (model.collectedMapIndex!==undefined&&model.collectedMapIndex>=0)
    return button('地图册','pin',`data-area-map-open-collected="${model.collectedMapIndex}"`,!!model.collectedMapBlocked);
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
  return `<div class="next-area-left-scroll" data-next-area-left-scroll data-ui-scroll-key="next-area-left">
    <div class="next-area-hero">${areaArt(ctx,a?.image)}${heroButton}
      <div class="next-area-corner">${button('通讯录','people','data-workspace-navigation="contacts"')}</div>
    </div>
    <div class="next-area-places"><h3>当前区域</h3>${destinations||'<p class="next-area-empty">暂无可达地点</p>'}
      ${mode==='chat'&&mapButton(ctx,model)?`<div class="next-area-left-map">${mapButton(ctx,model)}</div>`:''}
      ${quickStories}
    </div>
  </div>`;
}
function renderRight(ctx:UIContext,model:Model,state:PanelState):string {
  const e=ctx.escapeHtml;
  return `<header class="next-area-facility-tabs"><strong>生产设施</strong><button type="button" data-next-legacy-tool="enh">强化</button></header>
    <div class="next-area-right-scroll" data-next-area-right-scroll data-ui-scroll-key="next-area-right">
      ${renderResourceStrip(ctx)}
      <div class="next-area-facilities">${model.spots.map(spot=>`<button type="button" class="next-area-facility${spot.id===state.nextAreaSpotId?' is-selected':''}" data-ui-key="spot:${e(spot.id)}" data-next-spot-focus="${e(spot.id)}" aria-pressed="${spot.id===state.nextAreaSpotId}"${disabled(!model.overviewAllowed)}>
        <span class="next-area-facility-symbol">${spot.image?.url?`<img src="${e(spot.image.url)}" alt="" draggable="false">`:icon('spot')}</span>
        <span class="next-area-facility-facts"><span class="next-area-facility-title"><strong>${e(spot.name)}</strong>${spot.level===undefined?'':`<b>Lv.${spot.level}</b>`}</span><small>${e(spot.status)}</small></span>
        ${icon('right')}
      </button>`).join('')||'<p class="next-area-empty">当前没有已揭示的设施</p>'}</div>
    </div>`;
}
function renderMiddle(ctx:UIContext,model:Model,state:PanelState,mode:'chat'|'area'):string {
  const e=ctx.escapeHtml,a=model.area,title=a?.name??'当前区域';
  if(mode==='chat')return `<div class="next-area-chat-title">${icon('chat')}<strong data-next-area-chat-title>${e(title)}</strong><small>区域会话</small>${button('会话记录','list','data-next-legacy-tool="log"')}</div>
    ${renderChatContent(ctx,state.chatEntries,state.chatTexts,ctx.game.story.getSendState(),state.sendGate??null,state.storyGate??null,state.openingBanner??null)}`;
  const spot=model.spots.find(row=>row.id===state.nextAreaSpotId);
  const services=model.spots.length?`<h3>这里的设施</h3><div class="next-area-service-row">${model.spots.map(s=>button(e(s.name),'spot',`data-next-spot-focus="${e(s.id)}"`,!model.overviewAllowed)).join('')}</div>`:'';
  const stories=model.stories.length?`<h3>待接取故事</h3><div class="next-area-stories">${model.stories.map(story=>`<div class="next-area-story"><strong>${e(story.title)}</strong>${button('接取','chat',`data-area-story-accept="${e(story.id)}"`,story.blocked)}</div>`).join('')}</div>`:'<p class="next-area-empty">这个区域目前没有待接取的故事。</p>';
  return `<div class="next-area-detail-scroll" data-next-area-detail-scroll data-ui-scroll-key="next-area-detail">
    <div class="next-area-mast">${areaArt(ctx,a?.image)}
      <div class="next-area-mast-tools">${spot?button('返回区域','back','data-next-spot-back'):button('回聊天','back','data-area-workspace-leave')}${mapButton(ctx,model)}</div>
      <div class="next-area-mast-caption"><small>${e(a?.initName??'区域')}　/　区域手册</small><h2>${e(title)}</h2>${a?.description?`<p>${e(a.description)}</p>`:''}</div>
    </div>
    <div class="next-area-detail-body">${spot
      ? `<div class="next-area-spot-detail">${renderSpotCard(ctx,spot.id)||'<p class="next-area-empty">该设施暂无可展示内容。</p>'}</div>`
      : services+stories}</div>
  </div>`;
}

export interface NextAreaRegions {
  areaId:string;title:string;mode:'chat'|'area';left:string;center:string;right:string;
}
/** Fragments for the host's selective update; chat fragment is never a second conversation implementation. */
export function renderNextAreaRegions(ctx:UIContext,state:PanelState,route:WorkspaceRoute,includeChat=true):NextAreaRegions {
  const model=buildNextAreaModel(ctx,state), title=model.area?.name??'当前区域';
  const mode=route.kind==='area'?'area':'chat';
  return {areaId:model.area?.id??'',title,mode,left:renderLeft(ctx,model,mode),center:mode==='chat'&&!includeChat?'':renderMiddle(ctx,model,state,mode),right:renderRight(ctx,model,state)};
}
export function renderNextAreaPage(ctx:UIContext,state:PanelState,route:WorkspaceRoute):string {
  const parts=renderNextAreaRegions(ctx,state,route);
  return `<main class="next-area-page" data-next-area-page data-next-area-id="${ctx.escapeHtml(parts.areaId)}" data-next-area-mode="${parts.mode}">
    ${renderNextGameHud(parts.title,{worldLines:true})}
    <div class="next-area-layout">
      <aside class="next-area-column next-area-left" data-next-area-left>${parts.left}</aside>
      <section class="next-area-column next-area-center" data-next-area-center data-flow-scroll-instance="game/activity">${parts.center}</section>
      <aside class="next-area-column next-area-right" data-next-area-right>${parts.right}</aside>
    </div>
  </main>`;
}
