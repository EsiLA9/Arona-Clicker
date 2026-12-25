// @vitest-environment happy-dom
import { describe,expect,it,vi } from 'vitest';
import { GameInstance } from '../../../src/arona-clicker/runtime/runtime-game-instance';
import { defaultDatapack } from '../../../src/arona-clicker/content/default-datapack';
import { Resource } from '../../../src/arona-clicker/types/ids';
import { UIController } from '../../../src/ui/controller/controller';
import { resolveAppRoute } from '../../../src/ui/workspace/app-route';
import { recentGachaBatches, nextGachaShownOffer } from '../../../src/ui/components/character/next-gacha-page';
import type { GachaVisitBatch } from '../../../src/ui/workspace/page-local-state';
import '../../../src/ui/runtime/service-definitions';
const printer='base:spot:credit_printer',area='base:area:schale_main',regular='base:gachapool:regular',swim='base:gachapool:swimsuit-up';
function setup(own=true){
  localStorage.clear();
  const game=new GameInstance({gachaRandomUnit:()=>0}),pack=structuredClone(defaultDatapack);
  if(own)pack.spots.find(s=>s.id===printer)!.gachaPools=[regular];
  game.init([pack]);game.inits.startNewGame('base:init:schale_office');game.storyService.resetPlayback();game.mutations.setSpotLevel(printer,1);
  const root=document.body.appendChild(document.createElement('main')),ui=new UIController(game,root);
  ui.mount();ui.commands.stop();ui.render();ui.requestThemePipeline(true);
  const q=<T extends HTMLElement=HTMLElement>(selector:string)=>{const node=root.querySelector<T>(selector);expect(node,selector).not.toBeNull();return node!;};
  const click=(selector:string)=>q<HTMLButtonElement>(selector).click();
  const scope=(value:string)=>click('[data-next-gacha-scope="'+value+'"]');
  const select=(id:string)=>click('[data-next-gacha-pool="'+id+'"]');
  const pull=(n:number)=>click('[data-next-gacha-pull="'+n+'"]');
  const back=()=>click('[data-next-gacha-leave]');
  const spot=()=>click('[data-next-area-right] [data-open-spot-gacha="'+printer+'"]');
  const global=()=>{click('[data-next-hud-menu-toggle]');click('#open-gacha');};
  const funds=(n:number)=>{game.mutations.changeResource(Resource.Pyroxene,n,'adjustment');};
  const clean=()=>{ui.destroy();game.dispose();root.remove();localStorage.clear();};
  return {game,root,ui,q,click,scope,select,pull,back,spot,global,funds,clean};
}
describe('Next gacha actual UI',()=>{
  it('shares true Spot and general routes, retains Area focus and valid Legacy fallback, only shows real scoped pools',()=>{
    const {game,root,ui,q,click,scope,select,back,spot,global,clean}=setup();
    try{
      click('[data-next-area-right] [data-next-spot-focus="'+printer+'"]');
      q('[data-next-area-right-scroll]').scrollTop=83;
      spot();expect(resolveAppRoute(ui.panelState).kind).toBe('gacha');expect(q('[data-next-gacha-page]')).toBeTruthy();
      expect(ui.modal.isOpen()).toBe(false);expect(ui.panelState.nextGacha?.spotId).toBe(printer);
      expect(root.querySelectorAll('[data-next-gacha-pool]')).toHaveLength(1);
      scope('global');expect(root.querySelectorAll('[data-next-gacha-pool]')).toHaveLength(2);
      select(swim);expect(q('[data-next-gacha-current]').dataset.nextGachaCurrent).toBe(swim);
      expect(q<HTMLButtonElement>('[data-next-gacha-pull="1"]').disabled).toBe(true);
      scope('own');expect(q('[data-next-gacha-current]').dataset.nextGachaCurrent).toBe(regular);
      back();expect(resolveAppRoute(ui.panelState)).toEqual({kind:'area',areaId:area});
      expect(ui.panelState.nextAreaSpotId).toBe(printer);expect(q('[data-next-area-right-scroll]').scrollTop).toBe(83);
      global();expect(ui.panelState.nextGacha?.spotId).toBeUndefined();expect(root.querySelector('[data-next-gacha-scope]')).toBeNull();
      expect(root.querySelectorAll('[data-next-gacha-pool]')).toHaveLength(2);
      ui.requestThemePipeline(false);
      expect(ui.gamePageRenderer).toBe('legacy');expect(resolveAppRoute(ui.panelState).kind).toBe('area');
      expect(root.querySelector('[data-next-gacha-page]')).toBeNull();expect(ui.panelState.nextGacha).toBeUndefined();
      ui.openGachaModal();expect(ui.modal.isOpen()).toBe(true);expect(document.querySelector('.app-modal [data-gacha]')).not.toBeNull();
      ui.modal.close();ui.requestThemePipeline(true);expect(ui.gamePageRenderer).toBe('next');
    }finally{clean();}
  });
  it('submits the shown per-pull quote once, keeps confirmed partial receipts by world and pool, with no duplicate persisted batch',()=>{
    const {game,root,ui,q,scope,select,pull,back,spot,global,funds,clean}=setup(false);
    try{
      funds(240);spot();
      expect(ui.panelState.nextGacha?.scope).toBe('global');
      const ten=q<HTMLButtonElement>('[data-next-gacha-pull="10"]'),offered=nextGachaShownOffer(ten);
      expect(offered?.status).toBe('ready');
      if(offered?.status!=='ready')throw Error('expected actual quote');
      expect(offered.terms.price.cost.quantity).toBe(1);
      const command=vi.spyOn(game.gachaService,'pull');
      pull(10);
      expect(command).toHaveBeenCalledTimes(1);expect(command.mock.calls[0][0].accepted).toEqual(offered.terms);
      expect(game.gachaService.countersOf(regular).pulls).toBe(2);
      expect(game.state.globalResources?.[Resource.Pyroxene]).toBe(0);
      const record=game.getRecentCommerce().find(r=>r.display.kind==='gacha.pull')!;
      expect(record.display).toMatchObject({kind:'gacha.pull',poolId:regular,requested:10,pulls:[{duplicate:false},{duplicate:true}]});
      expect(root.querySelectorAll('[data-next-gacha-results] .next-gacha-batch')).toHaveLength(1);
      expect(root.querySelectorAll('[data-next-gacha-results] .next-gacha-result')).toHaveLength(2);
      ten.dispatchEvent(new MouseEvent('click',{bubbles:true,detail:2}));
      expect(command).toHaveBeenCalledTimes(1);
      const recent=ui.panelState.nextGacha!.recent[0];
      const partial:GachaVisitBatch={...recent,status:'indeterminate',results:recent.results.slice(0,1),uncertainUnit:recent.results[1].operationId};
      expect(recentGachaBatches([record],[partial],record.worldProgressId,regular)[0].results).toHaveLength(1);
      expect(recentGachaBatches([record],[partial],'different-world',regular)).toHaveLength(0);
      select(swim);expect(root.querySelectorAll('.next-gacha-result')).toHaveLength(0);
      funds(120);ui.render();pull(1);expect(command).toHaveBeenCalledTimes(2);
      expect(game.gachaService.countersOf(swim).pulls).toBe(1);
      select(regular);expect(root.querySelectorAll('.next-gacha-result')).toHaveLength(2);
      back();global();
      expect(root.querySelectorAll('.next-gacha-result')).toHaveLength(0);
      select(swim);expect(root.querySelectorAll('.next-gacha-result')).toHaveLength(1);
    }finally{clean();}
  });
  it('stale shown quote cannot charge a now unaffordable pull',()=>{
    const {game,ui,q,global,funds,clean}=setup();
    try{
      funds(120);global();
      const button=q<HTMLButtonElement>('[data-next-gacha-pull="1"]'),quote=nextGachaShownOffer(button);
      expect(quote?.status).toBe('ready');
      const command=vi.spyOn(game.gachaService,'pull');
      funds(-120); // queued rendering cannot change the click's already visible decision
      button.click();
      expect(game.gachaService.countersOf(regular).pulls).toBe(0);
      expect(game.state.globalResources?.[Resource.Pyroxene]).toBe(0);
      expect(command.mock.calls.length).toBeLessThanOrEqual(1);
      expect(ui.panelState.nextGacha?.recent).toHaveLength(0);
    }finally{clean();}
  });
});
it('records a committed batch on the original visit after its root is retired',()=>{
  const {game,ui,global,funds,pull,clean}=setup();
  try{
    funds(120);global();
    const visit=ui.panelState.nextGacha!;
    const original=game.gachaService.pull.bind(game.gachaService);
    const command=vi.spyOn(game.gachaService,'pull').mockImplementationOnce((...args)=>{
      const result=original(...args);
      expect(ui.returnFromNextGacha()).toBe(true);
      return result;
    });
    pull(1);
    expect(command).toHaveBeenCalledTimes(1);
    expect(ui.panelState.nextGacha).toBeUndefined();
    expect(visit.recent).toHaveLength(1);
    expect(visit.recent[0].results).toHaveLength(1);
    expect(game.gachaService.countersOf(regular).pulls).toBe(1);
    global();
    expect(ui.panelState.nextGacha).not.toBe(visit);
    expect(game.gachaService.countersOf(regular).pulls).toBe(1);
  }finally{clean();}
});
