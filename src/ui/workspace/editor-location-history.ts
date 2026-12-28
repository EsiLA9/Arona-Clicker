import type { FocusSnapshot } from '../interaction/focus';
import type { WorkspaceScrollPosition } from '../interaction/workspace-scroll';
import type { BrowseInstanceId } from './browse-instance-manager';
import type { EditorExplorerService, EditorExplorerStateSnapshot } from './editor-explorer-service';
import type { EditorExplorerType } from './editor-workbench';
import type { EditorWorkspaceView } from './editor-workspace';

export interface EditorLocation {
  readonly activeId: BrowseInstanceId;
  readonly resourceKey?: string;
  readonly logicalKey?:string;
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
  /** Only a true change of instance, placement, or enclosing view establishes history. */
  rememberMove(origin:EditorLocation|undefined,target:{
    key?:string;activeId?:BrowseInstanceId;type:EditorExplorerType;view?:string;leftFolded?:boolean;
    destinationReveal?:EditorLocation['destinationReveal'];
  }):boolean {
    if(!origin||!target.key)return false;
    const moved=origin.activeId!==target.activeId||origin.type!==target.type
      ||origin.explorer.reveal?.placementKey!==target.key
      ||target.view!==undefined&&(target.view!==origin.view||target.leftFolded!==origin.folded.includes('left'));
    if(!moved)return false;
    this.remember({...origin,destinationReveal:target.destinationReveal});
    return true;
  }
  returned(): void { this.locations.pop(); }
  clear(): void { this.locations = []; }
}

/** Restore as part of the prepared workbench transaction. Later tree choices
 * supersede only the temporary destination marker; the original full snapshot
 * still restores its own explorer type. */
export function restoreEditorLocationExplorer(snapshot:EditorLocation,
  explorer:Pick<EditorExplorerService,'snapshot'|'reveal'|'clearReveal'|'selectPlacement'|'restore'>,
  rollback:(undo:()=>void)=>void):void {
  const destination=snapshot.destinationReveal;
  if(destination&&destination.type!==snapshot.type){
    const current=explorer.snapshot(destination.type);
    if(current.reveal?.placementKey===destination.placementKey){
      const old=destination.previous.reveal;
      if(old)explorer.reveal(destination.type,old.resourceKey,old.placementKey,old.sourceKey);
      else explorer.clearReveal(destination.type);
      if(current.selectedPlacementKey===destination.placementKey)explorer.selectPlacement(destination.type,destination.previous.selectedPlacementKey);
      rollback(()=>explorer.restore(destination.type,current));
    }
  }
  const previous=explorer.snapshot(snapshot.type);
  explorer.restore(snapshot.type,snapshot.explorer);
  rollback(()=>explorer.restore(snapshot.type,previous));
}
