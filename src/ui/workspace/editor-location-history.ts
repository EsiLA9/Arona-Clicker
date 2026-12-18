import type { FocusSnapshot } from '../interaction/focus';
import type { WorkspaceScrollPosition } from '../interaction/workspace-scroll';
import type { BrowseInstanceId } from './browse-instance-manager';
import type { EditorExplorerStateSnapshot } from './editor-explorer-service';
import type { EditorExplorerType } from './editor-workbench';
import type { EditorWorkspaceView } from './editor-workspace';

export interface EditorLocation {
  readonly activeId: BrowseInstanceId;
  readonly resourceKey?: string;
  readonly type: EditorExplorerType;
  readonly explorer: EditorExplorerStateSnapshot;
  readonly source: string;
  readonly view: EditorWorkspaceView;
  readonly folded: readonly ('left' | 'right')[];
  readonly scroll?: ReadonlyMap<string, WorkspaceScrollPosition>;
  readonly focus?: FocusSnapshot;
  readonly destinationReveal?: {
    readonly type: EditorExplorerType;
    readonly placementKey: string;
    readonly previous: Pick<EditorExplorerStateSnapshot, 'reveal' | 'selectedPlacementKey'>;
  };
}

/** Session-local navigation state, unrelated to game return or authored undo. */
export class EditorLocationHistory {
  private locations: EditorLocation[] = [];
  current(): EditorLocation | undefined { return this.locations.at(-1); }
  remember(location: EditorLocation): void {
    this.locations.push(location);
    if (this.locations.length > 32) this.locations.shift();
  }
  returned(): void { this.locations.pop(); }
  clear(): void { this.locations = []; }
}
