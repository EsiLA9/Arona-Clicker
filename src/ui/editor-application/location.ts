import type { WorkspaceColumnSpec } from '../workspace/workspace-frame-contracts';
import type { EditorWorkbenchPlacement } from '../workspace/editor-workbench';
import type { EditorLocation } from '../workspace/editor-location-history';
export interface WorkbenchLocation {
  column?: WorkspaceColumnSpec;
  missing?: boolean;
  target?: EditorWorkbenchPlacement;
  key?: string;
  destinationReveal?: EditorLocation['destinationReveal'];
}
