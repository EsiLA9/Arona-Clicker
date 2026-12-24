// @vitest-environment happy-dom
import {expect,it} from 'vitest';
import {ModalManager} from '../../../src/ui/interaction/modal';
import {NextPipeline} from '../../../src/ui/controller/next-pipeline';
import {compilePlan} from '../../../src/ui/presentation/next-render-plan';
import {makeConsumerTheme} from '../../../src/ui/presentation/next-consumer-bindings';
import type {UIContext} from '../../../src/ui/runtime/context';
function harness(){
 const opener=document.createElement('button');document.body.append(opener);opener.focus();
 const wm=new ModalManager(),writer=new NextPipeline(),ctx={game:{pics:{urlOf:()=>undefined}}} as unknown as UIContext;
 const next=makeConsumerTheme(ctx,{display:{viewId:'tx',contentRevision:'1',sessionRevision:1},groups:new Map()});
 const p=(id:string)=>compilePlan(next.resolveHost({viewId:'tx',hostId:'header.button',instanceId:id},undefined));
 writer.commit(writer.prepare('base',[{host:opener,plan:p('launch')}]));
 let last:HTMLElement|undefined,closed=0,actions=0;
 const open=(fault='')=>wm.open({title:'test',body:'<button data-modal-action="draw">draw</button>',presentationOpener:()=>opener,onAction:()=>{actions++;},onClose:()=>{closed++;},
   mount:staged=>{
     if(fault==='capability'||fault==='binding')throw Error(fault);
     const original=staged.panel.setAttribute.bind(staged.panel);let armed=true;if(fault==='write')staged.panel.setAttribute=(name,value)=>{if(armed){armed=false;throw Error('write');}return original(name,value);};
     const retired=new Set(last?[last]:[]);writer.replace('candidate',[{host:staged.root,plan:p('overlay')},{host:staged.panel,plan:p('panel')}],retired,()=>{staged.publish();if(fault==='publish')throw Error('publish');});last=staged.panel;
   }});
 return {wm,writer,opener,open,stats:()=>({closed,actions}),dispose:()=>{wm.dispose();writer.dispose();opener.remove();}};
}
it.each([false,true])('failed staged mounts restore active panel/stack/focus; retry acts once (replace=%s)',replace=>{
 const h=harness();try{
 const prior=replace?h.open():undefined;const active=document.activeElement;
 for(const failure of ['capability','binding','write','publish']){expect(()=>h.open(failure)).toThrow();expect(h.stats().closed).toBe(0);
 expect(h.wm.isOpen()).toBe(replace);expect(document.activeElement).toBe(active);expect(document.querySelectorAll('.app-modal')).toHaveLength(replace?1:0);
 if(prior){expect(h.writer.receipt(prior)?.plan.key.instanceId).toBe('panel');expect(h.wm.isTop(prior)).toBe(true);}}
 const current=h.open();current.querySelector<HTMLButtonElement>('[data-modal-action]')!.click();expect(h.stats()).toEqual({closed:replace?1:0,actions:1});expect(h.writer.receipt(current)).toBeDefined();
 }finally{h.dispose();}
});

import {vi} from 'vitest';
import {GameInstance} from '../../../src/arona-clicker/runtime/runtime-game-instance';
import {defaultDatapack} from '../../../src/arona-clicker/content/default-datapack';
import {UIController} from '../../../src/ui/controller/controller';
import {openSpotGachaModal} from '../../../src/ui/controller/controller-modals';
import {nextThemeSheetMetrics} from '../../../src/ui/presentation/next-theme-sheet';
import type {ModalOptions} from '../../../src/ui/interaction/modal';
import '../../../src/ui/runtime/service-definitions';

const spotId='base:spot:credit_printer',alternateId='base:spot:comms_terminal';
const buttonQuery='[data-open-spot-gacha="'+spotId+'"]';
const settle=async()=>{await new Promise<void>(yes=>requestAnimationFrame(()=>requestAnimationFrame(()=>yes())));await Promise.resolve();};
function realFixture(reach:'subtree'|'group'){
  const root=document.body.appendChild(document.createElement('main'));
  const pack=structuredClone(defaultDatapack);
  const spot=pack.spots!.find(row=>row.id===spotId)!;
  const theme={presentation:{hosts:[{id:'card' as const,localTheme:{reach:'subtree' as const,roleColors:{primary:{kind:'literal' as const,hex:'#b52840'}}},
    paintPolicy:{mode:'own' as const,reach},layers:[{kind:'image' as const,value:'base:background(pic):hoshino',opacity:.5}]}]}};
  spot.theme=theme;if(spot.presentation?.default)spot.presentation.default.theme=theme;
  // A different known declaration ensures CSSOM failure is a real new insert,
  // even when replacing an identical panel whose old rules would otherwise be shared.
  const alternate=pack.spots!.find(row=>row.id===alternateId)!;
  alternate.theme={roleColors:{primary:{kind:'literal',hex:'#7122b2'},accent:{kind:'literal',hex:'#2ab172'}}};
  if(alternate.presentation?.default)alternate.presentation.default.theme=alternate.theme;
  const game=new GameInstance();game.init([pack]);game.inits.startNewGame('base:init:schale_office');game.storyService.resetPlayback();
  game.mutations.changeResource('base:resource:credit',1000,'adjustment');game.mutations.setSpotLevel(spotId,1);
  game.mutations.addEnhancement('base:enhancement:user-theme-editor');
  const ctrl=new UIController(game,root);
  ctrl.mount();ctrl.commands.stop();ctrl.render();
  // Explicit isolated scanner fixture: player page preference no longer mounts this old UI in Next.
  ctrl.nextTheme=true;ctrl.themeSession.refresh();
  if(!root.querySelector(buttonQuery))root.querySelector<HTMLButtonElement>('[data-column-action="tools:spot"]')?.click();
  const opener=()=>root.querySelector<HTMLButtonElement>(buttonQuery)!;
  if(!opener())throw Error('production recruitment action missing');
  const open=()=>{opener().focus();opener().click();};
  const replace=()=>openSpotGachaModal(ctrl.commercePortalHost(),spotId,'global',opener());
  function current(){return document.querySelector<HTMLElement>('.app-modal[data-modal-template="spot-gacha"] .modal-panel');}
  const dispose=()=>{ctrl.destroy();game.dispose();root.remove();};
  return {root,game,ctrl,open,replace,current,opener,dispose};
}
type Fault='capability'|'binding'|'cssom'|'write'|'own-write'|'publish';
function armFailure(h:ReturnType<typeof realFixture>,fault:Fault){
  const manager=h.ctrl.modal,original=manager.open.bind(manager);let fired=false,candidateRoot:HTMLElement|undefined;
  const hook=vi.spyOn(manager,'open').mockImplementation((opts:ModalOptions)=>original({...opts,mount:candidate=>{
    candidateRoot=candidate.root;
    const mount=opts.mount!;
    switch(fault){
      case 'capability':fired=true;candidate.root.removeAttribute('data-modal-template');return mount(candidate);
      case 'binding':fired=true;return mount({...candidate,opener:()=>document.createElement('button')});
      case 'cssom':{
        candidate.panel.dataset.nextThemeKind='spot';candidate.panel.dataset.nextThemeId=alternateId;
        const prototype=CSSStyleSheet.prototype,insert=prototype.insertRule;
        const fail=vi.spyOn(prototype,'insertRule').mockImplementation(function(this:CSSStyleSheet,rule,index){
          if(!fired){fired=true;throw Error('injected-cssom-rule-load');}return insert.call(this,rule,index);
        });
        try{return mount(candidate);}finally{fail.mockRestore();}
      }
      case 'write':
      case 'own-write':{
        const host=candidate.panel,set=host.setAttribute.bind(host);
        host.setAttribute=(key,value)=>{if(!fired&&(fault==='write'||key==='data-next-control-own')){fired=true;throw Error('injected-portal-'+fault);}return set(key,value);};
        try{return mount(candidate);}finally{host.setAttribute=set;}
      }
      case 'publish':return mount({...candidate,publish(){candidate.publish();fired=true;throw Error('injected-portal-publish');}});
    }
  }}));
  return {restore:()=>hook.mockRestore(),didFire:()=>fired,root:()=>candidateRoot};
}
describePortalTransactions();
function describePortalTransactions(){
  for(const replacing of [false,true])for(const reach of ['subtree','group'] as const)it('production recruitment portal rollback '+reach+' replacing='+replacing,async()=>{
    const h=realFixture(reach);
    const faults:Fault[]=reach==='subtree'?['capability','binding','own-write','publish']:['cssom','write'];
    try{
      await settle();
      if(replacing){h.open();await settle();}
      const prior=h.current(),oldRoot=prior?.closest<HTMLElement>('.app-modal');
      if(replacing)expect(prior).not.toBe(null);
      else h.opener().focus();
      const anchor=prior?.querySelector<HTMLButtonElement>('[data-gacha]')??h.opener();anchor.focus();
      await settle();
      const before={receipt:prior?h.ctrl.themeSession.receipt(prior):undefined,root:oldRoot?h.ctrl.themeSession.receipt(oldRoot):undefined,
        gameRoot:h.ctrl.themeSession.receipt(document.documentElement),opener:h.ctrl.themeSession.receipt(h.opener()),
        metrics:nextThemeSheetMetrics(document),game:JSON.stringify(h.game.state),focus:document.activeElement};
      // Identity must survive rollback even for a portal shell that intentionally has no surface plan.
      expect(before.gameRoot?.control.key).toBeTruthy();expect(before.opener?.control.key).toBeTruthy();
      if(replacing){expect(before.receipt?.control.key).toBeTruthy();expect(before.root?.control.key).toBeTruthy();}
      const stable=(host:HTMLElement,beforeReceipt:typeof before.gameRoot)=>{
        const actual=h.ctrl.themeSession.receipt(host);expect(actual?.control.key).toEqual(beforeReceipt!.control.key);
        expect(actual?.hasOutput).toBe(beforeReceipt!.hasOutput);
        expect(actual?.plan?.fingerprint).toBe(beforeReceipt!.plan?.fingerprint);
      };
      const errors=vi.spyOn(h.ctrl.toast,'show');
      for(const fault of faults){
        errors.mockClear();const injection=armFailure(h,fault);
        try{if(replacing)h.replace();else h.open();}finally{injection.restore();}
        expect(injection.didFire(),'did not reach '+fault).toBe(true);
        expect(errors).toHaveBeenCalled();
        expect(h.current()).toBe(prior??null);
        expect(injection.root()?.isConnected).toBe(false);
        expect(h.ctrl.themeSession.receipt(injection.root()!)).toBeUndefined();
        await settle();
        expect(h.current()).toBe(prior??null);expect(document.activeElement).toBe(before.focus);
        expect(JSON.stringify(h.game.state)).toBe(before.game);
        expect(nextThemeSheetMetrics(document)).toEqual(before.metrics);
        stable(h.opener(),before.opener);
        stable(document.documentElement,before.gameRoot);
        if(prior&&oldRoot){
          expect(h.ctrl.modal.isTop(prior)).toBe(true);
          stable(prior,before.receipt);
          stable(oldRoot,before.root);
        }
      }
      errors.mockRestore();
      if(replacing)h.replace();else h.open();
      await settle();const success=h.current()!;
      expect(success).toBeTruthy();expect(success).not.toBe(prior);
      expect(h.ctrl.modal.isTop(success)).toBe(true);
      expect(h.ctrl.themeSession.receipt(success)).toBeTruthy();
      expect(h.ctrl.themeSession.receipt(success.closest<HTMLElement>('.app-modal')!)).toBeTruthy();
      if(prior){expect(prior.isConnected).toBe(false);expect(h.ctrl.themeSession.receipt(prior)).toBeUndefined();}
      const tabs=[...success.querySelectorAll<HTMLButtonElement>('[data-gacha-scope-switch] [data-scope]')];
      expect(tabs).toHaveLength(2);
      for(const selected of tabs){
        selected.click();await settle();
        for(const tab of tabs){
          const active=tab===selected,state=active?'active':'inactive';
          expect(tab.dataset.themeState).toBe(state);expect(tab.getAttribute('aria-pressed')).toBe(String(active));
          expect(h.ctrl.themeSession.receipt(tab)?.currentState).toBe(state);
          expect(success.querySelector<HTMLElement>('[data-scope-panel="'+tab.dataset.scope+'"]')?.hidden).toBe(!active);
        }
      }
      success.querySelector<HTMLButtonElement>('.modal-close')!.click();await settle();
      expect(h.current()).toBe(null);expect(h.ctrl.themeSession.receipt(success)).toBeUndefined();
      expect(document.activeElement).toBe(h.opener());
    }finally{h.dispose();}
  },30000);
}

it('reentrant old close callback owns the latest modal; obsolete callbacks and disposed candidates cannot publish',()=>{
  const manager=new ModalManager();
  const opener=document.body.appendChild(document.createElement('button'));opener.focus();
  let oldClosed=0,intermediateClosed=0,late:undefined|(()=>void),newest:HTMLElement|undefined;
  try{
    manager.open({title:'old',body:'old',onClose:()=>{oldClosed++;newest=manager.open({title:'newest',body:'newest'});}});
    const intermediate=manager.open({title:'intermediate',body:'intermediate',onClose:()=>{intermediateClosed++;}});
    expect(oldClosed).toBe(1);expect(intermediateClosed).toBe(1);expect(intermediate.isConnected).toBe(false);
    expect(manager.isTop(newest!)).toBe(true);expect(document.querySelectorAll('.app-modal')).toHaveLength(1);
    expect(()=>manager.open({title:'obsolete',body:'obsolete',mount:candidate=>{late=candidate.publish;manager.dispose();candidate.publish();}})).toThrow('modal-intent-expired');
    expect(()=>late?.()).toThrow('modal-intent-expired');expect(manager.isOpen()).toBe(false);
    expect(document.querySelectorAll('.app-modal')).toHaveLength(0);expect(document.activeElement).toBe(opener);
  }finally{manager.dispose();opener.remove();}
});

it('a committed recruitment survives failed replacement, and the old click cannot repeat the charge',async()=>{
  const h=realFixture('subtree');
  try{
    const resource='base:resource:pyroxene',pool='base:gachapool:regular';
    h.game.mutations.changeResource(resource,1200,'adjustment');await settle();
    h.open();await settle();
    const prior=h.current()!;
    prior.querySelector<HTMLButtonElement>('[data-gacha-scope-switch] [data-scope="global"]')!.click();await settle();
    const draw=prior.querySelector<HTMLButtonElement>('[data-scope-panel="global"] [data-gacha="'+pool+'"][data-gacha-count="1"]')!;
    expect(draw).toBeTruthy();
    const balance=()=>h.game.getView().resources[resource]??0;
    const before=balance(),counters=h.game.gachaService.countersOf(pool);
    const pull=vi.spyOn(h.game.gachaService,'pull');
    const injection=armFailure(h,'publish');
    try{draw.click();}finally{injection.restore();}
    await settle();
    expect(injection.didFire()).toBe(true);expect(pull).toHaveBeenCalledTimes(1);
    expect(pull.mock.results[0].value.status).toBe('committed');
    expect(balance()).toBe(before-120);
    expect(h.game.gachaService.countersOf(pool)).not.toEqual(counters);
    const accepted=h.game.gachaService.countersOf(pool);
    expect(h.current()).toBe(prior);expect(h.ctrl.themeSession.receipt(prior)).toBeTruthy();
    draw.click();await settle();
    expect(pull).toHaveBeenCalledTimes(1);expect(balance()).toBe(before-120);
    expect(h.game.gachaService.countersOf(pool)).toEqual(accepted);
    // Close/reopen obtains a new quote; no theme reattempt dispatches payment.
    prior.querySelector<HTMLButtonElement>('.modal-close')!.click();await settle();
    h.open();await settle();expect(h.current()).toBeTruthy();expect(h.current()).not.toBe(prior);
    expect(pull).toHaveBeenCalledTimes(1);expect(balance()).toBe(before-120);
    pull.mockRestore();
  }finally{h.dispose();}
},30000);
