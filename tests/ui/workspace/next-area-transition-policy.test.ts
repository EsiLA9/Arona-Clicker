// @vitest-environment happy-dom
import {describe,expect,it,vi} from 'vitest';
import {GameInstance} from '../../../src/arona-clicker/runtime/runtime-game-instance';
import {defaultDatapack} from '../../../src/arona-clicker/content/default-datapack';
import {UIController} from '../../../src/ui/controller/controller';
import type {NextGamePageScope} from '../../../src/ui/workspace/next-page-host';
import type {NextPlayScene} from '../../../src/ui/workspace/next-play-scene-contract';
import {nextPlayTransition} from '../../../src/ui/workspace/next-play-scene';
import '../../../src/ui/runtime/service-definitions';

describe('Next AreaHero transition policy',()=>{
  it('uses ripple for real context identity changes, not dialogue progress or repeated selection',()=>{
    const chat:NextPlayScene={owner:'run',areaId:'area',mode:'chat',focusId:'',chatOwner:''};
    const overview:NextPlayScene={...chat,mode:'area'};
    const focus={...overview,focusId:'spot1'};
    expect(nextPlayTransition(undefined,chat)).toBe('none');
    expect(nextPlayTransition(chat,overview)).toBe('ripple');
    expect(nextPlayTransition(overview,focus)).toBe('ripple');
    expect(nextPlayTransition(focus,{...focus,focusId:'spot2'})).toBe('ripple');
    expect(nextPlayTransition(focus,overview)).toBe('ripple');
    expect(nextPlayTransition(focus,{...focus})).toBe('none');
    expect(nextPlayTransition(chat,{...chat,presentationRunId:'story',chatChannel:'replay'})).toBe('none');
    // Actual contact identity changes are not ordinary dialogue advancement.
    const contact:NextPlayScene={...chat,mode:'contacts',selectedVariantId:'student',chatOwner:'student'};
    expect(nextPlayTransition(contact,{...contact,chatChannel:'story'})).toBe('none');
    expect(nextPlayTransition(contact,{...contact,selectedVariantId:'other',chatOwner:'other'})).toBe('ripple');
  });

  it('uses the mounted AreaHero entrance, gallery, ledger, return and explicit Switch without rebuilding the shell',()=>{
    localStorage.clear();
    const game=new GameInstance();game.init([structuredClone(defaultDatapack)]);
    game.inits.startNewGame('base:init:schale_office');game.storyService.resetPlayback();
    const host=document.body.appendChild(document.createElement('main')),ui=new UIController(game,host);
    try{
      ui.mount();ui.commands.stop();ui.render();ui.requestThemePipeline(true);
      const scope=(ui as unknown as {pageHost:{scope:NextGamePageScope}}).pageHost.scope;
      const q=(selector:string)=>{const node=host.querySelector<HTMLElement>(selector);expect(node,selector).not.toBeNull();return node!;};
      const click=(selector:string)=>q(selector).click();
      const shell=q('[data-next-area-page]'),hero=q('.next-area-hero');
      let callback:(()=>void)|undefined,updating=false;
      vi.spyOn(scope.motion!,'updating','get').mockImplementation(()=>updating);
      const wave=vi.spyOn(scope.motion!,'runWave').mockImplementation((_origin,update,valid)=>{
        expect(valid?.()).toBe(true);
        expect(callback).toBeUndefined();
        callback=update;
        return true;
      });
      const local=vi.spyOn(scope.motion!,'playLocal');
      const commit=()=>{expect(callback).toBeDefined();const apply=callback!;callback=undefined;updating=true;try{apply();}finally{updating=false;}};
      scope.origin={x:70,y:120,expiresAt:Date.now()+1000,kind:'scene',mode:'area',focusId:''};
      click('[data-area-workspace-open]');
      expect(wave).toHaveBeenCalledTimes(1);expect(wave.mock.calls[0][0]).toMatchObject({x:70,y:120});
      expect(shell.dataset.nextAreaMode).toBe('chat');
      commit();expect(shell.dataset.nextAreaMode).toBe('area');
      expect(q('.next-area-hero')).toBe(hero);
      const gallery=[...shell.querySelectorAll<HTMLButtonElement>('.next-area-gallery-open:not(:disabled)')];
      expect(gallery.length).toBeGreaterThanOrEqual(2);
      const first=gallery[0].dataset.nextSpotFocus!,second=gallery[1].dataset.nextSpotFocus!;
      gallery[0].click();expect(wave).toHaveBeenCalledTimes(2);
      expect(wave.mock.calls[1][0]).toMatchObject({x:expect.any(Number),y:expect.any(Number)});
      expect(shell.querySelector('.next-area-spot-detail')).toBeNull();
      commit();expect(ui.panelState.nextAreaSpotId).toBe(first);
      expect(q('.next-area-spot-detail')).toBeTruthy();
      click('[data-next-area-right] [data-next-spot-focus="'+first+'"]');expect(wave).toHaveBeenCalledTimes(2);
      click('[data-next-area-right] [data-next-spot-focus="'+second+'"]');expect(wave).toHaveBeenCalledTimes(3);
      commit();expect(ui.panelState.nextAreaSpotId).toBe(second);
      // Fast in-column Switch must never start either a full wave or local motion.
      click('[data-next-area-right-tab="enh"]');expect(ui.panelState.rightTab).toBe('enh');
      click('[data-next-area-right-tab="spot"]');expect(ui.panelState.rightTab).toBe('spot');
      ui.refreshPanels(['left','center','right']);
      expect(wave).toHaveBeenCalledTimes(3);expect(local).not.toHaveBeenCalled();
      click('[data-next-spot-back]');expect(wave).toHaveBeenCalledTimes(4);
      commit();expect(ui.panelState.nextAreaSpotId).toBeUndefined();
      click('[data-next-area-back]');expect(wave).toHaveBeenCalledTimes(5);
      commit();expect(shell.dataset.nextAreaMode).toBe('chat');
      expect(q('[data-next-area-page]')).toBe(shell);expect(q('.next-area-hero')).toBe(hero);
      expect(q('[data-send]')).toBeTruthy();
    }finally{vi.restoreAllMocks();ui.destroy();game.dispose();host.remove();localStorage.clear();}
  });

  it('reuses cross-page motion from AreaHero to campus map, including no-pointer navigation',()=>{
    localStorage.clear();
    const game=new GameInstance();game.init([structuredClone(defaultDatapack)]);
    game.inits.startNewGame('base:init:schale_office');game.storyService.resetPlayback();
    const host=document.body.appendChild(document.createElement('main')),ui=new UIController(game,host);
    try{
      ui.mount();ui.commands.stop();ui.render();ui.requestThemePipeline(true);
      const q=(selector:string)=>{const node=host.querySelector<HTMLElement>(selector);expect(node,selector).not.toBeNull();return node!;};
      q('[data-area-workspace-open]').click();
      let apply:(()=>void)|undefined,updating=false,pending=false;
      const runWave=vi.fn((_origin:unknown,update:()=>void)=>{apply=update;pending=true;return true;});
      const motion={get pending(){return pending;},get updating(){return updating;},runWave,cancel(){pending=false;},dispose(){}};
      const screen=(ui as unknown as {screenTransition:{screenMotion?:typeof motion}}).screenTransition;
      screen.screenMotion=motion;
      const area=q('[data-next-area-page]');
      q('[data-area-map-open]').click();
      expect(runWave).toHaveBeenCalledTimes(1);
      expect(runWave.mock.calls[0][0]).toMatchObject({x:expect.any(Number),y:expect.any(Number)});
      expect(area.isConnected).toBe(true);
      pending=false;updating=true;apply!();updating=false;
      expect(q('[data-next-area-map-page]')).toBeTruthy();
      q('[data-next-game-hud] [data-area-map-action="close"]').click();
      expect(runWave).toHaveBeenCalledTimes(2);pending=false;updating=true;apply!();updating=false;
      expect(q('[data-next-area-page]').dataset.nextAreaMode).toBe('area');
    }finally{vi.restoreAllMocks();ui.destroy();game.dispose();host.remove();localStorage.clear();}
  });
});