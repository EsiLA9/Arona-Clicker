import type { UISurfaceToken } from './ui-surface';
import type { ColumnToken } from '../workspace/workspace-columns';

export type UIBehaviorId = 'resource.value' | 'resource.gain' | 'spot.yield' | 'spot.click';

export interface UIBehaviorUpdateRequest {
  type: 'behavior';
  behavior: UIBehaviorId;
  key: string;
  hostId?: string;
  token?: UISurfaceToken;
  reason?: string;
}

export type UIUpdateDestination =
  | { readonly kind: 'host' }
  | { readonly kind: 'column'; readonly instanceId: string; readonly columnToken: ColumnToken | undefined };

export interface UIRegionUpdateRequest {
  destination: UIUpdateDestination;
  type: 'region';
  hostId: string;
  token?: UISurfaceToken;
  reason?: string;
}

export type UIElementTarget = 'spot.card' | 'enhancement.card' | 'area.nav';

export interface UIElementUpdateRequest {
  type: 'element';
  target: UIElementTarget;
  key: string;
  destination: UIUpdateDestination;
  hostId?: string;
  token?: UISurfaceToken;
  reason?: string;
}

export interface UIStructureUpdateRequest {
  type: 'structure';
  scope: 'workspace' | 'app';
  token?: UISurfaceToken;
  reason?: string;
}

export type UIUpdateRequest =
  | UIBehaviorUpdateRequest
  | UIElementUpdateRequest
  | UIRegionUpdateRequest
  | UIStructureUpdateRequest;

export type UIUpdate =
  | (UIBehaviorUpdateRequest & { token: UISurfaceToken; reason: string })
  | (UIElementUpdateRequest & { token: UISurfaceToken; reason: string })
  | (UIRegionUpdateRequest & { token: UISurfaceToken; reason: string })
  | (UIStructureUpdateRequest & { token: UISurfaceToken; reason: string });

export type UIUpdateApplyResult = 'applied' | 'not-found' | 'unsupported';

export type UIUpdateDropReason =
  | 'stale-surface'
  | 'stale-column'
  | 'missing-column-token'
  | 'missing-column-validator';

export type UIUpdateMergeReason = 'duplicate' | 'covered-by-structure' | 'covered-by-region';
