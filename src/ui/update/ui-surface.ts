import type { PanelState } from '../workspace/panel-state';
type SurfaceState = Pick<PanelState, 'workspace' | 'workspaceNavigation' | 'service'>;

import { resolveCurrentWorkspaceRoute } from '../workspace/workspace-router';

export interface UISurfaceToken {
  readonly host: symbol;
  readonly key: string;
  readonly generation: number;
}

export function surfaceKeyOf(state: SurfaceState): string {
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
  const route = resolveCurrentWorkspaceRoute(state.workspaceNavigation, { service: state.service, workspace: legacyWorkspace });
  if (route.kind === 'service') return `service:${route.page}`;
  if (route.kind === 'game') return 'game';
  if (route.kind === 'shop') return ['shop', route.sessionId].join(':');
  if (route.kind === 'gacha') return ['gacha',route.sessionId].join(':');
  if (route.kind === 'character') return ['character', route.variantId].join(':');
  if (route.kind === 'area') return ['area', route.areaId].join(':');
  if (route.kind === 'area-map') return ['area-map', route.sessionId].join(':');
  if (route.kind === 'map') return ['map', route.runId].join(':');
  if (route.kind === 'map-entry') return ['map-entry', route.mapId].join(':');
  if (route.kind === 'operation') return ['operation', route.runId].join(':');
  if (route.kind === 'contacts' && workspace?.type === 'contacts') {
    return ['contacts', workspace.selectedVariantId ?? '', workspace.conversationVariantId ?? ''].join(':');
  }
  if (route.kind !== 'story' || workspace?.type !== 'story') return route.kind;
  return [
    'story',
    workspace.selectedEntryId ?? '',
    workspace?.conversationOwner ?? '',
    workspace?.mode ?? 'overview',
    workspace?.navPath.join('/') ?? '',
  ].join(':');
}

export function sameSurfaceToken(left: UISurfaceToken, right: UISurfaceToken): boolean {
  return left.host === right.host && left.key === right.key && left.generation === right.generation;
}

export class UISurfaceRuntime {
  private readonly host = Symbol('ui-surface-host');
  private key: string;
  private generation = 0;
  private issuedGeneration = 0;
  private mounted: UISurfaceToken | null = null;

  constructor(initialState: SurfaceState) {
    this.key = surfaceKeyOf(initialState);
  }

  sync(state: SurfaceState): UISurfaceToken {
    const nextKey = surfaceKeyOf(state);
    if (nextKey !== this.key) {
      this.key = nextKey;
      this.generation = ++this.issuedGeneration;
      this.mounted = null;
    }
    return this.current();
  }

  /** A failed detached projection may keep the exact source DOM and its original
   * listeners. Restore that mount receipt without ever reissuing a candidate token. */
  checkpoint():{key:string;generation:number;mounted:UISurfaceToken|null}{
    return {key:this.key,generation:this.generation,mounted:this.mounted};
  }
  restore(checkpoint:ReturnType<UISurfaceRuntime['checkpoint']>):void{
    this.key=checkpoint.key;this.generation=checkpoint.generation;this.mounted=checkpoint.mounted;
  }

  current(): UISurfaceToken {
    return { host: this.host, key: this.key, generation: this.generation };
  }

  markMounted(): UISurfaceToken {
    if (this.mounted && this.mounted.key === this.key) this.generation = ++this.issuedGeneration;
    this.mounted = this.current();
    return this.current();
  }

  isCurrent(token: UISurfaceToken, requireMounted = true): boolean {
    return sameSurfaceToken(token, this.current())
      && (!requireMounted || (this.mounted !== null && sameSurfaceToken(token, this.mounted)));
  }
}
