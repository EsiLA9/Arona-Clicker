import type { RuntimeWorkingCopyPort } from '../../arona-clicker/runtime/runtime-ui-host';
import type { WorkingQueryOpen } from '../../data-services/authoring/working-content-query';
import { changeWorkingDefinitions } from '../../data-services/datapack/working-definitions';
import { type openConditionTreeDialog } from '../story-editor/condition-tree-dialog';
import type { openStoryEditorDialog } from '../story-editor/editor-dialog';
import { type openWorkingListDialog } from '../workspace/working-list-controls';
import { type WorldEntityRef } from './world-browser-provider';
import { worldWorkingFields } from "./world-edit-model";
export type OpenDeviceQuery = (recordId: string) => Promise<WorkingQueryOpen>;
export type OpenWorldAction = (trigger: HTMLElement, options: Parameters<typeof openStoryEditorDialog>[1]) => HTMLElement;
export type OpenWorldList = (trigger: HTMLButtonElement, options: Parameters<typeof openWorkingListDialog>[3]) => void;
export type OpenWorldCondition = (trigger: HTMLButtonElement, options: Parameters<typeof openConditionTreeDialog>[3]) => void;

export interface WorldEditAccess {
  copies: RuntimeWorkingCopyPort;
  signal: AbortSignal;
  workingFields: () => ReturnType<typeof worldWorkingFields>;
  editWorkingDefinitions: typeof changeWorkingDefinitions;
  report: (error: unknown) => void;
}
export type OnWorldCreated = (id: string, recordId: string, kind: WorldEntityRef['kind']) => void;
