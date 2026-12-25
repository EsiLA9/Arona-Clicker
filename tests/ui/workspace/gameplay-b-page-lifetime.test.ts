// @vitest-environment happy-dom
import {expect,it,vi} from 'vitest';
import {GameInstance} from '../../../src/arona-clicker/runtime/runtime-game-instance';
import {defaultDatapack} from '../../../src/arona-clicker/content/default-datapack';
import {gameplayBMapDatapack,GAMEPLAY_B_MAP_SPOT_ID} from '../../../src/arona-clicker/content/gameplay-b/gameplay-b-map-datapack';
import {RUINS_TRIP_ID} from '../../../src/arona-clicker/content/gameplay-b/ruins-field-trip';
import {UIController} from '../../../src/ui/controller/controller';
import {resolveAppRoute} from '../../../src/ui/workspace/app-route';
import '../../../src/ui/runtime/service-definitions';

it('leaves a mounted formal trip during playback, rejects a retired control, and resumes the same saved hand',()=>{
  const game=new GameInstance();
  game.init([structuredClone(defaultDatapack),structuredClone(gameplayBMapDatapack)],{enterDefaultInit:false});
  expect(game.inits.startNewGame('base:init:schale_office')).toBe(true);
  game.storyService.resetPlayback();
  game.mutations.acquireCharacter('Shiroko','event');
  const root=document.body.appendChild(document.createElement('main')),ui=new UIController(game,root);
  const button=(selector:string)=>{const b=root.querySelector<HTMLButtonElement>(selector);expect(b,selector).not.toBeNull();return b!;};
  try{
    ui.mount();ui.commands.stop();ui.commands.unlockSpot(GAMEPLAY_B_MAP_SPOT_ID);ui.render();ui.requestThemePipeline(true);
    button('[data-next-spot-focus="'+GAMEPLAY_B_MAP_SPOT_ID+'"]').click();
    button('[data-map-entry-open="'+RUINS_TRIP_ID+'"]').click();
    expect(resolveAppRoute(ui.panelState)).toEqual({kind:'map-entry',mapId:RUINS_TRIP_ID});
    button('[data-trip-start]').click();
    const before=game.mapRun.getFieldTrip()!;
    expect(resolveAppRoute(ui.panelState)).toEqual({kind:'map',runId:before.runId});
    vi.spyOn(window,'matchMedia').mockReturnValue({matches:false} as MediaQueryList);
    const stale=button('[data-trip-click]');
    stale.click();
    const settled=game.mapRun.getFieldTrip()!;
    expect(settled.revision).toBe(before.revision+1);
    button('[data-trip-return]').click();
    expect(resolveAppRoute(ui.panelState)).toEqual({kind:'map-entry',mapId:RUINS_TRIP_ID});
    stale.dispatchEvent(new MouseEvent('click',{bubbles:true}));
    expect(game.mapRun.getFieldTrip()).toEqual(settled);
    button('[data-trip-resume]').click();
    expect(resolveAppRoute(ui.panelState)).toEqual({kind:'map',runId:before.runId});
    expect(game.mapRun.getFieldTrip()).toEqual(settled);
    expect(root.querySelectorAll('.trip-ghost,.trip-guide')).toHaveLength(0);
  }finally{vi.restoreAllMocks();ui.destroy();game.dispose();root.remove();}
});
