// @vitest-environment happy-dom
import { expect,it } from 'vitest';
import { ModalManager } from '../../../src/ui/interaction/modal';
import { bindNextGameHud,renderNextGameHud } from '../../../src/ui/components/shared/next-game-hud';
import { bindTopBarActions,type TopbarActionPort } from '../../../src/ui/controller/controller-actions-topbar';

it('one HUD lease and one Escape owner survive retained rebinds and overlay exits',()=>{
  const root=document.createElement('main');root.innerHTML=renderNextGameHud('HUD');document.body.append(root);
  const a=bindNextGameHud(root),b=bindNextGameHud(root);
  const toggle=root.querySelector<HTMLButtonElement>('[data-next-hud-menu-toggle]')!,menu=root.querySelector<HTMLElement>('[data-next-hud-menu]')!;
  toggle.click();expect(menu.hidden).toBe(false);a();expect(menu.hidden).toBe(false);
  const modal=new ModalManager();modal.open({title:'Modal',body:'<button>Okay</button>'});
  const escape=()=>document.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',cancelable:true}));
  escape();expect(modal.isOpen()).toBe(false);expect(menu.hidden).toBe(false);
  escape();expect(menu.hidden).toBe(true);
  b();toggle.click();expect(menu.hidden).toBe(true);modal.dispose();root.remove();
});

it('rebind replaces a topbar listener rather than submitting a second navigation',()=>{
  const root=document.createElement('main');root.innerHTML='<button data-service="settings"></button>';document.body.append(root);
  const calls:string[]=[];
  let allowed=true;
  const host:TopbarActionPort={root,ownsAction:element=>allowed && root.isConnected && root.contains(element),requestEditor:()=>{},bindDatapack:()=>{},bindRuntimeEditor:()=>{},syncRuntimeEditor:()=>{},navigate:service=>calls.push(service),
    openWorldLines:()=>{},requestCollection:()=>{},toggleThemeFloat:()=>{},moveThemeFloat:()=>{},modal:{open:()=>root},resetSavedGame:()=>{}};
  bindTopBarActions(host);bindTopBarActions(host);root.querySelector('button')!.click();
  expect(calls).toEqual(['settings']);allowed=false;root.querySelector('button')!.click();expect(calls).toHaveLength(1);allowed=true;root.remove();root.querySelector('button')!.click();expect(calls).toHaveLength(1);
});
