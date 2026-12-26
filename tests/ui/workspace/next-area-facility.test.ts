// @vitest-environment happy-dom
import { expect, it } from 'vitest';
import { GameInstance } from '../../../src/arona-clicker/runtime/runtime-game-instance';
import { defaultDatapack } from '../../../src/arona-clicker/content/default-datapack';
import { UIController } from '../../../src/ui/controller/controller';
import { createUIContext } from '../../../src/ui/runtime/context';
import { buildNextAreaModel } from '../../../src/ui/components/world/next-area-model';
import '../../../src/ui/runtime/service-definitions';
import {formatEconomyAmount} from '../../../src/ui/components/tooltip/economy-format';

const printer='base:spot:credit_printer', credit='base:resource:credit';
it.each([false,true])('Next facility row price uses formal quote; focus never purchases; multiple=%s',multiple=>{
  const game=new GameInstance(), pack=structuredClone(defaultDatapack);
  if(multiple){
    const upgrade=pack.spots.find(spot=>spot.id===printer)!.levelUpgrades!.find(row=>row.level===2)!;
    upgrade.paymentOptions.push({id:'alternate',label:'第二种',costs:[{type:'resource',resourceId:credit,amount:{type:'const',value:75}}]});
  }
  const host=document.body.appendChild(document.createElement('main'));
  let ui:UIController|undefined;
  try{
    game.init([pack]);game.inits.startNewGame('base:init:schale_office');game.storyService.resetPlayback();
    ui=new UIController(game,host);ui.mount();ui.commands.stop();ui.render();ui.requestThemePipeline(true);
    // In Base, acquiring sufficient funds also reveals other nearby facilities.
    const page=host.querySelector('[data-next-area-page]');
    const flow=host.querySelector('.chat-stream');
    const initialDesk=host.querySelector<HTMLElement>('[data-ui-key="spot:base:spot:tactical_desk"]');
    const initialDeskTitle=initialDesk?.querySelector('strong')?.textContent;
    const initialPrice=host.querySelector<HTMLButtonElement>('[data-next-area-right] [data-upgrade="'+printer+'"]')!;
    expect(initialPrice.disabled).toBe(true);
    game.mutations.changeResource(credit,70,'adjustment');
    ui.refreshLight();
    expect(host.querySelector('[data-next-area-page]')).toBe(page);
    expect(host.querySelector('.chat-stream')).toBe(flow);
    expect(host.querySelector('[data-ui-key="spot:base:spot:tactical_desk"] strong')?.textContent).not.toBe(initialDeskTitle);
    expect(host.querySelector('[data-next-area-right] [data-upgrade="'+printer+'"]')).toBe(initialPrice);
    expect(initialPrice.disabled).toBe(true);
    // Now only price affordability changes. Retain exactly the same button again.
    game.mutations.changeResource(credit,30,'adjustment');
    ui.refreshLight();
    const ctx=createUIContext(game);
    const model=buildNextAreaModel(ctx,ui.panelState);
    const projected=model.spots.find(s=>s.id===printer)!;
    expect(projected.purchase?.options).toEqual(game.spot.getPaymentOptions(printer,'upgrade'));
    expect(projected.purchase?.enabled).toBe(true);
    expect(projected.outputs).toEqual(Object.entries(game.gameNumSystem.evaluateSpotYields(printer,game.state)).map(([resource,amount])=>({resource,amount})));
    const q=<T extends HTMLElement=HTMLElement>(selector:string)=>host.querySelector<T>(selector)!;
    const priceSelector='[data-next-area-right] [data-upgrade="'+printer+'"]';
    const focusSelector='[data-next-area-right] [data-next-spot-focus="'+printer+'"]';
    const head=q<HTMLButtonElement>(focusSelector), price=q<HTMLButtonElement>(priceSelector);
    expect(head.closest('article')).toBe(price.closest('article'));
    expect(head.contains(price)).toBe(false);
    expect(price).toBe(initialPrice);
    expect(price.disabled).toBe(false);
    expect(price.textContent).toContain(multiple?'选择支付方式':'100');
    expect(q('[data-ui-key="spot:'+printer+'"] .next-area-facility-output').textContent).toContain('/t');
    const level=game.state.spotLevels[printer],money=game.getView().resources[credit];
    const spent=game.statsService.getSnapshot().global.consumed[credit]??0;
    q<HTMLButtonElement>('[data-area-workspace-open]').click();
    // The heading remains the semantic selector even though the whole card works.
    q<HTMLButtonElement>(focusSelector).click();
    expect(game.state.spotLevels[printer]).toBe(level);
    expect(game.getView().resources[credit]).toBe(money);
    expect(ui.panelState.nextAreaSpotId).toBe(printer);
    q<HTMLButtonElement>(priceSelector).click();
    if(multiple){
      expect(ui.modal.isOpen()).toBe(true);
      expect(game.state.spotLevels[printer]).toBe(level);
      const pick=document.querySelector<HTMLButtonElement>('.app-modal [data-spot-payment-option="alternate"]')!;
      expect(pick).not.toBeNull();pick.click();
    }
    expect(game.state.spotLevels[printer]).toBe(level+1);
    // This upgrade can trigger an actual +10 reward; use consumed statistics rather than net balance.
    expect(game.statsService.getSnapshot().global.consumed[credit]-spent).toBe(multiple?75:100);
    expect(q<HTMLButtonElement>(priceSelector).textContent).toContain('200');
    q<HTMLButtonElement>('[data-next-spot-back]').click();
    const gallery=q<HTMLElement>('[data-ui-key="gallery:'+printer+'"]');
    expect(gallery.querySelector('[data-next-spot-level]')?.textContent).toBe('Lv.'+(level+1));
    expect(gallery.querySelector('[data-next-gallery-output]')?.textContent).toContain(formatEconomyAmount(game.gameNumSystem.evaluateSpotYields(printer,game.state)[credit]));

    const gated=buildNextAreaModel(createUIContext(game),{...ui.panelState,storyGate:{storyId:'base:activestory:schale_welcome',owner:null,mode:'active'}});
    expect(gated.spots.find(s=>s.id===printer)?.purchase?.enabled).toBe(false);
  }finally{ui?.destroy();game.dispose();host.remove();}
});
