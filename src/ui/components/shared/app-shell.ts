import type { UIContext } from '../../runtime/context';
import { renderWorkspace } from '../../workspace/workspace-renderer';
import type { GamePageResolution } from '../../workspace/game-page-contracts';
import { resolveAppRoute } from '../../workspace/app-route';
import type { PanelState } from '../../workspace/panel-state';

export function renderAppShell(ctx: UIContext, state: PanelState,
  editorTheme?: import('../../workspace/editor-workspace-appearance').EditorWorkspaceTheme,
  editorWorkbenchProjection?: import('../../workspace/editor-workbench').EditorWorkbenchProjection,
  page: GamePageResolution = { renderer:'legacy', preference:'legacy', route:resolveAppRoute(state) },
): string {
  if(page.renderer==='next') return page.implementation.render(ctx,state,page.route);
  return renderWorkspace(ctx,page.route,state,editorTheme,editorWorkbenchProjection,page.preference==='next');
}
