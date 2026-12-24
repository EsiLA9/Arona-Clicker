export type AffectorWorldRef = Readonly<{ kind: 'lobby' } | { kind: 'init'; initId: string }>;
export type AffectorOwnerScope = AffectorWorldRef | Readonly<{ kind: 'account' }>;
export type AffectorSourceKey = Readonly<{
  ownerScope: AffectorOwnerScope;
  family: string;
  owner: readonly string[];
  grantKey: string;
}>;
export type AffectorHostRef = Readonly<{ kind: string; id: string }>;
export type AffectorFlowTarget = Readonly<{ kind: 'root' } | { kind: 'spot' | 'area' | 'init'; id: string }>;
