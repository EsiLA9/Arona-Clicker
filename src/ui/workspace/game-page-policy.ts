import type { PanelState } from './panel-state';
import type { WorkspaceRoute } from './workspace-router';
import type { GamePageRegistry, GamePageKey, GamePageResolution } from './game-page-contracts';

export function isNextPlayPage(page:GamePageResolution):boolean{
  return page.renderer==='next'&&page.implementation.playPage===true&&(page.route.kind==='game'||page.route.kind==='area'||page.route.kind==='contacts');
}
export function gamePageKey(route: WorkspaceRoute): GamePageKey {
  return route.kind === 'service' ? `service:${route.page}` : route.kind;
}
export function selectGamePage(route: WorkspaceRoute, registry: GamePageRegistry, state?:PanelState): GamePageResolution {
  if(route.kind==='story-editor'||route.kind==='world-editor')return {renderer:'editor',route};
  const implementation=registry[gamePageKey(route)];
  if(!implementation||implementation.supports&&(!state||!implementation.supports(state,route)))
    throw new Error('当前页面已失效：'+gamePageKey(route));
  return {renderer:'next',route,implementation};
}
