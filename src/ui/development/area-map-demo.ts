import { GameInstance } from '../../arona-clicker/runtime/runtime-game-instance';
import { UIController } from '../controller/controller';
import { loadSurfaceStyles } from '../utilities/surface-styles';
import { loadAreaMapDemoPack } from './area-map-demo-pack';
import '../css/game.css';

/** Dedicated development session: ordinary saved games are neither read nor written. */
export async function mountAreaMapDemo(root: HTMLElement): Promise<void> {
  const parsed = await loadAreaMapDemoPack();
  const game = new GameInstance(); game.init([parsed.datapack]);
  const controller = new UIController(game, root, loadSurfaceStyles);
  controller.started = true;
  controller.bindEvents(); controller.render();
  game.start();
  const timer = setInterval(() => controller.refreshLight(), 500);
  const dispose = () => { clearInterval(timer); controller.destroy(); game.dispose(); };
  window.addEventListener('pagehide', dispose, { once: true });
  Object.assign(window, { __game: game, __ui: controller });
  document.title = '区域地图演示 · 临时会话';
}
