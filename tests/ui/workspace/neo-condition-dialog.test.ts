// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ModalManager } from '../../../src/ui/interaction/modal';
import type { UIContext } from '../../../src/ui/runtime/context';
import { openConditionDialog } from '../../../src/ui/components/shared/conditions/dialog';

const ctx = {escapeHtml:(s:string)=>s.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/"/g,'&quot;')} as UIContext;
const mount = () => {
  const modal=new ModalManager();
  const trigger=document.body.appendChild(document.createElement('button'));
  const commit=vi.fn(()=>undefined);
  const panel=openConditionDialog(modal,ctx,trigger,{
    purpose:'entry.trigger', label:'触发条件',
    original:{type:'AND',conditions:[{target:'flag',key:'base:marked',comparator:'==',value:1},{target:'alwaysTrue',key:'',comparator:'>=',value:1}]},
    globalFlags:['base:marked','base:other'],beforeRemove:()=>{},onClose:()=>{},commit,
  });
  return {modal,trigger,commit,panel};
};
const click=(root:ParentNode,selector:string)=>{const button=root.querySelector<HTMLButtonElement>(selector);expect(button,selector).not.toBeNull();button!.click();};
afterEach(()=>document.body.replaceChildren());

describe('shared condition modal',()=>{
  it('keeps the actual input and tree scroll during numeric edits; one explicit confirm writes once',()=>{
    const {modal,commit,panel}=mount();
    try{
      click(panel,'[data-condition-select="2"]');
      const input=panel.querySelector<HTMLInputElement>('[data-condition-field="value"]')!;
      input.focus();input.value='2';input.dispatchEvent(new Event('input',{bubbles:true}));
      expect(panel.querySelector('[data-condition-field="value"]')).toBe(input);
      expect(document.activeElement).toBe(input);
      expect(panel.querySelector('[data-condition-select="2"]')?.textContent).toContain('2');
      expect(commit).not.toHaveBeenCalled();
      click(panel,'[data-modal-action="apply-condition-tree"]');
      expect(commit).toHaveBeenCalledTimes(1);
      expect(commit.mock.calls).toEqual([[{type:'AND',conditions:[{target:'flag',key:'base:marked',comparator:'==',value:1},{target:'alwaysTrue',key:'',comparator:'>=',value:2}]}]]);
      expect(modal.isOpen()).toBe(false);
    }finally{modal.dispose();}
  });
  it('closing a nested shared Navi retains the parent layer and cannot save the host',()=>{
    const {modal,commit,panel}=mount();
    try{
      click(panel,'[data-condition-select="1"]');
      click(panel,'[data-nv-pick]');
      expect(document.querySelectorAll('.modal-panel').length).toBe(2);
      expect(document.querySelector('.nv-picker .nv-grid')).not.toBeNull();
      document.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',bubbles:true,cancelable:true}));
      expect(document.querySelectorAll('.modal-panel').length).toBe(1);
      expect(panel.querySelector<HTMLInputElement>('[data-nv-input]')?.value).toContain('base:marked');
      click(panel,'.modal-foot .modal-close');
      expect(commit).not.toHaveBeenCalled();
    }finally{modal.dispose();}
  });
  it('uses the actual quick input and type preview, then updates only the condition draft in advanced Navi',()=>{
    const modal=new ModalManager();
    const trigger=document.body.appendChild(document.createElement('button'));
    const commit=vi.fn(()=>undefined);
    const variantCtx={...ctx,game:{registry:{
      characterVariants:new Map([
        ['base:variant:first',{displayName:'第一角色',avatar:'base:avatar(pic):first'}],
        ['base:variant:second',{displayName:'第二角色',avatar:'base:avatar(pic):second'}],
      ]),
      inits:new Map(),
    },pics:{urlOf:(id:string)=>'https://example.test/'+id,defOf:(id:string)=>({id,src:'https://example.test/'+id})}}} as unknown as UIContext;
    const panel=openConditionDialog(modal,variantCtx,trigger,{
      purpose:'entry.trigger',label:'触发条件',
      original:{type:'AND',conditions:[{target:'affectionLevel',key:'base:variant:first',comparator:'>=',value:1}]},
      beforeRemove:()=>{},onClose:()=>{},commit,
    });
    try{
      click(panel,'[data-condition-select="1"]');
      expect(panel.querySelector('.nv-card img')?.getAttribute('src')).toContain('base:avatar(pic):first');
      const input=panel.querySelector<HTMLInputElement>('[data-nv-input]')!;
      input.focus();input.click();input.value='第二角色';input.dispatchEvent(new Event('input',{bubbles:true}));
      expect(document.querySelector('.nv-quick')?.textContent).toContain('第二角色');
      click(document,'.nv-quick [data-hit="0"]');
      expect(panel.querySelector('.nv-card img')?.getAttribute('src')).toContain('base:avatar(pic):second');
      expect(panel.querySelector('[data-condition-select="1"]')?.textContent).toContain('第二角色');
      expect(commit).not.toHaveBeenCalled();
      click(panel,'[data-nv-pick]');
      click(document,'.nv-picker [data-nv-value="base:variant:first"]');
      expect(document.querySelector('.nv-picker .nv-description img')?.getAttribute('src')).toContain('base:avatar(pic):first');
      click(document,'.nv-picker [data-modal-action=apply]');
      expect(panel.querySelector('.nv-card img')?.getAttribute('src')).toContain('base:avatar(pic):first');
      expect(commit).not.toHaveBeenCalled();
      click(panel,'.modal-foot .modal-close');
      expect(commit).not.toHaveBeenCalled();
    }finally{modal.dispose();}
  });
});
