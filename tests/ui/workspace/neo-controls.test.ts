// @vitest-environment happy-dom
import {expect,it,vi} from 'vitest';
import {neoLine,neoSelectControl,neoTextControl,neoAction} from '../../../src/ui/components/shared/neo-controls';
import {switchTabs} from '../../../src/ui/components/shared/switch-tabs';
import type {UIContext} from '../../../src/ui/runtime/context';
const ctx={escapeHtml:(s:string)=>s.replace(/&/g,'&amp;').replace(/"/g,'&quot;').replace(/</g,'&lt;').replace(/>/g,'&gt;'),
  next:true,textColorModeForHost:()=> 'auto',hoverTextColorModeForHost:()=> 'auto'} as unknown as UIContext;

it('keeps unknown choices selected and disabled options honest in the one dropdown renderer',()=>{
  const root=document.createElement('div');
  root.innerHTML=neoSelectControl(ctx,'data-test="choice"','missing<id>',[{id:'',label:'请选择',disabled:true},{id:'valid',label:'合法'}],
    {missingLabel:'原值 <id>',missingReference:true});
  const select=root.querySelector('select')!;
  expect(select.value).toBe('missing<id>');
  expect(select.selectedOptions[0]?.textContent).toBe('原值 <id>');
  expect(select.selectedOptions[0]?.hasAttribute('data-reference-missing')).toBe(true);
  expect(Array.from(select.options).find(o=>o.value==='')?.disabled).toBe(true);
});

it('retains field attributes, raw text, and hover-only permission information',()=>{
  const root=document.createElement('div');
  root.innerHTML=neoLine(ctx,'x','名称','locked',neoTextControl(ctx,'data-value-field="x" readonly','a<&"\nb',{multiline:true,rows:3}),'历史版本只读');
  expect(root.querySelector('textarea')?.value).toBe('a<&"\nb');
  expect(root.querySelector('textarea')?.readOnly).toBe(true);
  expect(root.querySelector('[data-neo-mode="locked"]')?.getAttribute('data-neo-hint')).toBe('历史版本只读');
  expect(root.textContent).not.toContain('历史版本只读');
  root.innerHTML=neoAction(ctx,'移除','data-action="remove"',{danger:true});
  expect(root.querySelector('button')?.matches('.mini-action.mini-action--danger[data-action=remove]')).toBe(true);
});

it('the same switch can keep a semantic selector and update the existing buttons without a second dispatch',()=>{
  const root=document.createElement('div');
  const tabs=switchTabs(ctx,'center','pack-scope','包库范围',[
    {id:'classic',label:'全部数据包',attributes:{'data-datapack-mode':'classic'}},
    {id:'development',label:'开发目录',attributes:{'data-datapack-mode':'development'}},
  ] as const,'classic','wrap');
  root.innerHTML=tabs.html;
  const original=root.querySelector<HTMLButtonElement>('[data-datapack-mode="classic"]')!;
  const other=root.querySelector<HTMLButtonElement>('[data-datapack-mode="development"]')!;
  const select=vi.fn((id:'classic'|'development')=>tabs.setActive(root,id));
  const release=tabs.bind(root,select);
  original.click();expect(select).not.toHaveBeenCalled();
  other.click();expect(select).toHaveBeenCalledTimes(1);expect(select).toHaveBeenCalledWith('development');
  expect(root.querySelector('[data-datapack-mode="classic"]')).toBe(original);
  expect(other.getAttribute('aria-selected')).toBe('true');
  expect(original.getAttribute('aria-selected')).toBe('false');
  other.click();expect(select).toHaveBeenCalledTimes(1);
  release();
});