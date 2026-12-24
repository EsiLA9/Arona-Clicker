import type { GamePagePreference } from '../workspace/game-page-contracts';

export type SelectorNodeKind = 'init' | 'global-enh';

export interface SelectorSelection {
  kind: SelectorNodeKind;
  entityId: string;
}

/** Selector identity is independent of an active game route. It follows actual
 * graph selection and overview within the one mounted root. */
export interface SelectorMountIdentity {
  readonly kind:'selector';
  readonly renderer:GamePagePreference;
  readonly preference:GamePagePreference;
  readonly source:'lobby'|'game';
  readonly currentKind:SelectorNodeKind;
  readonly selection:SelectorSelection|null;
  readonly previewedInitId:string|null;
}
export interface SelectorMountPlan {
  renderer:GamePagePreference;
  preference:GamePagePreference;
  source:SelectorMountIdentity['source'];
  initialKind:SelectorNodeKind;
  selection:SelectorSelection|null;
  initSelectedId:string|null;
  enhSelectedId:string|null;
}
