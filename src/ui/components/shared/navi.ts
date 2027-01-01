import {renderEditorPictureThumbnail} from './editor-picture-thumbnail';
import { renderReferenceLabel } from './reference-preview';
import { patchEditorDOM } from '../../workspace/editor-dom';
import { mountNaviDirectory, type NaviDirectory } from './navi-directory';
import type { PanelHeaderContext } from './tabs';
import type { ModalManager } from '../../interaction/modal';
import { renderOverlayViewport } from '../../interaction/overlay-scrollbar';

export interface NaviItem {
  value: string; label: string; source?: string; sourceLabel?: string; path?: string; occurrence?: string; revision?: number;
  displayValue?: string;
  branch?: string; note?: string; description?: string; warning?: string; disabled?: boolean; preferred?: boolean;
}
export interface NaviField {
  key: string; kind: string; label: string; values: string[]; owner: string; scope: string;
  multiple?: boolean; required?: boolean; preview?: boolean; recent?: boolean; readOnly?: boolean;
  placeholder?: string; context?: string;
}
export interface NaviProvider<T extends NaviItem> {
  escape: (text: string) => string;
  context?: PanelHeaderContext;
  modal: ModalManager;
  rows(field: NaviField): T[];
  directory?(field: NaviField, rows: T[]): NaviDirectory<T> | undefined;
  save(field: NaviField, values: string[]): boolean;
  create?(field: NaviField, query: string): T | undefined;
  card?(field: NaviField, item: T): string | undefined;
  browse?(field: NaviField, item: T): void;
  canBrowse?(item: T): boolean;
  icon?(field: NaviField): string;
  filters?(field: NaviField): Promise<{ label: string; matches(row: T): boolean }[]>;
  defaults?(field:NaviField):{branch?:string;filter?:string};
  selectionError?(field:NaviField,values:string[],rows:T[]):string;
  quickSurface?(surface:HTMLElement):()=>void;
}
const paths = {
  search: 'M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0M15 15l6 6',
  remove: 'M6 6l12 12M18 6L6 18', add: 'M5 12h14M12 5v14',
  open: 'M5 19L19 5M6 5h13v13', item: 'M4 4h11l5 5v11H4zM8 11h7M8 15h5',
};
export function naviIcon(path: string) {
  return `<svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="${path}"/></svg>`;
}
const icon = (name: keyof typeof paths) => naviIcon(paths[name]);
export const naviIdentity = (row: NaviItem) => JSON.stringify([row.source, row.occurrence, row.value, row.path]);
const identity = naviIdentity;
/** Stable recent keys deliberately omit revision; an interaction witness must not. */
export const naviWitness=(row:NaviItem)=>JSON.stringify([identity(row),row.revision??null]);
const historyKey = (f: NaviField) => 'neo.navi.1:' + JSON.stringify([f.scope, f.kind]);
function recentKeys(f: NaviField): string[] {
  try {
    const raw = JSON.parse(localStorage.getItem(historyKey(f)) || '[]');
    return Array.isArray(raw) ? raw.filter(item => typeof item === 'string').slice(0,12) : [];
  } catch { return []; }
}
export function naviMatches<T extends NaviItem>(rows: T[], query: string, recent: string[] = []) {
  const term = query.trim().toLowerCase();
  const weights = new Map(recent.map((key,i)=>[key,12-i]));
  const rank = (r: T) => {
    const id = r.value.toLowerCase(), name = r.label.toLowerCase();
    const match = !term ? 0 : id === term ? 3 : name === term ? 2 : id.startsWith(term) || name.startsWith(term) ? 1 : 0;
    return match * 100 + (r.preferred ? 20 : 0) + (weights.get(identity(r)) ?? 0);
  };
  const words = term.split(/\s+/);
  return rows.filter(r => words.every(word => [r.value,r.label,r.sourceLabel,r.path].some(s => s?.toLowerCase().includes(word))))
    .sort((a,b) => Number(!!a.disabled)-Number(!!b.disabled) || rank(b)-rank(a));
}
function unique<T extends NaviItem>(rows: T[], value: string) {
  const found = rows.filter(r => r.value === value && !r.disabled);
  return found.length === 1 ? found[0] : undefined;
}
function catalog<T extends NaviItem>(p: NaviProvider<T>, f: NaviField) {
  const rows=[...p.rows(f)];
  if(!f.readOnly && p.create) for(const key of recentKeys(f)) {
    try {
      const id=JSON.parse(key)[2];
      if(typeof id==='string'&&!rows.some(r=>r.value===id)) {
        const item=p.create(f,id);
        if(item&&identity(item)===key)rows.push(item);
      }
    } catch { /* Ignore invalid preference records. */ }
  }
  return rows;
}
function recentRows<T extends NaviItem>(f: NaviField, rows: T[]) {
  return recentKeys(f).flatMap(key => {
    const item = rows.find(row => identity(row) === key);
    return item && unique(rows,item.value) === item ? [item] : [];
  });
}

export function renderNavi<T extends NaviItem>(p: NaviProvider<T>, f: NaviField) {
  const e = p.escape, rows = catalog(p,f), [id] = f.values, current = f.multiple ? undefined : unique(rows, id);
  const glyph = p.icon?.(f) ?? icon('item');
  const label = (r?: T) => r ? [r.label,r.value,r.sourceLabel,r.note].filter(Boolean).join(' · ') : '';
  const chip = (value: string, recent = false) => {
    const r = unique(rows,value), title = e(label(r) || value);
    const name = e(r?.label || value);
    if (recent) return `<button type="button" class="nv-chip nv-recent" data-nv-kind="${e(f.kind)}" data-nv-add="${e(value)}" title="${title}">${glyph}<span>${name}</span>${icon(f.multiple?'add':'open')}</button>`;
    return `<span class="nv-chip${r?'':' nv-missing'}" data-nv-kind="${e(f.kind)}" title="${title}">${glyph}<span>${name}</span>${f.readOnly?'':`<button type="button" data-nv-remove="${e(value)}" aria-label="移除 ${name}">${icon('remove')}</button>`}</span>`;
  };
  const recent = f.readOnly || f.recent === false ? [] : recentRows(f,rows).filter(r => !f.values.includes(r.value)).slice(0,3);
  const browse = current && p.canBrowse?.(current);
  const value = f.multiple ? '' : f.preview ? id : current?.label ?? id;
  const matched=rows.filter(row=>row.value===id);
  const unresolved=matched.length>1?'引用目标不唯一':matched[0]?.warning||'目标未解析';
  const card = f.preview && id ? `<button type="button" class="nv-card${current?'':' nv-missing'}" data-nv-open="${current?e(naviWitness(current)):''}" ${browse?'':'disabled'} title="${e(label(current)||id)}">${current && p.card?.(f,current) || renderReferenceLabel({escapeHtml:e},id,current?.label||unresolved)}${browse?icon('open'):''}</button>` : '';
  return `<div class="nv" data-nv-key="${e(f.key)}" data-navi="${e(JSON.stringify(f))}" data-editor-key="navi:${e(f.key)}" data-neo-mode="${f.readOnly?'locked':'edit'}">
    <span>${e(f.label)}</span><div class="line">
      <input data-nv-input role="combobox" aria-expanded="false" aria-autocomplete="list" autocomplete="off" aria-label="${e(f.label)}" title="${e(label(current)||id||'')}" value="${e(value||'')}" placeholder="${e(f.placeholder || '输入名称或 ID')}"${f.readOnly?' readonly':''}>
      ${!f.readOnly && !f.required && !f.multiple && id?`<button type="button" data-nv-remove="${e(id)}" aria-label="清除关联">${icon('remove')}</button>`:''}
      <button type="button" data-nv-pick aria-haspopup="dialog" title="${f.readOnly?'高级查阅':'高级选择'}" aria-label="${f.readOnly?'高级查阅':'高级选择'}">${f.readOnly?'高级查阅…':'高级选择…'}</button>
    </div>${card}${current?.warning?`<span class="nv-notice">${e(current.warning)}</span>`:''}
    ${f.multiple && f.values.length?`<div class="nv-chips">${f.values.map(id=>chip(id)).join('')}</div>`:''}
    ${!f.multiple && id && !current && !card?'<small>当前引用未解析</small>':''}
    ${recent.length?`<div class="nv-chips"><span>最近使用</span>${recent.map(r=>chip(r.value,true)).join('')}</div>`:''}
    <small role="status" data-nv-error></small></div>`;
}

function session<T extends NaviItem>(p: NaviProvider<T>, host: HTMLElement, signal:AbortSignal) {
  const token = host.dataset.navi!, f: NaviField = JSON.parse(token);
  const rows = catalog(p,f), recent = recentKeys(f);
  const valid = () => !signal.aborted && host.isConnected && host.dataset.navi === token;
  const matches = (term: string) => {
    const result = naviMatches(rows, term, recent);
    const created = !f.readOnly && term.trim() ? p.create?.(f,term.trim()) : undefined;
    if (created && !rows.some(r=>r.value===created.value)) result.push(created);
    return result;
  };
  const commit = (values: string[]) => {
    if (f.readOnly || !valid()) return '编辑位置已变化，请重新选择。';
    if (f.required && !values.length) return '请选择目标。';
    if (new Set(values).size !== values.length || !f.multiple && values.length > 1) return '请检查选择数量。';
    const fresh = catalog(p,f);
    const issue=p.selectionError?.(f,values,fresh);
    if(issue)return issue;
    const added: T[] = [];
    for (const id of values) {
      if (f.values.includes(id)) continue;
      const before = unique(rows,id) ?? (!rows.some(r=>r.value===id) ? p.create?.(f,id) : undefined);
      const now = unique(fresh,id) ?? (!fresh.some(r=>r.value===id) ? p.create?.(f,id) : undefined);
      if (!before || !now || naviWitness(now)!==naviWitness(before)) return '目标已变化或来源不唯一，请重新选择。';
      added.unshift(now);
    }
    if (JSON.stringify(values) === JSON.stringify(f.values)) return '';
    if (!p.save(f, values)) return '未保存，请检查当前字段和数据包状态。';
    if (added.length && f.recent !== false) try {
      localStorage.setItem(historyKey(f), JSON.stringify([...new Set([...added.map(identity),...recentKeys(f)])].slice(0,12)));
    } catch { /* Preferences are optional. */ }
    return '';
  };
  const defaults=p.defaults?.(f);
  return { p, host, f, rows, valid, matches, commit,ownerSignal:signal,initialBranch:defaults?.branch,initialFilter:defaults?.filter,
    selectionError:p.selectionError?(values:string[])=>p.selectionError!(f,values,rows):undefined };
}
type Session<T extends NaviItem> = ReturnType<typeof session<T>>;

export function bindNavi<T extends NaviItem>(root: HTMLElement, p: NaviProvider<T>) {
  const abort = new AbortController(), opts = {signal:abort.signal};
  // A professional section may bind its own provider inside a broad document.
  const owns=(target:Element)=>{const boundary=target.closest('[data-navi-provider-scope]');return !boundary||boundary===root;};
  let quick: { input: HTMLInputElement; state: Session<T>; close():void; update():void } | undefined;
  const error = (host: HTMLElement, text: string) => { host.querySelector<HTMLElement>('[data-nv-error]')!.textContent=text; };
  function suggest(input: HTMLInputElement) {
    if (input.readOnly) return;
    if (quick?.input===input) { quick.update(); return; }
    quick?.close();
    const host=input.closest<HTMLElement>('[data-navi]')!, state=session(p,host,abort.signal), {f}=state;
    const panel=document.createElement('div'), events=new AbortController(), options={signal:events.signal};
    panel.className='nv-quick'; panel.setAttribute('role','listbox');
    document.body.append(panel);
    const releaseSurface=p.quickSurface?.(panel);
    input.setAttribute('aria-expanded','true');
    if(input.value===input.defaultValue)input.select();
    let hits:T[]=[];
    const close=()=>{
      events.abort(); observer.disconnect(); releaseSurface?.();panel.remove();
      input.value=input.defaultValue; input.setAttribute('aria-expanded','false');
      quick=undefined;
    };
    const observer=new MutationObserver(()=>{if(!state.valid()||!input.isConnected)close();});
    observer.observe(host,{attributes:true,attributeFilter:['data-navi']});
    observer.observe(root,{childList:true,subtree:true});
    const choose=(row:T)=>{
      const message=state.commit(f.multiple?[...f.values,row.value]:[row.value]);
      if(message) { panel.querySelector('[role=status]')!.textContent=message; return; }
      close();
    };
    const query=()=>input.value===input.defaultValue?'':input.value;
    const update=()=>{
      const term=query(), all=state.matches(term), e=p.escape;
      hits=all.slice(0,4);
      panel.innerHTML=hits.map((r,i)=>`<button type="button" role="option" data-hit="${i}" aria-selected="${f.values.includes(r.value)}" ${r.disabled||f.multiple&&f.values.includes(r.value)?'disabled':''}><span>${e(r.label)}<code>${e(r.value)}</code></span><small>${e(r.disabled?'不可引用':r.note||r.sourceLabel||'')}</small></button>`).join('')+
        `<button type="button" data-more>查看全部 ${all.length} 项</button><small role="status">${all.length?'':'没有匹配结果，原关联保持不变。'}</small>`;
      const r=host.querySelector('.line')!.getBoundingClientRect(), width=Math.min(innerWidth-16, Math.max(280,r.width));
      const above=innerHeight-r.bottom<260 && r.top>innerHeight-r.bottom;
      Object.assign(panel.style,{left:Math.max(8,Math.min(r.left,innerWidth-width-8))+'px',width:width+'px',
        top:above?'auto':r.bottom+4+'px',bottom:above?innerHeight-r.top+4+'px':'auto',
        maxHeight:Math.max(40,(above?r.top:innerHeight-r.bottom)-12)+'px'});
    };
    quick={input,state,close,update};
    panel.addEventListener('pointerdown',ev=>ev.preventDefault(),options);
    panel.addEventListener('click',ev=>{
      const b=(ev.target as Element).closest('button');
      if(b?.hasAttribute('data-more')) {const q=query();close();picker(state,q);}
      else if(b?.dataset.hit) choose(hits[Number(b.dataset.hit)]);
    },options);
    document.addEventListener('pointerdown',ev=>{if(!host.contains(ev.target as Node)&&!panel.contains(ev.target as Node))close();},options);
    window.addEventListener('resize',close,options);
    document.addEventListener('scroll',ev=>{if(ev.target instanceof Node&&!panel.contains(ev.target))close();},{...options,capture:true});
    input.addEventListener('blur',()=>{if(quick?.input===input)close();},options);
    input.addEventListener('keydown',ev=>{
      if(ev.isComposing || !['Enter','Escape'].includes(ev.key))return;
      ev.preventDefault();ev.stopPropagation();
      if(ev.key==='Escape'){close();return;}
      const term=query().trim().toLowerCase();
      const exact=state.matches(query()).filter(r=>[r.label,r.value].some(v=>v.toLowerCase()===term)&&!r.disabled);
      if(term && exact.length===1)choose(exact[0]);
      else panel.querySelector('[role=status]')!.textContent='请点击候选，或输入唯一的完整名称或 ID。';
    },options);
    error(host,''); update();
  }
  root.addEventListener('pointerdown',ev=>{if(owns(ev.target as Element)&&(ev.target as Element).closest('[data-nv-pick]'))ev.preventDefault();},opts);
  root.addEventListener('click',ev=>{
    const target=ev.target as Element, host=target.closest<HTMLElement>('[data-navi]');
    if(!host||!owns(host))return;
    if(target instanceof HTMLInputElement){suggest(target);return;}
    const button=target.closest('button'); if(!button)return;
    const active=quick?.input.closest('[data-navi]')===host?quick:undefined;
    const term=active && active.input.value!==active.input.defaultValue?active.input.value:'';
    const state=active?.state??session(p,host,abort.signal), {f,rows}=state;
    quick?.close();
    if(button.hasAttribute('data-nv-pick'))picker(state,term);
    if(button.hasAttribute('data-nv-open')) {
      const r=unique(rows,f.values[0]); if(r&&naviWitness(r)===button.dataset.nvOpen&&p.canBrowse?.(r))p.browse?.(f,r);
      else error(host,'目标已变化，请重新选择。');
    }
    if(button.dataset.nvAdd)error(host,state.commit(f.multiple?[...f.values,button.dataset.nvAdd]:[button.dataset.nvAdd]));
    if(button.dataset.nvRemove)error(host,state.commit(f.values.filter(v=>v!==button.dataset.nvRemove)));
  },opts);
  root.addEventListener('input',ev=>{
    if(ev.target instanceof HTMLInputElement && ev.target.hasAttribute('data-nv-input')&&owns(ev.target)){
      ev.stopImmediatePropagation();
      if(!(ev instanceof InputEvent)||!ev.isComposing)suggest(ev.target);
    }
  },{...opts,capture:true});
  root.addEventListener('compositionend',ev=>{
    if(ev.target instanceof HTMLInputElement&&ev.target.hasAttribute('data-nv-input')&&owns(ev.target)){
      ev.stopImmediatePropagation();suggest(ev.target);
    }
  },{...opts,capture:true});
  return ()=>{quick?.close();abort.abort();};
}

export interface NaviChooserState<T extends NaviItem> {
  p: Omit<NaviProvider<T>,'modal'|'save'>; f: NaviField; rows: T[];
  matches(query: string): T[]; commit(values: string[]): string;
  /** The ordinary field may be replaced while the modal or a provider read is still alive. */
  valid?(): boolean;
  initialBranch?: string; initialFilter?: string;
  selectionError?(values: string[]): string;
}

export function renderNaviChooser<T extends NaviItem>(state: NaviChooserState<T>, query = '', embedded = false) {
  const {p,f,rows}=state, e=p.escape;
  const column=(name:string)=>renderOverlayViewport('nv-scroll', `data-scroll-key="navi-${name}"`,
    `<div data-overlay-scrollbar-content data-nv-${name}></div>`);
  const recentItems=f.readOnly||f.recent===false?[]:recentRows(f,rows);
  return `<div class="nv-grid">
      <div class="nv-catalog">
        <div class="nv-filters"><label hidden>意群<select data-filter aria-label="筛选意群"></select></label>
          <button class="nv-all" data-all>全部目录 · ${rows.length}</button>
          ${recentItems.length?'<button class="nv-all" data-recent>最近使用</button>':''}</div>
        <div data-nv-tree class="nv-tree editor-workspace-column"></div>
      </div>
      <div class="nv-middle">
        <div class="nv-line"><input type="search" aria-label="搜索候选" placeholder="搜索名称或 ID" value="${e(query)}"><button class="nv-reset" data-reset>清除筛选</button></div>
        <small data-total></small>${column('hits')}
      </div>
      <div class="nv-review">${column('review')}<small data-message role="status"></small>
        <div class="nv-actions"><button class="${embedded?'':'modal-close'}" data-nv-cancel>${f.readOnly?'关闭':'取消'}</button>
          ${f.readOnly?'':`<button class="nv-primary" ${embedded?'data-nv-confirm':'data-modal-action="apply"'}>确认选择</button>`}</div>
      </div>
    </div>`;
}

export function bindNaviChooser<T extends NaviItem>(panel: HTMLElement, state:NaviChooserState<T>, cancel?:()=>void){
  const {p,f,rows}=state, e=p.escape;
  // Both ordinary references and nested condition references use the same
  // gallery-style modal header. Embedded non-modal grids have no header.
  const title=panel.matches('.modal-panel.nv-picker')?panel.querySelector('.modal-head .eyebrow'):null;
  if(title&&!panel.querySelector('.modal-head .nv-mode')){
    const mode=f.readOnly?'只读查阅':f.multiple?'允许多选':'仅限单选';
    const hint=f.readOnly?'可查看来源与详情':f.kind==='init'?'不选时适用于全部世界线':f.required?'须选择一个唯一目标':'确认后回填当前字段';
    title.insertAdjacentHTML('beforebegin',p.icon?.(f)??icon('item'));
    title.insertAdjacentHTML('afterend',`<span class="nv-mode">${mode}</span><small>${hint}</small>`);
  }
  const draft=new Set(f.values), extras=new Map<string,T>();
  const select=(row:T)=>{
    if(f.readOnly||row.disabled)return;
    if(!f.multiple)draft.clear();
    if(draft.has(row.value))draft.delete(row.value);
    else {draft.add(row.value);extras.set(row.value,row);}
  };
  const item=(id:string)=>unique(rows,id)??extras.get(id);
  let active=item(f.values[0]), recent=false, results:T[]=[];
  let branch:Set<T>|undefined, branchLabel='', notice='';
  let filterDefaultPending=true;
  let filters: {label:string;matches(row:T):boolean}[]=[];
  const glyph=p.icon?.(f)??icon('item');
  const recentItems=f.readOnly||f.recent===false?[]:recentRows(f,rows);
  const input=panel.querySelector<HTMLInputElement>('input[type=search]')!;
  const hits=panel.querySelector<HTMLElement>('[data-nv-hits]')!;
  const review=panel.querySelector<HTMLElement>('[data-nv-review]')!;
  const apply=panel.querySelector<HTMLButtonElement>('[data-modal-action=apply], [data-nv-confirm]');
  const filter=panel.querySelector<HTMLSelectElement>('[data-filter]')!;
  const message=panel.querySelector<HTMLElement>('[data-message]')!;
  const directory=mountNaviDirectory(panel.querySelector<HTMLElement>('[data-nv-tree]')!,p,f,rows,
    row=>{active=row;render();},
    (members,label)=>{branch=members;branchLabel=label||'';recent=false;refreshResults();});
  const abort=new AbortController();
  directory.mountPreviews?.(panel,abort.signal);
  const release=()=>{abort.abort();directory.release();};
  const patch=(root:HTMLElement,markup:string)=>{
    const next=root.cloneNode(false) as HTMLElement; next.innerHTML=markup;
    patchEditorDOM(root,next,()=>{},true);
  };
  const remove=(id:string)=>`<button class="nv-drop" data-drop="${e(id)}">放弃</button>`;
  function refreshResults(){hits.parentElement!.scrollTop=0;render();}
  function render(){
    const group=filters[Number(filter.value)];
    results=(recent?naviMatches(recentItems,input.value):state.matches(input.value))
      .filter(r=>(!branch||branch.has(r))&&(!group||group.matches(r)));
    panel.querySelector('[data-total]')!.textContent=results.length+' 条结果　·　'+(recent?'最近使用':branchLabel||'全部目录')+(group?'　·　'+group.label:'');
    panel.querySelector('[data-all]')!.setAttribute('aria-pressed',String(!branch&&!recent));
    panel.querySelector('[data-recent]')?.setAttribute('aria-pressed',String(recent));
    patch(hits,results.map((r,i)=>{
      const chosen=draft.has(r.value)&&!r.disabled,picture=directory.picture(r);
      return `<div class="nv-hit" data-editor-key="hit:${e(identity(r))}"><button class="nv-hit-main" data-row="${i}" data-nv-value="${e(r.value)}" aria-current="${active===r}" aria-pressed="${chosen}">
        ${picture?renderEditorPictureThumbnail(e,picture,'editor-picture-thumb nv-hit-picture'):glyph}<span><span>${e(r.label)}</span><code>${e(r.displayValue??r.value)}</code>
        <small>${e((r.disabled && r.warning) || (r.disabled?'来源冲突或超出范围 · 仅查阅':r.note||r.branch||r.sourceLabel||''))}</small></span></button>
        ${chosen&&!f.readOnly?remove(r.value):''}</div>`;
    }).join('')||'<p>没有匹配结果。清除筛选后可重新查找。</p>');
    const picture=active&&directory.picture(active);
    patch(review,`<div class="nv-description">${active?`<div class="nv-card">${(picture?'<span class="nv-visual">'+renderEditorPictureThumbnail(e,picture,'editor-picture-thumb nv-review-picture')+'<span>'+e(active.label)+'<code>'+e(active.displayValue??active.value)+'</code>'+(picture.tintable?'<small>随主题换色</small>':'')+'</span></span>':p.card?.(f,active))||`<div class="nv-banner">${glyph}<span><strong>${e(active.label)}</strong><code>${e(active.displayValue??active.value)}</code></span></div>`}</div>
      <p>${e(active.description||'')}</p><small>${e(active.note||active.branch||'')}</small><code>${e([active.sourceLabel||active.source,active.path].filter(Boolean).join(' / '))}</code>
      ${p.canBrowse?.(active)&&p.browse?'<button data-nv-browse>查看来源</button>':''}
      ${active.disabled?`<p>${e(active.warning||'来源不唯一或不在可引用范围内。')}</p>`:!f.readOnly&&!draft.has(active.value)?
        `<button class="nv-choose" data-select-preview>${f.multiple?'加入选择':'选择此项'}</button>`:''}`:'<p>点击目录查看简介，点击搜索结果选择。</p>'}</div>
      <div class="nv-selection"><small>${f.readOnly?'当前关联':'已选'} · ${draft.size}</small>
      ${[...draft].map(id=>`<div class="nv-chosen"><button class="nv-name" data-preview="${e(id)}">${e(item(id)?.label||id)}</button>
      ${f.readOnly?'':remove(id)}</div>`).join('')}</div>`);
    if(apply){
      apply.disabled=!!f.required&&!draft.size || !!state.selectionError?.([...draft]);
      apply.textContent=!f.multiple&&draft.size?'确认已选项':'确认选择';
    }
    const selected=[...draft][0];
    message.textContent=state.selectionError?.([...draft]) || notice || (!f.readOnly&&!f.multiple&&selected&&active&&!draft.has(active.value)
      ? '当前仅预览，确认将使用「'+(item(selected)?.label||selected)+'」。':'');
  }
  panel.addEventListener('click',ev=>{
    const b=(ev.target as Element).closest('button');if(!b)return;
    if(b.hasAttribute('data-nv-confirm')){confirm();return;}
    if(b.hasAttribute('data-nv-cancel')&&cancel){cancel();return;}
    if(state.valid&&!state.valid()){message.textContent='编辑位置已变化，请重新选择。';return;}
    if(b.hasAttribute('data-nv-browse')&&active){const fresh=unique(p.rows(f),active.value);if(fresh&&naviWitness(fresh)===naviWitness(active)&&p.canBrowse?.(fresh))p.browse?.(f,fresh);else message.textContent='目标已变化，请重新选择。';return;}
    const {row,drop,preview}=b.dataset;
    if(b.matches('[data-all],[data-recent],[data-reset]')){
      branch=undefined;branchLabel='';recent=b.hasAttribute('data-recent');directory.clear();
      if(b.hasAttribute('data-reset')){input.value='';filter.value='-1';notice='';filterDefaultPending=false;input.focus();}
      refreshResults();return;
    }
    if(row!==undefined){
      active=results[Number(row)];
      if(active&&!draft.has(active.value))select(active);
    }else if(b.hasAttribute('data-select-preview')&&active)select(active);
    else if(drop&&!f.readOnly)draft.delete(drop);
    else if(preview)active=item(preview);
    else return;
    if(active&&!drop)directory.reveal(active);
    render();
  },{signal:abort.signal});
  input.addEventListener('input',refreshResults,{signal:abort.signal});
  void p.filters?.(f).then(items=>{
    if(abort.signal.aborted || !panel.isConnected || state.valid&&!state.valid())return;
    if(!items.length){if(filterDefaultPending&&state.initialFilter){notice='默认筛选已失效，可清除筛选。';render();}return;}
    filters=items;
    filter.parentElement!.hidden=false;
    filter.innerHTML='<option value="-1">全部意群</option>'+items.map((item,i)=>`<option value="${i}">${e(item.label)}</option>`).join('');
    const initial=filterDefaultPending&&state.initialFilter ? items.findIndex(item=>item.label===state.initialFilter) : -1;
    if(filterDefaultPending&&state.initialFilter&&initial<0)notice='默认意群已失效，可清除筛选。';
    filter.value=String(initial);
    filter.onchange=()=>{filterDefaultPending=false;notice='';refreshResults();};
    render();
  }).catch(()=>{ /* Optional author groups can be unavailable. */ });
  if(state.initialBranch && !directory.initialFilter(state.initialBranch))notice='默认目录已失效，可清除筛选。';
  render();
  if(active)directory.reveal(active);
  input.focus();
  function confirm(){
    if(f.readOnly||f.required&&!draft.size)return;
    const validation=state.selectionError?.([...draft]);
    if(validation){message.textContent=validation;return;}
    const error=state.commit([...draft]);
    if(error)message.textContent=error;
  }
  return {release,confirm,pending:()=>!f.readOnly&&JSON.stringify([...draft])!==JSON.stringify(f.values)};
}

function picker<T extends NaviItem>(state: Session<T>, query: string) {
  const {p,f,host}=state;
  let binding: ReturnType<typeof bindNaviChooser<T>>|undefined;
  let released=false;
  const release=()=>{if(!released){released=true;binding?.release();}};
  const panel=p.modal.open({
    title:f.label, appearance:'editor',panelClass:'nv-picker',overlayScrollbar:true,
    returnFocus:()=>host.querySelector<HTMLElement>('[data-nv-pick]'),
    authorInput:f.readOnly?undefined:{recordId:f.scope,pending:()=>binding?.pending()??false},
    onClose:()=>{state.ownerSignal.removeEventListener('abort',release);release();},
    body:renderNaviChooser(state,query),
    onAction:action=>{if(action==='apply')binding?.confirm();},
  });
  binding=bindNaviChooser(panel,{...state,commit(values){
    const error=state.commit(values);
    if(!error)p.modal.close();
    return error;
  }});
  if(state.ownerSignal.aborted)release();
  else state.ownerSignal.addEventListener('abort',release,{once:true});
}
