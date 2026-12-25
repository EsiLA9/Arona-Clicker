import { resolveCurrentWorkspaceRoute, type WorkspaceNavigationState, type WorkspaceRoute } from './workspace-router';

/** Only navigation and compatibility route identifiers participate in route selection. */
export interface AppRouteInput {
  service?: string;
  workspaceNavigation?: WorkspaceNavigationState;
  workspace?:
    | { type:'shop'; spotId:string; shopId:string }
    | { type:'character'; variantId:string }
    | { type:'contacts' }
    | { type:'story'; conversationOwner:string|null }
    | { type:'operation'; runId:string };
}

/** Resolve once, before any page implementation or Legacy chrome is generated. */
export function resolveAppRoute(state:AppRouteInput): WorkspaceRoute {
  if(state.workspaceNavigation)return state.workspaceNavigation.current;
  const workspace = state.workspace;
  const legacyWorkspace = workspace
    ? workspace.type === 'shop'
      ? { type: 'shop' as const, sessionId: `${workspace.spotId}:${workspace.shopId}` }
      : workspace.type === 'character'
        ? { type: 'character' as const, variantId: workspace.variantId }
        : workspace.type === 'contacts'
          ? { type: 'contacts' as const }
          : workspace.type === 'story'
            ? { type: 'story' as const, sessionId: workspace.conversationOwner ?? undefined }
            : { type: 'operation' as const, runId: workspace.runId }
    : null;
  return resolveCurrentWorkspaceRoute(state.workspaceNavigation, { service: state.service, workspace: legacyWorkspace });
}
