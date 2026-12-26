// @vitest-environment happy-dom
import { expect,it,vi } from 'vitest';
import { mountFrameInspector,type WitnessPort } from '../../../src/ui/development/frame-inspector';
import type { WitnessHandle,WitnessRecord } from '../../../src/engine/contracts/witness';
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
    openWorldLines:()=>{},toggleThemeFloat:()=>{},moveThemeFloat:()=>{},modal:{open:()=>root},resetSavedGame:()=>{}};
  bindTopBarActions(host);bindTopBarActions(host);root.querySelector('button')!.click();
  expect(calls).toEqual(['settings']);allowed=false;root.querySelector('button')!.click();expect(calls).toHaveLength(1);allowed=true;root.remove();root.querySelector('button')!.click();expect(calls).toHaveLength(1);
});

it('folding the developer frame inspector pauses reads without stopping or losing pinned evidence',async()=>{
  vi.useFakeTimers();
  const parent=document.createElement('div');document.body.append(parent);
  const handle:WitnessHandle={captureId:1,scope:{instanceId:1,mountEpoch:1,adoptionId:null,contentRevision:null,reportId:null,worldProgressId:null,generation:null}};
  const record:WitnessRecord={key:{captureId:1,recordSeq:1},scope:handle.scope,frame:3,purpose:'production',subject:{kind:'resource',resource:'credit'},outcome:'committed',coverage:'complete',steps:[{kind:'settle',resource:'credit',computed:3,actual:3,before:7,after:10},{kind:'decision',rule:'r',origin:[],result:'allowed',declaration:{recordId:'pack',table:'rules',key:'x',occurrence:'0',location:{kind:'file',path:'rules.json',pointer:'/0',fileRevision:1}}}]};
  const records=[record];
  let stillCurrent:(()=>boolean)|undefined,finishSource:((message:string)=>void)|undefined;
  const port:WitnessPort={
    start:vi.fn(()=>handle),stop:vi.fn(),pin:vi.fn<WitnessPort['pin']>(()=>({status:'ok',value:record})),
    list:vi.fn<WitnessPort['list']>(()=>({status:'ok',value:{records,latest:records.length,dropped:0,evictionFloor:0}})),
    openSource:vi.fn<WitnessPort['openSource']>((_source,_scope,current)=>{stillCurrent=current;return new Promise<string>(resolve=>{finishSource=resolve;});}),
  };
  const dispose=mountFrameInspector(parent,port);
  const root=parent.querySelector('details')!,toggle=(open:boolean)=>{root.open=open;root.dispatchEvent(new Event('toggle'));};
  try{
    expect(root.open).toBe(false);
    expect(port.list).not.toHaveBeenCalled();
    toggle(true);
    root.querySelector('form')!.dispatchEvent(new Event('submit',{cancelable:true}));
    expect(port.start).toHaveBeenCalledOnce();
    expect(port.list).toHaveBeenCalledOnce();
    root.querySelector<HTMLButtonElement>('[data-witness-records] button')!.click();
    const evidence=root.querySelector('section')!.innerHTML;
    expect(evidence).toContain('实际 3');
    toggle(false);
    const reads=vi.mocked(port.list).mock.calls.length;
    records.push({...record,key:{captureId:1,recordSeq:2}});
    vi.advanceTimersByTime(1600);
    expect(port.list).toHaveBeenCalledTimes(reads);
    expect(port.stop).not.toHaveBeenCalled();
    expect(root.querySelector('section')!.innerHTML).toBe(evidence);
    toggle(true);
    expect(root.querySelectorAll('[data-witness-records] li')).toHaveLength(2);
    expect(root.querySelector('section')!.innerHTML).toBe(evidence);
    expect(port.start).toHaveBeenCalledOnce();
    root.querySelector<HTMLButtonElement>('section button')!.click();
    expect(stillCurrent?.()).toBe(true);
    toggle(false);toggle(true);
    expect(stillCurrent?.()).toBe(false);
    finishSource?.('opened');
    await Promise.resolve();
    expect(root.querySelector('section')!.textContent).toContain('本次核对已取消');
    const retainedEvidence=root.querySelector('section')!.innerHTML;
    root.querySelector<HTMLButtonElement>('[data-witness-stop]')!.click();
    expect(port.stop).toHaveBeenCalledWith(handle);
    expect(root.querySelector('section')!.innerHTML).toBe(retainedEvidence);
  }finally{dispose();parent.remove();vi.useRealTimers();}
  expect(port.stop).toHaveBeenCalledOnce();
});
