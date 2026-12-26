import type { UIContext } from '../../runtime/context';
import type { PanelState } from '../../workspace/panel-state';
import type { WorkspaceRoute } from '../../workspace/workspace-router';
import type { NextPageRefresh } from '../../workspace/game-page-contracts';
import { updateRegion } from '../../workspace/next-region-patch';
import { renderNextGameHud } from '../shared/next-game-hud';
import { renderTripCardFace } from '../map/field-trip-page';
import { tripCardArtFamily } from '../map/field-trip-card-art';
import { tripActorArt } from '../map/field-trip-illustrations';
import {tripRowLabel,tripCardCopy,tripSkinNames} from '../../../arona-clicker/contracts/map/field-trip-presentation';
import { fieldTripEffectText } from '../../../arona-clicker/contracts/map/field-trip';
import { renderCharacterPanel } from './contacts';
import { renderFieldTripGear } from './field-trip-gear';

function projection(ctx:UIContext,variantId:string){
  const map=[...ctx.game.registry.maps.values()].find(row=>row.fieldTrip);
  const seat=ctx.game.mapRun.getFieldTripParty(map?.id,variantId).find(row=>row.variantId===variantId);
  return {map,seat,variant:ctx.game.rosterSystem.getVariant(variantId)};
}
type TrainingView=ReturnType<typeof projection>;
const grades=['F','E','D','C','B','A','S','SS','SSS'];
const attributes=['体能','力量','灵巧','感知','思考','交涉'];
const effects=[['damage','攻击'],['shield','掩护'],['heal','治疗'],['investigate','调查'],['observe','观察'],['persuade','交涉'],['energy','回复'],['interrupt','打断'],['neutral','其他']];

function cardShelf(ctx:UIContext,v:TrainingView):string {
  if(!v.map?.fieldTrip||!v.seat)return '<p class="training-empty">当前形态没有可用调查行动。</p>';
  const e=ctx.escapeHtml,owned=new Set(v.seat.cards??[]);
  const cards=v.map.fieldTrip.cards.filter(c=>owned.has(c.id));
  const skins=[...new Set(v.map.fieldTrip.locations.flatMap(l=>l.scenes.map(s=>s.skin)))].filter(s=>s&&s!=='standard');
  const groups=[{kind:'normal',title:'普通行动'},{kind:'skill',title:'技能行动'}] as const;
  return groups.map(group=>{
    const rows=cards.filter(c=>c.kind===group.kind);
    return `<section class="training-card-group" data-training-card-kind="${group.kind}"><h4>${group.title}<small>${rows.length} 张</small></h4><div class="trip-browse-grid">${rows.map(card=>{
      const source=v.seat!.sources?.[card.id]??'已声明来源';
      const target=card.target.kind==='owner'?'自身':card.target.kind==='self'?'本牌':card.target.kind==='otherCard'?'其他行动牌':card.target.side==='ally'?'队友':'场景对象';
      const face={...card,description:card.description??'',source,gain:card.gain??0,effectText:fieldTripEffectText(card.actions)};
      return `<details class="training-card trip-browse-tile" data-ui-key="${e(card.id)}" data-training-card-row="${card.row??'any'}" data-training-card-art="${tripCardArtFamily(face)}"><summary aria-label="${e(card.name)}">${renderTripCardFace(ctx,face,e(target))}<span class="training-rank-badge">${card.row&&card.row!=='any'?tripRowLabel(card.row):'通用'}</span><span class="training-card-large-note">${e(card.description??'')}<small>${e(source)}</small></span></summary><div class="training-card-note"><p>${e(card.description??'')}</p><small>${e(face.effectText)}</small><small>来源 · ${e(source)}</small><small>适用 · ${e(card.themes?.join('、')??'不限场景')}</small><small>站位 · ${card.row&&card.row!=='any'?tripRowLabel(card.row):'前后排通用'}</small>
      ${skins.map(s=>{const copy=tripCardCopy(s,card.name,card.description);return `<small>${tripSkinNames[s!]} · ${e(copy.name)}（${e(fieldTripEffectText(card.actions,s))}）</small><p>${e(copy.description)}</p>`;}).join('')}</div></details>`;
    }).join('')||'<p class="training-empty">暂未取得该类行动。</p>'}</div></section>`;
  }).join('');
}

function baseAttributes(ctx:UIContext,v:TrainingView):string{
  if(!v.map?.fieldTrip||!v.seat)return '';
  const {party}=v.map.fieldTrip;
  const stats=v.seat.stats??party.stats;
  const unit=party.unit;
  const safe=stats?.length===6&&stats.every(x=>Number.isSafeInteger(x)&&x>=0);
  const values=safe?stats!:undefined;
  const source=v.seat.stats?'当前形态的出发属性':'本次路线的基础模板';
  return `<section class="training-attributes"><h3>基础属性</h3><small>${ctx.escapeHtml(v.map.name)} · ${values?source:'本次路线的出发单位模板'}</small>
    ${values?`<div class="training-grade-scale">${grades.map((g,i)=>`<span data-grade="${g}">${g}<small>${i*100}</small></span>`).join('')}</div>
      <div class="training-attribute-list">${attributes.map((name,i)=>`<div data-stat="${i}"><strong class="training-stat-chip">${name}</strong><i><i style="width:${Math.min(100,values[i]/9)}%"></i></i><b>${grades[Math.min(8,Math.floor(values[i]/100))]}</b><data>${values[i]}</data></div>`).join('')}</div>`:
      `<dl class="training-runtime-values">${[ ['生命',unit.hp],['防御',unit.defense],['速度',unit.speed],['技力上限',unit.capacity],['初始技力',unit.sCost],['技力恢复',unit.regen] ].filter(([,value])=>value!==undefined).map(([label,value])=>`<dt>${label}</dt><dd>${value}</dd>`).join('')}</dl>`}
    ${!v.seat.stats&&values?'<p>路线统一提供，非学生已培养数值。</p>':''}</section>`;
}
function profile(ctx:UIContext,variantId:string,v:TrainingView):string{
  const e=ctx.escapeHtml;
  const name=v.seat?.name??v.variant?.displayName??'学生';
  const level=ctx.game.rosterSystem.getOwned(ctx.game.state,variantId)?.level;
  const art=v.seat?.portrait?`<img src="${e(v.seat.portrait)}" alt="">`:tripActorArt('student',variantId,v.map?.id??'');
  return `<div class="training-student"><div>${art}</div><span><strong>${e(name)}</strong><small>${e(v.variant?.school??'')}${level===undefined?'':` · <span data-contact-level="${e(variantId)}">Lv.${level}</span>`}</small></span></div>
    ${baseAttributes(ctx,v)}<div class="training-progress-projection">${renderCharacterPanel(ctx,variantId,false)}</div>`;
}

/** Only the migrated training mode is new. Existing story mode remains on
 * the same character workspace/route with its original implementation. */
export function renderNextTrainingPage(ctx:UIContext,state:PanelState,route:WorkspaceRoute):string {
  const variantId=route.kind==='character'?route.variantId:'',v=projection(ctx,variantId),e=ctx.escapeHtml;
  return `<main class="next-area-page next-training-page" data-next-training-page data-character-variant="${e(variantId)}">
    ${renderNextGameHud((v.seat?.name??v.variant?.displayName??'学生')+' · 培养',{back:{label:'返回',attrs:'data-character-workspace-leave data-workspace-back'},extraTools:'<button class="next-area-small" type="button" data-character-pane="story"><span>学生故事</span></button>'})}
    <div class="next-area-layout training-layout">
      <aside class="next-area-column training-column" data-next-motion-clip="training-gear"><header class="training-column-head"><h2>携带装备</h2></header><div class="training-scroll" data-ui-scroll-key="training-gear" data-training-gear data-character-owner="${e(variantId)}">${renderFieldTripGear(ctx,variantId)}</div></aside>
      <section class="next-area-column training-column training-card-shelf" data-next-motion-clip="training-cards"><header class="training-column-head"><h2>行为卡组</h2><span class="training-size-choices" role="group" aria-label="卡牌尺寸"><label><input type="radio" name="training-card-size" value="small" checked><span>小卡</span></label><label><input type="radio" name="training-card-size" value="large"><span>大卡</span></label></span></header>
        <div class="training-card-toolbar"><small>${e(v.map?.name??'探索行动')}</small><select aria-label="效果分类" data-training-effect-filter><option value="">全部效果</option>${effects.map(([key,label])=>`<option value="${key}">${label}</option>`).join('')}</select><select aria-label="行为性质" data-training-kind-filter><option value="">全部行为</option><option value="normal">普通</option><option value="skill">技能</option></select><select aria-label="站位筛选" data-training-row-filter><option value="">全部站位</option><option value="front">前排可用</option><option value="back">后排可用</option><option value="any">仅通用</option></select></div>
        <div class="training-scroll trip-browse" data-ui-scroll-key="training-cards" data-training-cards>${cardShelf(ctx,v)}</div>
      </section>
      <aside class="next-area-column training-column" data-next-motion-clip="training-profile"><header class="training-column-head"><h2>角色成长</h2></header><div class="training-scroll" data-ui-scroll-key="training-profile" data-training-profile data-character-owner="${e(variantId)}">${profile(ctx,variantId,v)}</div></aside>
    </div>
  </main>`;
}

/** Keep the filters, size controls and card collection's independent scroll
 * owner mounted. Growth/gear receipts reproject only their actual regions. */
export function refreshNextTrainingPage(root:HTMLElement,ctx:UIContext,update:NextPageRefresh):void{
  if(update.route.kind!=='character'||root.dataset.characterVariant!==update.route.variantId)return;
  const id=update.route.variantId,v=projection(ctx,id);
  const keepDisclosures=(selector:string,markup:string)=>{
    const live=root.querySelector<HTMLElement>(selector);
    const remembered=new Map(Array.from(live?.querySelectorAll<HTMLDetailsElement>('details[data-ui-key]')??[],el=>[el.dataset.uiKey,el.open]));
    updateRegion(live,markup,update,(_,fresh)=>{
      fresh.querySelectorAll<HTMLDetailsElement>('details[data-ui-key]').forEach(el=>{
        const previous=remembered.get(el.dataset.uiKey);if(previous!==undefined)el.open=previous;
      });
      return false;
    });
  };
  keepDisclosures('[data-training-gear]',renderFieldTripGear(ctx,id));
  keepDisclosures('[data-training-cards]',cardShelf(ctx,v));
  updateRegion(root.querySelector('[data-training-profile]'),profile(ctx,id,v),update);
}
