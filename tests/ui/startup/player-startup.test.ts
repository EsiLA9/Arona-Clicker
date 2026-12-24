// @vitest-environment happy-dom
import {it,expect,vi} from 'vitest';
import {PlayerStartup,bindPlayerDriver} from '../../../src/ui/startup/player-startup';
import {createAppRuntimeWithLibrary,loadDefaultDatapack} from '../../../src/app/runtime-bootstrap';
import {UIController} from '../../../src/ui/controller/controller';
import '../../../src/ui/runtime/service-definitions';

function pageHide(persisted:boolean):void{
  const event=new Event('pagehide');
  Object.defineProperty(event,'persisted',{value:persisted});
  window.dispatchEvent(event);
}
it('shares concurrent starts, retires failed resources and allows a retry on a new host',async()=>{
  const owner=new PlayerStartup(),root=document.body.appendChild(document.createElement('main'));
  let game:ReturnType<typeof createAppRuntimeWithLibrary>['game']|undefined,ui:UIController|undefined;
  const boot=vi.fn(async()=>{
    const app=createAppRuntimeWithLibrary();game=app.game;
    try{
      loadDefaultDatapack(game);game.inits.enterInit('base:init:schale_office');
      ui=new UIController(game,root,undefined,app.configuration);
      ui.mount();
      if(boot.mock.calls.length===1)throw new Error('attach failed');
      ui.ownBootstrapCleanup(bindPlayerDriver(window,document,{persist:()=>{},shutdown:()=>game?.dispose(()=>ui?.destroy())},true));
    }catch(error){game.dispose(()=>ui?.destroy());throw error;}
  });
  try{
    const first=owner.start(boot);
    expect(owner.start(boot)).toBe(first);
    await expect(first).rejects.toThrow('attach failed');
    expect(root.childElementCount).toBe(0);
    const second=owner.start(boot);await second;
    expect(owner.start(boot)).toBe(second);
    expect(boot).toHaveBeenCalledTimes(2);expect(root.childElementCount).toBeGreaterThan(0);
    pageHide(true);
    expect(root.childElementCount).toBeGreaterThan(0);
    pageHide(false);
    expect(root.childElementCount).toBe(0);
  }finally{game?.dispose(()=>ui?.destroy());root.remove();}
});

it('only a formal player driver owns autosave and releases its listeners exactly once',()=>{
  vi.useFakeTimers();
  const persist=vi.fn(),shutdown=vi.fn();
  const stop=bindPlayerDriver(window,document,{persist,shutdown},false);
  try{
    vi.advanceTimersByTime(30_000);expect(persist).toHaveBeenCalledTimes(1);
    pageHide(true);expect(shutdown).not.toHaveBeenCalled();
    pageHide(false);expect(shutdown).toHaveBeenCalledTimes(1);
    stop();stop();vi.advanceTimersByTime(60_000);
    pageHide(false);
    expect(shutdown).toHaveBeenCalledTimes(1);expect(persist).toHaveBeenCalledTimes(1);
    const temporary=bindPlayerDriver(window,document,{persist,shutdown},true);
    vi.advanceTimersByTime(60_000);temporary();expect(persist).toHaveBeenCalledTimes(1);
  }finally{stop();vi.useRealTimers();}
});
