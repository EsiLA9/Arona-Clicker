// @vitest-environment happy-dom
import {measurePageAction} from '../pipeline-measure';
import {describe,it,expect,vi} from 'vitest';
import {createGameCommands} from '../../../src/arona-clicker/runtime/runtime-commands';
import {GameInstance} from '../../../src/arona-clicker/runtime/runtime-game-instance';
import {defaultDatapack} from '../../../src/arona-clicker/content/default-datapack';
import {Resource} from '../../../src/arona-clicker/types/ids';
import {Expr,value} from '../../../src/engine/types';
import {UIController} from '../../../src/ui/controller/controller';
import {createUIContext} from '../../../src/ui/runtime/context';
import {renderNextShopPage} from '../../../src/ui/components/inventory/next-shop-page';
import {gamePageRenderers} from '../../../src/ui/workspace/game-page-renderers';
import type {GamePageKey,NextGamePage} from '../../../src/ui/workspace/game-page-contracts';
import {resolveAppRoute} from '../../../src/ui/workspace/app-route';
import '../../../src/ui/runtime/service-definitions';

const spot='base:spot:abydos_cafe',other='base:spot:theme_showcase_b',shop='base:shop:abydos-cafe';
const drink='base:item:energy_drink',premium='base:item:premium_drink',dynamic='proof-dynamic';
function setup(){
  localStorage.clear();
  const game=new GameInstance(),pack=structuredClone(defaultDatapack);
  (pack.resourceDefinitions??=[]).push({resourceId:'test:resource:price',label:'报价来源'});
  pack.shops!.find(row=>row.id===shop)!.entries.push({id:dynamic,name:'动态商品',offer:{type:'resource',resourceId:Resource.Credit,amount:Expr.const(2)},price:{unitCosts:[{type:'resource',resourceId:Resource.Credit,amount:Expr.val(value('res',{resource:'test:resource:price'}))}]}});
  game.init([pack]);const commands=createGameCommands(game);commands.unlockInit('base:init:abydos');expect(commands.startNewGame('base:init:abydos')).toBe(true);game.storyService.resetPlayback();
  game.mutations.setSpotLevel(spot,1);game.mutations.setResource(Resource.Credit,200);game.mutations.setResource('test:resource:price',5);
  const host=document.body.appendChild(document.createElement('main')),ui=new UIController(game,host);
  ui.mount();ui.commands.stop();ui.render();ui.requestThemePipeline(true);
  const q=<T extends HTMLElement=HTMLElement>(selector:string)=>{const node=host.querySelector<T>(selector);expect(node,selector).not.toBeNull();return node!;};
  const click=(selector:string)=>q<HTMLButtonElement>(selector).click();
  const workspace=()=>{const w=ui.panelState.workspace;if(w?.type!=='shop')throw Error('Expected shop');return w;};
  const open=()=>{click('[data-next-area-right] [data-open-spot-shop="'+spot+'"]');expect(ui.gamePageRenderer).toBe('next');return workspace();};
  const edit=(selector:string,n:number)=>{const el=q<HTMLInputElement>(selector);el.value=String(n);el.dispatchEvent(new Event('input',{bubbles:true}));el.dispatchEvent(new Event('change',{bubbles:true}));};
  const select=(id:string)=>click('[data-next-shop-select="'+id+'"]');
  const add=(id:string,n=1)=>{select(id);edit('[data-next-shop-quantity]',n);click('[data-next-shop-add]');};
  const basket=()=>click('[data-next-shop-basket]');
  const clean=()=>{ui.destroy();game.dispose();host.remove();localStorage.clear();vi.restoreAllMocks();};
  return {game,ui,host,q,click,open,workspace,edit,select,add,basket,clean};
}
describe('Next shop formal transactions',()=>{
  it('keeps one real shop page, click-detail and basket, computes real whole order, submits exactly once',()=>{
    const {game,ui,host,q,click,open,workspace,edit,select,add,basket,clean}=setup();
    try{
      const w=open(),page=q('[data-next-shop-page]'),cell=q('[data-next-shop-entry="energy-drink"]');
      const grid=q('[data-next-shop-grid-scroll]');grid.scrollTop=75;
      select('premium-drink');
      expect(w.session.lines()).toHaveLength(0);expect(ui.modal.isOpen()).toBe(false);
      expect(q('[data-next-shop-detail]').textContent).toContain('80');
      select('energy-drink');measurePageAction('shop-quantity',host,()=>edit('[data-next-shop-quantity]',2));click('[data-next-shop-add]');add('premium-drink');
      expect(w.session.lines()).toHaveLength(2);expect(q('[data-next-shop-entry="energy-drink"]')).toBe(cell);
      expect(q('[data-next-shop-grid-scroll]').scrollTop).toBe(75);
      basket();expect(q('[data-next-shop-detail]').textContent).toContain('130');
      const stable=q<HTMLButtonElement>('[data-next-shop-checkout]');
      ui.refreshPanels(['center','right']);expect(q('[data-next-shop-checkout]')).toBe(stable);
      const command=vi.spyOn(game.shopService,'checkout');
      stable.click();stable.click();
      expect(command).toHaveBeenCalledTimes(1);
      expect(game.getView().resources[Resource.Credit]).toBe(70);
      expect(game.state.inventory[drink]).toBe(2);expect(game.state.inventory[premium]).toBe(1);
      expect(w.session.lines()).toHaveLength(0);expect(workspace()).toBe(w);
      expect(q('[data-next-shop-page]')).toBe(page);
      expect(q('[data-next-shop-footer]').textContent).toContain('购买完成');
      expect(game.getRecentCommerce()).toMatchObject([{display:{kind:'shop.checkout',spotId:spot,lines:[expect.objectContaining({entryId:'energy-drink',quantity:2}),expect.objectContaining({entryId:'premium-drink',quantity:1})]}}]);
      click('[data-next-shop-select="energy-drink"]');expect(q('[data-next-shop-detail]').textContent).toContain('余量 1');
      select('premium-drink');expect(q<HTMLButtonElement>('[data-next-shop-add]').disabled).toBe(true);
      click('[data-next-game-hud] [data-next-shop-leave]');expect(host.querySelector('[data-next-shop-page]')).toBeNull();
      expect(resolveAppRoute(ui.panelState).kind).toBe('game');expect(ui.gamePageRenderer).toBe('next');
    }finally{clean();}
  });
  it('uses cart revision and exact live quote, reports combined shortage, removes/clears with no fake payment',()=>{
    const {game,ui,q,open,edit,add,basket,click,clean}=setup();
    try{
      game.mutations.setResource(Resource.Credit,100);
      const w=open();add('energy-drink',2);add('premium-drink');basket();
      expect(q<HTMLButtonElement>('[data-next-shop-checkout]').disabled).toBe(true);
      expect(q('[data-next-shop-detail]').textContent).toContain('30');
      edit('[data-next-shop-cart-quantity="energy-drink"]',1);
      expect(w.session.lines()[0]?.quantity).toBe(1);expect(q<HTMLButtonElement>('[data-next-shop-checkout]').disabled).toBe(true);
      click('[data-next-shop-remove="premium-drink"]');
      expect(w.session.lines()).toEqual([{entryId:'energy-drink',quantity:1}]);
      const old=q<HTMLButtonElement>('[data-next-shop-checkout]');
      edit('[data-next-shop-cart-quantity="energy-drink"]',999);
      expect(q<HTMLButtonElement>('[data-next-shop-checkout]').disabled).toBe(true);old.click();
      expect(game.state.inventory[drink]??0).toBe(0);
      click('[data-next-shop-clear]');expect(w.session.lines()).toEqual([]);
      expect(game.getView().resources[Resource.Credit]).toBe(100);
      expect(game.getRecentCommerce()).toHaveLength(0);
      ui.requestThemePipeline(false);expect(ui.gamePageRenderer).toBe('legacy');
      expect(q('[data-shop-leave]')).toBeTruthy();
    }finally{clean();}
  });
  it('rejects a stale displayed dynamic quote even if an unmounted render has a fresh one',()=>{
    const {game,ui,q,open,add,basket,clean}=setup();
    try{
      const w=open();add(dynamic);basket();const old=q<HTMLButtonElement>('[data-next-shop-checkout]');
      game.mutations.setResource('test:resource:price',9);
      renderNextShopPage(createUIContext(game),ui.panelState);
      old.click();
      expect(game.getView().resources[Resource.Credit]).toBe(200);expect(w.session.lines()).toEqual([{entryId:dynamic,quantity:1}]);
      expect(q('[data-next-shop-footer]').textContent).toContain('报价已变化');
      const fresh=q<HTMLButtonElement>('[data-next-shop-checkout]');
      expect(fresh).not.toBe(old);fresh.click();fresh.click();
      expect(game.getView().resources[Resource.Credit]).toBe(193);
      expect(w.session.lines()).toHaveLength(0);
      expect(game.getRecentCommerce()).toHaveLength(1);
    }finally{clean();}
  });
  it('does not borrow a basket from another visit or accept a remote shop opener',()=>{
    const {game,ui,host,q,click,open,add,clean}=setup();
    try{
      ui.openSpotShopModal(other);expect(host.querySelector('[data-next-shop-page]')).toBeNull();
      const first=open();add('energy-drink');basketIfPossible();
      const old=q<HTMLButtonElement>('[data-next-shop-checkout]');click('[data-next-game-hud] [data-next-shop-leave]');
      expect(first.session.lines()).toHaveLength(0);
      const second=open();expect(second.session).not.toBe(first.session);expect(second.session.lines()).toHaveLength(0);
      old.click();expect(game.getRecentCommerce()).toHaveLength(0);
      function basketIfPossible(){click('[data-next-shop-basket]');}
      // A system settings visit retains the still-valid shop session, unlike a deliberate bag leave.
      add('energy-drink');q('[data-next-shop-grid-scroll]').scrollTop=95;click('[data-next-hud-menu-toggle]');click('[data-next-hud-menu] [data-service="settings"]');
      expect(host.querySelector('[data-next-settings-page]')).not.toBeNull();click('[data-next-game-hud] [data-service="game"]');
      expect(ui.panelState.workspace).toBe(second);expect(second.session.lines()).not.toHaveLength(0);expect(q('[data-next-shop-grid-scroll]').scrollTop).toBe(95);
      // HUD bag explicitly leaves the shop and disposes its basket and theme.
      click('[data-next-game-hud] [data-service="inventory"]');
      expect(second.session.lines()).toHaveLength(0);expect(host.querySelector('[data-next-shop-page]')).toBeNull();
      expect(q('[data-next-inventory-page]')).toBeTruthy();
    }finally{clean();}
  });
  it('retains the actual basket on rejected target preparation and releases it once on retry',()=>{
    const {game,ui,host,q,click,open,add,workspace,clean}=setup();
    const renderers=gamePageRenderers as Partial<Record<GamePageKey,NextGamePage>>,bag=renderers['service:inventory']!;
    try {
      const visit=open();add('energy-drink');const clear=vi.spyOn(visit.session,'clear');
      const shopRoot=q('[data-next-shop-page]'),sourceHistory=structuredClone(ui.panelState.workspaceNavigation);
      renderers['service:inventory']={...bag,render:()=>{throw Error('test: bag cannot mount');}};
      click('[data-next-game-hud] [data-service="inventory"]');
      expect(workspace()).toBe(visit);expect(visit.session.lines()).toEqual([{entryId:'energy-drink',quantity:1}]);
      expect(q('[data-next-shop-page]')).toBe(shopRoot);expect(ui.panelState.workspaceNavigation).toEqual(sourceHistory);
      expect(clear).not.toHaveBeenCalled();expect(host.querySelector('[data-next-inventory-page]')).toBeNull();
      renderers['service:inventory']=bag;click('[data-next-game-hud] [data-service="inventory"]');
      expect(q('[data-next-inventory-page]')).toBeTruthy();expect(clear).toHaveBeenCalledOnce();
      expect(visit.session.lines()).toEqual([]);expect(game.getRecentCommerce()).toHaveLength(0);
    }finally{renderers['service:inventory']=bag;clean();}
  });
  it('opens the second physical shop in another actual world and keeps the Area facility focus on return',()=>{
    const {game,ui,host,q,click,workspace,add,clean}=setup();
    try{
      click('[data-next-area-right] [data-next-spot-focus="'+spot+'"]');
      const areaRoute=resolveAppRoute(ui.panelState);expect(areaRoute.kind).toBe('area');
      click('[data-next-area-center] [data-open-spot-shop="'+spot+'"]');
      const first=workspace();add('energy-drink');
      click('[data-next-game-hud] [data-next-shop-leave]');
      expect(resolveAppRoute(ui.panelState)).toEqual(areaRoute);
      expect(ui.panelState.nextAreaSpotId).toBe(spot);expect(first.session.lines()).toEqual([]);
      ui.navigateToService('game');
      ui.commands.unlockInit('base:init:theme_showcase');
      expect(ui.commands.startNewGame('base:init:theme_showcase')).toBe(true);
      game.storyService.resetPlayback();game.mutations.setSpotLevel(other,1);game.mutations.setResource(Resource.Credit,200);
      ui.render();
      click('[data-next-area-right] [data-open-spot-shop="'+other+'"]');
      const second=workspace();expect(second.spotId).toBe(other);expect(second.shopId).toBe(first.shopId);
      expect(second.session).not.toBe(first.session);expect(second.session.lines()).toEqual([]);
      expect(q('[data-next-shop-left]').textContent).toContain('气泡、状态与商店样本');
      expect(host.querySelectorAll('[data-next-game-hud]')).toHaveLength(1);
    }finally{clean();}
  });

});

it('a committed purchase cannot be repeated when the subsequent view update fails',()=>{
  const {game,ui,q,open,add,basket,clean}=setup();
  try{
    const w=open();add('energy-drink');basket();
    const checkout=q<HTMLButtonElement>('[data-next-shop-checkout]');
    const original=ui.refreshMountedNextGamePage.bind(ui);
    const fail=vi.spyOn(ui,'refreshMountedNextGamePage').mockImplementationOnce(()=>{throw Error('injected receipt projection failure');});
    // Listener exceptions are reported by the DOM; a failed view is not a failed command.
    try{checkout.click();}catch{}
    expect(game.getRecentCommerce()).toHaveLength(1);
    const balance=game.getView().resources[Resource.Credit];
    expect(w.session.lines()).toHaveLength(0);
    expect(fail).toHaveBeenCalled();
    fail.mockRestore();
    checkout.click();
    expect(game.getRecentCommerce()).toHaveLength(1);
    expect(game.getView().resources[Resource.Credit]).toBe(balance);
    original();
    expect(q('[data-next-shop-page]')).toBeTruthy();
  }finally{clean();}
});
