// @vitest-environment happy-dom
import { expect, it, vi } from 'vitest';
import { createConditionNaviProvider } from '../../../src/ui/components/shared/conditions/reference';
import { bindNavi, renderNavi, naviMatches, type NaviField, type NaviItem } from '../../../src/ui/components/shared/navi';
import { ModalManager } from '../../../src/ui/interaction/modal';
import type { UIContext } from '../../../src/ui/runtime/context';

type Options = Parameters<typeof createConditionNaviProvider<NaviItem>>[0];
function setup(overrides: Partial<Options> & {value?:string;query?:string} = {}) {
  const rows:NaviItem[]=[{value:'a',label:'同名',source:'pack',branch:'First'},
    {value:'b',label:'同名',source:'pack',branch:'Second'},
    {value:'c',label:'第三',source:'dependency',branch:'Second'}];
  const select=vi.fn(),isCurrent=vi.fn(()=>true),modal=new ModalManager();
  const options:Options={context:{escapeHtml:(s:string)=>s.replace(/"/g,'&quot;')} as UIContext,
    modal,rows:()=>rows,select,isCurrent,...overrides};
  const provider=createConditionNaviProvider(options);
  const field:NaviField={label:'条件对象',kind:'fixture',scope:'pack',owner:'row',key:'leaf',
    values:[overrides.value??'a'],required:true,recent:false,readOnly:overrides.readOnly};
  const root=document.body.appendChild(document.createElement('div'));
  root.innerHTML=renderNavi(provider,field);
  const release=bindNavi(root,provider);
  const input=root.querySelector<HTMLInputElement>('[data-nv-input]')!;
  if(overrides.query){
    input.click();input.value=overrides.query;input.dispatchEvent(new Event('input',{bubbles:true}));
  }
  root.querySelector<HTMLButtonElement>('[data-nv-pick]')!.click();
  const panel=document.querySelector<HTMLElement>('.nv-picker')!;
  expect(panel).not.toBeNull();
  return {rows,select,isCurrent,options,panel,modal,release,
    click:(s:string)=>panel.querySelector<HTMLButtonElement>(s)!.click(),
    resultIds:()=>[...panel.querySelectorAll<HTMLElement>('[data-nv-value]')].map(el=>el.dataset.nvValue),
    close(){modal.dispose();release();root.remove();}};
}

it('shares Navi search, preserves the selected item outside filters, and only updates parent on confirmation',async()=>{
  const t=setup({query:'第三',initialBranch:'Second',initialFilter:'当前意群',
    filters:async()=>[{label:'当前意群',matches:row=>row.value==='c'}]});
  try{
    await Promise.resolve();
    expect(t.resultIds()).toEqual(['c']);
    expect(t.panel.querySelector('.nv-chosen')?.textContent).toContain('同名');
    t.click('[data-row="0"]');
    expect(t.select).not.toHaveBeenCalled();
    t.click('[data-reset]');
    expect(t.resultIds()).toEqual(naviMatches(t.rows,'').map(r=>r.value));
    expect(t.panel.querySelector('select')!.value).toBe('-1');
    expect(t.panel.querySelector('input')!.value).toBe('');
    t.click('[data-modal-action=apply]');
    expect(t.select).toHaveBeenCalledTimes(1);
    expect(t.select).toHaveBeenCalledWith(expect.objectContaining({key:'leaf',kind:'fixture'}),'c');
    expect(t.modal.isOpen()).toBe(false);
    t.click('[data-modal-action=apply]');
    expect(t.select).toHaveBeenCalledTimes(1);
  }finally{t.close();}
});

it('prevents selecting a duplicate even when the query and the hard filter hide its other identity',()=>{
  const rows:NaviItem[]=[{value:'same',label:'alpha',source:'pack'},{value:'same',label:'beta',source:'dependency'}];
  const t=setup({value:'same',rows:()=>rows,query:'alpha',allowed:r=>r.source==='pack'});
  try{
    expect(t.resultIds()).toEqual(['same']);
    expect(t.panel.querySelector('[data-nv-hits]')?.textContent).toContain('同 ID 多来源');
    expect(t.panel.querySelector<HTMLButtonElement>('[data-modal-action=apply]')!.disabled).toBe(true);
    t.click('[data-row="0"]');t.click('[data-modal-action=apply]');
    expect(t.select).not.toHaveBeenCalled();
  }finally{t.close();}
});

it('rejects fresh source changes or expired parent request and cancels without writing',()=>{
  const t=setup();
  try{
    t.click('[data-nv-value="b"]');t.rows[1].source='other';
    t.click('[data-modal-action=apply]');
    expect(t.panel.querySelector('[data-message]')?.textContent).toMatch(/目标.*变化|来源.*变化/);
    t.rows[1].source='pack';
    const removed=t.rows.splice(1,1)[0];
    t.click('[data-modal-action=apply]');
    expect(t.panel.querySelector('[data-message]')?.textContent).toContain('当前目标不存在');
    t.rows.splice(1,0,removed);
    t.isCurrent.mockReturnValue(false);
    t.click('[data-modal-action=apply]');
    expect(t.panel.querySelector('[data-message]')?.textContent).toContain('未保存');
    t.click('[data-nv-cancel]');
    expect(t.modal.isOpen()).toBe(false);expect(t.select).not.toHaveBeenCalled();
    t.release();t.isCurrent.mockReturnValue(true);
    t.click('[data-modal-action=apply]');expect(t.select).not.toHaveBeenCalled();
  }finally{t.close();}
});

it('shows an existing missing target without permitting confirmation and permits read-only browsing',()=>{
  const t=setup({value:'missing'});
  try{
    expect(t.panel.querySelector('.nv-chosen')?.textContent).toContain('missing');
    expect(t.panel.querySelector('[data-message]')?.textContent).toContain('当前目标不存在');
    expect(t.panel.querySelector<HTMLButtonElement>('[data-modal-action=apply]')!.disabled).toBe(true);
    t.click('[data-nv-value="a"]');expect(t.panel.querySelector<HTMLButtonElement>('[data-modal-action=apply]')!.disabled).toBe(false);
    t.click('[data-nv-cancel]');expect(t.select).not.toHaveBeenCalled();
  }finally{t.close();}
  const read=setup({readOnly:true});
  try{
    expect(read.panel.querySelector('[data-modal-action=apply],[data-drop]')).toBeNull();
    read.click('[data-nv-value="c"]');expect(read.panel.querySelector('.nv-description')?.textContent).toContain('第三');
    expect(read.select).not.toHaveBeenCalled();
  }finally{read.close();}
});

import { createAuthoringProjectIndex } from '../../../src/data-services/authoring/authoring-project-index';
import { readProject } from '../../../src/data-services/datapack/project-source';
import { FolderPackSource } from '../../../src/data-services/datapack/source';
import { resolveIndexedReference } from '../../../src/ui/workspace/author-semantic-reference';
import { conditionReferenceRows } from '../../../src/ui/components/shared/conditions/reference';

it('uses the current owner and author declaration identities instead of stale registry data',async()=>{
  const project=async(modName:string,stories:unknown[],dependencies:string[]=[])=>readProject(new FolderPackSource(Object.entries({
    'datapack.json':{modName,name:modName,version:'1.0.0',dependencies},
    'stories/list.json':{stories}
  }).map(([path,value])=>({path,read:async()=>new TextEncoder().encode(JSON.stringify(value))}))));
  const owner=await project('owner',[{id:'owner:story:own',name:'Latest own story',initId:'a'}],['dep']);
  const older=await project('owner',[{id:'owner:story:own',name:'Old own story'}]);
  const dep=await project('dep',[{id:'dep:story:shared',name:'Dependency'}]);
  const dep2=await project('dep',[{id:'dep:story:shared',name:'Other dependency version'}]);
  const index=createAuthoringProjectIndex([owner,older,dep,dep2].map((project,i)=>({
    recordId:['own','older','dep','dep-older'][i],revision:i,label:project.project,project
  })))!;
  const maps={stories:new Map([['owner:story:removed',{name:'Deleted from work'}],['base:story:registry',{name:'Bundled'}]]),
    inits:new Map([['a',{name:'A'}]]),areas:new Map(),spots:new Map(),resourceDefinitions:new Map(),enhancements:new Map(),
    characterVariants:new Map(),areaMaps:new Map()};
  const ctx={authoringProjectIndex:index,game:{registry:maps}} as unknown as UIContext;
  const rows=conditionReferenceRows({ctx,recordId:'own',kind:'story',preferred:['a']});
  expect(resolveIndexedReference(index,'own',['stories'],'owner:story:own')).toMatchObject({kind:'unique',row:{recordId:'own'}});
  expect(resolveIndexedReference(index,'own',['stories'],'owner:story:removed')).toEqual({kind:'missing'});
  expect(resolveIndexedReference(index,'own',['stories'],'dep:story:shared').kind).toBe('ambiguous');
  expect(resolveIndexedReference(index,'own',['stories'],'base:story:registry')).toEqual({kind:'unindexed'});
  const own=rows.filter(row=>row.value==='owner:story:own');
  expect(own).toHaveLength(1);
  expect(own[0]).toMatchObject({label:'Latest own story',source:'own',path:'stories/list.json',preferred:true,disabled:false});
  expect(rows.some(row=>row.value==='owner:story:removed')).toBe(false);
  expect(rows.some(row=>row.value==='base:story:registry')).toBe(true);
  const ambiguous=rows.filter(row=>row.value==='dep:story:shared');
  expect(ambiguous).toHaveLength(2);expect(ambiguous.every(row=>row.disabled)).toBe(true);
  expect(conditionReferenceRows({ctx,kind:'story'}).find(row=>row.value==='owner:story:own')?.disabled).toBe(true);
});
