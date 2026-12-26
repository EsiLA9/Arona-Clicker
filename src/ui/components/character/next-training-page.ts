import {refreshTrainingShelf,type TrainingCopy} from './training-shelf';
import {renderAvatarSvg} from '../../presentation/avatar-renderer';
import {describeWearableBenefits} from '../inventory/wearable-benefits';
import {historicalCharacterFields,spentMaterialsLabel} from './character-history';
import {renderOverlayViewport} from '../../interaction/overlay-scrollbar';
import {profileSky,affectionBadge} from './next-student-banner';
import type { UIContext } from '../../runtime/context';
import type { PanelState } from '../../workspace/panel-state';
import type { WorkspaceRoute } from '../../workspace/workspace-router';
import type { NextPageRefresh } from '../../workspace/game-page-contracts';
import { updateRegion } from '../../workspace/next-region-patch';
import { renderNextGameHud } from '../shared/next-game-hud';
import {renderTripCardFace,tripCardThemeSummary,tripCardTargetFamily} from '../map/field-trip-page';
import { tripCardArtFamily } from '../map/field-trip-card-art';
import { tripActorArt } from '../map/field-trip-illustrations';
import {tripWord,tripRowLabel,tripThemeCopy,tripThemeKeywords,tripThemeName,tripSkinNames} from '../../../arona-clicker/contracts/map/field-trip-presentation';
import {tripGrades as grades,tripCardRank,tripRankedActions} from '../../../arona-clicker/contracts/map/field-trip-rank';
import { fieldTripEffectText } from '../../../arona-clicker/contracts/map/field-trip';
import { renderCharacterPanel } from './contacts';
import { renderFieldTripGear } from './field-trip-gear';

function projection(ctx:UIContext,variantId:string){
  const map=[...ctx.game.registry.maps.values()].find(row=>row.fieldTrip);
  const seat=ctx.game.mapRun.getFieldTripParty(map?.id,variantId).find(row=>row.variantId===variantId);
  return {map,seat,variant:ctx.game.rosterSystem.getVariant(variantId)};
}
type TrainingView=ReturnType<typeof projection>;
const attributes=['体能','力量','灵巧','感知','思考','交涉'];
const effects=[['damage','攻击'],['shield','掩护'],['heal','治疗'],['investigate','调查'],['observe','观察'],['persuade','交涉'],['energy','回复'],['interrupt','打断'],['neutral','其他']];

function trainingThemes(v:TrainingView){
  const scenes=v.map?.fieldTrip?.locations.flatMap(l=>l.scenes).filter(s=>s.goal.kind!=='end')??[];
  const keys=[...new Set(scenes.flatMap(s=>s.themes))];
  // Reserved action qualifiers are not separate narration styles.
  const semantic=keys.filter(key=>!['调查','警戒','近身操作'].includes(key));
  const ordered=[...tripThemeKeywords.filter(key=>semantic.includes(key)),...semantic.filter(key=>!tripThemeKeywords.some(t=>t===key))];
  return (ordered.length?ordered:keys).map(id=>{
    const matching=scenes.filter(s=>s.themes.includes(id));
    const skins=[...new Set(matching.map(s=>s.skin??'standard'))];
    const skin=skins.includes('standard')?'standard':skins[0]??'standard';
    return {id,skin,label:tripThemeName(id)+(skin==='standard'?'':' · '+tripSkinNames[skin]),matching};
  });
}

function cardShelf(ctx:UIContext,v:TrainingView):string {
  if(!v.map?.fieldTrip||!v.seat)return '<p class="training-empty">当前形态没有可用调查行动。</p>';
  const e=ctx.escapeHtml,owned=new Set(v.seat.cards??[]);
  const cards=v.map.fieldTrip.cards.filter(c=>owned.has(c.id));
  const available=trainingThemes(v),stats=v.seat.stats??v.map.fieldTrip.party.stats;
  const groups=[{kind:'normal',title:'普通行动'},{kind:'skill',title:'技能行动'}] as const;
  return groups.map(group=>{
    const rows=cards.filter(c=>c.kind===group.kind);
    return `<section class="training-card-group" data-training-card-kind="${group.kind}"><h4>${group.title}<small>${rows.length} 张</small></h4><div class="trip-browse-grid">${rows.map(card=>{
      const source=v.seat!.sources?.[card.id]??'已声明来源';
      const rank=tripCardRank(card,stats),{parts,grade,index,maxIndex}=rank;
      const face={...card,description:card.description??'',source,gain:card.gain??0,effectText:fieldTripEffectText(tripRankedActions(card,index))};
      const explicit=available.filter(theme=>card.themes?.includes(theme.id));
      const contexts=explicit.length?explicit:available.filter(theme=>!card.themes?.length||theme.matching.some(s=>card.themes!.some(t=>s.themes.includes(t))));
      const grouped=new Map<string,TrainingCopy>();
      for(const context of [undefined,...contexts]){
        const skin=context?.skin??'standard';
        const scalable=card.rank?.scale&&index>=0;
        const first=scalable?0:index,last=scalable?maxIndex:index;
        const levels=Array.from({length:last-first+1},(_,step)=>({
          grade:grades[first+step]??'',effect:fieldTripEffectText(tripRankedActions(card,first+step),skin)
        }));
        const shape={...tripThemeCopy(context?.id,skin,card.name,card.description),levels,current:index-first,
          row:card.row&&card.row!=='any'?tripRowLabel(card.row,skin):'通用',energy:tripWord(skin,'技力'),target:tripCardTargetFamily(card,context?.id)};
        const key=JSON.stringify(shape),existing=grouped.get(key);
        if(existing){
          existing.keys.push(context?.id??'');
          if(context)existing.label=existing.label==='基础说明'?context.label:existing.label+' / '+context.label;
        }else grouped.set(key,{...shape,keys:[context?.id??''],label:context?.label??'基础说明'});
      }
      const copies=[...grouped.values()];
      const family=tripCardThemeSummary(contexts.map(context=>context.id))||'通用';
      return `<button type="button" class="training-card trip-browse-tile" data-ui-key="${e(card.id)}" data-training-card-row="${card.row??'any'}" data-training-card-art="${tripCardArtFamily(face)}" data-copies="${e(JSON.stringify(copies))}" data-grade="${grade}" data-stat="${parts[0]?.stat??''}" data-secondary="${parts[1]?.stat??''}" data-training-family="${e(family)}" aria-expanded="false">
        ${renderTripCardFace(ctx,face,copies[0].target,'',undefined,{rank,
          detail:`<span class="preview-copy" title="${e(copies[0].description)}">${e(copies[0].description)}</span><span class="training-provenance"><small class="training-rank-badge" ${copies[0].row==='通用'?'hidden':''}>${e(copies[0].row)}</small><small class="preview-source" title="来源 · ${e(source)}">${e(source)}</small></span>`})}
        <span class="training-card-memo"><small class="training-card-themes" title="${e(family)}">${e(family)}</small></span></button>`;
    }).join('')}</div><p class="training-empty" ${rows.length?'hidden':''}>没有匹配的行动。</p></section>`;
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
const equipmentArt=`<svg class="training-equipment-art" viewBox="0 0 200 126" aria-hidden="true">
  <ellipse cx="103" cy="109" rx="71" ry="8" fill="#275e88" opacity=".13"/>
  <g transform="rotate(-8 102 67)" stroke="#36587b" stroke-width="4" stroke-linejoin="round">
    <path d="M77 36V19h48v17" fill="none" stroke-width="9"/>
    <rect x="33" y="33" width="136" height="72" rx="10" fill="#8fc7ea"/>
    <rect x="33" y="33" width="136" height="37" rx="10" fill="#f6fcff"/>
    <path d="M40 89h122" stroke="#61add9" stroke-width="7"/>
    <rect x="52" y="58" width="16" height="24" rx="3" fill="#ffe83f"/>
    <rect x="134" y="58" width="16" height="24" rx="3" fill="#ffe83f"/>
    <path d="M95 40h13v8h8v12h-8v8H95v-8h-8V48h8Z" fill="#46bcf3" stroke="none"/>
  </g>
  <path fill="#fff" d="m30 12 4 12 12 4-12 4-4 12-4-12-12-4 12-4zm142 59 3 9 9 3-9 3-3 9-3-9-9-3 9-3z"/>
</svg>`;
function gearPanel(ctx:UIContext,id:string):string {
  const {game,escapeHtml:e}=ctx, colors=game.colorEquipmentSystem;
  const owner=game.rosterSystem.getOwned(game.state,id);
  const gear=renderFieldTripGear(ctx,id);
  if(!owner)return gear;
  const current=owner.colorEquipment;
  const items=colors.ownedEquipments(game.state).filter(item=>item.id!==current);
  const worn=current?colors.getDef(current):undefined;
  if(worn)items.unshift(worn);
  const rows=items.map(item=>{
    const group=colors.groupOf(item.id),active=item.id===current;
    const art=group?renderAvatarSvg(group.compositionType,colors.avatarColors(item.id),40):'';
    return `<article class="training-color-row"><span>${art}</span>
      <div><strong>${e(item.name)}</strong><small>${e(describeWearableBenefits(ctx,item))}</small></div>
      <button type="button" class="next-area-small" ${active?'data-unequip-equipment':'data-equip-equipment="'+e(item.id)+'"'}><span>${active?'卸下':'装备'}</span></button></article>`;
  }).join('');
  return `${gear}<details class="training-colors" data-ui-key="color-gear" open>
    <summary>色彩装备 <small>${worn?'已装备':'未装备'}</small></summary>
    ${rows||'<p class="training-empty">暂无色彩装备</p>'}</details>`;
}

function historyPanels(ctx:UIContext,id:string){
  const stats=ctx.game.statsService.characterStatistics('global',{kind:'variant',id});
  const fields=stats?.acquisitions?historicalCharacterFields(stats):{};
  const row=(key:string,label:string)=>`<div><dt>${label}</dt><dd data-character-${key}>${ctx.escapeHtml((fields as Record<string,string>)[key]??'—')}</dd></div>`;
  const panel=(title:string,body:string)=>renderOverlayViewport('training-scroll training-history','aria-label="'+title+'"',
    `<h3>${title}</h3><dl>${body}</dl>`);
  return [
    panel('获得与突破',row('acquisitions','实获次数')+row('fragments','突破消耗碎片')),
    panel('培养投入',row('applied-exp','累计等级经验')+row('affection-exp','累计好感经验')+
      `<div><dt>已使用装备材料</dt><dd data-character-spent-materials>${stats?ctx.escapeHtml(spentMaterialsLabel(ctx,stats)):'—'}</dd></div>`),
    panel('成长峰值',row('peak-level','最高等级')+row('peak-stars','最高星级')+row('peak-affection','最高好感')+
      `<small>${ctx.escapeHtml(ctx.game.rosterSystem.getVariant(id)?.displayName??id)} · 当前形态 · 全局记录</small>`)
  ];
}

function profile(ctx:UIContext,variantId:string,v:TrainingView):string{
  const e=ctx.escapeHtml;
  const name=v.seat?.name??v.variant?.displayName??'学生';
  const level=ctx.game.rosterSystem.getOwned(ctx.game.state,variantId)?.level;
  const art=v.seat?.portrait?`<img src="${e(v.seat.portrait)}" alt="">`:tripActorArt('student',variantId,v.map?.id??'');
  const info=ctx.game.rosterSystem.cultivationOf(ctx.game.state,variantId);
  return `<header class="training-banner training-student" data-next-motion-piece="training-student:${e(variantId)}">
      ${profileSky}<h2 class="next-contact-profile-caption">角色成长</h2>
      <span class="next-contact-portrait"><span class="training-face">${art}</span>${info?affectionBadge(info.affectionLevel):''}</span>
      <div class="training-name next-contact-profile-heading"><strong>${e(name)}</strong><small>${e(v.variant?.school??'')}${level===undefined?'':` · <span data-contact-level="${e(variantId)}">Lv.${level}</span>`}</small></div>
    </header>
    ${baseAttributes(ctx,v)}<div class="training-progress-projection">${renderCharacterPanel(ctx,variantId,false)}</div>`;
}

/** Character details use the training page in Next; stories belong to the contact conversation. */
export function renderNextTrainingPage(ctx:UIContext,state:PanelState,route:WorkspaceRoute):string {
  const variantId=route.kind==='character'?route.variantId:'',v=projection(ctx,variantId),e=ctx.escapeHtml;
  const history=historyPanels(ctx,variantId);
  const showHistory=state.workspace?.type==='character'&&state.workspace.variantId===variantId&&state.workspace.history===true;
  return `<main class="next-area-page next-training-page" data-next-training-page data-character-variant="${e(variantId)}">
    ${renderNextGameHud((v.seat?.name??v.variant?.displayName??'学生')+' · 培养',{back:{label:'返回',attrs:'data-character-workspace-leave data-workspace-back data-next-wave-navigation'},extraTools:'<button class="next-area-small" type="button" data-character-story data-next-wave-navigation><span>学生故事</span></button>'})}
    <div class="next-area-layout training-layout" data-next-visual-owner-kind="variant" data-next-visual-owner-id="${e(variantId)}" data-next-visual-owner-host="card">
      <aside class="next-area-column training-column" data-next-motion-clip="training-gear"><header class="training-banner training-equipment" data-next-motion-piece="training-equipment"><h2>携带装备</h2>${equipmentArt}</header>${renderOverlayViewport('training-scroll',`data-ui-scroll-key="training-gear" data-training-gear data-character-owner="${e(variantId)}"`,gearPanel(ctx,variantId))}${history[0]}</aside>
      <section class="next-area-column training-column training-card-shelf" data-next-motion-clip="training-cards"><header class="training-column-head" data-next-motion-piece="training-shelf"><h2>行为卡组</h2><span class="training-size-choices" role="group" aria-label="卡牌尺寸"><label><input type="radio" name="training-card-size" value="small"><span>小卡</span></label><label><input type="radio" name="training-card-size" value="large" checked><span>中卡</span></label></span></header>
        <div class="training-card-toolbar"><select aria-label="行动主题" data-training-theme><option value="">全部主题</option>${trainingThemes(v).map(theme=>`<option value="${e(theme.id)}">${e(theme.label)}</option>`).join('')}</select><select aria-label="效果分类" data-training-effect-filter><option value="">全部效果</option>${effects.map(([key,label])=>`<option value="${key}">${label}</option>`).join('')}</select><select aria-label="行为性质" data-training-kind-filter><option value="">全部行为</option><option value="normal">普通</option><option value="skill">技能</option></select><select aria-label="站位筛选" data-training-row-filter><option value="">全部站位</option><option value="front">前排可用</option><option value="back">后排可用</option><option value="any">仅通用</option></select></div>
        <div class="training-zoom" hidden>
          <button type="button" data-turn="-1" aria-label="上一主题"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg></button>
          <button type="button" data-preview-level></button>
          <button type="button" data-turn="1" aria-label="下一主题"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 5l7 7-7 7"/></svg></button>
          <button type="button" data-close-preview aria-label="关闭预览"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg></button>
        </div>
        ${renderOverlayViewport('training-scroll trip-browse',`data-ui-scroll-key="training-cards" data-training-cards`,cardShelf(ctx,v))}${history[1]}
      </section>
      <aside class="next-area-column training-column" data-next-motion-clip="training-profile">
        <button type="button" class="training-history-toggle" data-training-history-toggle aria-pressed="${showHistory}" title="${showHistory?'返回培养':'成长历史'}" aria-label="${showHistory?'返回培养':'成长历史'}">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <path d="M3 5v5h5M3.5 10a9 9 0 1 1 1 7M12 7v5l3 2"/><path d="M6 6l12 12M18 6L6 18"/>
          </svg>
        </button>${renderOverlayViewport('training-scroll',`data-ui-scroll-key="training-profile" data-training-profile data-character-owner="${e(variantId)}"`,profile(ctx,variantId,v))}${history[2]}</aside>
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
  keepDisclosures('[data-training-gear]',gearPanel(ctx,id));
  updateRegion(root.querySelector('[data-training-cards]'),cardShelf(ctx,v),update);
  refreshTrainingShelf(root,true);
  updateRegion(root.querySelector('[data-training-profile]'),profile(ctx,id,v),update);
}
