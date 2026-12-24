import type { PanelState } from './panel-state';
import type { WorkspaceRoute } from './workspace-router';
import type { GamePageRegistry, GamePageKey, GamePagePreference, GamePageResolution } from './game-page-contracts';

export function isNextPlayPage(page:GamePageResolution):boolean{
  return page.renderer==='next'&&page.implementation.playPage===true&&(page.route.kind==='game'||page.route.kind==='area'||page.route.kind==='contacts');
}
export function gamePageKey(route: WorkspaceRoute): GamePageKey {
  return route.kind === 'service' ? `service:${route.page}` : route.kind;
}
export function selectGamePage(preference: GamePagePreference, route: WorkspaceRoute,
  registry: GamePageRegistry, state?:PanelState): GamePageResolution {
  const implementation = preference === 'next' ? registry[gamePageKey(route)] : undefined;
  return implementation&&(!implementation.supports||state&&implementation.supports(state,route))
    ? { renderer:'next', preference:'next', route, implementation }
    : { renderer:'legacy', preference, route };
}
