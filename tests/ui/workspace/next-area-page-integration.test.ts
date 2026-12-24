// @vitest-environment happy-dom
import { describe, expect, it, vi } from 'vitest';
import { GameInstance } from '../../../src/arona-clicker/runtime/runtime-game-instance';
import { defaultDatapack } from '../../../src/arona-clicker/content/default-datapack';
import { and, cond } from '../../../src/engine/types';
import { UIController } from '../../../src/ui/controller/controller';
import { resolveAppRoute } from '../../../src/ui/components/shared/app-shell';
import '../../../src/ui/runtime/service-definitions';

const main='base:area:schale_main';
const library='base:area:schale_library';
const rooftop='base:area:schale_rooftop';
const printer='base:spot:credit_printer';
const archive='base:spot:archive';

function setup(locked=false) {
  const game=new GameInstance();
  const pack=structuredClone(defaultDatapack);
  if(locked)pack.areas.find(a=>a.id===library)!.enterCondition=and(cond('resource','base:resource:credit','>=',1000000));
  game.init([pack]);
  game.inits.startNewGame('base:init:schale_office');
  // Isolate the page contract from the initial story; browser proof exercises real progression.
  game.storyService.resetPlayback();
  const host=document.body.appendChild(document.createElement('main'));
  const ui=new UIController(game,host);
  ui.mount();
  ui.commands.stop();
  ui.render();
  ui.requestThemePipeline(true);
  const route=()=>resolveAppRoute(ui.panelState);
  const query=<T extends HTMLElement=HTMLElement>(selector:string):T=>{
    const found=host.querySelector<T>(selector);
    expect(found,selector).not.toBeNull();
    return found!;
  };
  const click=(selector:string)=>query<HTMLButtonElement>(selector).click();
  const page=(mode:'chat'|'area')=>{
    expect(ui.gamePageRenderer).toBe('next');
    const root=query('[data-next-area-page]');
    expect(root.dataset.nextAreaMode).toBe(mode);
    expect(root.dataset.nextAreaId).toBe(game.getView().currentAreaId);
    expect(root.querySelectorAll('.next-area-layout > .next-area-column')).toHaveLength(3);
    return root;
  };
  const clean=()=>{ui.destroy();game.dispose();host.remove();};
  return {game,host,ui,route,query,click,page,clean};
}

describe('Next area page actual mounted controller',()=>{
  it('opens overview, retains the same page while focusing facilities, returns and refreshes with classic chat',()=>{
    const {game,host,ui,route,query,click,page,clean}=setup();
    try{
      const chat=page('chat'), hero=query('.next-area-hero');
      const cover=query('[data-next-image-part="area-cover"]'),printerButton=query('[data-next-area-right] [data-next-spot-focus="'+printer+'"]');
      expect(cover.dataset.nextImageEntity).toBe('area:'+main);
      expect(route()).toEqual({kind:'game'});
      expect(chat.querySelectorAll('.chat-pane')).toHaveLength(1);
      expect(chat.querySelectorAll('.chat-pane [data-send]')).toHaveLength(1);
      expect(chat.querySelectorAll('[data-send]')).toHaveLength(1);
      for(let n=0;n<3;n++) {
        expect(game.tick()).toMatchObject({status:'committed'});
        ui.refreshPanels(['left','center','right']);
        expect(page('chat')).toBe(chat);
        expect(query('.next-area-hero')).toBe(hero);
        expect(query('[data-next-image-part="area-cover"]')).toBe(cover);
        expect(query('[data-next-area-right] [data-next-spot-focus="'+printer+'"]')).toBe(printerButton);
      }
      click('[data-area-workspace-open]');
      expect(route()).toEqual({kind:'area',areaId:main});
      const area=page('area'), left=query('.next-area-hero'),mast=query('.next-area-mast');
      expect(area).toBe(chat);
      expect(left).toBe(hero);
      expect(query('[data-next-image-part="area-cover"]')).toBe(cover);
      expect(host.querySelector('.chat-pane')).toBeNull();
      click('[data-next-area-right] [data-next-spot-focus="'+printer+'"]');
      expect(page('area')).toBe(area);
      expect(query('.next-area-hero')).toBe(left);
      expect(query('.next-area-mast')).toBe(mast);
      expect(ui.panelState.nextAreaSpotId).toBe(printer);
      expect(query('.next-area-spot-detail').isConnected).toBe(true);
      click('[data-next-spot-back]');
      expect(page('area')).toBe(area);
      expect(ui.panelState.nextAreaSpotId).toBeUndefined();
      expect(host.querySelector('.next-area-spot-detail')).toBeNull();
      click('[data-area-workspace-leave]');
      expect(route()).toEqual({kind:'game'});
      expect(page('chat').querySelectorAll('[data-send]')).toHaveLength(1);
      click('[data-next-area-right] [data-next-spot-focus="'+printer+'"]');
      expect(route()).toEqual({kind:'area',areaId:main});
      expect(ui.panelState.nextAreaSpotId).toBe(printer);
      expect(page('area').querySelector('.next-area-spot-detail')).not.toBeNull();
    } finally{clean();}
  });

  it('travels through actual buttons, drops old facility focus and never carries facilities across areas',()=>{
    const {game,host,ui,route,query,click,page,clean}=setup();
    try{
      click('[data-next-area-right] [data-next-spot-focus="'+printer+'"]');
      expect(ui.panelState.nextAreaSpotId).toBe(printer);
      const target=query<HTMLButtonElement>('[data-area="'+library+'"]');
      const travel=vi.spyOn(game,'travelToArea');
      target.click();
      target.click(); // stale, detached origin button must not send another command
      expect(travel).toHaveBeenCalledTimes(1);
      travel.mockRestore();
      expect(game.getView().currentAreaId).toBe(library);
      game.storyService.resetPlayback();
      ui.render();
      expect(route()).toEqual({kind:'game'});
      expect(page('chat').querySelector('[data-next-spot-focus="'+archive+'"]')).not.toBeNull();
      expect(host.querySelector('[data-next-spot-focus="'+printer+'"]')).toBeNull();
      expect(ui.panelState.nextAreaSpotId).toBeUndefined();
      click('[data-next-area-right] [data-next-spot-focus="'+archive+'"]');
      expect(ui.panelState.nextAreaSpotId).toBe(archive);
      expect(ui.commands.travelToArea(main)).toMatchObject({status:'committed'});
      const command=ui.commands.travelToArea(rooftop);
      expect(command).toMatchObject({status:'committed'});
      game.storyService.resetPlayback();
      ui.render();
      expect(page('chat').dataset.nextAreaId).toBe(rooftop);
      expect(route()).toEqual({kind:'game'});
      expect(host.querySelector('[data-next-spot-focus]')).toBeNull();
      expect(ui.panelState.nextAreaSpotId).toBeUndefined();
      expect(query('[data-area="'+rooftop+'"]').getAttribute('aria-current')).toBe('true');
    }finally{clean();}
  });

  it('keeps one working classic Click binding after repeated re-entry and same-route travel',()=>{
    const {game,ui,query,click,page,clean}=setup();
    try{
      const shell=page('chat');
      for(let n=0;n<4;n++){
        click('[data-area-workspace-open]');click('[data-area-workspace-leave]');
        expect(page('chat')).toBe(shell);
      }
      expect(ui.commands.travelToArea(library)).toMatchObject({status:'committed'});
      game.storyService.resetPlayback();ui.render();
      expect(page('chat')).toBe(shell);
      const send=vi.spyOn(game.storyService,'clickSend');
      const button=query<HTMLButtonElement>('[data-send]');
      expect(button.disabled).toBe(false);
      button.click();
      expect(send).toHaveBeenCalledTimes(1);
      button.click(); // previous pane/button is retired, never submits again
      expect(send).toHaveBeenCalledTimes(1);
      send.mockRestore();
    }finally{clean();}
  });

  it('blocks locked travel without dispatch, preserves Next preference on Legacy tools and map return',()=>{
    const {game,host,ui,route,query,click,page,clean}=setup(true);
    try{
      const locked=query<HTMLButtonElement>('[data-area="'+library+'"]');
      expect(locked.getAttribute('aria-disabled')).toBe('true');
      const travel=vi.spyOn(game,'travelToArea');
      locked.click();
      expect(travel).not.toHaveBeenCalled();
      travel.mockRestore();
      click('[data-next-legacy-tool="enh"]');
      expect(ui.gamePagePreference).toBe('next');
      expect(ui.gamePageRenderer).toBe('legacy');
      expect(host.querySelector('[data-next-area-page]')).toBeNull();
      click('[data-column-action="tools:spot"]');
      page('chat');
      click('[data-area-workspace-open]');
      page('area');
      click('[data-area-map-open="'+main+'"]');
      expect(route().kind).toBe('area-map');
      expect(ui.panelState.areaMapSession?.originAreaId).toBe(main);
      expect(ui.gamePagePreference).toBe('next');
      expect(ui.gamePageRenderer).toBe('legacy');
      click('[data-area-map-action="close"]');
      expect(route()).toEqual({kind:'area',areaId:main});
      expect(ui.panelState.areaMapSession).toBeUndefined();
      page('area');
      click('[data-area-workspace-leave]');
      expect(route()).toEqual({kind:'game'});
      page('chat');
    }finally{clean();}
  });
});