// @vitest-environment happy-dom
import {expect,it} from 'vitest';
import {GameInstance} from '../../../src/arona-clicker/runtime/runtime-game-instance';
import {defaultDatapack} from '../../../src/arona-clicker/content/default-datapack';
import {UIController} from '../../../src/ui/controller/controller';
import {nextSpotPortalOrigin} from '../../../src/ui/controller/next-spot-portal-origin';
import '../../../src/ui/runtime/service-definitions';

const spotId='base:spot:credit_printer',credit='base:resource:credit',key='--game-primary';
it('Next facility portal resolves replacement only within the originating region and host',()=>{
  const root=document.createElement('main');
  root.innerHTML='<section data-next-area-center><article data-next-visual-owner-kind="spot" data-next-visual-owner-id="s" data-next-visual-owner-host="detail"><button data-upgrade="s"></button></article></section><aside data-next-area-right><article data-next-visual-owner-kind="spot" data-next-visual-owner-id="s" data-next-visual-owner-host="card"><button data-upgrade="s"></button></article></aside>';
  const center=root.querySelector('[data-next-area-center]')!;
  const button=center.querySelector<HTMLElement>('button')!;
  const resolve=nextSpotPortalOrigin(root,button,'s','data-upgrade')!;
  expect(resolve()).toBe(button);
  button.outerHTML='<button data-upgrade="s"></button>';
  expect(resolve()).toBe(center.querySelector('button'));
  center.innerHTML='';
  expect(resolve()).toBeNull();
  expect(root.querySelector('[data-next-area-right] button')).toBeTruthy();
});
it('real Next payment portal retains origin while recruitment page uses facility palette and returns',()=>{
  const game=new GameInstance(),pack=structuredClone(defaultDatapack);
  const spot=pack.spots.find(row=>row.id===spotId)!;
  const theme={roleColors:{primary:{kind:'literal' as const,hex:'#b52840'}}};
  spot.theme=theme;if(spot.presentation?.default)spot.presentation.default.theme=theme;
  const upgrade=spot.levelUpgrades!.find(row=>row.level===2)!;
  upgrade.paymentOptions.push({id:'alternate',label:'Alt',costs:[{type:'resource',resourceId:credit,amount:{type:'const',value:75}}]});
  const root=document.body.appendChild(document.createElement('main'));
  let ui:UIController|undefined;
  try{
    game.init([pack]);game.inits.startNewGame('base:init:schale_office');game.storyService.resetPlayback();
    game.mutations.changeResource(credit,1000,'adjustment');game.mutations.setSpotLevel(spotId,1);
    ui=new UIController(game,root);ui.mount();ui.commands.stop();ui.render();ui.requestThemePipeline(true);
    const button=(region:string,action:string)=>root.querySelector<HTMLButtonElement>(region+' ['+action+'="'+spotId+'"]')!;
    const right='[data-next-area-right]',center='[data-next-area-center]';
    button(right,'data-next-spot-focus').click();
    const price=button(right,'data-upgrade'),gacha=button(right,'data-open-spot-gacha');
    const source=price.closest<HTMLElement>('[data-next-visual-owner-kind="spot"]')!;
    const expected=source.style.getPropertyValue(key);
    expect(expected).not.toBe('');
    const check=(template:string,opener:HTMLElement)=>{
      const portal=(template==='spot-payment'?document.querySelector('.next-spot-payment')?.closest<HTMLElement>('.app-modal'):document.querySelector<HTMLElement>('.app-modal[data-modal-template="'+template+'"]'))!;
      expect(portal.dataset.nextPagePortal).toBeTruthy();
      expect(portal.style.getPropertyValue(key)).toBe(expected);
      expect(ui!.modal.presentationOpener(portal)).toBe(opener);
      return portal;
    };
    price.click();check('spot-payment',price);
    ui.modal.close();
    gacha.click();
    const page=root.querySelector<HTMLElement>('[data-next-gacha-page]')!;
    expect(page).toBeTruthy();expect(ui.modal.isOpen()).toBe(false);
    expect(page.querySelector<HTMLElement>('[data-next-visual-owner-id="'+spotId+'"]')!.style.getPropertyValue(key)).toBe(expected);
    page.querySelector<HTMLButtonElement>('[data-next-gacha-leave]')!.click();
    expect(ui.panelState.nextAreaSpotId).toBe(spotId);
    const detailGacha=button(center,'data-open-spot-gacha');
    detailGacha.click();
    expect(root.querySelector('[data-next-gacha-page]')).not.toBeNull();
    expect(ui.modal.isOpen()).toBe(false);
  }finally{ui?.destroy();game.dispose();root.remove();}
});
