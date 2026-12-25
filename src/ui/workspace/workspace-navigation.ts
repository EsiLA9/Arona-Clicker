import type { PanelState } from './panel-state';
import { backWorkspaceNavigation, createWorkspaceNavigation, enterWorkspaceNavigation, normalizeWorkspaceRoute, replaceWorkspaceNavigation, routeFromLegacyState, sameWorkspaceRoute, type WorkspaceLocation, type WorkspaceNavigationState, type WorkspaceRoute, type WorkspaceRouteRef } from './workspace-router';

/** Route and return are pure UI state operations. The application owns external
 * release/activation/render effects, with no product read/write port here. */
export type NavigationState = Pick<PanelState,'service'|'workspace'|'workspaceNavigation'|'nextAreaSpotId'|'nextAreaEnhancementId'|'leftTab'|'centerTab'|'rightTab'|'selectedVariantId'|'conversationVariantId'|'areaMapSession'|'nextGacha'|'mapEntrySource'|'storyNavPath'|'storyGate'>;
/** UI-only data required to restore a previously accepted view. Domain receipts
 * and formal state are never rolled back as part of a page change. */
export type NavigationProjection = NavigationState & Pick<PanelState,'storyReplay'|'nextSettingsSection'|'nextAreaEnhancementFeedback'>;
export function captureNavigationProjection(state:PanelState):NavigationProjection {
  const {service,workspace,workspaceNavigation,nextAreaSpotId,nextAreaEnhancementId,leftTab,centerTab,rightTab,selectedVariantId,conversationVariantId,areaMapSession,nextGacha,mapEntrySource,storyNavPath,storyGate,storyReplay,nextSettingsSection,nextAreaEnhancementFeedback}=state;
  return {service,workspace,workspaceNavigation,nextAreaSpotId,nextAreaEnhancementId,leftTab,centerTab,rightTab,selectedVariantId,conversationVariantId,areaMapSession,nextGacha,mapEntrySource,storyNavPath,storyGate,storyReplay,nextSettingsSection,nextAreaEnhancementFeedback};
}

export interface NextReturnSource {
  owner:string;
  // Navigation owns the route/returnTo; position carries no competing route.
  navigation:NonNullable<PanelState['workspaceNavigation']>;
  position:Omit<WorkspaceLocation,'route'|'areaReturn'|'contactsReturn'>;
  workspace:PanelState['workspace'];
  areaMap:PanelState['areaMapSession'];
  gacha:PanelState['nextGacha'];
  selector?:{kind:import('../navigation/selector-contracts').SelectorNodeKind;preview:string|null};
}
function workspaceRouteRef(state:NavigationState): WorkspaceRouteRef | null {
    const workspace = state.workspace;
    if (!workspace) return null;
    if (workspace.type === 'shop') return { type: 'shop', sessionId: `${workspace.spotId}:${workspace.shopId}` };
    if (workspace.type === 'character') return { type: 'character', variantId: workspace.variantId };
    if (workspace.type === 'contacts') return { type: 'contacts' };
    if (workspace.type === 'story') return { type: 'story', sessionId: workspace.conversationOwner ?? undefined };
    return { type: 'operation', runId: workspace.runId };
  }

export function currentWorkspaceRoute(state:NavigationState): WorkspaceRoute {
    const savedRoute = state.workspaceNavigation?.current;
    if (savedRoute?.kind === 'story-editor' || savedRoute?.kind === 'world-editor' || savedRoute?.kind === 'map' || savedRoute?.kind === 'area' || savedRoute?.kind === 'area-map' || savedRoute?.kind === 'map-entry' || savedRoute?.kind === 'gacha') return savedRoute;
    return routeFromLegacyState({ service: state.service, workspace: workspaceRouteRef(state) });
  }

export function captureWorkspaceLocation(state:NavigationState): WorkspaceLocation {
    return {
      route: currentWorkspaceRoute(state),
      nextAreaSpotId:state.nextAreaSpotId,
      nextAreaEnhancementId:state.nextAreaEnhancementId,
      areaReturn:currentWorkspaceRoute(state).kind==='area'?state.workspaceNavigation?.returnTo:undefined,
      contactsReturn:state.workspace?.type==='contacts'?state.workspace.returnContext:undefined,
      leftTab: state.leftTab,
      centerTab: state.centerTab,
      rightTab: state.rightTab,
      selectedVariantId: state.selectedVariantId,
      conversationVariantId: state.conversationVariantId,
    };
  }


export function enterNavigation(state:NavigationState,route:WorkspaceRoute):void {
  const previous=state.workspaceNavigation??createWorkspaceNavigation(currentWorkspaceRoute(state));
  state.workspaceNavigation=enterWorkspaceNavigation(previous,route,captureWorkspaceLocation(state));
}
export function replaceNavigation(state:NavigationState,route:WorkspaceRoute):void {
  const previous=state.workspaceNavigation??createWorkspaceNavigation(currentWorkspaceRoute(state));
  state.workspaceNavigation=replaceWorkspaceNavigation(previous,route);
}
export function captureNextReturnSource(state:NavigationState,owner:string,selector?:NextReturnSource['selector']):NextReturnSource {
  const {route,areaReturn,contactsReturn,...position}=captureWorkspaceLocation(state);
  const current=normalizeWorkspaceRoute(route),navigation=state.workspaceNavigation;
  return {owner,navigation:navigation&&sameWorkspaceRoute(current,navigation.current)?navigation:createWorkspaceNavigation(current,navigation?.returnTo),position,
    workspace:state.workspace,areaMap:state.areaMapSession,gacha:state.nextGacha,selector};
}
function restorePosition(state:NavigationState,location:NextReturnSource['position'],preserveRight=false):void {
  state.leftTab=location.leftTab;state.centerTab=location.centerTab;
  if(!preserveRight)state.rightTab=location.rightTab;
  state.selectedVariantId=location.selectedVariantId;state.conversationVariantId=location.conversationVariantId;
}
export function restoreNextReturnSource(state:NavigationState,source:NextReturnSource,areaId:string|null|undefined):{valid:WorkspaceRoute;isInvalid:boolean} {
  const route=source.navigation.current,location=source.position;
  const isInvalid=route.kind==='area'&&route.areaId!==areaId
    || route.kind==='area-map'&&(!source.areaMap||source.areaMap.sessionId!==route.sessionId||source.areaMap.originAreaId!==areaId)
    || route.kind==='gacha'&&source.gacha?.id!==route.sessionId;
  const valid:WorkspaceRoute=isInvalid?{kind:'game'}:route;
  state.workspace=isInvalid?undefined:source.workspace;
  state.areaMapSession=valid.kind==='area-map'?source.areaMap:undefined;
  state.nextGacha=valid.kind==='gacha'?source.gacha:undefined;
  state.workspaceNavigation=isInvalid?createWorkspaceNavigation(valid):source.navigation;
  restorePosition(state,location);
  state.nextAreaSpotId=valid.kind==='area'?location.nextAreaSpotId:undefined;
  state.nextAreaEnhancementId=location.nextAreaEnhancementId;
  return {valid,isInvalid};
}
export function returnFromRoute(state:NavigationState,navigation:WorkspaceNavigationState):WorkspaceRoute {
  const targetNavigation=backWorkspaceNavigation(navigation);
  state.workspace=undefined;
  state.workspaceNavigation=targetNavigation;
  if(navigation.returnTo)restorePosition(state,navigation.returnTo);
  return targetNavigation.current;
}
export function returnFromMapEntry(state:NavigationState):WorkspaceRoute|undefined {
  const navigation=state.workspaceNavigation??createWorkspaceNavigation(currentWorkspaceRoute(state));
  if(navigation.current.kind!=='map-entry')return;
  const target=returnFromRoute(state,navigation);
  state.mapEntrySource=undefined;
  return target;
}
export function returnFromAreaWorkspace(state:NavigationState,changedAreaId:string|undefined,isNextMounted:boolean):boolean {
  const navigation=state.workspaceNavigation??createWorkspaceNavigation(currentWorkspaceRoute(state));
  if(navigation.current.kind!=='area'||changedAreaId&&changedAreaId===navigation.current.areaId)return false;
  state.nextAreaSpotId=undefined;
  const location=navigation.returnTo,target=normalizeWorkspaceRoute(location?.route??{kind:'game'});
  state.workspace=undefined;
  state.service=target.kind==='service'?target.page:'game';
  state.workspaceNavigation=createWorkspaceNavigation(target);
  if(location)restorePosition(state,location,isNextMounted&&['spot','enh'].includes(state.rightTab));
  return true;
}

export function restoreClosedWorkspace(state:NavigationState,workspace:NonNullable<PanelState['workspace']>,areaId:string|null|undefined):WorkspaceRoute {
    const navigation = state.workspaceNavigation ?? createWorkspaceNavigation(currentWorkspaceRoute(state));
    const returnContext = navigation.returnTo ?? workspace.returnContext;
    const targetNavigation = navigation.returnTo
      ? backWorkspaceNavigation(navigation)
      : { current: normalizeWorkspaceRoute(returnContext.route) };
    const savedRoute = targetNavigation.current;
    const targetRoute:WorkspaceRoute = savedRoute.kind==='area'&&savedRoute.areaId!==areaId?{kind:'game'}:savedRoute;
    if (targetRoute.kind === 'contacts') {
      state.workspace = {
        type: 'contacts',
        selectedVariantId: returnContext.selectedVariantId,
        conversationVariantId: returnContext.conversationVariantId,
        returnContext: returnContext.contactsReturn??{
          route:{kind:'game'},leftTab:'area',centerTab:'chat',rightTab:'spot',
          selectedVariantId:null,conversationVariantId:null
        },
      };
      state.service = 'game';
      state.leftTab = 'area';
      state.centerTab = 'chat';
      state.rightTab = 'character';
      state.selectedVariantId = returnContext.selectedVariantId;
      state.conversationVariantId = returnContext.conversationVariantId;
      state.workspaceNavigation = createWorkspaceNavigation(targetRoute,state.workspace.returnContext);
    } else if (targetRoute.kind === 'story') {
      state.workspace = {
        type: 'story',
        navPath: [],
        subroute: 'overview',
        selectedEntryId: null,
        conversationOwner: targetRoute.sessionId ?? null,
        mode: 'overview',
        returnContext: {
          route: { kind: 'game' },
          leftTab: returnContext.leftTab,
          centerTab: returnContext.centerTab,
          rightTab: returnContext.rightTab,
          selectedVariantId: returnContext.selectedVariantId,
          conversationVariantId: returnContext.conversationVariantId,
        },
      };
      state.service = 'game';
      state.leftTab = 'area';
      state.centerTab = 'chat';
      state.rightTab = 'spot';
      state.storyNavPath = [];
      state.selectedVariantId = returnContext.selectedVariantId;
      state.conversationVariantId = targetRoute.sessionId ?? null;
      state.workspaceNavigation = createWorkspaceNavigation(targetRoute);
    } else {
      state.workspace = undefined;
      state.leftTab = returnContext.leftTab;
      state.centerTab = returnContext.centerTab;
      state.rightTab = returnContext.rightTab;
      state.selectedVariantId = returnContext.selectedVariantId;
      state.conversationVariantId = returnContext.conversationVariantId;
      state.service = targetRoute.kind === 'service' ? targetRoute.page : 'game';
      state.workspaceNavigation = createWorkspaceNavigation(targetRoute,targetRoute.kind==='area'?returnContext.areaReturn:undefined);
      state.nextAreaSpotId=targetRoute.kind==='area'?returnContext.nextAreaSpotId:undefined;
      state.nextAreaEnhancementId=returnContext.nextAreaEnhancementId;
    }
    state.storyGate = null;
    return targetRoute;
}
