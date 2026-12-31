// @vitest-environment happy-dom
import {expect,it,vi} from 'vitest';
import {bindNavi,renderNavi,naviIdentity,type NaviItem,type NaviProvider,type NaviField} from '../../src/ui/components/shared/navi';
import {ModalManager} from '../../src/ui/interaction/modal';

it('rejects a changed author revision on confirmation or source browse without changing recent identity',()=>{
 const rows:NaviItem[]=[{value:'a',label:'A',source:'pack',path:'a.json',occurrence:'a',revision:1},{value:'b',label:'B',source:'pack',path:'b.json',occurrence:'b',revision:7}];
 const field:NaviField={kind:'item',key:'target',label:'target',owner:'source',scope:'pack',values:['a'],preview:true};
 const save=vi.fn(()=>true),browse=vi.fn(),modal=new ModalManager();
 const provider:NaviProvider<NaviItem>={rows:()=>structuredClone(rows),escape:v=>v.replace(/"/g,'&quot;'),save,browse,canBrowse:()=>true,modal};
 const root=document.body.appendChild(document.createElement('div'));root.innerHTML=renderNavi(provider,field);const dispose=bindNavi(root,provider);
 try {
   const stable=naviIdentity(rows[0]);
   rows[0].revision=2;expect(naviIdentity(rows[0])).toBe(stable);
   root.querySelector<HTMLButtonElement>('[data-nv-open]')!.click();expect(browse).not.toHaveBeenCalled();
   const input=root.querySelector<HTMLInputElement>('[data-nv-input]')!;input.click();input.value='B';input.dispatchEvent(new Event('input',{bubbles:true}));
   rows[1].revision=8;input.dispatchEvent(new KeyboardEvent('keydown',{key:'Enter',bubbles:true}));
   expect(save).not.toHaveBeenCalled();
 }finally{modal.close();dispose();root.remove();localStorage.clear();}
});

it('rejects a retained chooser after its originating binding has been released even when the same DOM survives',()=>{
 const rows:NaviItem[]=[{value:'a',label:'A',source:'pack',path:'a.json',occurrence:'a',revision:1}];
 const field:NaviField={kind:'item',key:'target',label:'target',owner:'source',scope:'pack',values:['a'],preview:true,readOnly:true};
 const save=vi.fn(()=>true),browse=vi.fn(),modal=new ModalManager();
 const provider:NaviProvider<NaviItem>={rows:()=>rows,escape:v=>v.replace(/"/g,'&quot;'),save,browse,canBrowse:()=>true,modal};
 const root=document.body.appendChild(document.createElement('div'));root.innerHTML=renderNavi(provider,field);const dispose=bindNavi(root,provider);
 try {
   root.querySelector<HTMLButtonElement>('[data-nv-pick]')!.click();
   const link=document.querySelector<HTMLButtonElement>('[data-nv-browse]')!;
   expect(link).not.toBeNull();
   link.click();expect(browse).toHaveBeenCalledTimes(1);
   dispose();
   link.click();expect(browse).toHaveBeenCalledTimes(1);
   expect(save).not.toHaveBeenCalled();
 }finally{modal.close();dispose();root.remove();}
});
