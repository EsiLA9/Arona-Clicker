import {renderOverlayScrollbar} from '../../interaction/overlay-scrollbar';
import type {FieldTripRun,FieldTripSeat} from '../../../arona-clicker/contracts/map/field-trip';
import type {UIContext} from '../../runtime/context';
import type {PanelState} from '../../workspace/panel-state';
import {renderNextGameHud} from '../shared/next-game-hud';
import {tripNotebookPicId} from '../../../arona-clicker/content/field-trip-pics';
import {tripIcon,tripActorArt,tripPicture} from './field-trip-illustrations';
type PartySeat = ReturnType<UIContext['game']['mapRun']['getFieldTripParty']>[number];
const button = (text:string, attrs:string, main=false, disabled=false)=>`<button type="button" class="trip-button${main?' trip-primary':''}" ${attrs}${disabled?' disabled':''}><span>${text}</span></button>`;

export function tripPartySelection(state:PanelState,mapId:string,party:readonly PartySeat[]):string[] {
  const valid=new Set(party.map(member=>member.characterId));
  const current=state.fieldTripPartySelection;
  const ids=current?.mapId===mapId?current.characterIds.filter(id=>valid.has(id)):party.slice(0,3).map(member=>member.characterId);
  // Only the view's selection is draft state; admission still occurs in the engine at departure.
  return [...new Set(ids)].slice(0,3);
}


export function tripRearSelection(state:PanelState,mapId:string,ids:readonly string[]):string[]{
  const draft=state.fieldTripPartySelection;
  return draft?.mapId===mapId&&draft.rearIds?draft.rearIds.filter(id=>ids.includes(id)):ids.slice(1);
}
function face(ctx:UIContext,member:FieldTripSeat){
  return `<span class="trip-face">${member.portrait?`<img src="${ctx.escapeHtml(member.portrait)}" alt="">`:tripActorArt(ctx,'student',member.characterId)}</span>`;
}
function sheetHeader(title:string,kicker:string){
  return `<header class="trip-bar trip-sheet-head"><strong>${title}</strong><small>${kicker}</small></header>`;
}
export function renderFieldTripEntry(ctx:UIContext,state:PanelState,mapId:string):string{
  const e=ctx.escapeHtml,held=ctx.game.mapRun.getHeldFieldTrip(),current=ctx.game.mapRun.getFieldTrip();
  const own:FieldTripRun|null=current?.mapId===mapId?current:null,another=!!current&&!own;
  const map=ctx.game.registry.maps.get(mapId),def=map?.fieldTrip,name=map?.name??'实地调查';
  const party=own?.party??ctx.game.mapRun.getFieldTripParty(mapId);
  const ids=own?own.party.map(p=>p.characterId):tripPartySelection(state,mapId,party);
  const rear=own?own.party.filter(p=>p.row==='back').map(p=>p.characterId):tripRearSelection(state,mapId,ids);
  const locked=!!current||held.length>0,locs=def?.locations??[];
  const start=locs[0]?.scenes[0],briefing=map?.entryInfo;
  const members=ids.map(id=>party.find(p=>p.characterId===id)).filter((p):p is FieldTripSeat=>!!p);
  const row=(back:boolean)=>{
    const occupants=members.filter(p=>rear.includes(p.characterId)===back);
    const label=back?'后排':'前排',to=back?'前排':'后排';
    return `<section class="trip-formation-row" data-trip-row="${back?'back':'front'}"><h3>${label}<small>${occupants.length} 人</small></h3>
      ${occupants.map(p=>`<div class="trip-formation-member" data-map-region-key="assigned:${e(p.characterId)}">${face(ctx,p)}<strong>${e(p.name)}</strong>${locked?'':`<button type="button" class="trip-rank-switch" data-trip-row-toggle="${e(p.characterId)}" aria-label="将${e(p.name)}移至${to}">移至${to}</button>`}</div>`).join('')||'<p class="trip-vacancy">暂无队员</p>'}</section>`;
  };
  const roster=party.map(p=>{
    const picked=ids.includes(p.characterId);
    return `<button type="button" class="trip-seat" data-trip-select="${e(p.characterId)}" data-map-region-key="seat:${e(p.characterId)}" aria-pressed="${picked}" aria-label="${e(p.name)} · ${picked?'已编入':'未编入'}"${locked||!picked&&ids.length>=3?' disabled':''}>
      <span class="trip-seat-photo">${face(ctx,p)}<i aria-hidden="true">${picked?'✓':'+'}</i></span>
      <strong>${e(p.name)}</strong><small>${p.level!==undefined?'Lv. '+p.level+' · ':''}${picked?(rear.includes(p.characterId)?'后排':'前排'):'待编入'}</small></button>`;
  }).join('');
  return `<main class="next-area-page trip-page trip-entry" data-field-trip-entry data-trip-map-id="${e(mapId)}">
    ${renderNextGameHud(name,{back:{label:'返回设施',attrs:'data-map-entry-leave data-next-wave-navigation'},minimal:true})}
    <div class="next-area-layout trip-layout trip-briefing-layout" aria-label="调查出发准备">
      <aside class="next-area-column trip-dossier" aria-label="调查介绍">${sheetHeader('行动简报','BRIEFING')}
        ${renderOverlayScrollbar(`<div class="trip-briefing-scroll overlay-scrollbar__viewport overlay-scrollbar__fill"><div class="trip-mission-cover">${tripPicture(ctx,briefing?.coverPicId,tripNotebookPicId,'trip-notebook')}<h2>${e(name)}</h2></div>
        <div class="trip-mission-copy" data-trip-entry-info><p>${e(briefing?.description??'挑选学生，一起前往调查。')}</p>
        ${start?`<h3>首站目标</h3><p>${e(start.name)} · ${e(start.objective)}</p>`:''}
        ${locs.length?`<h3>调查区域</h3><p>${locs.map(l=>e(l.name)).join(' / ')}</p>`:''}
        ${briefing?.tips?.length?`<h3>出发须知</h3><ul>${briefing.tips.map(t=>`<li>${e(t)}</li>`).join('')}</ul>`:''}
        ${another?'<p role="status">另一次调查还没结束，请先返回原设施。</p>':''}${held.length?'<p role="status">先前的旅程无法继续。结束旧旅程后即可重新出发。</p>':''}</div></div>`)}</aside>
      <section class="next-area-column trip-roster-sheet" aria-label="选择同行学生">${sheetHeader('同行学生','ROSTER')}
        ${renderOverlayScrollbar(`<div class="trip-briefing-scroll overlay-scrollbar__viewport overlay-scrollbar__fill"><p class="trip-roster-note">${own?'以下学生已随队出发，本次编成不再更改。':'点选学生编入队伍，再点一次即可移出。最多 3 人。'}</p>
        <div class="trip-roster-grid" data-trip-seat-list>${roster||'<p class="trip-empty">还没有可出发的学生，请先去招募。</p>'}</div></div>`)}</section>
      <aside class="next-area-column trip-formation-sheet" aria-label="编成结果">${sheetHeader('编成结果','FORMATION')}
        ${renderOverlayScrollbar(`<div class="trip-briefing-scroll overlay-scrollbar__viewport overlay-scrollbar__fill"><div class="trip-squad-count"><strong>本次调查队</strong><b data-trip-selected-count>${ids.length}/3</b></div>
        <div data-trip-selected-list>${row(false)}${row(true)}</div><p class="trip-formation-hint">站位会随队保存，不改变行动顺序。</p></div>`)}
        <footer class="trip-controls" data-trip-entry-controls>${held.length?button('结束旧旅程','data-trip-end-held'):own?button(own.status==='inProgress'?'继续调查':'查看本次结果','data-trip-resume',true):button('出发调查','data-trip-start',true,!ids.length||another)}</footer></aside>
    </div></main>`;
}
