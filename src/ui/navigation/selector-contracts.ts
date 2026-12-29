export type SelectorNodeKind = 'init' | 'global-enh' | 'info';

export interface SelectorSelection {
  kind: SelectorNodeKind;
  entityId: string;
  /** 可在不同图、甚至同图重复引用同一实体。 */
  nodeId?: string;
}

/** Selector identity is independent of an active game route. It follows actual
 * graph selection and overview within the one mounted root. */
export interface SelectorMountIdentity {
  readonly kind:'selector';
  readonly source:'lobby'|'game';
  readonly currentKind:SelectorNodeKind;
  readonly selection:SelectorSelection|null;
  readonly previewedInitId:string|null;
}
export interface SelectorMountPlan {
  source:SelectorMountIdentity['source'];
  initialKind:SelectorNodeKind;
  selection:SelectorSelection|null;
  initSelectedId:string|null;
  enhSelectedId:string|null;
}
