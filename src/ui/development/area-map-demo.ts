import { GameInstance } from '../../arona-clicker/runtime/runtime-game-instance';
import { UIController } from '../controller/controller';
import { loadSurfaceStyles } from '../utilities/surface-styles';
import { loadAreaMapDemoPack } from './area-map-demo-pack';
import '../css/game.css';

/** Dedicated development session: ordinary saved games are neither read nor written. */
export async function mountAreaMapDemo(root: HTMLElement): Promise<void> {
  const parsed = await loadAreaMapDemoPack();
  const game = new GameInstance();
  let controller:UIController|undefined;
  try {
    game.init([parsed.datapack]);
    const instance=controller=new UIController(game,root,loadSurfaceStyles);
    instance.started=true;
    instance.bindEvents();instance.render();
    game.start();
    const timer=setInterval(()=>instance.refreshLight(),500);
    const dispose=(event:PageTransitionEvent)=>{if(!event.persisted)instance.destroy();};
    instance.ownBootstrapCleanup(()=>{
      clearInterval(timer);window.removeEventListener('pagehide',dispose);
      if(window.__ui===instance)delete window.__ui;
      game.dispose();
    });
    window.addEventListener('pagehide',dispose);
    window.__ui=instance;
    document.title='区域地图演示 · 临时会话';
  } catch(error) {
    try{controller?.destroy();}finally{game.dispose();}
    throw error;
  }
}
