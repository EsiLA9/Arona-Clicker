import { tripIcon, tripActorArt, tripItemArt } from './field-trip-illustrations';
import type { FieldTripRun, FieldTripActor, FieldTripCard } from '../../../arona-clicker/contracts/map/field-trip';
import { renderTripCardArt, tripCardArtFamily } from './field-trip-card-art';
import type { UIContext } from '../../runtime/context';
import type { PanelState } from '../../workspace/panel-state';
import type { WorkspaceRoute } from '../../workspace/workspace-router';
import { renderNextGameHud } from '../shared/next-game-hud';
import { renderFlowEntry } from '../../flow/flow-render';
import type { FlowEntry } from '../../flow/flow-entry';

type PartySeat = ReturnType<UIContext['game']['mapRun']['getFieldTripParty']>[number];
const button = (text:string, attrs:string, main=false, disabled=false)=>`<button type="button" class="trip-button${main?' trip-primary':''}" ${attrs}${disabled?' disabled':''}><span>${text}</span></button>`;

export function tripPartySelection(state:PanelState,mapId:string,party:readonly PartySeat[]):string[] {
  const valid=new Set(party.map(member=>member.characterId));
  const current=state.fieldTripPartySelection;
  const ids=current?.mapId===mapId?current.characterIds.filter(id=>valid.has(id)):party.slice(0,3).map(member=>member.characterId);
  // Only the view's selection is draft state; admission still occurs in the engine at departure.
  return [...new Set(ids)].slice(0,3);
}

function portrait(ctx:UIContext,id:string,kind:string,src?:string,mapId=''){
  return `<div class="trip-face" aria-hidden="true">${src?`<img src="${ctx.escapeHtml(src)}" alt="">`:tripActorArt(kind,id,mapId)}</div>`;
}
function meter(label:string,value:number,max:number,style='hp'){
  if(!Number.isFinite(max)||max<=0)return '';
  const pct=Math.max(0,Math.min(100,100*value/max));
  return `<div class="trip-meter trip-meter--${style}"><span class="trip-meter-label">${label}</span><span class="trip-meter-track"><i style="width:${pct}%"></i></span><span class="trip-meter-value">${value}/${max}</span></div>`;
}

function targetLabel(ctx:UIContext,run:FieldTripRun,id:string|undefined|null):string{
  if(!id)return '无目标';
  const actor=run.actors.find(a=>a.id===id);
  const card=run.hand.find(c=>c.id===id);
  return ctx.escapeHtml(actor?.name??card?.name??'目标已离开');
}

/** Same face works in the hand, replacement chooser and cultivation projection. */
export function renderTripCardFace(ctx:UIContext,card:Pick<FieldTripCard,'name'|'kind'|'cost'|'gain'|'description'|'source'|'effect'|'effectText'|'level'>,target='',effectLabel=''):string{
  const {escapeHtml:e}=ctx;
  const type=card.kind==='skill'?'技能':card.kind==='intent'?'意图':card.kind==='wait'?'自主':'普通';
  const family=tripCardArtFamily(card);
  const effect=effectLabel||card.effectText?.split(' / ')[0]||card.effect||'';
  // Both cost and gain are nominal values from the actual card projection.
  const energy=[card.cost?'-'+card.cost:'',card.gain?'+'+card.gain:''].filter(Boolean).join('/');
  return `<span class="trip-card-face trip-card--${card.kind}" data-trip-art="${family}">
    <span class="trip-card-band"><small>${type}</small><b>${typeof card.level==='number'&&Number.isFinite(card.level)?'Lv.'+e(String(card.level)):''}</b></span>
    <span class="trip-card-art">${renderTripCardArt(family)}</span>
    <strong class="trip-card-name" title="${e(card.name)}">${e(card.name)}</strong>
    <span class="trip-card-numbers"><span class="trip-card-effect" title="${e(card.effectText??effect)}">${e(effect)}</span><span class="trip-card-cost" aria-label="技力 ${energy||'0'}">${energy?'ϟ'+energy:''}</span></span>
    <small class="trip-card-target">${target}</small>
  </span>`;
}
function cardSlot(ctx:UIContext,run:FieldTripRun,c:FieldTripCard){
  const e=ctx.escapeHtml;
  return `<div class="trip-card-slot" data-map-region-key="card-slot:${e(c.id)}">
    <button type="button" class="trip-card" data-trip-card="${e(c.id)}" aria-label="${e(c.name)} · ${e(c.effectText??c.effect??'')} · ${c.cost?'消耗 '+c.cost:c.gain?'恢复 '+c.gain:'不消耗'} 技力 · 目标 ${targetLabel(ctx,run,c.targetId)}" aria-expanded="false" data-trip-draggable="${c.retarget||c.replacements.length>0}" data-map-instance-key="${e(c.id)}">
      ${renderTripCardFace(ctx,c,targetLabel(ctx,run,c.targetId))}
      <span class="trip-card-detail"><span class="trip-card-detail-desc">${e(c.description)}${c.effectText?`<br>预期效果 · ${e(c.effectText)}`:''}</span><small>来源 · ${e(c.source)}</small><small>${c.retarget?'可调整目标':'固定行动'}${c.targets.length?'':' · 无可用目标'}</small></span>
    </button></div>`;
}

function actorRow(ctx:UIContext,run:FieldTripRun,actor:FieldTripActor){
  const e=ctx.escapeHtml;
  return `<article class="trip-actor trip-actor--${actor.side}" data-trip-actor="${e(actor.id)}" data-map-region-key="actor:${e(actor.id)}" data-retired="${actor.retired}">
    <div class="trip-actor-body" title="${e(actor.description??actor.name)}">
      ${portrait(ctx,actor.specId,actor.kind,actor.portrait,run.mapId)}
      <div class="trip-actor-main"><div class="trip-actor-name"><strong>${e(actor.name)}${actor.retired?` · ${e(actor.finish)}`:''}</strong>${actor.shield>0?`<span class="trip-buff" tabindex="0" data-trip-buff-tip="护盾 · 优先吸收伤害" aria-label="护盾 ${actor.shield}">盾 ${actor.shield}</span>`:''}${actor.weakness?`<span class="trip-buff trip-buff--weakness" tabindex="0" data-trip-buff-tip="弱点 · 下一次有效推进会消耗" aria-label="弱点 ${actor.weakness}">弱 ${actor.weakness}</span>`:''}${actor.trait&&!actor.traitUsed?`<span class="trip-buff trip-buff--trait" tabindex="0" data-trip-buff-tip="${e(actor.trait.name)} · ${actor.trait.when==='enter'?'入场时':'首次受击时'}获得${actor.trait.buff==='shield'?'护盾':'弱点'} ${actor.trait.amount}">特</span>`:''}</div>
        ${meter(e(actor.meter),actor.hp,actor.maxHp)}${meter(e(actor.energy),actor.sCost,actor.capacity,'energy')}
        ${actor.kind==='scenery'&&actor.description?`<small class="trip-scenery-desc">${e(actor.description)}</small>`:''}
      </div>
    </div>
    <div class="trip-hand" data-map-region-key="hand:${e(actor.id)}">${run.hand.filter(card=>card.ownerId===actor.id).map(c=>cardSlot(ctx,run,c)).join('')}</div>
  </article>`;
}

export function renderTripActors(ctx:UIContext,run:FieldTripRun,side:'party'|'opponent'):string{
  return run.actors.filter(a=>a.side===side).map(a=>actorRow(ctx,run,a)).join('') || '<p class="trip-empty">暂无行动对象。</p>';
}
export function tripFlowEntries(ctx:UIContext,run:FieldTripRun):FlowEntry[]{
  // Persisted trip lines contain the speaker's label. Resolve only a unique member
  // of this expedition; mods with duplicated names retain text rather than guessing.
  return run.flow.map(row=>{
    const matches=row.speaker?run.party.filter(member=>member.name===row.speaker):[];
    const seat=matches.length===1?matches[0]:undefined;
    return {streamKey:run.runId,instanceKey:row.id,kind:row.speaker?'talk':'narration',text:row.text,
      ...(row.speaker?{speaker:row.speaker,displayName:row.speaker,characterId:seat?.variantId,
        avatar:seat?ctx.game.registry.characterVariants.get(seat.variantId)?.avatar:undefined}:{}),lifecycle:'observed'};
  });
}
export function renderTripFlow(ctx:UIContext,run:FieldTripRun):string{
  return tripFlowEntries(ctx,run).map(entry=>renderFlowEntry(ctx,entry)).join('');
}

function renderItems(ctx:UIContext,run:FieldTripRun){
  const e=ctx.escapeHtml,definitions=ctx.game.registry.maps.get(run.mapId)?.fieldTrip?.items;
  return run.items.length?run.items.map(item=>`<li class="trip-item" data-map-region-key="item:${e(item.id)}"><span class="trip-item-art">${tripItemArt(item.id,run.mapId)}</span><strong>${e(item.name)}</strong><small>${e(definitions?.find(d=>d.id===item.id)?.description??'')}</small><b>×${item.count}</b></li>`).join('')
    :'<li class="trip-empty">还没有随行物品。</li>';
}
function runControls(run:FieldTripRun){
  const total=run.items.reduce((n,item)=>n+item.count,0);
  return `<button type="button" class="trip-items-button" data-trip-items-toggle aria-expanded="false" aria-label="随行物品，共 ${total} 件">${tripIcon('bag')}<span>持有物</span><b>${total}</b></button>
    <button type="button" class="trip-primary trip-click" data-trip-click aria-label="Click · ${run.phase==='ready'?'执行本轮行动':run.phase==='continue'?'前往下一处':'返回设施'}"><span class="trip-click-owner">${tripIcon('arrow')}调查队</span><strong>${run.phase==='ready'?'执行行动':run.phase==='continue'?'前往下一处':'返回设施'}</strong><small>Click</small></button>`;
}

export function renderFieldTripRun(ctx:UIContext,run:FieldTripRun,includeFlow=true):string{
  const e=ctx.escapeHtml;
  const scene=ctx.game.registry.maps.get(run.mapId)?.fieldTrip?.locations.find(l=>l.id===run.locationId)?.scenes.find(s=>s.id===run.sceneId);
  const limit=scene?.goal.kind!=='end'?scene?.goal.limit:undefined;
  return `<main class="next-area-page trip-page" data-field-trip-page data-trip-run-id="${e(run.runId)}" data-trip-revision="${run.revision}">
    ${renderNextGameHud(run.locationName,{back:{label:run.status==='inProgress'?'返回入口':'结束本次并返回设施',attrs:'data-trip-return'},minimal:true,extraTools:`<button type="button" class="trip-motion" data-trip-motion-toggle aria-pressed="true">${tripIcon('film')}<span>播片 · 开</span></button>`})}
    <div class="next-area-layout trip-layout">
      <aside class="next-area-column trip-side" data-next-motion-clip="trip-party" data-map-region-key="party-column"><header class="trip-bar"><strong>同行学生</strong><small>${run.party.length} 人</small></header><div class="trip-side-scroll" data-trip-party data-ui-scroll-key="trip-party">${renderTripActors(ctx,run,'party')}<p class="trip-side-hint">拖动卡牌更改目标；拖到 Click 上换普通牌。</p></div></aside>
      <section class="next-area-column trip-center" data-next-motion-clip="trip-flow" data-map-region-key="center-column"><header class="trip-bar trip-objective" data-trip-objective>${tripIcon('chat')}<strong>${e(run.sceneName)}</strong><small>调查通讯</small><button type="button" class="trip-withdraw" data-trip-abandon ${run.phase==='won'||run.phase==='lost'?'disabled':''}>撤离</button></header>
        <div class="trip-feed chat-stream" data-trip-flow data-flow-stream-key="${e(run.runId)}" data-ui-scroll-key="trip-flow" role="log" aria-label="调查信息流">${includeFlow?renderTripFlow(ctx,run):''}</div>
        <div class="trip-item-popup" data-trip-items hidden><header>随行物品 <button type="button" data-trip-items-close aria-label="关闭">×</button></header><ul data-trip-item-list>${renderItems(ctx,run)}</ul></div>
        <div class="trip-swap-popup" data-trip-swap hidden></div>
        <div class="trip-controls" data-trip-controls>${runControls(run)}</div>
      </section>
      <aside class="next-area-column trip-side" data-next-motion-clip="trip-targets" data-map-region-key="opponent-column"><header class="trip-bar"><strong>场景实体</strong></header><div class="trip-side-scroll" data-trip-opponents data-ui-scroll-key="trip-opponents"><div class="trip-scene"><strong>${e(run.sceneName)}</strong><span>第 ${run.round}${limit?' / '+limit:''} 轮 · ${e(run.objective)}</span><div class="trip-tags">${(scene?.themes??[]).map(tag=>`<span>${e(tag)}</span>`).join('')}</div></div>${renderTripActors(ctx,run,'opponent')}</div></aside>
    </div>
  </main>`;
}

function partyRows(ctx:UIContext,party:readonly PartySeat[],selected:readonly string[],locked=false){
  const e=ctx.escapeHtml;
  return party.map(member=>`<button type="button" class="trip-seat" data-trip-select="${e(member.characterId)}" data-map-region-key="seat:${e(member.characterId)}" aria-pressed="${selected.includes(member.characterId)}"${locked?' disabled':''}>
    ${portrait(ctx,member.characterId,'student',member.portrait)}
    <span><strong>${e(member.name)}</strong>${member.level===undefined?'':`<small>Lv. ${e(String(member.level))}</small>`}</span><i>${selected.includes(member.characterId)?'✓':'+'}</i>
  </button>`).join('');
}
export function renderFieldTripEntry(ctx:UIContext,state:PanelState,mapId:string):string{
  const held=ctx.game.mapRun.getHeldFieldTrip();
  const run=ctx.game.mapRun.getFieldTrip();
  const own=run?.mapId===mapId;
  const party=own?run.party:ctx.game.mapRun.getFieldTripParty(mapId);
  const selected=own?run.party.map(member=>member.characterId):tripPartySelection(state,mapId,party);
  const another=run&&!own;
  const map=ctx.game.registry.maps.get(mapId);
  const name=map?.name??'废墟调查';
  return `<main class="next-area-page trip-page trip-entry" data-field-trip-entry data-trip-map-id="${ctx.escapeHtml(mapId)}">
    ${renderNextGameHud(name,{back:{label:'返回设施',attrs:'data-map-entry-leave'},minimal:true})}
    <div class="trip-briefing-stage"><section class="trip-briefing" aria-label="调查出发准备">
      <header class="trip-briefing-title">${tripIcon('badge')}<div><small>调查委托</small><h2>${ctx.escapeHtml(name)}</h2></div></header>
      <div data-trip-entry-info><p>${ctx.escapeHtml(map?.entryInfo?.description??'挑选学生，一起前往调查。')}</p>${another?'<p role="status">另一次调查还没结束，请先返回原设施。</p>':''}${held.length?'<p role="status">旧调查无法继续。要重新出发，请先确认结束旧旅程。</p>':''}</div>
      <div class="trip-briefing-label"><strong>同行学生</strong><small>${own?'继续原队伍':'选择 1–3 人'}</small></div>
      <div class="trip-briefing-roster" data-trip-seat-list>${partyRows(ctx,party,selected,!!own)||'<p class="trip-empty">没有可出发的学生。</p>'}</div>
      <div class="trip-selected"><div data-trip-selected-list>${party.filter(m=>selected.includes(m.characterId)).map(m=>`<span>${ctx.escapeHtml(m.name)}</span>`).join('')||'尚未选择学生'}</div><b data-trip-selected-count>${selected.length}/3</b></div>
      <footer class="trip-controls" data-trip-entry-controls>${held.length?button('结束旧旅程','data-trip-end-held'):own?button(run.status==='inProgress'?'继续调查':'查看本次结果','data-trip-resume',true):button('出发','data-trip-start',true,!selected.length||!!another)}</footer>
    </section></div>
  </main>`;
}

export function renderFieldTripPage(ctx:UIContext,state:PanelState,route:WorkspaceRoute):string{
  if(route.kind==='map-entry')return renderFieldTripEntry(ctx,state,route.mapId);
  if(route.kind==='map'){
    const run=ctx.game.mapRun.getFieldTrip(route.runId);
    if(run)return renderFieldTripRun(ctx,run);
  }
  return `<main class="next-area-page trip-page">${renderNextGameHud('调查进度不可用',{back:{label:'返回游戏',attrs:'data-service="game"'}})}<p class="trip-empty">本次旅程已结束或无法继续，请返回游戏。</p></main>`;
}
