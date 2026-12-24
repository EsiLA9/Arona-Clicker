export type WorkspaceServicePage = 'settings' | 'inventory' | 'datapack' | 'saves' | 'records';

export type WorkspaceRoute =
  | { kind: 'game' }
  | { kind: 'story-editor' }
  | { kind: 'world-editor' }
  | { kind: 'service'; page: WorkspaceServicePage }
  | { kind: 'shop'; sessionId: string }
  | { kind: 'gacha'; sessionId: string }
  | { kind: 'character'; variantId: string }
  | { kind: 'contacts' }
  | { kind: 'story'; sessionId?: string }
  | { kind: 'area'; areaId: string }
  | { kind: 'area-map'; sessionId: string }
  | { kind: 'map-entry'; mapId: string }
  | { kind: 'operation'; runId: string }
  | { kind: 'map'; runId: string };

export type LegacyWorkspaceRoute = 'game' | 'contacts' | 'story' | 'shop' | 'character' | 'service';

export interface LegacyWorkspaceRef {
  type: 'shop' | 'character' | 'contacts' | 'story';
  sessionId?: string;
  variantId?: string;
}

export type WorkspaceRouteRef = LegacyWorkspaceRef | { type: 'operation'; runId: string };

/** 单层返回位置：只保存可恢复的 UI 位置，不携带 Workspace 内部业务状态。 */
export interface WorkspaceLocation {
  route?: WorkspaceRoute | LegacyWorkspaceRoute;
  leftTab: string;
  centerTab: string;
  rightTab: string;
  selectedVariantId: string | null;
  conversationVariantId: string | null;
  nextAreaSpotId?: string;
  nextAreaEnhancementId?: string;
  areaReturn?: WorkspaceLocation;
  contactsReturn?: WorkspaceLocation;
}

/** 当前路由与单层返回位置；不实现通用 history stack。 */
export interface WorkspaceNavigationState {
  current: WorkspaceRoute;
  returnTo?: WorkspaceLocation;
}

export function routeForService(service: string | undefined): WorkspaceRoute {
  switch (service) {
    case 'settings':
    case 'inventory':
    case 'datapack':
    case 'saves':
    case 'records':
      return { kind: 'service', page: service };
    default:
      return { kind: 'game' };
  }
}

export function routeFromLegacyState(input: { service?: string; workspace?: WorkspaceRouteRef | null }): WorkspaceRoute {
  if (input.service && input.service !== 'game') return routeForService(input.service);
  const workspace = input.workspace;
  if (!workspace) return { kind: 'game' };
  if (workspace.type === 'operation') return { kind: 'operation', runId: workspace.runId };
  if (workspace.type === 'shop') return { kind: 'shop', sessionId: workspace.sessionId ?? '' };
  if (workspace.type === 'character') return { kind: 'character', variantId: workspace.variantId ?? '' };
  if (workspace.type === 'contacts') return { kind: 'contacts' };
  return { kind: 'story', sessionId: workspace.sessionId };
}

export function normalizeWorkspaceRoute(route: WorkspaceRoute | LegacyWorkspaceRoute | undefined): WorkspaceRoute {
  if (!route || typeof route === 'string') {
    if (route === 'contacts') return { kind: 'contacts' };
    if (route === 'story') return { kind: 'story' };
    if (route === 'shop') return { kind: 'shop', sessionId: '' };
    if (route === 'character') return { kind: 'character', variantId: '' };
    return routeForService(route);
  }
  return route;
}

export function workspaceRouteKey(route: WorkspaceRoute): string {
  if (route.kind === 'service') return `service:${route.page}`;
  if (route.kind === 'shop') return `shop:${route.sessionId}`;
  if (route.kind === 'gacha') return `gacha:${route.sessionId}`;
  if (route.kind === 'character') return `character:${route.variantId}`;
  if (route.kind === 'story') return `story:${route.sessionId ?? ''}`;
  if (route.kind === 'area') return `area:${route.areaId}`;
  if (route.kind === 'area-map') return `area-map:${route.sessionId}`;
  if (route.kind === 'map-entry') return `map-entry:${route.mapId}`;
  if (route.kind === 'operation') return `operation:${route.runId}`;
  if (route.kind === 'map') return `map:${route.runId}`;
  return route.kind;
}

export function sameWorkspaceRoute(left: WorkspaceRoute, right: WorkspaceRoute): boolean {
  return workspaceRouteKey(left) === workspaceRouteKey(right);
}

export function createWorkspaceNavigation(current: WorkspaceRoute = { kind: 'game' }, returnTo?: WorkspaceLocation): WorkspaceNavigationState {
  return returnTo ? { current, returnTo } : { current };
}

export function enterWorkspaceNavigation(
  navigation: WorkspaceNavigationState,
  current: WorkspaceRoute,
  returnTo: WorkspaceLocation,
): WorkspaceNavigationState {
  return { current, returnTo };
}

export function replaceWorkspaceNavigation(
  navigation: WorkspaceNavigationState,
  current: WorkspaceRoute,
): WorkspaceNavigationState {
  return navigation.returnTo ? { current, returnTo: navigation.returnTo } : { current };
}

export function backWorkspaceNavigation(
  navigation: WorkspaceNavigationState,
  fallback: WorkspaceRoute = { kind: 'game' },
): { current: WorkspaceRoute; returnTo?: WorkspaceLocation } {
  if (!navigation.returnTo) return { current: fallback };
  return { current: normalizeWorkspaceRoute(navigation.returnTo.route), returnTo: undefined };
}

export function isLegacyWorkspaceStateConsistent(input: { service?: string; workspace?: WorkspaceRouteRef | null }): boolean {
  return !input.workspace || !input.service || input.service === 'game';
}

export function resolveCurrentWorkspaceRoute(
  navigation: WorkspaceNavigationState | undefined,
  legacy: { service?: string; workspace?: WorkspaceRouteRef | null },
): WorkspaceRoute {
  const derived = routeFromLegacyState(legacy);
  if ((navigation?.current.kind === 'story-editor' || navigation?.current.kind === 'world-editor' || navigation?.current.kind === 'map' || navigation?.current.kind === 'area' || navigation?.current.kind === 'area-map' || navigation?.current.kind === 'map-entry' || navigation?.current.kind === 'gacha')
    && (!legacy.service || legacy.service === 'game')
    && !legacy.workspace) return navigation.current;
  return navigation && sameWorkspaceRoute(navigation.current, derived) ? navigation.current : derived;
}

/** Temporary service views are a bounded, deduplicated trail over ordinary
 * single-return workspaces. A plan is committed only by a mounted page. */
type NextServiceDestination={kind:'workspace';route:WorkspaceRoute}|{kind:'selector'};
export class NextServiceTrail<T extends {navigation:WorkspaceNavigationState;selector?:unknown}> {
  private owner?:string;
  private sources:readonly T[]=[];
  private pending?:{sources:readonly T[];target:NextServiceDestination};
  private destination(source:T):NextServiceDestination{return source.selector?{kind:'selector'}:{kind:'workspace',route:source.navigation.current};}
  useOwner(owner:string):void{
    if(this.owner===owner)return;
    this.clear();this.owner=owner;
  }
  get active():boolean{return this.sources.length>0;}
  get transitioning():boolean{return this.pending!==undefined;}
  get returnService():WorkspaceServicePage|undefined{
    const route=this.sources.at(-1)?.navigation.current;
    return route?.kind==='service'?route.page:undefined;
  }
  stageOpen(page:WorkspaceServicePage,source:T):T|undefined{
    const index=this.sources.findIndex(({navigation:{current}})=>current.kind==='service'&&current.page===page);
    if(index>=0){const saved=this.sources[index];this.pending={sources:this.sources.slice(0,index),target:this.destination(saved)};return saved;}
    this.pending={sources:[...this.sources,source],target:{kind:'workspace',route:{kind:'service',page}}};return undefined;
  }
  stageBack():T|undefined{
    if(!this.sources.length)return;
    const saved=this.sources.at(-1)!;this.pending={sources:this.sources.slice(0,-1),target:this.destination(saved)};return saved;
  }
  commit(owner:string,mounted:NextServiceDestination):void{
    this.useOwner(owner);
    const pending=this.pending;this.pending=undefined;
    if(!pending||pending.target.kind!==mounted.kind)return;
    if(pending.target.kind==='workspace'&&mounted.kind==='workspace'&&!sameWorkspaceRoute(pending.target.route,mounted.route))return;
    this.sources=pending.sources;
  }
  abort():void{this.pending=undefined;}
  clear():void{this.sources=[];this.pending=undefined;}
}
