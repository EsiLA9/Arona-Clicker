import type { FieldTripRun, FieldTripActor, FieldTripCard } from '../../../arona-clicker/contracts/map/field-trip';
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

const icon = (kind:string)=>kind==='student'
  ? '<svg viewBox="0 0 32 32" aria-hidden="true"><circle cx="16" cy="10" r="5"/><path d="M5 28v-3c0-7 4-10 11-10s11 3 11 10v3Z"/></svg>'
  : kind==='enemy'
    ? '<svg viewBox="0 0 32 32" aria-hidden="true"><path d="M5 18l11-11 11 11-4 7H9Z"/><path stroke="currentColor" stroke-width="2" fill="none" d="M16 7V2m-8 5H3m21 0h5M9 14l-5-3m19 3 5-3"/></svg>'
    : '<svg viewBox="0 0 32 32" aria-hidden="true"><path d="M4 8l12-5 12 5v17l-12 4-12-4Z"/><path fill="none" stroke="var(--game-paper)" stroke-width="1.6" d="M4 8l12 6 12-6M16 14v15"/></svg>';
function portrait(ctx:UIContext,name:string,kind:string,src?:string){
  return `<div class="trip-face">${src?`<img src="${ctx.escapeHtml(src)}" alt="" loading="lazy">`:icon(kind)}<span class="trip-face-alt">${ctx.escapeHtml(name.slice(0,1))}</span></div>`;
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

function cardSymbol(kind:string):string{
  const path=kind==='skill'?'M16 2l3.5 10.5L30 16l-10.5 3.5L16 30l-3.5-10.5L2 16l10.5-3.5Z'
    :kind==='wait'?'M5 7h22v18H5zM10 11h4v10h-4zM18 11h4v10h-4z'
    :kind==='intent'?'M16 3l12 7v12l-12 7-12-7V10Zm-7 13h14M16 9v14'
    :'M16 3a13 13 0 1 1 0 26 13 13 0 0 1 0-26Z M8 16l5 5 10-11';
  return `<svg viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true"><path d="${path}"/></svg>`;
}

/** Same face works in the hand, replacement chooser and cultivation projection. No rules inferred from names. */
export function renderTripCardFace(ctx:UIContext,card:Pick<FieldTripCard,'name'|'kind'|'cost'|'gain'|'description'|'source'|'level'|'effect'|'effectText'>,target='',effectLabel=''):string{
  const {escapeHtml:e}=ctx;
  return `<span class="trip-card-face trip-card--${card.kind}"><span class="trip-card-band"><small>${card.kind==='skill'?'技能':card.kind==='intent'?'意图':card.kind==='wait'?'待命':'行动'}</small></span><span class="trip-card-art">${cardSymbol(card.kind)}</span><strong class="trip-card-name">${e(card.name)}</strong><span class="trip-card-cost">${card.cost?'-'+card.cost:card.gain?'+'+card.gain:'0'} 技力</span>${effectLabel||card.effectText||card.effect?`<span class="trip-card-effect">${e(effectLabel||card.effectText?.split(' / ')[0]||card.effect!)}</span>`:''}<small class="trip-card-target">${target}</small></span>`;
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
    <div class="trip-actor-body">
      ${portrait(ctx,actor.name,actor.kind,actor.portrait)}
      <div class="trip-actor-main"><div class="trip-actor-name"><strong>${e(actor.name)}</strong>${actor.shield>0?`<span class="trip-buff" data-trip-buff-tip="护盾 · 优先吸收伤害" aria-label="护盾">盾 ${actor.shield}</span>`:''}${actor.weakness?`<span class="trip-buff trip-buff--weakness" data-trip-buff-tip="弱点 · 下一次有效推进会消耗" aria-label="弱点">弱</span>`:''}</div>
        ${actor.description?`<p class="trip-actor-desc">${e(actor.description)}</p>`:''}
        ${meter(e(actor.meter),actor.hp,actor.maxHp)}${meter(e(actor.energy),actor.sCost,actor.capacity,'energy')}
      </div>
    </div>
    <div class="trip-hand" data-map-region-key="hand:${e(actor.id)}">${run.hand.filter(card=>card.ownerId===actor.id).map(c=>cardSlot(ctx,run,c)).join('')}</div>
    ${actor.retired?'<small class="trip-retired">已结束行动</small>':''}
  </article>`;
}

export function renderTripActors(ctx:UIContext,run:FieldTripRun,side:'party'|'opponent'):string{
  return run.actors.filter(a=>a.side===side).map(a=>actorRow(ctx,run,a)).join('') || '<p class="trip-empty">暂无行动对象。</p>';
}
export function tripFlowEntries(run:FieldTripRun):FlowEntry[]{
  return run.flow.map(row=>({streamKey:run.runId,instanceKey:row.id,
    kind:row.speaker?'talk':'narration',text:row.text,
    ...(row.speaker?{speaker:row.speaker,displayName:row.speaker}:{}),
    lifecycle:'observed'}));
}
export function renderTripFlow(ctx:UIContext,run:FieldTripRun):string{
  return tripFlowEntries(run).map(entry=>renderFlowEntry(ctx,entry)).join('');
}

function renderItems(ctx:UIContext,run:FieldTripRun){
  return run.items.length?run.items.map(item=>`<li data-map-region-key="item:${ctx.escapeHtml(item.id)}"><span>${icon('openable')}</span><strong>${ctx.escapeHtml(item.name)}</strong><label>×${item.count}</label></li>`).join('')
    :'<li class="trip-empty">暂无随行物品。</li>';
}
function runControls(run:FieldTripRun){
  return button('随行物品','data-trip-items-toggle aria-expanded="false"')
    +button(run.phase==='ready'?'Click':run.phase==='continue'?'继续':'返回','data-trip-click',true)
    +button('撤离','data-trip-abandon',false,run.phase==='won'||run.phase==='lost');
}

export function renderFieldTripRun(ctx:UIContext,run:FieldTripRun,includeFlow=true):string{
  const e=ctx.escapeHtml;
  return `<main class="next-area-page trip-page" data-field-trip-page data-trip-run-id="${e(run.runId)}" data-trip-revision="${run.revision}">
    ${renderNextGameHud(run.locationName,{back:{label:'返回入口',attrs:'data-trip-return'},noInventory:true,extraTools:button('播片','data-trip-motion-toggle aria-pressed="true"')})}
    <div class="next-area-layout trip-layout">
      <aside class="next-area-column trip-side" data-next-motion-clip="trip-party" data-map-region-key="party-column"><header class="trip-bar"><strong>调查队</strong><small>TEAM</small></header><div class="trip-side-scroll" data-trip-party data-ui-scroll-key="trip-party">${renderTripActors(ctx,run,'party')}</div></aside>
      <section class="next-area-column trip-center" data-next-motion-clip="trip-flow" data-map-region-key="center-column"><header class="trip-bar trip-objective" data-trip-objective><div><strong>${e(run.sceneName)}</strong><small>${e(run.objective)}</small></div><span>第 ${run.round} 轮</span></header>
        <div class="trip-feed chat-stream" data-trip-flow data-flow-stream-key="${e(run.runId)}" data-ui-scroll-key="trip-flow" role="log" aria-label="调查信息流">${includeFlow?renderTripFlow(ctx,run):''}</div>
        <div class="trip-item-popup" data-trip-items hidden><header>随行物品 <button type="button" data-trip-items-toggle aria-label="关闭">×</button></header><ul data-trip-item-list>${renderItems(ctx,run)}</ul></div>
        <div class="trip-swap-popup" data-trip-swap hidden></div>
        <div class="trip-controls" data-trip-controls>${runControls(run)}</div>
      </section>
      <aside class="next-area-column trip-side" data-next-motion-clip="trip-targets" data-map-region-key="opponent-column"><header class="trip-bar"><strong>现场对象</strong><small>FIELD</small></header><div class="trip-side-scroll" data-trip-opponents data-ui-scroll-key="trip-opponents">${renderTripActors(ctx,run,'opponent')}</div></aside>
    </div>
  </main>`;
}

function partyRows(ctx:UIContext,party:readonly PartySeat[],selected:readonly string[],locked=false){
  const e=ctx.escapeHtml;
  return party.map(member=>`<button type="button" class="trip-seat" data-trip-select="${e(member.characterId)}" data-map-region-key="seat:${e(member.characterId)}" aria-pressed="${selected.includes(member.characterId)}"${locked?' disabled':''}>
    ${portrait(ctx,member.name,'student',member.portrait)}
    <span><strong>${e(member.name)}</strong>${member.level===undefined?'':`<small>Lv. ${e(String(member.level))}</small>`}</span><i>${selected.includes(member.characterId)?'✓':'+'}</i>
  </button>`).join('');
}
export function renderFieldTripEntry(ctx:UIContext,state:PanelState,mapId:string):string{
  const held=ctx.game.mapRun.getHeldFieldTrip();
  const run=ctx.game.mapRun.getFieldTrip();
  const own=run?.mapId===mapId&&(run.phase==='ready'||run.phase==='continue');
  const party=own?run.party:ctx.game.mapRun.getFieldTripParty(mapId);
  const selected=own?run.party.map(member=>member.characterId):tripPartySelection(state,mapId,party);
  const another=run&&!own&&(run.phase==='ready'||run.phase==='continue');
  const map=ctx.game.registry.maps.get(mapId);
  const name=map?.name??'废墟调查';
  return `<main class="next-area-page trip-page trip-entry" data-field-trip-entry data-trip-map-id="${ctx.escapeHtml(mapId)}">
    ${renderNextGameHud(name,{back:{label:'返回设施',attrs:'data-map-entry-leave'},noInventory:true})}
    <div class="next-area-layout trip-layout trip-entry-layout">
      <section class="next-area-column trip-side"><header class="trip-bar"><strong>学生</strong><small>${own?'继续原队伍':'选择 1–3 人'}</small></header><div class="trip-side-scroll" data-trip-seat-list>${partyRows(ctx,party,selected,!!own)||'<p class="trip-empty">没有可出发的学生。</p>'}</div></section>
      <section class="next-area-column trip-center"><div class="trip-entry-banner"><div class="trip-entry-insignia" aria-hidden="true">${icon('enemy')}</div><small>FIELD INVESTIGATION</small><h2>${ctx.escapeHtml(name)}</h2><p>${ctx.escapeHtml(map?.entryInfo?.description??'挑选学生，调查通道并发现沿途物品。')}</p></div><div class="trip-entry-info" data-trip-entry-info><h3>行动准备</h3><p>学生自行准备手牌。您可随时改指或换牌，再用 Click 确认本轮行动。</p><p>所有随行物品与临时状态仅在本次旅程内有效。</p>${another?'<p role="status">已有另一场调查正在进行。</p>':''}${held.length?'<p role="status">有一次旧版调查无法继续。您可以保留存档，也可以确认结束旧旅程。</p>':''}</div><div class="trip-controls" data-trip-entry-controls>${held.length?button('结束旧旅程','data-trip-end-held'):own?button('继续调查','data-trip-resume',true):button('出发','data-trip-start',true,!selected.length||!!another)}</div></section>
      <aside class="next-area-column trip-side"><header class="trip-bar"><strong>本次队伍</strong><small data-trip-selected-count>${selected.length}/3</small></header><div class="trip-side-scroll" data-trip-selected-list>${partyRows(ctx,party.filter(member=>selected.includes(member.characterId)),selected,!!own)}</div></aside>
    </div>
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
