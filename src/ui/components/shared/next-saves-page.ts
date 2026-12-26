import {renderOverlayScrollbar,renderOverlayViewport} from '../../interaction/overlay-scrollbar';
import type {UIContext} from '../../runtime/context';
import type { PanelState } from '../../workspace/panel-state';
type SavesPageState = Pick<PanelState, 'conversationVariantId' | 'storyGate' | 'storyReplay' | 'workspace' | 'workspaceNavigation' | 'areaMapSession' | 'nextAreaSpotId' | 'rightTab'>;

import type { NextPageRefresh } from '../../workspace/game-page-contracts';
import type {SavedProgressSummary,SavedProgressInspection} from '../../../arona-clicker/contracts/runtime/progress-port';
import {renderNextGameHud} from './next-game-hud';
import {areaArt,visualOwner} from '../world/next-area-page';
import {buildNextAreaModel} from '../world/next-area-model';
import type {NextPageVisualModel} from '../world/next-visual-layers';

const archiveArt='<svg viewBox="0 0 280 130" aria-hidden="true" fill="none"><path d="M167 5 55 125h65L232 5zM245 5l-83 120h50L279 23V5" fill="currentColor" opacity=".1"/><g transform="translate(78 20) rotate(-7 62 44)" stroke="currentColor" stroke-width="2"><rect x="11" y="12" width="111" height="78" rx="9" fill="currentColor" opacity=".12"/><rect x="4" y="3" width="111" height="78" rx="9" stroke-width="3"/><path d="M19 58l20-16 20 9 22-25 20 28M20 63h80M20 18h45M20 25h30"/></g></svg>';
function liveModel(ctx:UIContext,state:SavesPageState){return buildNextAreaModel(ctx,state,{parts:[]});}
export function nextSavesVisualModel(ctx:UIContext,state:SavesPageState):NextPageVisualModel{
  return {sources:liveModel(ctx,state).sources.filter(stack=>stack.part==='area-cover')};
}
function liveCurrent(ctx:UIContext,model:ReturnType<typeof liveModel>):string{
  const a=model.area,e=ctx.escapeHtml;
  const init=ctx.view.activeInit?ctx.nameOf('init',ctx.view.activeInit):'尚未进入世界线';
  return '<div class="next-area-hero next-saves-current-hero" data-saves-current-area="'+e(a?.id??'')+'" '+visualOwner(ctx,'area',a?.utilityKnown?a.id:'','left.panel')+'>'
    +areaArt(ctx,a?.utilityKnown?a.id:'','area-cover')+'<div class="next-area-hero-open"><span><small>正在游玩的进度</small><strong>'+e(init)+'</strong></span></div></div>'
    +'<div class="next-saves-live-facts"><dl><div><dt>当前区域</dt><dd data-saves-live-area>'+e(a?.name??'尚未进入')+'</dd></div><div><dt>已推进</dt><dd data-saves-live-frames>'+ctx.formatNumber(ctx.view.totalFrames)+' 帧</dd></div></dl><p>现场进度与最近保存可能不同。</p></div>';
}
export function renderNextSavesPage(ctx:UIContext,state:SavesPageState):string{
  return '<main class="next-area-page next-saves-page" data-next-saves-page>'
    +renderNextGameHud('存档管理',{back:{label:'返回上一页',attrs:'data-service="game" data-next-wave-navigation'}})
    +'<div class="next-area-layout next-saves-layout">'
    +'<aside class="next-area-column next-saves-left" data-next-motion-clip="saves-current">'+renderOverlayScrollbar('<div class="next-saves-scroll overlay-scrollbar__viewport overlay-scrollbar__fill" data-ui-scroll-key="saves-left"><div data-saves-current>'+liveCurrent(ctx,liveModel(ctx,state))+'</div><div class="next-saves-section"><button type="button" class="next-saves-primary" data-saves-action="save" disabled>立即保存</button><p data-saves-write-status>正在检查正式存档能力…</p><h3>最近保存</h3><div data-saves-recent aria-live="polite"><p>正在检查…</p></div></div></div>')+'</aside>'
    +'<section class="next-area-column" data-next-motion-clip="saves-list"><header class="next-saves-bar"><strong>正式存档</strong><small data-saves-count>正在检查</small><button type="button" data-saves-action="refresh" aria-label="重新检查存档">刷新</button></header>'+renderOverlayViewport('next-saves-scroll next-saves-list','data-ui-scroll-key="saves-center" data-saves-list aria-live="polite"','<div class="next-saves-empty">正在读取存档摘要…</div>')+'</section>'
    +'<aside class="next-area-column" data-next-motion-clip="saves-inspector"><header class="next-saves-bar"><strong>存档详情</strong></header>'+renderOverlayViewport('next-saves-scroll next-saves-inspector','data-ui-scroll-key="saves-right" data-saves-detail','<p>选择正式存档后查看详情。</p>')+'</aside></div></main>';
}
/** Tick and theme updates affect only current facts/current real art. Saved rows
 * are changed by the mounted controller's authoritative storage notifications. */
export function refreshNextSavesPage(root:HTMLElement,ctx:UIContext,update:NextPageRefresh):NextPageVisualModel{
  const live=root.querySelector<HTMLElement>('[data-saves-current]'),current=live?.querySelector<HTMLElement>('[data-saves-current-area]');
  const model=liveModel(ctx,update.state);
  if(live&&current?.dataset.savesCurrentArea!==(model.area?.id??'')){
    update.beforeRemove(live);live.innerHTML=liveCurrent(ctx,model);
  }else{
    const frames=live?.querySelector('[data-saves-live-frames]'),area=live?.querySelector('[data-saves-live-area]');
    const text=ctx.formatNumber(ctx.view.totalFrames)+' 帧';if(frames&&frames.textContent!==text)frames.textContent=text;
    if(area)area.textContent=model.area?.name??'尚未进入';
  }
  return {sources:model.sources.filter(stack=>stack.part==='area-cover')};
}
export const savedTitle=(row:SavedProgressSummary)=>row.initName??row.initId??'世界线选择';
export const savedArea=(row:SavedProgressSummary)=>row.areaName??row.areaId??'尚未进入';
const time=(row:SavedProgressSummary)=>new Date(row.clock.savedAt).toLocaleString();
const clock=(row:SavedProgressSummary)=>row.clock.mode==='running'?'保存时运行中':row.clock.mode==='paused'?'保存时已暂停':'保存于世界线选择';
type Escape=(value:string)=>string;
function card(row:SavedProgressSummary,e:Escape):string{
  return '<button type="button" class="next-saves-card is-selected" data-saves-select data-saves-record="'+e(row.identity.adoptionId)+'" aria-current="true"><span class="next-saves-art">'+archiveArt+'<small>未保存场景截图</small></span><span class="next-saves-card-text"><small>正式存档 · 唯一进度槽</small><strong>'+e(savedTitle(row))+'</strong><span>'+e(savedArea(row))+'</span><span>'+e(time(row))+' · '+e(clock(row))+'</span></span><span class="next-saves-chevron" aria-hidden="true">›</span></button>';
}
export function renderSavedInspection(result:SavedProgressInspection,previous:SavedProgressSummary|undefined,e:Escape,draftNote:string):{recent:string;list:string;detail:string;writeStatus:string;count:string;canSave:boolean}{
  const row=result.summary??(result.status==='error'?previous:undefined),ready=result.status==='saved',readable=ready&&result.canRestore;
  const message=result.status==='temporary'?'本次为临时会话，不能保存到正式存档。':result.status==='missing'?'未找到正式存档。':result.status==='conflict'?'存档已在其他窗口或环境中变更，请重新打开或检查。':result.status==='error'?'未能完成存档检查：'+(result.message??'未知原因'):result.canSave?'手动和自动保存共用同一个正式进度槽。':'当前会话没有覆盖正式存档的权限。';
  const note=ready?'':'<p class="next-saves-warning">'+e(message)+'</p>';
  const recent=row?'<button type="button" class="next-saves-recent" data-saves-select data-saves-record="'+e(row.identity.adoptionId)+'"><strong>'+e(savedTitle(row))+'</strong><small>'+e(time(row))+'</small><span>查看记录 ›</span></button>':'<div class="next-saves-empty">'+e(message)+'</div>';
  const list=row?card(row,e)+note:'<div class="next-saves-empty">'+archiveArt+'<h2>'+e(result.status==='temporary'?'临时会话':'没有可显示的记录')+'</h2><p>'+e(message)+'</p></div>';
  const detail=row?'<div class="next-saves-detail-art">'+archiveArt+'<small>档案示意 · 非历史截图</small></div><div class="next-saves-section"><small>正式存档</small><h2>'+e(savedTitle(row))+'</h2><dl><div><dt>保存时间</dt><dd>'+e(time(row))+'</dd></div><div><dt>保存位置</dt><dd>'+e(savedArea(row))+'</dd></div><div><dt>状态</dt><dd>'+e(clock(row))+'</dd></div>'+(row.frames===undefined?'':'<div><dt>已推进</dt><dd>'+row.frames.toLocaleString()+' 帧</dd></div>')+'<div><dt>已记录世界轮次</dt><dd>'+row.worlds+'</dd></div></dl>'+note+'<button type="button" class="next-saves-primary" data-saves-action="load" '+(readable?'':'disabled')+'>读取这份存档</button><p>读取会替换当前现场，未保存的变化将丢失。</p><h3>保存使用的数据包</h3><ol class="next-saves-packs">'+row.packages.map(pack=>'<li><strong>'+e(pack.name)+'</strong><small>'+e(pack.modName)+' · '+e(pack.version)+' · '+(pack.source==='fixed'?'固定来源':'已保存作者版本')+'</small></li>').join('')+'</ol><p>'+e(draftNote)+'</p>'+(ready?'<button type="button" class="next-saves-secondary" data-service="datapack" data-next-wave-navigation>查看当前数据包组合</button>':'')+'</div>':'<div class="next-saves-section"><p>'+e(message)+'</p></div>';
  const destructive=(readable||result.status==='temporary')?'<div class="next-saves-danger"><h3>重置进度</h3><p>'+(result.status==='temporary'?'重置本次临时会话，不写入正式存档。':'清除本次正式进度并返回世界线选择，数据包仍保留。')+'</p><button type="button" data-saves-action="reset">'+(result.status==='temporary'?'重置临时会话':'彻底重置进度')+'</button></div>':'';
  return {recent,list,detail:detail+destructive,writeStatus:result.lastSaveError?message+' 最近一次保存未成功：'+result.lastSaveError:message,count:row?(ready?'1 份':'1 份待核对'):'0 份',canSave:ready&&result.canSave};
}
