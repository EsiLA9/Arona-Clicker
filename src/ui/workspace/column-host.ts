import { workspaceColumns, workspaceScope } from '../components/shared/workspace-frame';
import { WorkspaceColumns, type ColumnToken } from './workspace-columns';
import type { WorkspaceFrameSpec } from './workspace-frame-contracts';
import type { UIContext } from '../runtime/context';
import type { UIUpdateRequest } from '../update/ui-update-types';
import type { UIUpdateExecutor } from '../update/ui-update-executor';
import type { PopoverManager } from '../interaction/popovers';

interface ColumnHostPort {
  popovers: PopoverManager;
  alive(): boolean;
  themedContext(): UIContext;
  storyEditorOpen(): boolean;
  refreshStoryEditor(ctx: UIContext): boolean;
  bindColumn(node: HTMLElement): void;
  editorRegion(id: string): string;
  requestUIUpdate(request: UIUpdateRequest): void;
}

/** The author workbench owns the mounted document columns; player pages mount
 * independently through their registered page owners. */
export class WorkspaceColumnHost {
  readonly columns = new WorkspaceColumns({
    beforeReplace: root => this.port.popovers.dismissBeforeRootMutation(root),
    afterReplace: root => this.port.bindColumn(root),
  });
  readonly columnFrames = new Map<string, WorkspaceFrameSpec>();
  constructor(private readonly port: ColumnHostPort) {}

  collectColumns(ctx: UIContext): void {
    this.columnFrames.clear();
    ctx.workspaceColumns = frame => {
      this.columnFrames.set(workspaceScope(frame), { ...frame, columns: workspaceColumns(frame) });
    };
  }

  registerRegions(executor: UIUpdateExecutor): void {
    executor.region(update => update.destination.kind === 'column', update => {
      if (update.destination.kind !== 'column') return { outcome: 'unsupported' };
      const { instanceId, columnToken } = update.destination;
      const applied = this.refreshColumnInstances([instanceId], columnToken);
      return { outcome: applied ? 'applied' : 'not-found', reason: applied ? undefined : 'column-target-missing' };
    });
  }

  requestColumnRefresh(instanceId: string): void {
    this.port.requestUIUpdate({ type: 'region', hostId: this.port.editorRegion(instanceId),
      destination: { kind: 'column', instanceId, columnToken: this.columns.token(instanceId) },
      reason: 'column-change' });
  }

  refreshColumnInstances(ids: readonly string[], expected?: ColumnToken): boolean {
    if (!this.port.alive() || expected && !this.columns.isCurrent(expected)) return false;
    if (!this.port.storyEditorOpen() || !ids.length || ids.some(id => !id.startsWith('editor-workbench/'))) return false;
    return this.port.refreshStoryEditor(this.port.themedContext());
  }
}
