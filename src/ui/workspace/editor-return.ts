import type { ResolvedTheme } from '../../engine/core/theme-runtime';
import type { PanelState } from './panel-state';
import type { WorkspaceLocation, WorkspaceNavigationState } from './workspace-router';

export interface EditorReturn {
  location: WorkspaceLocation;
  navigation?: WorkspaceNavigationState;
  workspace: PanelState['workspace'];
  mapEntrySource: PanelState['mapEntrySource'];
  init: string | null;
  owner:string;
  serviceTheme: ResolvedTheme|undefined;
}

export interface EditorReturnActions {
  readonly state:Pick<PanelState,'workspaceNavigation'|'workspace'|'mapEntrySource'|'service'|'leftTab'|'centerTab'|'rightTab'|'selectedVariantId'|'conversationVariantId'|'areaMapSession'>;
  location():WorkspaceLocation;
  activeInit():string|null;
  owner():string;
  currentTheme():ResolvedTheme|undefined;
  setTheme(theme:ResolvedTheme|undefined):void;
  owned(variant:string):boolean;
  areaAvailable(area:string):boolean;
  activeMap(run:string):boolean;
  mapEntryAvailable(map:string):boolean;
  activeOperation(run:string):boolean;
  popTheme(theme:string):void;
}

export function captureEditorReturn(ctrl: EditorReturnActions): EditorReturn {
  const panel = ctrl.state;
  return { location: ctrl.location(), navigation: panel.workspaceNavigation,
    workspace: panel.workspace, mapEntrySource: panel.mapEntrySource, init: ctrl.activeInit(), owner:ctrl.owner(), serviceTheme: ctrl.currentTheme() };
}

export function discardEditorReturn(ctrl: EditorReturnActions, saved?: EditorReturn): void {
  const workspace = saved?.workspace;
  if (workspace?.type === 'shop') {
    workspace.session.clear();
    if(saved?.owner===ctrl.owner())ctrl.popTheme(workspace.themeId);
  }
}

export function restoreEditorReturn(ctrl: EditorReturnActions, saved?: EditorReturn): void {
  const panel = ctrl.state;
  const route = saved?.location.route;
  const target = route && typeof route !== 'string' ? route : { kind: 'game' as const };
  const sameInit = saved?.init === ctrl.activeInit()&&saved.owner===ctrl.owner();
  const valid = saved?.owner===ctrl.owner()&&(target.kind === 'service' || sameInit && (
    target.kind === 'game' || target.kind === 'contacts' || target.kind === 'story' || target.kind === 'shop'
    || target.kind === 'character' && ctrl.owned(target.variantId)
    || target.kind === 'area' && ctrl.areaAvailable(target.areaId)
    || target.kind === 'map' && ctrl.activeMap(target.runId)
    || target.kind === 'map-entry' && ctrl.mapEntryAvailable(target.mapId)
    || target.kind === 'operation' && ctrl.activeOperation(target.runId)
    || target.kind === 'area-map' && panel.areaMapSession?.sessionId === target.sessionId));
  ctrl.setTheme(saved && target.kind === 'service' ? saved.serviceTheme : undefined);
  if (saved && valid) {
    panel.workspace = saved.workspace;
    panel.workspaceNavigation = saved.navigation ?? { current: target };
    panel.service = target.kind === 'service' ? target.page : 'game';
    panel.leftTab = saved.location.leftTab;
    panel.centerTab = saved.location.centerTab;
    panel.rightTab = saved.location.rightTab;
    panel.selectedVariantId = saved.location.selectedVariantId;
    panel.conversationVariantId = saved.location.conversationVariantId;
    panel.mapEntrySource = saved.mapEntrySource;
  } else {
    discardEditorReturn(ctrl, saved);
    panel.workspace = undefined;
    panel.workspaceNavigation = { current: { kind: 'game' } };
    panel.service = 'game';
  }
}
