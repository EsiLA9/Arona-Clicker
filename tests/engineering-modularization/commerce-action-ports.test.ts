// @vitest-environment happy-dom
import {expect,it,vi} from 'vitest';
import {GameInstance} from '../../src/arona-clicker/runtime/runtime-game-instance';
import {createGameCommands} from '../../src/arona-clicker/runtime/runtime-commands';
import {defaultDatapack} from '../../src/arona-clicker/content/default-datapack';
import {Resource} from '../../src/arona-clicker/types/ids';
import {settleShownShopOffer,type ShopActionPort} from '../../src/ui/pages/shop-actions';
import {ShopSession} from '../../src/ui/pages/shop-session';
import type {ShopWorkspaceState} from '../../src/ui/workspace/workspace-state';
import {bindVariantTrainingActions,type VariantTrainingActionPort} from '../../src/ui/controller/controller-actions-variant-training';

it('consumes the original quote and never a stale cart revision without a UIController',()=>{
  const game=new GameInstance();
  const spotId='base:spot:abydos_cafe',shopId='base:shop:abydos-cafe';
  game.init([defaultDatapack]);const commands=createGameCommands(game);
  commands.unlockInit('base:init:abydos');commands.startNewGame('base:init:abydos');game.storyService.resetPlayback();
  game.mutations.setSpotLevel(spotId,1);game.mutations.setResource(Resource.Credit,200);
  const session=new ShopSession();
  const w:ShopWorkspaceState={type:'shop',spotId,shopId,session,feed:[],themeId:'theme',
    returnContext:{leftTab:'area',centerTab:'chat',rightTab:'spot',selectedVariantId:null,conversationVariantId:null}};
  const checkout=vi.fn((confirmation:Parameters<ShopActionPort['checkout']>[0])=>commands.checkoutShop(confirmation));
  const toast=vi.fn(),refresh=vi.fn(),root=document.createElement('div');
  const ports:ShopActionPort={root,currentShop:()=>w,labels:()=>({nameOf:(_type,id)=>id}),checkout,
    getShop:id=>game.shopService.getShop(id),availability:(...args)=>game.shopService.availability(...args),
    toast,requestRefresh:refresh,flush:()=>{},leave:()=>{}};
  const offer=()=>{
    const quote=game.shopService.quote({shopId,spotId,lines:session.lines()});
    if(quote.status!=='ready')throw Error('Quote not ready '+quote.reason);
    return {revision:session.revision,confirmation:{accepted:quote.terms}};
  };
  try {
    session.setQuantity('energy-drink',1);
    const old=offer();
    session.setQuantity('energy-drink',2);
    settleShownShopOffer(ports,w,old,()=>true);expect(checkout).not.toHaveBeenCalled();
    const live=offer();
    settleShownShopOffer(ports,w,live,()=>true);
    settleShownShopOffer(ports,w,live,()=>true);
    expect(checkout).toHaveBeenCalledTimes(1);expect(checkout).toHaveBeenCalledWith(live.confirmation);
    expect(game.state.inventory['base:item:energy_drink']).toBe(2);
    expect(session.lines()).toEqual([]);expect(w.feed[0].kind).toBe('checkout');expect(refresh).toHaveBeenCalledTimes(1);
    session.setQuantity('energy-drink',1);
    const late=offer();let mounted=true;
    checkout.mockImplementationOnce(confirmation=>{const result=commands.checkoutShop(confirmation);mounted=false;return result;});
    settleShownShopOffer(ports,w,late,()=>mounted);
    expect(game.state.inventory['base:item:energy_drink']).toBe(3);
    expect(session.lines()).toEqual([]);expect(w.feed).toHaveLength(2);expect(w.feed[1].kind).toBe('checkout');
    expect(refresh).toHaveBeenCalledTimes(1);expect(toast).toHaveBeenCalledTimes(1);
    mounted=true;settleShownShopOffer(ports,w,late,()=>mounted);
    expect(checkout).toHaveBeenCalledTimes(2);

  }finally{game.dispose();}
});

it('rejects unavailable training before command and preserves one delegated handler when re-bound',()=>{
  const root=document.body.appendChild(document.createElement('div'));
  root.innerHTML='<button data-open-variant-training="x" data-variant-training-functionality="f">enter</button>';
  const button=root.querySelector('button')!;
  const spot=defaultDatapack.spots[0],enter=vi.fn(()=>({runId:'r'})),showMap=vi.fn(),toast=vi.fn();
  let current=false;
  const port:VariantTrainingActionPort={root,withStyles:(_button,open)=>open(),spot:()=>spot,
    currentAreaId:()=>current?spot.areaId:'unknown',utilityKnown:()=>true,conditionMet:()=>true,
    functionalities:()=>[{id:'f',kind:'variantTrainingEntry'}],enter,showMap,toast};
  try{
    bindVariantTrainingActions(port);button.click();expect(enter).not.toHaveBeenCalled();
    expect(toast).toHaveBeenLastCalledWith('请先回到演练场所在区域。','error');
    current=true;
    bindVariantTrainingActions({...port});button.click();
    expect(enter).toHaveBeenCalledTimes(1);expect(showMap).toHaveBeenCalledWith('r');
  }finally{root.remove();}
});
