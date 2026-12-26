import type { UIContext } from '../runtime/context';
import { renderHeader } from '../components/shared/header';
import type { PanelState } from './panel-state';
import type { WorkspaceRoute } from './workspace-router';
import type { EditorWorkbenchProjection } from './editor-workbench';
import type { EditorWorkspaceTheme } from './editor-workspace-appearance';
import { renderEditorWorkspaceFrame } from './editor-workspace-frame';
import { renderEditorWorkspace } from './editor-workspace';

/** The advanced author workbench is not a player renderer or a fallback. */
export function renderWorkspace(ctx: UIContext, route: WorkspaceRoute, _state: PanelState,
  editorTheme: EditorWorkspaceTheme | undefined, projection: EditorWorkbenchProjection): string {
  if (route.kind !== 'story-editor' && route.kind !== 'world-editor') {
    throw new Error('A non-editor route cannot mount the author workbench.');
  }
  return `
    <main class="console-shell">
      ${renderHeader(ctx, { editorTheme })}
      <div class="workspace-page-content">${renderEditorWorkspace(ctx, projection.chrome,
        renderEditorWorkspaceFrame(ctx, projection.frame))}</div>
      <footer><span>ARONA CLICKER / LOCAL PROTOTYPE</span><span>高级编辑器 · 本地草稿</span></footer>
    </main>`;
}
