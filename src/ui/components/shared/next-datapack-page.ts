import {renderOverlayScrollbar,renderOverlayViewport} from '../../interaction/overlay-scrollbar';
import {captureNextScrolls,restoreNextScrolls} from '../../workspace/next-scroll';
import type { UIContext } from '../../runtime/context';
import type { PanelState } from '../../workspace/panel-state';
type DatapackPageState = Pick<PanelState, 'datapackWorkspace'>;

import type { NextPageRefresh } from '../../workspace/game-page-contracts';
import type { PackCatalogEntry,PackCatalogReadModel } from '../../../arona-clicker/contracts';
import type { PackCombinationView } from '../../../arona-clicker/contracts/runtime/runtime';
import type { ModalManager } from '../../interaction/modal';
import type { ToastService } from './toast';
import type { PackConfigurationSession, DatapackWorkspaceSelection } from '../../workspace/datapack-workspace-state';
import { renderNextGameHud } from './next-game-hud';
import { canDragDatapack,createDatapackManagementView,datapackRecordIcon,datapackSourceLabel,renderDatapackIntegrity,type DatapackManagementView } from '../../workspace/datapack-management-view';
import { packEntryColorStyle } from './pack-entry-color';
import { renderPackWorkStatus } from '../../workspace/pack-work-state';
import { captureFocusWithin,restoreFocusWithin } from '../../interaction/focus';
import { setDatapackSelection, setDatapackWorkspaceMode } from '../../workspace/datapack-workspace-state';

const esc=(value:string)=>value.replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]!));
const model=(ctx:UIContext,state:DatapackPageState)=>createDatapackManagementView(ctx,state.datapackWorkspace);
const rootPart=(name:'left'|'center'|'right',html:string)=>`<section class="next-pack-part next-pack-${name}" data-next-pack-part="${name}" data-pack-workspace-part="settings">${html}</section>`;
const tiny=(title:string,attrs:string,disabled=false)=>`<button type="button" class="next-area-small" ${attrs}${disabled?' disabled':''}><span>${esc(title)}</span></button>`;
function icon(pack?:PackCatalogEntry,kind='small'):string{
  const url=pack&&datapackRecordIcon(pack);
  return `<span class="next-pack-icon next-pack-icon--${kind}"${pack?` style="${packEntryColorStyle(pack.modName,pack.color)}"`:''}>${url?`<img src="${esc(url)}" alt="">`:'<svg viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M7 14 24 5l17 9v20l-17 9-17-9zm0 0 17 9 17-9M24 23v20M15 10l17 9"/></svg>'}</span>`;
}
const matches={match:'当前记录存在',changed:'来源已有变化',missing:'记录缺失或已更换身份',unverified:'当前内容待核对'};
function combination(v:PackCombinationView|undefined,label:string,entries:readonly PackCatalogEntry[],refill=false):string{
  if(!v)return `<article class="next-pack-combo"><h3>${label}</h3><p>尚无可确认的组合</p></article>`;
  return `<article class="next-pack-combo" data-next-pack-combination="${refill?'successful':'running'}" data-next-motion-piece="pack-combination:${refill?'successful':'running'}"><header><div class="next-pack-stack">${v.items.slice(0,3).map(row=>icon(entries.find(pack=>pack.id===row.recordId))).join('')||icon()}</div><div><h3>${label}</h3><small>${v.kind==='formal'?'正式会话':'临时会话'} · ${v.items.length} 包</small></div></header>
    <ol>${v.items.map(row=>`<li><strong>${esc(row.name)}</strong><small>${esc(row.version?'v'+row.version:row.modName)}${row.temporary?' · 临时内容':''}${row.adoptedRevision!==undefined?' · r'+row.adoptedRevision:''} · ${matches[row.match]}</small></li>`).join('')||'<li>无已记录内容</li>'}</ol>
    ${refill?tiny('用此组合填入草案','data-next-pack-refill',!v.refill?.length):''}
  </article>`;
}
function left(ctx:UIContext,m:DatapackManagementView):string{
  const combinations=(ctx.game as UIContext['game']&Partial<PackCatalogReadModel>).getPackCombinations?.(),entries=m.view.entries;
  const changed=m.view.changed||m.conflicts.length>0;
  const formalSame=!!combinations?.lastSuccessful?.adoptionId&&combinations.running.adoptionId===combinations.lastSuccessful.adoptionId&&
    !combinations.running.items.some(row=>row.temporary)&&JSON.stringify(combinations.running.items.map(row=>row.recordId))===JSON.stringify(combinations.lastSuccessful.items.map(row=>row.recordId));
  return rootPart('left',`<div class="next-pack-side-heading"><small>CONTENT LIBRARY</small><h2>数据包</h2><p>选择只影响草案，正式运行须确认应用。</p></div>
    ${renderOverlayScrollbar(`<div class="next-pack-scroll overlay-scrollbar__viewport overlay-scrollbar__fill" data-next-pack-scroll="left">
      ${combination(formalSame?combinations!.lastSuccessful:combinations?.running,formalSame?'当前运行 · 最近成功':'当前运行组合',entries,formalSame)}
      ${formalSame?'':combination(combinations?.lastSuccessful,'最近成功组合',entries,true)}
      <article class="next-pack-combo next-pack-draft"><header><div class="next-pack-stack">${m.enabled.slice(0,3).map(row=>icon(row)).join('')||icon()}</div><h3>当前草案</h3></header><small>${m.view.draftEnabledIds.size} 包 · ${changed?'有未应用更改':'启用名单未更改'}</small><p>${changed?'改动尚未进入运行中的游戏。':'即使名单相同，文件变更仍需正式预览。'}</p></article>
      <div class="next-pack-import">${tiny('导入 ZIP','data-pack-import',!m.available||!!m.workspace?.busy)}${m.canCreate?tiny('新建编辑态','data-pack-create-empty',!!m.workspace?.busy):''}
      <small>导入只加入包库，不直接启用。</small></div>
    </div>`)}`);
}
function card(pack:PackCatalogEntry,m:DatapackManagementView,index:number,lane:readonly PackCatalogEntry[]):string{
  const enabled=m.isEnabled(pack.id),active=m.selected?.id===pack.id,issues=m.view.issues.get(pack.id)?.length??0,drag=canDragDatapack(pack,enabled),busy=!!m.workspace?.busy;
  const canToggle=drag&&(!enabled||pack.capabilities?.required!==true);
  const fixed=pack.capabilities?.reorderable===false;
  return `<article class="next-pack-row pack-entry${active?' is-selected':''}${issues?' has-issue':''}" data-pack-id="${esc(pack.id)}" data-next-motion-piece="pack-row:${esc(pack.id)}" data-next-pack-search-text="${esc([pack.name,pack.modName,pack.version,pack.author??'',datapackSourceLabel(pack)].join(' ').toLowerCase())}" draggable="${drag&&!busy}">
    <button type="button" class="next-pack-select" data-pack-select="${esc(pack.id)}" aria-pressed="${active}">${icon(pack)}<span><strong>${esc(pack.name)}</strong><small>${esc(pack.modName)} · v${esc(pack.version)}</small><small>${esc(datapackSourceLabel(pack))} · ${pack.editingMode==='editing'?'编辑态':'普通态'}${pack.enabled!==enabled?' · 待变更':''}${issues?' · '+issues+' 问题':''}</small></span></button>
    <div class="next-pack-row-actions">${enabled?`<small class="next-pack-order">${index+1}</small>`:''}
      ${tiny(enabled?'←':'→','data-pack-enabled-toggle="'+esc(pack.id)+'" aria-label="'+esc(enabled?'移出 '+pack.name:'启用 '+pack.name)+'"',!canToggle||busy)}
      ${enabled&&!fixed?tiny('↑','data-next-pack-move="up" aria-label="'+esc(pack.name+' 上移')+'"',busy||index===0||lane[index-1]?.capabilities?.reorderable===false)+tiny('↓','data-next-pack-move="down" aria-label="'+esc(pack.name+' 下移')+'"',busy||index===lane.length-1||lane[index+1]?.capabilities?.reorderable===false):''}
    </div></article>`;
}
function lane(title:string,enabled:boolean,entries:readonly PackCatalogEntry[],m:DatapackManagementView):string{
  return `<div class="next-pack-lane" data-pack-dropzone="${enabled?'enabled':'disabled'}"><header><strong>${title}</strong><span>${entries.length}</span></header>${renderOverlayViewport('next-pack-list',`data-pack-list="${enabled?'enabled':'disabled'}" data-next-pack-scroll="${enabled?'enabled':'disabled'}" data-next-motion-clip="pack-${enabled?'enabled':'disabled'}"`,entries.map((pack,index)=>card(pack,m,index,entries)).join('')||'<p class="next-pack-empty">列表为空</p>')}</div>`;
}
function issueRows(m:DatapackManagementView):string{
  return [...m.view.issues].flatMap(([id,issues])=>issues.map(issue=>`<li><button type="button" data-next-pack-locate="${esc(id)}">${esc(m.view.entries.find(row=>row.id===id)?.name??id)} · ${esc(issue.detail)}</button></li>`)).join('');
}
function center(m:DatapackManagementView):string{
  const v=m.workspace,validation=v?.validation,issues=issueRows(m),messages=[v?.lastResult,v?.lastApplyResult,m.persistenceFeedback].filter(Boolean);
  return rootPart('center',`<div class="next-pack-center-body">${m.mode==='development'?
    renderOverlayViewport('next-pack-development','data-next-pack-scroll="development"',`${m.sourceIssues.map(row=>`<p class="next-pack-warning">${esc(row)}</p>`).join('')}${m.development.map((pack,i)=>card(pack,m,i,m.development)).join('')||'<p>暂无开发目录数据包。</p>'}`):
    `<div class="next-pack-lanes" data-pack-dragger>${lane('可用包',false,m.disabled,m)}${lane('待启用包',true,m.enabled,m)}</div>`}
    <footer class="next-pack-footer"><div class="next-pack-feedback" data-next-pack-scroll="feedback">${messages.map(row=>row?`<p role="status" class="${row.ok?'':'next-pack-warning'}">${esc(row.message)}</p>`:'').join('')}
      ${m.conflicts.map(row=>`<p class="next-pack-warning">${esc(row)}</p>`).join('')}
      ${issues?`<details open data-next-pack-issue-details><summary>依赖与顺序问题</summary><ul>${issues}</ul></details>`:''}
      ${validation?.errors.length||validation?.warnings.length?`<details data-next-pack-validation-details><summary>检查结果</summary><ul>${(validation?.errors??[]).map(row=>`<li class="next-pack-warning">${esc(row)}</li>`).join('')}${(validation?.warnings??[]).map(row=>`<li>${esc(row)}</li>`).join('')}</ul></details>`:''}</div>
      <div class="next-pack-summary"><strong>${m.view.draftEnabledIds.size} 包待启用</strong><small>${m.view.changed?'名单有改动':'名单无改动'} · ${m.conflicts.length?'有目录冲突':issues||validation&&!validation.ok?'存在阻断问题':validation?'检查已完成，仍须正式预览':'待检查'}</small></div>
      <div class="next-pack-commands">${m.canAcknowledge?tiny('已核对冲突','data-pack-acknowledge'):''}${tiny('检查草案','data-pack-validate',!!v?.busy||!m.available)}${tiny('撤回名单','data-pack-discard',!m.canDiscard)}${tiny('应用到游戏…','data-pack-apply',!m.canReviewApplication||Boolean(issues)||validation?.ok===false)}</div>
    </footer></div>`);
}
function right(ctx:UIContext,m:DatapackManagementView):string{
  const p=m.selected;
  if(!p)return rootPart('right','<div class="next-pack-empty">选择数据包以查看详情</div>');
  const e=esc,dependencies=m.dependencies.map(row=>{
    const target=m.view.entries.find(entry=>entry.modName===row.name&&m.isEnabled(entry.id))??m.view.entries.find(entry=>entry.modName===row.name);
    return `<li>${target?`<button type="button" data-next-pack-locate="${e(target.id)}">${e(row.name)}</button>`:`<strong>${e(row.name)}</strong>`}<small>当前：${e(row.formal)}<br>草案：${e(row.draft)}</small></li>`;
  }).join('');
  const actions=m.actions.map(({action,label})=>tiny(label,'data-pack-'+action+'="'+e(p.id)+'"',!!m.workspace?.busy)).join('');
  const metadata=m.metadata?`<form data-pack-metadata="${e(m.metadata.recordId)}"><fieldset><label>显示名称<input name="displayName" value="${e(m.metadata.displayName)}" required></label><label>作者<input name="author" value="${e(m.metadata.author)}"></label><p data-pack-form-error role="alert" hidden></p><button type="submit" class="next-area-small"><span>保存元信息</span></button></fieldset></form>`:'';
  return rootPart('right',renderOverlayScrollbar(`<div class="next-pack-scroll overlay-scrollbar__viewport overlay-scrollbar__fill" data-next-pack-scroll="right"><div class="next-pack-inspector-head">${icon(p,'hero')}<h2>${e(p.name)}</h2><small>v${e(p.version)} · ${e(datapackSourceLabel(p))} · ${m.editing?'编辑态':'普通态'}</small><strong>${p.enabled?'当前启用':'当前未启用'} → ${m.isEnabled(p.id)?'草案启用':'草案未启用'}</strong></div>
    <section><h3>作品信息</h3><p>作者：${e(p.author||'未提供')}</p><small>${p.modName==='base'?'基础内容槽位不可直接移除，可通过同名记录交换。':'包清单未提供简介字段。'}</small></section>
    <section><h3>内容摘要</h3>${p.contentCounts?`<dl class="next-pack-counts">${Object.entries(p.contentCounts).map(([key,value])=>`<div><dt>${e(key)}</dt><dd>${value}</dd></div>`).join('')}</dl>`:'<p>当前包库未提供内容数量。</p>'}</section>
    ${renderPackWorkStatus(p.id,e)}${metadata}
    <section><h3>依赖关系</h3><ul class="next-pack-relations">${dependencies||'<li>无依赖</li>'}</ul></section>
    ${m.related.length?`<section><h3>同名其他记录</h3><ul class="next-pack-relations">${m.related.map(row=>`<li><button type="button" data-next-pack-locate="${e(row.id)}">${e(row.name)} · v${e(row.version)}</button><small>${row.editingMode==='editing'?'编辑态':'普通态'} · ${m.isEnabled(row.id)?'在草案中':'未启用'}</small></li>`).join('')}</ul></section>`:''}
    ${(m.view.issues.get(p.id)??[]).map(issue=>`<p class="next-pack-warning">${e(issue.detail)}</p>`).join('')}
    <details data-next-pack-tech><summary>技术信息</summary><p>Mod ID：${e(p.modName)}</p><p>记录：${e(p.id)}</p>${p.sourcePath?`<p>来源：${e(p.sourcePath)}</p>`:''}<p>导入：${ctx.formatTime(p.importedAt)}</p>${renderDatapackIntegrity(ctx,p)}</details>
    <div class="next-pack-inspector-actions">${actions}</div></div>`));
}
export function renderNextDatapackPage(ctx:UIContext,state:DatapackPageState):string{
  const m=model(ctx,state);
  return `<main class="next-area-page next-datapack-page" data-next-datapack-page>${renderNextGameHud('数据包')}<div class="next-area-layout next-pack-layout">
    <aside class="next-area-column" data-next-motion-clip="pack-sidebar">${left(ctx,m)}</aside>
    <section class="next-area-column" data-next-motion-clip="pack-catalog"><header class="next-pack-browser-head"><div><strong>包库</strong><small data-next-pack-library-count> · ${m.view.entries.length} 条</small></div><div class="next-pack-filter"><input type="search" data-next-pack-search value="${esc(state.datapackWorkspace?.nextSearch??'')}" placeholder="搜索名称、ID、版本"><div class="next-pack-modes">${tiny('经典','data-next-pack-mode="classic" aria-pressed="'+(m.mode==='classic')+'"')}${tiny('开发目录','data-next-pack-mode="development" aria-pressed="'+(m.mode==='development')+'"')}</div></div></header>${center(m)}</section>
    <aside class="next-area-column" data-next-motion-clip="pack-inspector"><header class="next-pack-inspector-bar">数据包详情</header>${right(ctx,m)}</aside>
    </div></main>`;
}
const packScrollSelector='[data-next-pack-scroll]';
function packPosition(node:HTMLElement):string{
  const part=node.dataset.nextPackScroll;
  return JSON.stringify([part,part==='right'?node.querySelector<HTMLElement>('[data-pack-work-state]')?.dataset.packWorkState??null:null]);
}
export interface NextDatapackPorts {
  readonly positions:Map<string,number>;
  readonly packs:Partial<Pick<PackCatalogReadModel,'getPackCatalog'|'getPackCombinations'>>;
  readonly packConfiguration:Pick<PackConfigurationSession,'read'|'refillCombination'|'report'>;
  readonly modal:Pick<ModalManager,'open'|'close'>;
  readonly toast:Pick<ToastService,'show'>;
  current(root:HTMLElement):boolean;
  selectedDatapackWorkspace():DatapackWorkspaceSelection|undefined;
  refreshDatapackWorkspace(parts?:Array<'left'|'center'|'right'>):void;
  bindPart(part:HTMLElement,root:HTMLElement,signal:AbortSignal):void;
}
interface Binding {ctrl:NextDatapackPorts;life:AbortController;parts:Map<HTMLElement,AbortController>;positions:Map<string,number>}
const mounts=new WeakMap<HTMLElement,Binding>();
const markupByPart=new WeakMap<HTMLElement,string>();
function current(root:HTMLElement,b:Binding){return !b.life.signal.aborted&&root.isConnected&&b.ctrl.current(root);}
function attach(root:HTMLElement,b:Binding,part:HTMLElement){
  const life=new AbortController();b.parts.set(part,life);if(!markupByPart.has(part))markupByPart.set(part,part.outerHTML);b.ctrl.bindPart(part,root,life.signal);
}
function filter(root:HTMLElement){
  const query=root.querySelector<HTMLInputElement>('[data-next-pack-search]')?.value.trim().toLowerCase()??'';
  for(const row of root.querySelectorAll<HTMLElement>('[data-next-pack-search-text]'))row.hidden=!!query&&!row.dataset.nextPackSearchText?.includes(query);
}
export function bindNextDatapackPage(root:HTMLElement,ctrl:NextDatapackPorts):()=>void{
  const prior=mounts.get(root);if(prior){prior.life.abort();for(const life of prior.parts.values())life.abort();prior.parts.clear();}
  const b:Binding={ctrl,life:new AbortController(),parts:new Map(),positions:ctrl.positions};mounts.set(root,b);
  const opts={signal:b.life.signal};
  for(const part of root.querySelectorAll<HTMLElement>('[data-next-pack-part]'))attach(root,b,part);
  root.addEventListener('input',event=>{
    if(!current(root,b)||!(event.target instanceof HTMLInputElement)||!event.target.matches('[data-next-pack-search]'))return;
    const selection=ctrl.selectedDatapackWorkspace();if(selection)selection.nextSearch=event.target.value;
    filter(root);
  },opts);
  root.addEventListener('click',event=>{
    const button=event.target instanceof Element?event.target.closest<HTMLButtonElement>('button'):null;
    if(!button||button.disabled||!current(root,b)||ctrl.packConfiguration.read()?.busy)return;
    const selection=ctrl.selectedDatapackWorkspace();if(!selection)return;
    if(button.dataset.nextPackMode==='classic'||button.dataset.nextPackMode==='development'){
      setDatapackWorkspaceMode(selection,button.dataset.nextPackMode);ctrl.refreshDatapackWorkspace();return;
    }
    const id=button.dataset.nextPackLocate;
    if(id){
      if(!ctrl.packs.getPackCatalog?.().entries.some(row=>row.id===id))return;
      selection.nextSearch='';setDatapackWorkspaceMode(selection,'classic');setDatapackSelection(selection,id);
      ctrl.refreshDatapackWorkspace(['center','right']);
      [...root.querySelectorAll<HTMLElement>('[data-pack-id]')].find(row=>row.dataset.packId===id)?.scrollIntoView?.({block:'nearest'});return;
    }
    if(button.hasAttribute('data-next-pack-refill')){
      const successful=ctrl.packs.getPackCombinations?.().lastSuccessful,draft=ctrl.packConfiguration.read();
      if(!successful?.refill?.length||!draft)return;
      const identity=JSON.stringify(successful);
      ctrl.modal.open({title:'替换当前草案？',
        body:'<p>将最近成功组合中的包与顺序填入草案，会替换现有名单修改。源文件可能已变化；本操作不恢复历史文件，不改变当前游戏。</p>',
        footer:'<button class="modal-close">取消</button><button class="primary-button" data-modal-action="next-pack-refill-confirm">替换草案</button>',
        onAction:action=>{
          if(action!=='next-pack-refill-confirm'||!current(root,b))return;
          const latest=ctrl.packs.getPackCombinations?.().lastSuccessful,catalog=ctrl.packs.getPackCatalog?.();
          if(!catalog||!latest?.refill||identity!==JSON.stringify(latest)||!ctrl.packConfiguration.refillCombination(draft.revision,catalog.entries,latest.refill)){
            ctrl.toast.show('组合或草案已变化，请重新查看。','error');return;
          }
          ctrl.packConfiguration.report({ok:true,message:'已填入草案；当前运行内容未改变。'});
          ctrl.modal.close();ctrl.refreshDatapackWorkspace();
        }});
    }
  },opts);
  filter(root);
  restoreNextScrolls(root,b.positions,packPosition,packScrollSelector);
  return ()=>{captureNextScrolls(root,b.positions,packPosition,packScrollSelector);b.life.abort();for(const life of b.parts.values())life.abort();b.parts.clear();if(mounts.get(root)===b)mounts.delete(root);};
}
function replacePart(root:HTMLElement,part:HTMLElement,markup:string,update:NextPageRefresh,b?:Binding){
  const box=root.ownerDocument.createElement('div');box.innerHTML=markup;const next=box.firstElementChild as HTMLElement;
  const canonical=next.outerHTML;if(markupByPart.get(part)===canonical)return;markupByPart.set(next,canonical);
  const sameRecord=part.dataset.nextPackPart!=='right'||part.querySelector<HTMLElement>('[data-pack-work-state]')?.dataset.packWorkState===next.querySelector<HTMLElement>('[data-pack-work-state]')?.dataset.packWorkState;
  const focus=sameRecord?captureFocusWithin(part):null,scroll=b?.positions??new Map<string,number>();
  captureNextScrolls(part,scroll,packPosition,packScrollSelector);
  const details=new Map([...part.querySelectorAll<HTMLDetailsElement>('details')].map(node=>[node.getAttributeNames().find(attr=>attr.startsWith('data-')),node.open]));
  b?.parts.get(part)?.abort();b?.parts.delete(part);update.beforeRemove(part);part.replaceWith(next);
  if(b)attach(root,b,next);
  restoreNextScrolls(next,scroll,packPosition,packScrollSelector,true);
  if(sameRecord)for(const node of next.querySelectorAll<HTMLDetailsElement>('details')){const key=node.getAttributeNames().find(attr=>attr.startsWith('data-'));if(key&&details.has(key))node.open=!!details.get(key);}
  restoreFocusWithin(next,focus);
}
export function refreshNextDatapackPage(root:HTMLElement,ctx:UIContext,update:NextPageRefresh):void{
  const m=model(ctx,update.state),b=mounts.get(root);
  const parts=update.parts??['left','center','right'];
  for(const [name,render] of [['left',()=>left(ctx,m)],['center',()=>center(m)],['right',()=>right(ctx,m)]] as const){
    if(!parts.includes(name))continue;
    const part=root.querySelector<HTMLElement>('[data-next-pack-part="'+name+'"]');if(part)replacePart(root,part,render(),update,b);
  }
  const count=root.querySelector<HTMLElement>('[data-next-pack-library-count]');if(count)count.textContent=' · '+m.view.entries.length+' 条';
  const input=root.querySelector<HTMLInputElement>('[data-next-pack-search]'),query=update.state.datapackWorkspace?.nextSearch??'';
  if(input&&input.value!==query)input.value=query;
  for(const button of root.querySelectorAll<HTMLElement>('[data-next-pack-mode]'))button.setAttribute('aria-pressed',String(button.dataset.nextPackMode===m.mode));
  filter(root);
}
