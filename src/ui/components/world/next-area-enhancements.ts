import type { UIContext } from '../../runtime/context';
import type { PanelState } from '../../workspace/panel-state';
type AreaEnhancementState = Pick<PanelState, 'nextAreaEnhancementId' | 'nextAreaEnhancementFeedback'>;

import type { EnhancementDef } from '../../../data-services/contracts/enhancement';
import { visibleEnhancementCardIds,enhMultiplierLabel,enhancementVisibleHere } from '../inventory/enhancements';
import { getEnhancementReveal,getAreaReveal,getSpotReveal,describeCondition,conditionMet } from '../tooltip/tooltip';
import { resolveEntityPresentation,renderEntityPresentationOptions } from '../presentation/entity-presentation';
import { unlockCondition } from '../../../engine/visibility/reveal';
import { describeAffectorEntry,describeAffectorPack,describeEffect } from '../../../engine/effect/affector-text';
import { buildConditionView,renderConditionTree } from '../../presentation/condition-presentation';
import { numericAmount } from '../../../arona-clicker/services/economy/payment-authorization';
import { formatEconomyAmount } from '../tooltip/economy-format';
import { buildNextVisualStacks,type NextVisualStack } from './next-visual-layers';
import {enhancementFallback,renderFallbackIconSlot} from './entity-fallback-art';
import {renderAreaDetailHeader,detailMetric} from './next-area-detail';

export const enhancementHere = enhancementVisibleHere;
export function nextVisibleEnhancementIds(ctx:UIContext):string[]{
  const available=visibleEnhancementCardIds(ctx);
  const owned=ctx.view.unlockedEnhancements.filter(id=>{
    const def=ctx.game.registry.enhancements.get(id);
    return def&&enhancementHere(ctx,def);
  });
  return [...available,...owned.filter(id=>!available.includes(id))];
}
export function nextEnhancementVisuals(ctx:UIContext,ids:readonly string[]=nextVisibleEnhancementIds(ctx)):NextVisualStack[]{
  return ids.flatMap(id=>{
    const def=ctx.game.registry.enhancements.get(id);
    if(!def||!enhancementHere(ctx,def))return [];
    const revealed=getEnhancementReveal(ctx,def);
    if(revealed.stage==='invisible')return [];
    const display=revealed.nameKnown&&revealed.utilityKnown?resolveEntityPresentation(ctx,'enhancement',id):undefined;
    return buildNextVisualStacks(ctx,{kind:'enhancement',id},revealed.nameKnown&&revealed.utilityKnown?(display?display.theme:def.theme):undefined,'default',revealed.nameKnown&&revealed.utilityKnown?def.iconPicId:undefined);
  });
}
function scopeText(ctx:UIContext,def:EnhancementDef):string{
  const att=def.attachment;
  if(att?.kind==='area'){
    const area=ctx.game.world.areas.get(att.areaId);
    return area&&getAreaReveal(ctx,area).nameKnown?ctx.nameOf('area',att.areaId):'未知区域';
  }
  if(att?.kind==='spot'){
    const spot=ctx.game.world.spots.get(att.spotId);
    return spot&&getSpotReveal(ctx,spot).nameKnown?ctx.nameOf('spot',att.spotId):'未知设施';
  }
  return '星图';
}
function summary(ctx:UIContext,id:string){
  const def=ctx.game.registry.enhancements.get(id);
  if(!def||!enhancementHere(ctx,def))return;
  const reveal=getEnhancementReveal(ctx,def);
  if(reveal.stage==='invisible')return;
  const owned=reveal.stage==='owned';
  const display=reveal.nameKnown?resolveEntityPresentation(ctx,'enhancement',id):undefined;
  const quote=!owned&&(reveal.conditionKnown||reveal.stage==='purchaseable')?ctx.game.getEnhancementPurchaseQuote(id):null;
  const costs=quote?.accounts.map(row=>{
    const name=ctx.nameOf(row.account.kind,row.account.id),required=numericAmount(row.debit),missing=numericAmount(row.missing),held=numericAmount(row.before);
    return {name,required,missing,held};
  });
  const price=costs===undefined?'费用未揭示':costs.length?costs.map(row=>formatEconomyAmount(row.required)+' '+row.name).join(' · '):'免费';
  const reason=owned?undefined:reveal.stage!=='purchaseable'?'解锁条件未满足':!quote?'价格暂不可用':!quote.payable?'余额不足':undefined;
  return {def,reveal,owned,display,costs,price,reason,enabled:!owned&&!reason,
    name:reveal.nameKnown?display?.name??def.name:'未知强化',
    description:reveal.utilityKnown?display?.description??def.description:'',
    effect:reveal.utilityKnown?enhMultiplierLabel(ctx,def):'',
    scope:reveal.utilityKnown?scopeText(ctx,def):'',
    status:owned?'已获得':reason??'可购买'};
}
export interface NextEnhancementRequest {
  id:string;name:string;price:string;enabled:boolean;reason?:string;
}
/** Only explicitly attached, disclosed, unowned enhancements are quick requests. */
export function nextSpotEnhancementRequests(ctx:UIContext,allowed:boolean):Map<string,NextEnhancementRequest[]>{
  const result=new Map<string,NextEnhancementRequest[]>();
  for(const id of visibleEnhancementCardIds(ctx)){
    const row=summary(ctx,id);
    if(!row||row.def.attachment.kind!=='spot'||!row.reveal.nameKnown||!row.reveal.utilityKnown)continue;
    const spotId=row.def.attachment.spotId,items=result.get(spotId)??[];
    items.push({id,name:row.name,price:row.price,enabled:allowed&&row.enabled,reason:allowed?row.reason:'请先完成当前剧情操作'});
    result.set(spotId,items);
  }
  return result;
}
export function renderNextEnhancementPurchase(ctx:UIContext,request:NextEnhancementRequest,compact=false):string{
  const e=ctx.escapeHtml,label=compact?`强化 · ${request.name}`:'购买',text=`${label} · ${request.price}`;
  return `<button type="button" class="next-area-small next-area-enh-buy ${compact?'next-area-enh-quick':'next-area-facility-price'}" data-purchase-enh="${e(request.id)}" title="${e(request.reason??text)}" aria-label="${e(text)}"${request.enabled?'':' disabled'}><span>${e(text)}</span></button>`;
}
function renderRow(ctx:UIContext,state:AreaEnhancementState,id:string,stack:NextVisualStack|undefined,allowed:boolean):string{
  const row=summary(ctx,id);
  if(!row)return '';
  const {def,reveal,owned,name,description,effect,scope,status,price,reason,enabled}=row,e=ctx.escapeHtml;
  const selected=state.nextAreaEnhancementId===id;
  const known=reveal.nameKnown&&reveal.utilityKnown;
  const packs=known?(def.affectorPackIds??[]).flatMap(ref=>{const pack=ctx.game.affectorEngine.getPack(ref);return pack?[pack]:[]}):[];
  const fallback=enhancementFallback(known?{...def,name}:undefined,packs);
  return `<article class="next-area-facility next-area-enh-row${selected?' is-selected':''}" data-ui-key="enh:${e(id)}" data-next-motion-piece="ledger-enh:${e(id)}" data-next-motion-retain data-next-enhancement-row="${e(id)}" data-next-card-select ${known?`data-next-visual-owner-kind="enhancement" data-next-visual-owner-id="${e(id)}" data-next-visual-owner-host="card"`:''}>
    <button type="button" class="next-area-facility-head next-area-enh-head" data-next-enhancement-open="${e(id)}" aria-pressed="${selected}"${allowed?'':' disabled'}>
      ${renderFallbackIconSlot(fallback,'next-area-facility-symbol next-area-entity-icon',known&&stack?{part:'enhancement:'+e(id),entity:'enhancement:'+e(id)}:undefined,ctx.game.pics)}
      <span class="next-area-facility-facts">
        <span class="next-area-facility-title"><strong>${e(name)}</strong><b>${e(status)}</b></span>
        <small class="next-area-facility-output">${e(effect||description||(reveal.utilityKnown?'效果详见详情':'信息未揭示'))}</small>
        <small>${e(scope)}</small>
      </span>
      <svg class="next-area-enh-chevron" viewBox="0 0 24 24" aria-hidden="true" height="16" width="16" fill="none" stroke="currentColor" stroke-width="2"><path d="M9 5l7 7-7 7"/></svg>
    </button>${owned?'':`<div class="next-area-facility-actions">${renderNextEnhancementPurchase(ctx,{id,name,price,enabled,reason})}</div>`}</article>`;
}
export function renderNextEnhancementInspector(ctx:UIContext,state:AreaEnhancementState,allowed:boolean):string{
  const id=state.nextAreaEnhancementId,row=id?summary(ctx,id):undefined;
  if(!id||!row)return '<p class="next-area-empty">此强化当前不可查看。</p>';
  const {def,reveal,owned,name,description,effect,scope,status,price,reason,costs,enabled}=row,e=ctx.escapeHtml;
  const known=reveal.nameKnown&&reveal.utilityKnown;
  const packs=known?(def.affectorPackIds??[]).flatMap(ref=>{const pack=ctx.game.affectorEngine.getPack(ref);return pack?[pack]:[]}):[];
  const fallback=enhancementFallback(known?{...def,name}:undefined,packs);
  const effects=packs.flatMap(pack=>describeAffectorPack(pack,ctx.nameOf,{describeCondition:c=>describeCondition(c,ctx.nameOf),tagName:tag=>ctx.world.tagName(tag)}));
  const immediate=known&&def.autoApply?def.effects.map(value=>describeEffect(value,ctx.nameOf)):[];
  const condition=reveal.conditionKnown?renderConditionTree(buildConditionView(unlockCondition(def.revealTriggers),{
    nameOf:ctx.nameOf,formatNumber:ctx.formatNumber,style:'ui',evaluate:c=>conditionMet(c,ctx.game)
  }),e,true):'';
  const feedback=state.nextAreaEnhancementFeedback?.id===id?state.nextAreaEnhancementFeedback.text:undefined;
  const art=renderFallbackIconSlot(fallback,'next-area-spot-art',known?{part:'enhancement-detail:'+e(id),entity:'enhancement:'+e(id)}:undefined,ctx.game.pics);
  const purchase=owned?'':renderNextEnhancementPurchase(ctx,{id,name,price,enabled:allowed&&enabled,reason:allowed?reason:'请先完成当前剧情操作'});
  return `<div class="next-area-inspector next-area-enhancement-detail" data-next-enhancement-detail="${e(id)}" ${known?`data-next-visual-owner-kind="enhancement" data-next-visual-owner-id="${e(id)}" data-next-visual-owner-host="card"`:''}>
    ${renderAreaDetailHeader(ctx,{art,label:scope?'强化 / '+scope:'区域强化',name,status,description})}
    ${effect?`<section class="next-area-inspector-section"><h3>强化效果</h3><div class="next-area-detail-metrics">${detailMetric(ctx,'持续收益',effect)}</div></section>`:''}
    ${effects.length||immediate.length?`<section class="next-area-inspector-section"><h3>具体作用</h3>
      ${effects.length?`<ul class="next-area-detail-effects">${effects.map(line=>`<li>${e(line)}</li>`).join('')}</ul>`:''}
      ${immediate.length?`<h4>获得时</h4><ul class="next-area-detail-effects">${immediate.map(line=>`<li>${e(line)}</li>`).join('')}</ul>`:''}</section>`:''}
    <section class="next-area-inspector-section next-area-detail-payment"><h3>${owned?'已获得':'获取强化'}</h3>
      ${owned?'<p>已加入本轮强化，效果随正式规则生效。</p>':`<div class="next-area-detail-quote"><div><small>所需资源</small><strong>${e(price)}</strong></div><div class="next-area-facility-actions">${purchase}</div></div>
      ${costs?.length?`<div class="next-area-detail-metrics">${costs.map(c=>detailMetric(ctx,c.name,formatEconomyAmount(c.required),'持有 '+formatEconomyAmount(c.held)+(c.missing?' · 还差 '+formatEconomyAmount(c.missing):''))).join('')}</div>`:''}
      ${reason?`<p class="next-area-enh-note">${e(reason)}</p>`:''}`}
      ${feedback?`<p class="next-area-enh-feedback" role="status">${e(feedback)}</p>`:''}
    </section>
    <section class="next-area-inspector-section"><h3>获取条件</h3>${condition||`<p>${reveal.conditionKnown?'无额外条件':'尚未揭示'}</p>`}</section>
    ${known&&(def.maxStacks||def.irreversible)?`<p class="next-area-detail-note">${def.maxStacks?'最多叠加 '+def.maxStacks+' 次':''}${def.maxStacks&&def.irreversible?' · ':''}${def.irreversible?'获得后不可撤回':''}</p>`:''}
    ${known?renderEntityPresentationOptions(ctx,'enhancement',id):''}
  </div>`;
}
export function renderNextAreaEnhancements(ctx:UIContext,state:AreaEnhancementState,sources:readonly NextVisualStack[],allowed=true):string{
  const ids=nextVisibleEnhancementIds(ctx);
  const owned=ctx.view.unlockedEnhancements.filter(id=>ctx.game.registry.enhancements.get(id)?.attachment?.kind!=='global').length;
  const globals=[...ctx.game.registry.enhancements.values()].filter(e=>e.attachment?.kind==='global');
  const globalOwned=globals.filter(e=>ctx.view.unlockedEnhancements.includes(e.id)).length;
  return `<div class="next-area-enhancements" data-next-area-enhancements>${ids.map(id=>renderRow(ctx,state,id,sources.find(s=>s.part==='enhancement:'+id),allowed)).join('')||'<p class="next-area-empty">当前没有可查看的强化</p>'}</div>
  <div class="next-area-enh-tools">
    <button type="button" class="next-area-small" data-open-enh-manager data-next-enhancement-manager><span>强化与生效效果 · ${owned}</span></button>
    ${globals.length?`<button type="button" class="next-area-small" data-open-global-enh-select><span>星图强化 · ${globalOwned}/${globals.length}</span></button>`:''}
  </div>`;
}

/** Current-run ownership spans all areas; effect details come from the active
 * mounts, not every declared entry in a pack. Global ownership stays in Atlas. */
export function renderNextEnhancementManager(ctx:UIContext):string{
  const e=ctx.escapeHtml;
  const owned=ctx.view.unlockedEnhancements.flatMap(id=>{
    const def=ctx.game.registry.enhancements.get(id);
    return def&&def.attachment.kind!=='global'?[def]:[];
  });
  const ownedRows=owned.map(def=>{
    const display=resolveEntityPresentation(ctx,'enhancement',def.id);
    const detail=enhMultiplierLabel(ctx,def),name=display?.name??def.name;
    const description=display?.description??def.description;
    return `<article class="next-enhancement-overview-row"><div><strong>${e(name)}</strong><small>${e(scopeText(ctx,def))}</small>${description?`<p>${e(description)}</p>`:''}${detail?`<small>${e(detail)}</small>`:''}</div><button type="button" class="mini-action" data-remove-enh="${e(def.id)}"${def.irreversible?' disabled':''}>${def.irreversible?'不可撤回':'移除'}</button></article>`;
  }).join('');
  const active=ctx.view.activeAffectors.map(instance=>{
    const pack=ctx.game.affectorEngine.getMountPack(instance.instanceId);
    const source=ctx.nameOf(instance.host.kind,instance.host.id);
    const entries=pack?.entries.filter(entry=>instance.activeEntryIds.includes(entry.id))??[];
    const lines=entries.flatMap(entry=>{
      const text=describeAffectorEntry(entry,ctx.nameOf,{tagName:tag=>ctx.world.tagName(tag)});
      return [
        ...(text==='(无效果)'?[]:[text]),
        ...(entry.areaConnections??[]).map(edge=>`${ctx.nameOf('area',edge.fromAreaId)} ${edge.direction==='twoWay'?'↔':'→'} ${ctx.nameOf('area',edge.toAreaId)}`),
        ...(entry.areaTransitNetworks??[]).map(network=>`${network.name} · ${network.areaIds.map(id=>ctx.nameOf('area',id)).join('、')}`),
      ];
    });
    return `<article class="next-enhancement-overview-row"><div><strong>${e(source)}</strong><small>${instance.activeEntryIds.length} 项生效</small>${lines.length?`<ul>${lines.map(line=>`<li>${e(line)}</li>`).join('')}</ul>`:''}</div><span class="next-enhancement-active">生效中</span></article>`;
  }).join('');
  return `<div class="next-enhancement-overview"><section><h3>已获得强化 · ${owned.length}</h3><p>包含本轮所有区域和设施的强化。移除可撤回强化后，其持续效果不再生效。</p>${ownedRows||'<p>本轮尚未获得区域或设施强化。</p>'}</section><section><h3>当前生效效果 · ${ctx.view.activeAffectors.length}</h3>${active||'<p>当前没有生效中的附加效果。</p>'}</section></div>`;
}
