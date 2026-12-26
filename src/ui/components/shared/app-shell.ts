import type { UIContext } from '../../runtime/context';
import { renderWorkspace } from '../../workspace/workspace-renderer';
import type { GamePageResolution } from '../../workspace/game-page-contracts';
import type { PanelState } from '../../workspace/panel-state';
import type { EditorWorkspaceTheme } from '../../workspace/editor-workspace-appearance';
import type { EditorWorkbenchProjection } from '../../workspace/editor-workbench';

export function renderAppShell(ctx: UIContext, state: PanelState,
  editorTheme: EditorWorkspaceTheme | undefined,
  editorWorkbenchProjection: EditorWorkbenchProjection | undefined,
  page: GamePageResolution,
): string {
  if (page.renderer === 'next') return page.implementation.render(ctx, state, page.route);
  if (page.renderer !== 'editor') throw new Error('The lobby must mount through its own application.');
  if (!editorWorkbenchProjection) throw new Error('An open Editor Workbench must provide its live composition projection.');
  return renderWorkspace(ctx, page.route, state, editorTheme, editorWorkbenchProjection);
}
