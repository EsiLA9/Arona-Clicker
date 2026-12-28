// @vitest-environment happy-dom
import { expect, it, vi } from 'vitest';
import { createConditionReferenceChooser, type ConditionReferenceChooserOptions } from '../../../src/ui/components/shared/conditions/reference';
import { naviMatches, type NaviItem } from '../../../src/ui/components/shared/navi';
import type { UIContext } from '../../../src/ui/runtime/context';

function setup(overrides: Partial<ConditionReferenceChooserOptions<NaviItem>> = {}) {
  const rows:NaviItem[]=[{value:'a',label:'同名',source:'pack',branch:'First'},
    {value:'b',label:'同名',source:'pack',branch:'Second'},
    {value:'c',label:'第三',source:'dependency',branch:'Second'}];
  const select=vi.fn(),back=vi.fn(),isCurrent=vi.fn(()=>true);
  const options:ConditionReferenceChooserOptions<NaviItem>={context:{escapeHtml:(s:string)=>s.replace(/"/g,'&quot;')} as UIContext,
    label:'条件对象',kind:'fixture',scope:'pack',owner:'row',key:'leaf',value:'a',rows:()=>rows,
    select,isCurrent,...overrides};
  const chooser=createConditionReferenceChooser(options);
  const panel=document.body.appendChild(document.createElement('section'));
  panel.className='nv-picker';panel.innerHTML=chooser.render();
  const release=chooser.bind(panel,back);
  return {rows,select,back,isCurrent,options,panel,release,
    click:(s:string)=>panel.querySelector<HTMLButtonElement>(s)!.click(),
    resultIds:()=>[...panel.querySelectorAll<HTMLElement>('[data-nv-value]')].map(el=>el.dataset.nvValue),
    close(){release();panel.remove();}};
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
    t.click('[data-nv-confirm]');
    expect(t.select).toHaveBeenCalledTimes(1);
    expect(t.select).toHaveBeenCalledWith('c');
    t.click('[data-nv-confirm]');
    expect(t.select).toHaveBeenCalledTimes(1);
  }finally{t.close();}
});

it('prevents selecting a duplicate even when the query and the hard filter hide its other identity',()=>{
  const rows:NaviItem[]=[{value:'same',label:'alpha',source:'pack'},{value:'same',label:'beta',source:'dependency'}];
  const t=setup({value:'same',rows:()=>rows,query:'alpha',allowed:r=>r.source==='pack'});
  try{
    expect(t.resultIds()).toEqual(['same']);
    expect(t.panel.querySelector('[data-nv-hits]')?.textContent).toContain('同 ID 多来源');
    expect(t.panel.querySelector<HTMLButtonElement>('[data-nv-confirm]')!.disabled).toBe(true);
    t.click('[data-row="0"]');t.click('[data-nv-confirm]');
    expect(t.select).not.toHaveBeenCalled();
  }finally{t.close();}
});

it('rejects fresh source changes or expired parent request and cancels without writing',()=>{
  const t=setup();
  try{
    t.click('[data-nv-value="b"]');t.rows[1].source='other';
    t.click('[data-nv-confirm]');
    expect(t.panel.querySelector('[data-message]')?.textContent).toContain('目标或来源已变化');
    t.rows[1].source='pack';t.isCurrent.mockReturnValue(false);
    t.click('[data-nv-confirm]');
    expect(t.panel.querySelector('[data-message]')?.textContent).toContain('编辑位置已变化');
    t.click('[data-nv-cancel]');
    expect(t.back).toHaveBeenCalledOnce();expect(t.select).not.toHaveBeenCalled();
    t.release();t.isCurrent.mockReturnValue(true);
    t.click('[data-nv-confirm]');expect(t.select).not.toHaveBeenCalled();
  }finally{t.close();}
});

it('shows an existing missing target without permitting confirmation and permits read-only browsing',()=>{
  const t=setup({value:'missing'});
  try{
    expect(t.panel.querySelector('.nv-chosen')?.textContent).toContain('missing');
    expect(t.panel.querySelector('[data-message]')?.textContent).toContain('当前目标不存在');
    expect(t.panel.querySelector<HTMLButtonElement>('[data-nv-confirm]')!.disabled).toBe(true);
    t.click('[data-nv-value="a"]');expect(t.panel.querySelector<HTMLButtonElement>('[data-nv-confirm]')!.disabled).toBe(false);
    t.click('[data-nv-cancel]');expect(t.select).not.toHaveBeenCalled();
  }finally{t.close();}
  const read=setup({readOnly:true});
  try{
    expect(read.panel.querySelector('[data-nv-confirm],[data-drop]')).toBeNull();
    read.click('[data-nv-value="c"]');expect(read.panel.querySelector('.nv-description')?.textContent).toContain('第三');
    expect(read.select).not.toHaveBeenCalled();
  }finally{read.close();}
});

import { createAuthoringProjectIndex } from '../../../src/data-services/authoring/authoring-project-index';
import { readProject } from '../../../src/data-services/datapack/project-source';
import { FolderPackSource } from '../../../src/data-services/datapack/source';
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
  const own=rows.filter(row=>row.value==='owner:story:own');
  expect(own).toHaveLength(1);
  expect(own[0]).toMatchObject({label:'Latest own story',source:'own',path:'stories/list.json',preferred:true,disabled:false});
  expect(rows.some(row=>row.value==='owner:story:removed')).toBe(false);
  expect(rows.some(row=>row.value==='base:story:registry')).toBe(true);
  const ambiguous=rows.filter(row=>row.value==='dep:story:shared');
  expect(ambiguous).toHaveLength(2);expect(ambiguous.every(row=>row.disabled)).toBe(true);
  expect(conditionReferenceRows({ctx,kind:'story'}).find(row=>row.value==='owner:story:own')?.disabled).toBe(true);
});
