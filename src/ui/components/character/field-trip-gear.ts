import type { UIContext } from '../../runtime/context';
import type { GearSlotView } from '../../../arona-clicker/contracts/progression/gear-query';
import { renderGearSlotCard } from './contacts';
import { safeImageUrl } from '../../presentation/next-surfaces';

const categories:Readonly<Record<string,string>>={attack:'攻击',defense:'防御',special:'特殊'};

function gearArt(ctx:UIContext,slot:GearSlotView):string{
  const kind=slot.kind;
  const path=kind==='attack'
    ? '<path d="M5 18 13 5h14l9 13v7H5zM13 6l4 12m10-12-4 12M5 21h31"/>'
    :kind==='defense'
    ? '<path d="M20 4 35 11v12q-1 10-15 16Q6 33 5 23V11zM11 17h18m-13 6 4 5 7-8"/>'
    :'<path d="M11 8h18v30H11zM16 3h8v5M16 15h8m-4-4v8M15 26h10M15 30h7"/>';
  const src=ctx.game.pics.urlOf(ctx.game.gearSystem.getDef(slot.gearId)?.iconPicId);
  const image=safeImageUrl(src)?`<img alt="" draggable="false" loading="lazy" src="${ctx.escapeHtml(src)}" class="trip-gear-picture" onerror="this.remove()">`:'';
  return `<svg aria-hidden="true" viewBox="0 0 40 42" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${path}</svg>`+image;
}

/** A Next/Afterclass-style view of the actual fixed progression gear slots.
 * No synthetic loadout is created: writes stay on the existing GrowthActionPort. */
export function renderFieldTripGear(ctx:UIContext,variantId:string):string {
  const e=ctx.escapeHtml;
  if(!ctx.game.rosterSystem.getOwned(ctx.game.state,variantId))return '<section class="trip-gear-console gear-slots" aria-label="携带装备"><p class="trip-gear-empty">尚未持有该形态。</p></section>';
  const rows=ctx.game.gearSystem.viewOf(ctx.game.state,variantId);
  const map=[...ctx.game.registry.maps.values()].find(row=>row.fieldTrip);
  const linked=map?.fieldTrip?.cards.filter(card=>map.fieldTrip!.party.cardIds.includes(card.id))??[];
  const openIndex=rows.find(row=>!row.equipped)?.slotIndex??rows[0]?.slotIndex;
  const slotMarkup=rows.map(slot=>{
    const def=ctx.game.gearSystem.getDef(slot.gearId);
    const title=def?.name??slot.gearName;
    const cards=linked.filter(card=>card.gearIds?.includes(slot.gearId));
    return `<details class="trip-gear-choice" data-ui-key="gear:${slot.slotIndex}" name="trip-gear-${e(variantId)}" ${slot.slotIndex===openIndex?'open':''}>
      <summary class="trip-gear-summary"><span class="trip-gear-icon" data-gear-kind="${e(slot.kind)}">${gearArt(ctx,slot)}</span>
        <span><small>${e(categories[slot.kind]??slot.kind)}槽位</small><strong>${e(title)}</strong></span>
        <span class="trip-gear-slot-status">${slot.equipped?'T'+slot.tier+' · Lv.'+slot.level:'未装配'}</span></summary>
      <div class="trip-gear-edit">${def?.description?`<p class="trip-gear-desc">${e(def.description)}</p>`:''}
        ${cards.length?`<div class="trip-gear-links"><small>${slot.equipped?'装备关联行动':'装配后提供行动来源'}</small><div>${cards.map(card=>`<b>${e(card.name)}</b>`).join('')}</div></div>`:''}
        ${renderGearSlotCard(ctx,variantId,slot)}
      </div>
    </details>`;
  }).join('');
  const equipped=rows.filter(row=>row.equipped);
  return `<section class="trip-gear-console gear-slots" aria-label="携带装备">
    <div class="trip-gear-config"><header><b>装备选择</b><small>${rows.length} 个槽位</small></header>
      ${slotMarkup||'<p class="trip-gear-empty">该形态没有声明装备槽位。</p>'}
    </div>
    <div class="trip-gear-list"><header><b>携带装备</b><small>${equipped.length} 件</small></header>
      ${equipped.map(slot=>{
        const cards=linked.filter(card=>card.gearIds?.includes(slot.gearId));
        return `<article class="trip-gear-owned"><span class="trip-gear-icon" data-gear-kind="${e(slot.kind)}">${gearArt(ctx,slot)}</span><div><strong>${e(slot.gearName)}</strong><small>T${slot.tier} · Lv.${slot.level}</small><small>${cards.length?cards.map(card=>e(card.name)).join(' · '):'未声明调查行动'}</small></div></article>`;
      }).join('')||'<p class="trip-gear-empty">尚未装配装备。</p>'}
    </div></section>`;
}
