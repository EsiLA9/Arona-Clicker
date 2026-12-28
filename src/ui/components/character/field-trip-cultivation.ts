import {tripRowLabel} from '../../../arona-clicker/contracts/map/field-trip-presentation';
import {fieldTripEffectText} from '../../../arona-clicker/contracts/map/field-trip';
import type {UIContext} from '../../runtime/context';
import {renderTripCardFace} from '../map/field-trip-page';

/** Cultivation and departure resolve identical owned card sources. The
 * declaration, not a duplicate UI table, supplies names, effects and cost. */
export function renderFieldTripCultivation(ctx:UIContext,variantId:string):string{
  const {escapeHtml:e}=ctx;
  const map=[...ctx.game.registry.maps.values()].find(row=>row.fieldTrip);
  if(!map?.fieldTrip)return '<p>当前内容包没有可用的调查路线。</p>';
  const seat=ctx.game.mapRun.getFieldTripParty(map.id,variantId).find(row=>row.variantId===variantId);
  if(!seat)return '<p>此形态当前未持有或不可培养；其他角色服务保持原样。</p>';
  const cards=map.fieldTrip.cards.filter(card=>seat.cards?.includes(card.id));
  const groups=[{kind:'normal',name:'普通行动'},{kind:'skill',name:'技能行动'}] as const;
  return `<section class="trip-browse"><p>当前形态的可用行动 · 点击卡牌查看来源、效果与适用场景。</p>${groups.map(group=>{
    const rows=cards.filter(card=>card.kind===group.kind);
    return `<h4>${group.name} <small>${rows.length}</small></h4><div class="trip-browse-grid">${rows.map(card=>{
      const source=seat.sources?.[card.id]??'已声明来源';
      const themes=card.themes?.join('、')??'不限场景';
      const target=card.target.kind==='owner'?'自身':card.target.kind==='self'?'本牌':card.target.kind==='otherCard'?'其他行动牌':card.target.side==='ally'?'队友':'场景对象';
      return `<details class="trip-browse-tile"><summary>${renderTripCardFace(ctx,{name:card.name,kind:card.kind,description:card.description??'',source,cost:card.cost,gain:card.gain??0,effect:card.effect,effectText:fieldTripEffectText(card.actions)},e(target),'',undefined,{art:card.art})}</summary><div class="trip-browse-description"><strong>${e(card.name)}</strong><p>${e(card.description??'')}</p><small>预期效果 · ${e(fieldTripEffectText(card.actions))}</small><small>来源 · ${e(source)}</small><small>站位 · ${card.row&&card.row!=='any'?tripRowLabel(card.row):'前后排通用'}</small><small>适用 · ${e(themes)}</small><small>目标 · ${e(target)}${card.target.retarget?' · 可调整':''}</small></div></details>`;
    }).join('')||'<p class="trip-empty">暂无此类行动。</p>'}</div>`;
  }).join('')}</section>`;
}
