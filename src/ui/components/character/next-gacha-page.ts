import {renderOverlayScrollbar,renderOverlayViewport} from '../../interaction/overlay-scrollbar';
import {spotFallback,renderFallbackArt} from '../world/entity-fallback-art';
import {captureNextScrolls,restoreNextScrolls,createNextScrollMemory,nextScrollOwner} from '../../workspace/next-scroll';
import type { UIContext } from '../../runtime/context';
import type { PanelState } from '../../workspace/panel-state';
type GachaPageState = Pick<PanelState, 'nextGacha'>;

import type { NextPageRefresh } from '../../workspace/game-page-contracts';
import type { GachaQuote,PullBatch } from '../../../arona-clicker/contracts/economy/gacha-query';
import type { CommerceHistoryEntry } from '../../../arona-clicker/contracts/economy/commerce-history';
import type { GachaPoolDef } from '../../../data-services/contracts/gacha-pool';
import { renderNextGameHud } from '../shared/next-game-hud';
import { resolveEntityPresentation } from '../presentation/entity-presentation';
import { getSpotReveal,getAreaReveal } from '../tooltip/tooltip';
import { characterFacts } from '../../presentation/character-facts';
import { renderAvatarSvg } from '../../presentation/avatar-renderer';
import { buildNextDrawableAvatarStack,buildNextVariantAvatarStack,buildNextVisualStacks,type NextVisualStack,type NextPageVisualModel } from '../world/next-visual-layers';
import { accountLabel,actualCharges,commerceRejected } from '../../controller/commerce-feedback';
import { formatEconomyAmount } from '../tooltip/economy-format';
import { patchChild } from '../../workspace/next-region-patch';

import type { NextGachaPageState, GachaVisitBatch, KnownPull } from '../../workspace/page-local-state';
const shown=new WeakMap<HTMLButtonElement,GachaQuote>();
export function nextGachaShownOffer(button:HTMLButtonElement):GachaQuote|undefined{return shown.get(button);}
export function installNextGachaOffers(root:HTMLElement,state:NextGachaPageState):void{
  for(const button of root.querySelectorAll<HTMLButtonElement>('[data-next-gacha-pull]')){
    const quote=state.displayedOffers?.[Number(button.dataset.nextGachaPull)];
    if(quote)shown.set(button,quote);else shown.delete(button);
  }
}
export function knownGachaVisit(batch:PullBatch,status:'committed'|'stopped'|'indeterminate',operationId:string,worldProgressId:string|null,message?:string):GachaVisitBatch{
  return {id:batch.results[0]?.operationId??operationId,poolId:batch.poolId,worldProgressId,requested:batch.requested,results:batch.results,status,message,
    ...(status==='indeterminate'?{uncertainUnit:operationId}:{})};
}
/** Persisted history holds only the latest actual batch for the whole kind.
 * Current-visit receipts are display-only and never duplicate durable state. */
export function recentGachaBatches(history:readonly CommerceHistoryEntry[],visit:readonly GachaVisitBatch[],world:string|null,poolId:string|null):GachaVisitBatch[]{
  if(!poolId)return [];
  const rows=visit.filter(batch=>batch.worldProgressId===world&&batch.poolId===poolId);
  const result:GachaVisitBatch[]=[],claims=new Set<string>();
  for(const row of rows){
    if(claims.has(row.id))continue;
    result.push(row);claims.add(row.id);
    if(row.uncertainUnit)claims.add(row.uncertainUnit);
    for(const pull of row.results)claims.add(pull.operationId);
  }
  for(const entry of [...history].reverse()){
    const d=entry.display;
    if(entry.worldProgressId!==world||d.kind!=='gacha.pull'||d.poolId!==poolId||claims.has(entry.operationId)||d.pulls.some(p=>claims.has(p.operationId)))continue;
    result.push({id:entry.operationId,poolId,worldProgressId:world,requested:d.requested,results:d.pulls,status:'persisted'});
    claims.add(entry.operationId);for(const p of d.pulls)claims.add(p.operationId);
  }
  return result.slice(0,5);
}
function project(ctx:UIContext,w:NextGachaPageState){
  const spot=w.spotId?ctx.game.world.spots.get(w.spotId):undefined;
  const active=!w.spotId||!!spot&&spot.areaId===ctx.view.currentAreaId&&getSpotReveal(ctx,spot).utilityKnown&&ctx.game.spotFunctionalitySystem.actionsOf(spot,ctx.game.state,getSpotReveal(ctx,spot).utilityKnown).filter(row=>row.ready&&row.definition.kind==='gacha'&&(w.functionalityId===undefined||row.definition.id===w.functionalityId)).length===1;
  const all=[...ctx.game.registry.gachaPools.values()];
  const own=spot?(spot.gachaPools??[]).flatMap(id=>{const p=ctx.game.gachaService.getPool(id);return p?[p]:[];}):[];
  const poolList=active?(w.spotId&&w.scope==='own'?own:all):[];
  const pools=poolList.map(pool=>{
    const closed=ctx.game.availabilityService.isPoolClosed(pool,ctx.game.state);
    const drawable=ctx.game.availabilityService.drawableOf(pool,ctx.game.state).filter(id=>!!ctx.game.rosterSystem.getVariant(id));
    return {pool,drawable,closed,available:!closed&&drawable.length>0};
  });
  const selected=pools.find(p=>p.pool.id===w.poolId&&p.available)??pools.find(p=>p.available);
  w.poolId=selected?.pool.id??null;
  const area=spot&&active?ctx.game.world.areas.get(spot.areaId):undefined;
  const hero=spot&&active?resolveEntityPresentation(ctx,'spot',spot.id):undefined;
  const title=w.spotId?(hero?.name??(active?spot?.name:'招募点不可用')??'招募补给'):'招募补给';
  return {w,spot,area,hero,title,active,own,all,pools,selected};
}
type Projection=ReturnType<typeof project>;
const titleIcon='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M12 2l2.8 6.2L22 9l-5 5 1.6 7L12 17.5 5.4 21 7 14 2 9l7.2-.8Z"/></svg>';
function heroStack(ctx:UIContext,v:Projection):NextVisualStack|undefined{
  if(!v.active||!v.spot)return;
  const local=buildNextVisualStacks(ctx,{kind:'spot',id:v.spot.id},v.hero?.theme??v.spot.theme,'default',v.spot.iconPicId)[0];
  if(local?.layers.length||local?.cleared)return {...local,part:'gacha-cover'};
  if(v.area&&getAreaReveal(ctx,v.area).utilityKnown){
    const area=buildNextVisualStacks(ctx,{kind:'area',id:v.area.id},resolveEntityPresentation(ctx,'area',v.area.id)?.theme??v.area.theme,'default',v.area.coverPicId)[0];
    if(area)return {...area,part:'gacha-cover'};
  }
  return local?{...local,part:'gacha-cover'}:undefined;
}
function representative(pool:GachaPoolDef,drawable:readonly string[]):string[]{
  return [...new Set([...(pool.featured??[]).filter(id=>drawable.includes(id)),...drawable])].slice(0,3);
}
const poolPart=(poolId:string,id:string,poster=false)=>(poster?'gacha-poster:':'gacha-pool:')+poolId+':'+id;
const resultPart=(batch:GachaVisitBatch,pull:KnownPull)=>'gacha-result:'+batch.id+':'+pull.operationId;
function portrait(ctx:UIContext,id:string,part:string,poolId?:string,size=64):string{
  const facts=characterFacts(ctx.game,{kind:'variant',id},poolId?'scene':'collected'),e=ctx.escapeHtml;
  const fallback='<span data-next-image-placeholder>'+e((facts?.name??id).slice(0,1))+'</span>';
  if(facts?.avatarColors)return '<span class="next-gacha-avatar">'+renderAvatarSvg(facts.avatarColors.composition,facts.avatarColors.colors,size)+'</span>';
  const stack=poolId?buildNextDrawableAvatarStack(ctx,poolId,id,part):buildNextVariantAvatarStack(ctx,id,part);
  return '<span class="next-gacha-avatar next-area-image-slot"'+(stack?' data-next-image-part="'+e(part)+'" data-next-image-entity="variant:'+e(id)+'" data-next-image-fallback="initial"':'')+'>'+fallback+'</span>';
}
function batches(ctx:UIContext,v:Projection):GachaVisitBatch[]{
  return recentGachaBatches(ctx.game.getRecentCommerce(),v.w.recent,ctx.game.state.worldProgressId??null,v.w.poolId);
}
function visuals(ctx:UIContext,v:Projection):NextPageVisualModel{
  const sources:NextVisualStack[]=[],cover=heroStack(ctx,v);if(cover)sources.push(cover);
  for(const row of v.pools){const id=representative(row.pool,row.drawable)[0];if(id){const stack=buildNextDrawableAvatarStack(ctx,row.pool.id,id,poolPart(row.pool.id,id));if(stack)sources.push(stack);}}
  if(v.selected)for(const id of representative(v.selected.pool,v.selected.drawable)){
    const stack=buildNextDrawableAvatarStack(ctx,v.selected.pool.id,id,poolPart(v.selected.pool.id,id,true));if(stack)sources.push(stack);
  }
  for(const batch of batches(ctx,v))for(const pull of batch.results){
    const stack=buildNextVariantAvatarStack(ctx,pull.variantId,resultPart(batch,pull));if(stack)sources.push(stack);
  }
  return {sources};
}
export function nextGachaVisualModel(ctx:UIContext,state:GachaPageState):NextPageVisualModel{
  return state.nextGacha?visuals(ctx,project(ctx,state.nextGacha)):{sources:[]};
}
function renderLeft(ctx:UIContext,v:Projection):string{
  const e=ctx.escapeHtml,cover=heroStack(ctx,v);
  const fallback=v.active&&v.spot?spotFallback(v.spot,ctx.world.effectiveSpotTags(v.spot.id,ctx.game.state.spotTagOverrides)):'spot:recruitment';
  return `<div class="next-gacha-left-content" data-ui-key="gacha-left" data-next-motion-clip="gacha-left-scroll"><div class="next-gacha-hero"${v.active&&v.spot?` data-next-visual-owner-kind="spot" data-next-visual-owner-id="${e(v.spot.id)}" data-next-visual-owner-host="card"`:''}>
    <span class="next-gacha-cover next-area-image-slot" data-next-typed-fallback${cover?` data-next-image-part="gacha-cover" data-next-image-entity="${e(cover.entity.kind+':'+cover.entity.id)}" data-next-image-fallback="${fallback}"`:''}>${renderFallbackArt(fallback,'banner',cover?undefined:ctx.game.pics)}</span>
    <div class="next-gacha-hero-copy">${titleIcon}<small>${v.spot?'抽取点':'全局招募'}</small><h2>${e(v.title)}</h2>${v.area?'<p>'+e(v.area.name)+'</p>':''}</div></div>
    ${v.w.spotId&&v.active?`<div class="next-gacha-switch"><button type="button" class="next-area-small" data-next-gacha-scope="own" aria-pressed="${v.w.scope==='own'}"><span>专有 · ${v.own.length}</span></button><button type="button" class="next-area-small" data-next-gacha-scope="global" aria-pressed="${v.w.scope==='global'}"><span>通用 · ${v.all.length}</span></button></div>`:''}
    <div class="next-gacha-pools">${v.pools.map(row=>{
      const id=representative(row.pool,row.drawable)[0];
      return `<button type="button" class="next-gacha-pool${v.w.poolId===row.pool.id?' is-selected':''}" data-ui-key="pool:${e(row.pool.id)}" data-next-motion-piece="gacha-pool:${e(row.pool.id)}" data-next-gacha-pool="${e(row.pool.id)}" aria-pressed="${v.w.poolId===row.pool.id}"${row.available?'':' disabled'}>${id?portrait(ctx,id,poolPart(row.pool.id,id),row.pool.id):titleIcon}<span><strong>${e(row.pool.name)}</strong><small>${row.closed?'已关闭':row.available?'可抽取 '+row.drawable.length+' 名成员':'当前无可抽取成员'}</small></span></button>`;
    }).join('')||'<p class="next-gacha-empty">'+(!v.active?'该抽取点已不可用，请返回。':v.w.scope==='own'?'这里没有专有卡池，可以查看通用卡池。':'当前没有可用卡池。')+'</p>'}</div></div>`;
}
function offers(ctx:UIContext,v:Projection):Readonly<Record<number,GachaQuote>>{
  if(!v.selected||!v.active)return {};
  const via=v.w.spotId?{kind:'spot' as const,spotId:v.w.spotId,functionalityId:v.w.functionalityId,tab:v.w.scope}:{kind:'general' as const};
  return Object.fromEntries([1,10].map(count=>[count,ctx.game.gachaService.quotePull({poolId:v.selected!.pool.id,count,via})]));
}
function renderCenter(ctx:UIContext,v:Projection,quotes:Readonly<Record<number,GachaQuote>>):string {
  if(!v.selected)return '<div class="next-gacha-empty next-gacha-center-body" data-ui-key="gacha-no-pool"><h3>尚无可用卡池</h3><p>请切换范围或返回游戏。</p></div>';
  const e=ctx.escapeHtml,{pool,drawable}=v.selected,counters=ctx.game.gachaService.countersOf(pool.id);
  const members=representative(pool,drawable);
  const button=(count:number)=>{
    const quote=quotes[count],pay=quote?.payment;
    const amount=pay?actualCharges(ctx,pay.accounts):'暂不可报价';
    const balances=pay?.accounts.map(a=>accountLabel(ctx,a.account)+' 持有 '+formatEconomyAmount(a.rawBefore)).join(' · ')??'';
    const blocked=quote?.status!=='ready'||v.w.busy||v.w.uncertain;
    return `<div class="next-gacha-price"><button type="button" class="next-area-small next-gacha-pull" data-next-gacha-pull="${count}"${blocked?' disabled':''}><span>${count===1?'招募 1 次':'最多招募 10 次'}</span></button><strong>每抽实时报价 · ${e(amount)}</strong><small>${e(balances)}</small>${quote?.status==='blocked'?'<small class="next-gacha-denial">'+e(commerceRejected(ctx,'抽取',quote.reason,quote.payment))+'</small>':''}</div>`;
  };
  return `<div class="next-gacha-center-body" data-ui-key="gacha-current:${e(pool.id)}" data-next-gacha-current="${e(pool.id)}">
    ${renderOverlayScrollbar(`<div class="next-gacha-overview overlay-scrollbar__viewport overlay-scrollbar__fill"><div class="next-gacha-poster"><div class="next-gacha-poster-caption"><small>RECRUITMENT</small><h2>${e(pool.name)}</h2><p>${e(pool.description??'当前已开放的招募内容')}</p></div><div class="next-gacha-poster-members">${members.map(id=>`<div class="next-gacha-feature" data-next-motion-piece="gacha-feature:${e(pool.id)}:${e(id)}">${portrait(ctx,id,poolPart(pool.id,id,true),pool.id,112)}<span>${e(characterFacts(ctx.game,{kind:'variant',id},'scene')?.name??id)}</span>${pool.featured?.includes(id)?'<small>重点招募</small>':''}</div>`).join('')}</div></div>
    <div class="next-gacha-stats"><div><small>已抽取</small><strong>${counters.pulls}</strong></div><div><small>保底计数</small><strong>${counters.pity}${pool.pity?' / '+pool.pity.guaranteedAt:''}</strong></div><div><small>开放成员</small><strong>${drawable.length}</strong></div></div>
    <details data-next-gacha-members><summary>查看全部可抽取内容 · ${drawable.length}</summary><ul>${drawable.map(id=>'<li>'+e(characterFacts(ctx.game,{kind:'variant',id},'scene')?.name??id)+'</li>').join('')}</ul></details></div>`)}
    <div class="next-gacha-action-dock">${v.w.uncertain?'<p>上一笔结果待核对，当前访问不能继续提交。请返回确认实际结果。</p>':''}${button(1)}${button(10)}<p>十次招募逐抽核对实际支付与规则，条件变化或余额不足时提前停止，不自动补抽。</p></div></div>`;
}
function batchSummary(ctx:UIContext,batch:GachaVisitBatch):string{
  return '已确认 '+batch.results.length+'/'+batch.requested+' 抽 · 实付 '+actualCharges(ctx,batch.results.flatMap(p=>p.ledger.map(row=>({account:row.account,debit:row.charged}))));
}
function batchNote(ctx:UIContext,batch:GachaVisitBatch):string{
  const summary=batchSummary(ctx,batch),message=batch.message??'';
  return message.startsWith(summary)?message.slice(summary.length).replace(/^ · /,''):message;
}
function renderResults(ctx:UIContext,v:Projection):string{
  const e=ctx.escapeHtml,rows=batches(ctx,v);
  return `<div class="next-gacha-results-body" data-ui-key="gacha-results:${e(v.w.poolId??'empty')}">${rows.map((batch,index)=>`<article class="next-gacha-batch" data-ui-key="batch:${e(batch.id)}" data-next-motion-piece="gacha-batch:${e(batch.id)}"><header><strong>${index===0?'最新确认':'本次访问'}</strong><small>${batch.status==='persisted'?'已保存记录':'本次访问 · 实际回执'}</small></header><p>${e(batchSummary(ctx,batch))}</p>${batchNote(ctx,batch)?'<small>'+e(batchNote(ctx,batch))+'</small>':''}<details data-ui-key="batch-details:${e(batch.id)}"${index===0?' open':''}><summary>已知成员 · ${batch.results.length}</summary><div class="next-gacha-result-list">${batch.results.map(pull=>`<div class="next-gacha-result" data-ui-key="pull:${e(pull.operationId)}">${portrait(ctx,pull.variantId,resultPart(batch,pull),undefined,42)}<div><strong>${e(characterFacts(ctx.game,{kind:'variant',id:pull.variantId},'collected')?.name??ctx.game.rosterSystem.getVariant(pull.variantId)?.displayName??pull.variantId)}</strong><small>${pull.duplicate?'重复 · 碎片 +'+pull.shards:'新招募'}</small></div></div>`).join('')}</div></details></article>`).join('')||'<div class="next-gacha-empty"><strong>暂无本池近期记录</strong><p>实际抽取完成后，已确认的结果将在这里显示。</p></div>'}<p class="next-gacha-history-note">保存进度仅保留最近一批抽取回执；本次访问的已知结果临时显示，不构成完整历史，也不区分来源设施。</p></div>`;
}
export function renderNextGachaPage(ctx:UIContext,state:GachaPageState):string{
  const v=project(ctx,state.nextGacha!),quotes=offers(ctx,v);v.w.displayedOffers=quotes;
  return `<main class="next-area-page next-gacha-page" data-next-gacha-page data-next-gacha-session="${ctx.escapeHtml(v.w.id)}">${renderNextGameHud('招募补给',{back:{label:'返回原处',attrs:'data-next-gacha-leave data-next-wave-navigation'}})}
  <div class="next-area-layout"><aside class="next-area-column" data-next-motion-clip="gacha-left">${renderOverlayViewport('next-gacha-scroll','data-next-gacha-left',renderLeft(ctx,v))}</aside><section class="next-area-column" data-next-gacha-center data-next-motion-clip="gacha-center"><header class="next-gacha-bar"><strong>卡池概述</strong></header>${renderCenter(ctx,v,quotes)}</section><aside class="next-area-column" data-next-motion-clip="gacha-right"><header class="next-gacha-bar"><strong>近期招募结果</strong></header>${renderOverlayViewport('next-gacha-scroll','data-next-gacha-results data-next-motion-clip="gacha-results"',renderResults(ctx,v))}</aside></div></main>`;
}
const gachaPositions=createNextScrollMemory<NextGachaPageState>();
const gachaScrollSelector='[data-next-gacha-left],.next-gacha-overview,[data-next-gacha-results]';
function gachaPosition(node:HTMLElement):string{
  if(node.hasAttribute('data-next-gacha-left'))return 'left';
  if(node.hasAttribute('data-next-gacha-results'))return 'results:'+(node.firstElementChild as HTMLElement|undefined)?.dataset.uiKey;
  return 'pool:'+node.closest<HTMLElement>('[data-next-gacha-current]')?.dataset.nextGachaCurrent;
}
export function bindNextGachaPositions(root:HTMLElement,source:NextGachaPageState|undefined,owner:string):()=>void{
  if(!source)return ()=>{};
  const positions=gachaPositions(source,owner);restoreNextScrolls(root,positions,gachaPosition,gachaScrollSelector);
  return ()=>captureNextScrolls(root,positions,gachaPosition,gachaScrollSelector);
}
function updatePart(root:HTMLElement,selector:string,child:string,markup:string,update:NextPageRefresh):void{
  const region=root.querySelector<HTMLElement>(selector);if(!region)return;
  const old=region.querySelector<HTMLElement>(child);
  const next=root.ownerDocument.createElement('div');next.innerHTML=markup;
  for(const fresh of next.querySelectorAll<HTMLDetailsElement>('details')){
    const key=fresh.dataset.uiKey,prior=[...(old?.querySelectorAll<HTMLDetailsElement>('details')??[])].find(node=>key?node.dataset.uiKey===key:node.hasAttribute('data-next-gacha-members'));
    if(prior)fresh.open=prior.open;
  }
  if(old&&old.dataset.uiKey===(next.firstElementChild as HTMLElement)?.dataset.uiKey)patchChild(region,next,child,update);
  else if(old){update.beforeRemove(old);old.replaceWith(next.firstElementChild!);}
  else region.append(next.firstElementChild!);
}
export function refreshNextGachaPage(root:HTMLElement,ctx:UIContext,update:NextPageRefresh):NextPageVisualModel{
  const v=project(ctx,update.state.nextGacha!),quotes=offers(ctx,v);v.w.displayedOffers=quotes;
  const positions=gachaPositions(v.w,nextScrollOwner(ctx.game));
  captureNextScrolls(root,positions,gachaPosition,gachaScrollSelector);
  updatePart(root,'[data-next-gacha-left]','.next-gacha-left-content',renderLeft(ctx,v),update);
  updatePart(root,'[data-next-gacha-center]','.next-gacha-center-body',renderCenter(ctx,v,quotes),update);
  updatePart(root,'[data-next-gacha-results]','.next-gacha-results-body',renderResults(ctx,v),update);
  restoreNextScrolls(root,positions,gachaPosition,gachaScrollSelector,true);
  installNextGachaOffers(root,v.w);
  return visuals(ctx,v);
}