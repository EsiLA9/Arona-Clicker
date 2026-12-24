import type { UIContext } from '../../runtime/context';
import type { PanelState } from '../../workspace/panel-state';
type AreaEnhancementState = Pick<PanelState, 'nextAreaEnhancementId' | 'nextAreaEnhancementFeedback'>;

import type { EnhancementDef } from '../../../data-services/contracts/enhancement';
import { visibleEnhancementCardIds,enhMultiplierLabel } from '../inventory/enhancements';
import { getEnhancementReveal,describeCondition,conditionMet } from '../tooltip/tooltip';
import { resolveEntityPresentation,renderEntityPresentationOptions } from '../presentation/entity-presentation';
import { unlockCondition } from '../../../engine/visibility/reveal';
import { describeAffectorPack,describeEffect } from '../../../engine/effect/affector-text';
import { buildConditionView,renderConditionTree } from '../../presentation/condition-presentation';
import { numericAmount } from '../../../arona-clicker/services/economy/payment-authorization';
import { formatEconomyAmount } from '../tooltip/economy-format';
import { buildNextVisualStacks,type NextVisualStack } from './next-visual-layers';

export function enhancementHere(ctx:UIContext,enh:EnhancementDef):boolean{
  const att=enh.attachment;
  return !att||att.kind==='area'&&att.areaId===ctx.view.currentAreaId||att.kind==='init'&&att.initId===ctx.view.activeInit;
}
export function nextVisibleEnhancementIds(ctx:UIContext):string[]{
  const available=visibleEnhancementCardIds(ctx);
  const owned=ctx.view.unlockedEnhancements.filter(id=>{
    const def=ctx.game.registry.enhancements.get(id);
    return def&&enhancementHere(ctx,def);
  });
  return [...available,...owned.filter(id=>!available.includes(id))];
}
export function nextEnhancementVisuals(ctx:UIContext):NextVisualStack[]{
  return nextVisibleEnhancementIds(ctx).flatMap(id=>{
    const def=ctx.game.registry.enhancements.get(id)!;
    const revealed=getEnhancementReveal(ctx,def);
    const display=revealed.nameKnown&&revealed.utilityKnown?resolveEntityPresentation(ctx,'enhancement',id):undefined;
    return buildNextVisualStacks(ctx,{kind:'enhancement',id},revealed.nameKnown&&revealed.utilityKnown?(display?display.theme:def.theme):undefined);
  });
}
function scopeText(ctx:UIContext,def:EnhancementDef):string{
  const att=def.attachment;
  if(att?.kind==='area')return ctx.nameOf('area',att.areaId);
  if(att?.kind==='init')return ctx.nameOf('init',att.initId);
  return '各区域可获取';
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
function renderRow(ctx:UIContext,state:AreaEnhancementState,id:string,stack:NextVisualStack|undefined):string{
  const row=summary(ctx,id);
  if(!row)return '';
  const {def,reveal,owned,name,description,effect,scope,status,price,reason,costs,enabled}=row,e=ctx.escapeHtml;
  const open=state.nextAreaEnhancementId===id;
  const effects=open&&reveal.utilityKnown?(def.affectorPackIds??[]).flatMap(ref=>{
    const pack=ctx.game.affectorEngine.getPack(ref);
    return pack?describeAffectorPack(pack,ctx.nameOf,{describeCondition:c=>describeCondition(c,ctx.nameOf),tagName:tag=>ctx.world.tagName(tag)}):[];
  }):[];
  const condition=open?renderConditionTree(buildConditionView(unlockCondition(def.revealTriggers),{
    nameOf:ctx.nameOf,formatNumber:ctx.formatNumber,style:'ui',evaluate:c=>conditionMet(c,ctx.game)
  }),e,reveal.conditionKnown):'';
  const feedback=state.nextAreaEnhancementFeedback?.id===id?state.nextAreaEnhancementFeedback.text:undefined;
  const detail=!open?'':`<div class="next-area-enhancement-detail" data-next-enhancement-detail="${e(id)}">
    ${description?`<p>${e(description)}</p>`:''}
    ${scope?`<div class="next-area-enh-line"><span>获取范围</span><strong>${e(scope)}</strong></div>`:''}
    <div class="next-area-enh-line"><span>解锁条件</span><div>${condition||e(reveal.conditionKnown?'无额外条件':'尚未揭示')}</div></div>
    ${effects.length?`<div class="next-area-enh-effects"><strong>持续效果</strong><ul>${effects.map(line=>`<li>${e(line)}</li>`).join('')}</ul></div>`:''}
    ${reveal.utilityKnown&&def.autoApply&&def.effects.length?`<div class="next-area-enh-effects"><strong>获得时执行</strong><ul>${def.effects.map(effect=>`<li>${e(describeEffect(effect,ctx.nameOf))}</li>`).join('')}</ul></div>`:''}
    ${reveal.utilityKnown&&def.maxStacks?`<div class="next-area-enh-line"><span>声明叠加上限</span><span>${def.maxStacks}</span></div>`:''}
    ${reveal.utilityKnown&&def.irreversible?'<p class="next-area-enh-note">获得后不可撤回。</p>':''}
    ${owned?'<p class="next-area-enh-note">已加入本轮强化，效果随正式规则生效。</p>'
      :`<div class="next-area-enh-costs">${costs?.map(c=>`<div class="next-area-enh-line"><span>${e(c.name)} · ${e(formatEconomyAmount(c.required))}</span><span>${e('持有 '+formatEconomyAmount(c.held)+(c.missing?' · 还差 '+formatEconomyAmount(c.missing):''))}</span></div>`).join('')??''}</div>
      <button type="button" class="next-area-small next-area-enh-buy" data-purchase-enh="${e(id)}"${enabled?'':' disabled'}><span>购买 · ${e(price)}</span></button>
      ${reason?`<p class="next-area-enh-note">${e(reason)}</p>`:''}`}
    ${feedback?`<p class="next-area-enh-feedback" role="status">${e(feedback)}</p>`:''}
    ${reveal.utilityKnown?renderEntityPresentationOptions(ctx,'enhancement',id):''}
  </div>`;
  return `<article class="next-area-enh-row" data-ui-key="enh:${e(id)}" data-next-motion-piece="ledger-enh:${e(id)}" data-next-enhancement-row="${e(id)}" ${reveal.utilityKnown&&reveal.nameKnown?`data-next-visual-owner-kind="enhancement" data-next-visual-owner-id="${e(id)}" data-next-visual-owner-host="card"`:''}>
    <button type="button" class="next-area-enh-head" data-next-enhancement-open="${e(id)}" aria-expanded="${open}">
      ${stack&&stack.source!=='none'&&stack.layers.length?`<span class="next-area-enh-art next-area-image-slot" data-next-image-part="enhancement:${e(id)}" data-next-image-entity="enhancement:${e(id)}" data-next-image-fallback="none" aria-hidden="true"></span>`:''}<strong>${e(name)}</strong><span class="next-area-enh-status">${e(status)}</span><small>${e(description||effect||(reveal.utilityKnown?'效果详见详情':'信息未揭示'))}</small>
      <span class="next-area-enh-price">${owned?'已激活':e(price)}</span><svg viewBox="0 0 24 24" aria-hidden="true" height="16" width="16" fill="none" stroke="currentColor" stroke-width="2"><path d="M9 5l7 7-7 7"/></svg>
    </button>${detail}</article>`;
}
export function renderNextAreaEnhancements(ctx:UIContext,state:AreaEnhancementState,sources:readonly NextVisualStack[]):string{
  const ids=nextVisibleEnhancementIds(ctx);
  const owned=ctx.view.unlockedEnhancements.filter(id=>ctx.game.registry.enhancements.get(id)?.attachment?.kind!=='global').length;
  const globals=[...ctx.game.registry.enhancements.values()].filter(e=>e.attachment?.kind==='global');
  const globalOwned=globals.filter(e=>ctx.view.unlockedEnhancements.includes(e.id)).length;
  return `<div class="next-area-enhancements" data-next-area-enhancements>${ids.map(id=>renderRow(ctx,state,id,sources.find(s=>s.part==='enhancement:'+id))).join('')||'<p class="next-area-empty">当前没有可查看的强化</p>'}</div>
  <div class="next-area-enh-tools">
    <button type="button" class="next-area-small" data-open-enh-manager><span>管理已获得强化 · ${owned}</span></button>
    ${globals.length?`<button type="button" class="next-area-small" data-open-global-enh-select><span>全局强化 · ${globalOwned}/${globals.length}</span></button>`:''}
  </div>`;
}