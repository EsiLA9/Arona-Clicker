// @vitest-environment happy-dom
import { expect, it, vi } from 'vitest';
import { bindNavi, renderNavi, type NaviProvider, type NaviField, type NaviItem } from '../../../src/ui/components/shared/navi';
import { ModalManager } from '../../../src/ui/interaction/modal';
import {openAuthorNavi} from '../../../src/ui/workspace/author-navi';
import type {NaviRow} from '../../../src/ui/workspace/author-navi-query';

it('keeps standalone author selection identities distinct, rejects identical occurrences and never confirms a stale row',()=>{
  const a:NaviRow={kind:'group',value:'same-id',label:'Same',source:'record',path:'groups/a.json'};
  const b={...a,path:'groups/b.json'};
  const ambiguous={...a,path:'groups/c.json'};
  const select=vi.fn(()=>true);let live=true;
  const close=openAuthorNavi([a,b,ambiguous,ambiguous],'group',select,undefined,()=>live);
  try{
    const panel=document.querySelector<HTMLDialogElement>('dialog[data-author-navi-dialog]')!;
    const row=(path:string)=>[...panel.querySelectorAll<HTMLButtonElement>('[data-nv-value]')].find(button=>button.dataset.nvValue?.includes(path))!;
    const confirm=panel.querySelector<HTMLButtonElement>('[data-nv-confirm]')!;
    row(ambiguous.path).click();expect(confirm.disabled).toBe(true);expect(select).not.toHaveBeenCalled();
    row(b.path).click();expect(select).not.toHaveBeenCalled();expect(confirm.disabled).toBe(false);
    live=false;confirm.click();expect(select).not.toHaveBeenCalled();
  }finally{close();}
  live=true;
  const cancel=openAuthorNavi([a,b],'group',select);
  try{
    const panel=document.querySelector<HTMLDialogElement>('dialog[data-author-navi-dialog]')!;
    [...panel.querySelectorAll<HTMLButtonElement>('[data-nv-value]')].find(button=>button.dataset.nvValue?.includes(b.path))!.click();
    panel.querySelector<HTMLButtonElement>('[data-nv-confirm]')!.click();expect(select).toHaveBeenCalledTimes(1);expect(select).toHaveBeenCalledWith(b);
  }finally{cancel();}
});

function setup(overrides: Partial<NaviField> = {}) {
  const field: NaviField = { kind:'fixture', key:'field', label:'引用', owner:'node', scope:'pack', values:['a'], ...overrides };
  const rows: NaviItem[] = [{value:'a',label:'第一',source:'pack'},{value:'b',label:'第二',source:'pack'},{value:'c',label:'第三',source:'pack'}];
  const save=vi.fn(()=>true);
  const modal=new ModalManager();
  const provider:NaviProvider<NaviItem>={rows:()=>structuredClone(rows),escape:text=>text.replace(/"/g,'&quot;'),save,modal};
  const root=document.body.appendChild(document.createElement('div'));
  root.innerHTML=renderNavi(provider,field);
  const dispose=bindNavi(root,provider);
  const input=root.querySelector('input')!;
  const click=(selector:string)=>document.querySelector<HTMLButtonElement>(selector)!.click();
  const close=()=>{modal.close();dispose();root.remove();localStorage.clear();};
  return { field,rows,save,root,input,click,close,provider };
}

it('rejects stale targets and leaves the original ID intact when a quick search is cancelled',()=>{
  const {rows,save,input,close}=setup();
  try {
    input.click();input.value='第二';input.dispatchEvent(new Event('input',{bubbles:true}));
    rows[1].source='replacement';
    input.dispatchEvent(new KeyboardEvent('keydown',{key:'Enter',bubbles:true}));
    expect(save).not.toHaveBeenCalled();
    input.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',bubbles:true}));
    expect(input.value).toBe('第一');
    expect(document.querySelector('.nv-quick')).toBeNull();
  } finally {close();}
});

it('keeps preview separate from a multi-selection and commits it once',()=>{
  const {field,save,click,close}=setup({multiple:true});
  try {
    click('[data-nv-pick]');click('[data-editor-placement-select][data-editor-placement-key="navi:item:1"]');
    expect(document.querySelectorAll('.nv-chosen')).toHaveLength(1);
    click('[data-select-preview]');click('[data-row="2"]');
    expect(save).not.toHaveBeenCalled();
    click('.nv-picker [data-modal-action=apply]');
    expect(save).toHaveBeenCalledTimes(1);
    expect(save).toHaveBeenCalledWith(field,['a','b','c']);
  } finally {close();}
});

it('supports browsing read-only fields without exposing write controls',()=>{
  const {save,input,click,close}=setup({readOnly:true});
  try {
    input.click();expect(document.querySelector('.nv-quick')).toBeNull();
    click('[data-nv-pick]');click('[data-row="1"]');
    expect(document.querySelector('[data-nv-review]')?.textContent).toContain('第二');
    expect(document.querySelector('[data-modal-action=apply], [data-drop], [data-nv-remove], [data-select-preview]')).toBeNull();
    expect(save).not.toHaveBeenCalled();
  } finally {close();}
});

it('mounts real directory ordering, collapsed deferred children and preview-only commands',()=>{
  const field:NaviField={kind:'story',key:'field',label:'关联剧情',owner:'entry',scope:'pack',values:[],required:true};
  const rows=[{value:'a',label:'A'},{value:'b',label:'B'},{value:'c',label:'C'}];
  const authorCommand=vi.fn(),save=vi.fn(()=>true),modal=new ModalManager();
  const leaf=(id:string,parentKey?:string)=>({placementKey:id,parentKey,label:id,searchableText:[id],
    resource:{providerKey:'story',resourceKey:id,kind:'story',id},presentation:{markers:['strong-label'],entityAddress:'author:'+id}});
  const positions=[{placementKey:'root',label:'root',folder:{},searchableText:[]},leaf('a','root'),
    {placementKey:'folder',parentKey:'root',label:'folder',folder:{mount:'on-expand' as const},searchableText:[],actions:[{id:'delete',label:'delete',run:authorCommand}]},
    leaf('b','folder'),leaf('c','root')];
  const provider:NaviProvider<NaviItem>={rows:()=>rows,escape:x=>x.replace(/"/g,'&quot;'),modal,save,directory:()=>({
    positions,item:node=>rows.find(row=>row.value===node.resource?.id),options:{defaultExpanded:n=>n.placementKey==='root'}
  })};
  const root=document.body.appendChild(document.createElement('div'));root.innerHTML=renderNavi(provider,field);
  const release=bindNavi(root,provider);
  const click=(s:string)=>document.querySelector<HTMLButtonElement>(s)!.click();
  const control=(id:string)=>document.querySelector<HTMLElement>('[data-nv-tree] [data-editor-placement-select][data-editor-placement-key="'+id+'"]');
  try{
    click('[data-nv-pick]');
    expect(control('b')).toBeNull();
    const first=control('a');
    expect([...document.querySelectorAll('[data-nv-tree] li[data-editor-placement-key="root"] > ul > li')].map(n=>(n as HTMLElement).dataset.editorPlacementKey)).toEqual(['a','folder','c']);
    expect(first?.querySelector('.editor-directory-name--strong')).not.toBeNull();
    expect(document.querySelector('[data-nv-tree] [data-entity-open],[data-nv-tree] [data-editor-explorer-action="delete"]')).toBeNull();
    click('[data-nv-tree] [data-editor-expand][data-editor-placement-key="folder"]');
    expect(control('a')).toBe(first);
    expect(control('b')).not.toBeNull();
    click('[data-nv-tree] [data-editor-placement-select][data-editor-placement-key="b"]');
    expect(document.querySelector('[data-nv-review]')?.textContent).toContain('B');
    expect(save).not.toHaveBeenCalled();expect(authorCommand).not.toHaveBeenCalled();
    click('[data-select-preview]');click('[data-modal-action="apply"]');
    expect(save).toHaveBeenCalledTimes(1);expect(save).toHaveBeenCalledWith(field,['b']);
  }finally{modal.close();release();root.remove();}
});

it('rejects same declaration whose revision changes during an author selection',()=>{
 const {rows,save,input,close}=setup();
 try{
  rows[1].revision=7;
  input.click();input.value='b';input.dispatchEvent(new Event('input',{bubbles:true}));
  rows[1].revision=8;
  input.dispatchEvent(new KeyboardEvent('keydown',{key:'Enter',bubbles:true}));
  expect(save).not.toHaveBeenCalled();
 }finally{close();}
});

it('commits a unique keyboard match through the shared field exactly once',()=>{
  const {field,save,input,close}=setup();
  try {
    input.click();input.value='b';input.dispatchEvent(new Event('input',{bubbles:true}));
    input.dispatchEvent(new KeyboardEvent('keydown',{key:'Enter',bubbles:true}));
    expect(save).toHaveBeenCalledTimes(1);expect(save).toHaveBeenCalledWith(field,['b']);
    expect(document.querySelector('.nv-quick')).toBeNull();
  } finally {close();}
});

it('discards pending filters and source browse when the owning reference is replaced',async()=>{
  const {field,provider,save,root,click,close}=setup();
  let resolveFilters!:(items:{label:string;matches(row:NaviItem):boolean}[])=>void;
  const late=new Promise<{label:string;matches(row:NaviItem):boolean}[]>(resolve=>{resolveFilters=resolve;});
  const browse=vi.fn();provider.canBrowse=()=>true;provider.browse=browse;
  provider.filters=f=>f.scope===field.scope?late:Promise.resolve([{label:'New source',matches:()=>true}]);
  try{
    click('[data-nv-pick]');
    const original=document.querySelector<HTMLElement>('.nv-picker')!;
    // The same physical row has a new owner; leave the old modal connected
    // until the asynchronous provider returns to exercise the real owner fence.
    root.innerHTML=renderNavi(provider,{...field,scope:'next-source'});
    resolveFilters([{label:'Old source',matches:()=>true}]);
    await late;await Promise.resolve();
    expect(original.querySelector('[data-filter]')?.textContent).not.toContain('Old source');
    click('[data-nv-browse]');expect(browse).not.toHaveBeenCalled();
    click('[data-modal-action="apply"]');expect(save).not.toHaveBeenCalled();
    click('.nv-picker [data-nv-cancel]');
    expect(original.isConnected).toBe(false);
    click('[data-nv-pick]');
    await vi.waitFor(()=>expect(document.querySelector('.nv-picker [data-filter]')?.textContent).toContain('New source'));
    expect(document.querySelector('.nv-picker [data-filter]')?.textContent).not.toContain('Old source');
  }finally{close();}
});
