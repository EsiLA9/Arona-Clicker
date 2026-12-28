import {renderOverlayScrollbar,renderOverlayViewport} from '../../interaction/overlay-scrollbar';
import {renderFieldTripEntry} from './field-trip-entry';
export {renderFieldTripEntry} from './field-trip-entry';
import {tripRowLabel,tripWord,tripSkinNames,tripThemeKeywords,tripThemeName,type TripSkin} from '../../../arona-clicker/contracts/map/field-trip-presentation';
import { fieldTripExits } from '../../../arona-clicker/contracts/map/field-trip';
import {tripCardRank} from '../../../arona-clicker/contracts/map/field-trip-rank';
import type {TripCardDef,TripCardArt} from '../../../data-services/contracts/field-trip';
import { tripIcon, tripActorArt, tripItemArt } from './field-trip-illustrations';
import type { FieldTripRun, FieldTripActor, FieldTripCard } from '../../../arona-clicker/contracts/map/field-trip';
import { renderTripCardArt, tripCardArtFamily } from './field-trip-card-art';
import type { UIContext } from '../../runtime/context';
import type { PanelState } from '../../workspace/panel-state';
import type { WorkspaceRoute } from '../../workspace/workspace-router';
import { renderNextGameHud } from '../shared/next-game-hud';
import { renderFlowEntry } from '../../flow/flow-render';
import type { FlowEntry } from '../../flow/flow-entry';

function portrait(ctx:UIContext,id:string,kind:string,src?:string,ref?:string){
  return `<div class="trip-face" aria-hidden="true">${src?`<img src="${ctx.escapeHtml(src)}" alt="">`:tripActorArt(ctx,kind,id,ref)}</div>`;
}
function meter(label:string,value:number,max:number,style='hp'){
  if(!Number.isFinite(max)||max<=0)return '';
  const pct=Math.max(0,Math.min(100,100*value/max));
  return `<div class="trip-meter trip-meter--${style}"><span class="trip-meter-label">${label}</span><span class="trip-meter-track"><i style="width:${pct}%"></i></span><span class="trip-meter-value">${value}/${max}</span></div>`;
}

function targetLabel(run:FieldTripRun,id:string|undefined|null):string{
  if(!id)return '无目标';
  return run.actors.find(a=>a.id===id)?.name??run.hand.find(c=>c.id===id)?.name??'目标已离开';
}

const attributes=['体能','力量','灵巧','感知','思考','交涉'];
/** These names describe reusable action contexts, never particular encounters. */
export function tripCardThemeSummary(keys:readonly string[]):string{
  const semantic=tripThemeKeywords.filter(key=>keys.includes(key));
  return (semantic.length?semantic:[...new Set(keys.filter(Boolean))]).map(tripThemeName).join(' / ');
}
export function tripCardTargetFamily(card:TripCardDef|undefined,theme?:string,actor?:FieldTripActor):string{
  const target=card?.target;
  if(target?.kind==='owner')return '自身';
  if(target?.kind==='self')return '本牌';
  if(target?.kind==='otherCard')return '其他行动牌';
  if(target?.side==='ally')return '队友单体';
  const kinds=target?.kinds;
  const kind=actor?.kind??(kinds?.length===1?kinds[0]:undefined);
  if(kind==='openable')return '场景物件';
  if(kind==='doubt'||card?.effect==='说服力')return '对话对象';
  if(kind==='information'||card?.effect==='调查力')return '调查对象';
  if(theme==='交流')return '对话对象';
  if(theme==='探索')return '场景对象';
  if(target?.side==='opponent')return '对方单体';
  return target?'场景对象':'行动对象';
}

type CardFaceAppearance={
  rank?:ReturnType<typeof tripCardRank>;liveTarget?:string;detail?:string;art?:TripCardArt;
};
/** Runtime presentation reads the same frozen seat and authored card as the round
 * calculation. It adds no level or derived colour data to saved runs. */
export function tripRunCardAppearance(ctx:UIContext,run:FieldTripRun,ownerId:string,actionId:string,targetId?:string|null){
  const map=ctx.game.registry.maps.get(run.mapId)?.fieldTrip;
  const def=map?.cards.find(c=>c.id===actionId);
  const owner=run.actors.find(a=>a.id===ownerId);
  const seat=owner?.side==='party'?run.party.find(p=>p.characterId===owner.specId):undefined;
  const scene=map?.locations.find(l=>l.id===run.locationId)?.scenes.find(s=>s.id===run.sceneId);
  const active=def?.themes?.length?def.themes.filter(t=>scene?.themes.includes(t)):scene?.themes??[];
  const actor=run.actors.find(a=>a.id===targetId);
  const preferred=actor?.kind==='doubt'?'交流':actor?.kind==='openable'||actor?.kind==='information'?'探索':actor?.side===owner?.side?'支援':actor?.kind==='enemy'?'战斗':undefined;
  const themes=preferred&&active.includes(preferred)?[preferred]:active;
  const rank=def?.rank?tripCardRank(def,seat?.stats??map?.party.stats):undefined;
  return {rank,art:def?.art,target:def?tripCardTargetFamily(def,themes.length===1?themes[0]:undefined,actor):'自身'};
}

/** Rank band, artwork, body and target band are shared by hand, chooser and
 * collection. The owner decides how much detail its card size reveals. */
export function renderTripCardFace(ctx:UIContext,card:Pick<FieldTripCard,'name'|'kind'|'cost'|'gain'|'description'|'source'|'effect'|'effectText'|'level'>,target='',effectLabel='',skin?:TripSkin,appearance:CardFaceAppearance={}):string{
  const {escapeHtml:e}=ctx;
  const type=card.kind==='skill'?'技能':card.kind==='intent'?'意图':card.kind==='wait'?(card.gain===0?'封存':'自主'):'普通';
  const family=tripCardArtFamily(card,skin),rank=appearance.rank,parts=rank?.parts??[];
  const effect=effectLabel||card.effectText||card.effect||'';
  const grade=rank?.grade??(typeof card.level==='number'&&Number.isFinite(card.level)?'Lv.'+String(card.level):'');
  const energy=[card.cost?'-'+card.cost:'',card.gain?'+'+card.gain:''].filter(Boolean).join('/');
  const fusion=parts.length?'<span class="training-fusion" aria-hidden="true">'+parts.map(({stat,weight})=>`<i data-stat="${stat}" data-weight="${weight}" style="--fusion-weight:${weight}"></i>`).join('')+'</span>':'';
  const affinity=parts.map(({stat,weight})=>`<span data-stat="${stat}" title="${attributes[stat]} · ${weight}%">${attributes[stat]} <i>${weight}%</i></span>`).join('');
  return `<span class="trip-card-face trip-card--${card.kind}" data-trip-art="${family}" data-grade="${e(grade)}" data-stat="${parts[0]?.stat??''}" data-secondary="${parts[1]?.stat??''}">
    <span class="trip-card-band"><small>${type}</small><b>${e(grade)}</b></span>
    <span class="trip-card-art">${renderTripCardArt(ctx,family,appearance.art)}${fusion}</span>
    <span class="trip-card-body">
      <span class="trip-card-heading">
        <strong class="trip-card-name" title="${e(card.name)}">${e(card.name)}</strong>
        <span class="training-affinity">${affinity?`<span class="training-affinity-parts">${affinity}</span>`:''}${rank?.value===undefined?'':`<b data-training-affinity-total title="当前六维加权综合属性" aria-label="当前综合属性 ${rank.value}">${rank.value}</b>`}</span>
      </span>
      <span class="trip-card-numbers"><span class="trip-card-effect" title="${e(card.effectText??effect)}">${e(effect)}</span><span class="trip-card-cost" aria-label="${tripWord(skin,'技力')} ${energy||'0'}">${energy?'ϟ'+energy:''}</span></span>
      ${appearance.detail??''}
    </span>
    <span class="trip-card-info"><span class="trip-card-context"><small class="trip-card-target" title="${e(target)}">${e(target)}</small>${appearance.liveTarget===undefined?'':`<small class="trip-card-live-target" title="${e(appearance.liveTarget)}">${e(appearance.liveTarget)}</small>`}</span></span>
  </span>`;
}
function cardSlot(ctx:UIContext,run:FieldTripRun,c:FieldTripCard){
  const e=ctx.escapeHtml,appearance=tripRunCardAppearance(ctx,run,c.ownerId,c.actionId,c.targetId);
  const target=targetLabel(run,c.targetId);
  return `<div class="trip-card-slot" data-map-region-key="card-slot:${e(c.id)}">
    <button type="button" class="trip-card" data-trip-card="${e(c.id)}" aria-label="${e(c.name)} · ${e(c.effectText??c.effect??'')} · ${c.cost?'消耗 '+c.cost:c.gain?'恢复 '+c.gain:'不消耗'} ${tripWord(run.skin,'技力')} · 目标 ${e(target)}" aria-expanded="false" data-trip-draggable="${c.retarget||c.replacements.length>0}" data-map-instance-key="${e(c.id)}">
      ${renderTripCardFace(ctx,c,appearance.target,'',run.skin,{...appearance,liveTarget:target,
        detail:`<span class="trip-card-detail">${e(c.description)}</span><span class="trip-card-extra"><small>${e(c.source)} · ${c.retarget?'可调整目标':'固定行动'}${c.targets.length?'':' · 无可用目标'}</small></span>`})}
    </button></div>`;
}

function actorRow(ctx:UIContext,run:FieldTripRun,actor:FieldTripActor){
  const e=ctx.escapeHtml,word=(key:string)=>tripWord(run.skin,key);
  const seat=actor.side==='party'?run.party.find(p=>p.characterId===actor.specId):undefined;
  const row=seat?.row??'front',other=row==='front'?'back':'front';
  return `<article class="trip-actor trip-actor--${actor.side}" data-trip-actor="${e(actor.id)}" data-map-region-key="actor:${e(actor.id)}" data-retired="${actor.retired}">
    <div class="trip-actor-body" title="${e(actor.description??actor.name)}">
      ${portrait(ctx,actor.specId,actor.kind,actor.portrait,actor.side==='opponent'?ctx.game.registry.maps.get(run.mapId)?.fieldTrip?.locations.find(l=>l.id===run.locationId)?.scenes.find(s=>s.id===run.sceneId)?.units.find(u=>u.id===actor.specId)?.portraitPicId:undefined)}
      <div class="trip-actor-main"><div class="trip-actor-name">${actor.side==='party'?`<small class="trip-row-tag">${tripRowLabel(row,run.skin)}</small>`:''}<strong>${e(actor.name)}${actor.retired?` · ${e(actor.finish)}`:''}</strong>${seat&&run.phase==='ready'&&!actor.retired?`<button type="button" class="trip-row-move" data-trip-move="${e(seat.characterId)}" data-trip-row="${other}" data-trip-move-revision="${run.revision}" title="移至${tripRowLabel(other,run.skin)}" aria-label="将${e(seat.name)}移至${tripRowLabel(other,run.skin)}">⇄</button>`:''}${actor.shield>0?`<span class="trip-buff" tabindex="0" data-trip-buff-tip="${word('护盾')} · 优先吸收${word('伤害')}" aria-label="${word('护盾')} ${actor.shield}">${word('护盾')} ${actor.shield}</span>`:''}${actor.weakness?`<span class="trip-buff trip-buff--weakness" tabindex="0" data-trip-buff-tip="${word('弱点')} · 下一次有效推进会消耗" aria-label="${word('弱点')} ${actor.weakness}">${word('弱点')} ${actor.weakness}</span>`:''}${actor.trait&&!actor.traitUsed?`<span class="trip-buff trip-buff--trait" tabindex="0" data-trip-buff-tip="${e(actor.trait.name)} · ${actor.trait.when==='enter'?'入场时':'首次受击时'}获得${word(actor.trait.buff==='shield'?'护盾':'弱点')} ${actor.trait.amount}">特</span>`:''}</div>
        ${meter(e(actor.meter),actor.hp,actor.maxHp)}${meter(e(actor.energy),actor.sCost,actor.capacity,'energy')}
        ${actor.kind==='scenery'&&actor.description?`<small class="trip-scenery-desc">${e(actor.description)}</small>`:''}
      </div>
    </div>
    <div class="trip-hand" data-map-region-key="hand:${e(actor.id)}">${run.hand.filter(card=>card.ownerId===actor.id).map(c=>cardSlot(ctx,run,c)).join('')}</div>
  </article>`;
}

export function renderTripActors(ctx:UIContext,run:FieldTripRun,side:'party'|'opponent'):string{
  if(side==='party')return (['front','back'] as const).map(row=>{
    const actors=run.actors.filter(a=>a.side==='party'&&run.party.some(p=>p.characterId===a.specId&&p.row===row));
    return `<section class="trip-live-row" data-map-region-key="rank:${row}"><h3>${tripRowLabel(row,run.skin)} <small>${actors.length} 人</small></h3>${actors.map(a=>actorRow(ctx,run,a)).join('')||'<p class="trip-live-empty">暂无队员</p>'}</section>`;
  }).join('');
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
  return run.items.length?run.items.map(item=>`<li class="trip-item" data-map-region-key="item:${e(item.id)}"><span class="trip-item-art">${tripItemArt(ctx,definitions?.find(d=>d.id===item.id)?.iconPicId)}</span><strong>${e(item.name)}</strong><small>${e(definitions?.find(d=>d.id===item.id)?.description??'')}</small><b>×${item.count}</b></li>`).join('')
    :'<li class="trip-empty">还没有随行物品。</li>';
}
function runControls(run:FieldTripRun,branch:boolean){
  const forward=branch?'选择下一步':'前往下一处';
  const total=run.items.reduce((n,item)=>n+item.count,0);
  return `<button type="button" class="trip-items-button" data-trip-items-toggle aria-expanded="false" aria-label="随行物品，共 ${total} 件">${tripIcon('bag')}<span>持有物</span><b>${total}</b></button>
    <button type="button" class="trip-primary trip-click" data-trip-click aria-label="Click · ${run.phase==='ready'?'执行本轮行动':run.phase==='continue'?forward:'返回设施'}"><span class="trip-click-owner">${tripIcon('arrow')}调查队</span><strong>${run.phase==='ready'?'执行行动':run.phase==='continue'?forward:'返回设施'}</strong><small>Click</small></button>`;
}

export function renderFieldTripRun(ctx:UIContext,run:FieldTripRun,includeFlow=true):string{
  const e=ctx.escapeHtml;
  const def=ctx.game.registry.maps.get(run.mapId)?.fieldTrip;
  const branch=run.phase==='continue'&&!!def&&fieldTripExits(def,run.sceneId).length>1;
  const scene=def?.locations.find(l=>l.id===run.locationId)?.scenes.find(s=>s.id===run.sceneId);
  const limit=scene?.goal.kind!=='end'?scene?.goal.limit:undefined;
  return `<main class="next-area-page trip-page" data-field-trip-page data-trip-run-id="${e(run.runId)}" data-trip-revision="${run.revision}">
    ${renderNextGameHud(run.locationName,{back:{label:run.status==='inProgress'?'返回入口':'结束本次并返回设施',attrs:'data-trip-return data-next-wave-navigation'},minimal:true,extraTools:`<button type="button" class="trip-motion" data-trip-motion-toggle aria-pressed="true">${tripIcon('film')}<span>播片 · 开</span></button>`})}
    <div class="next-area-layout trip-layout">
      <aside class="next-area-column trip-side" data-next-motion-clip="trip-party" data-map-region-key="party-column"><header class="trip-bar"><strong>同行学生</strong><small>${run.party.length} 人</small></header>${renderOverlayViewport('trip-side-scroll','data-trip-party data-ui-scroll-key="trip-party"',`${renderTripActors(ctx,run,'party')}<p class="trip-side-hint">点击 ⇄ 调整站位，仅影响可用牌。拖到 Click 上换普通牌。</p>`)}</aside>
      <section class="next-area-column trip-center" data-next-motion-clip="trip-flow" data-map-region-key="center-column"><header class="trip-bar trip-objective" data-trip-objective>${tripIcon('chat')}<strong>${e(run.sceneName)}</strong><small>${run.skin&&run.skin!=='standard'?tripSkinNames[run.skin]:'调查通讯'}</small><button type="button" class="trip-withdraw" data-trip-abandon ${run.phase==='won'||run.phase==='lost'?'disabled':''}>撤离</button></header>
        <div class="trip-feed chat-stream" data-trip-flow data-flow-stream-key="${e(run.runId)}" data-ui-scroll-key="trip-flow" role="log" aria-label="调查信息流">${includeFlow?renderTripFlow(ctx,run):''}</div>
        <div class="trip-item-popup" data-trip-items hidden><header>随行物品 <button type="button" data-trip-items-close aria-label="关闭">×</button></header><ul data-trip-item-list>${renderItems(ctx,run)}</ul></div>
        <div class="trip-swap-popup" data-trip-swap hidden></div>
        <div class="trip-controls" data-trip-controls>${runControls(run,branch)}</div>
      </section>
      <aside class="next-area-column trip-side" data-next-motion-clip="trip-targets" data-map-region-key="opponent-column"><header class="trip-bar"><strong>场景实体</strong></header>${renderOverlayScrollbar(`<div class="trip-side-scroll overlay-scrollbar__viewport overlay-scrollbar__fill" data-trip-opponents data-ui-scroll-key="trip-opponents"><div class="trip-scene"><strong>${e(run.sceneName)}</strong><span>第 ${run.round}${limit?' / '+limit:''} 轮 · ${e(run.objective)}</span>${run.skin&&run.skin!=='standard'?'<p class="trip-skin-note">本场仅切换表现，规则及局内数值不变。</p>':''}<div class="trip-tags">${(scene?.themes??[]).map(tag=>`<span>${e(tripWord(run.skin,tag))}</span>`).join('')}</div></div>${renderTripActors(ctx,run,'opponent')}</div>`)}</aside>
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
