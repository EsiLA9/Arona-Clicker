export interface ReferenceSubject {
  readonly definitionKind: string;
  readonly fullId: string | null;
  readonly declarationKey?: string;
}

export interface ReferenceEntry {
  readonly ref: ReferenceSubject;
  readonly value: unknown;
  readonly derived?: boolean;
}

export interface ReferenceLocation {
  readonly ref: ReferenceSubject;
  readonly path: string;
}

export interface ReferenceRequest {
  readonly path: string;
  readonly value: string;
  readonly relation: string;
  readonly confidence: 'declared' | 'inferred';
  readonly scope: 'global' | 'local' | 'candidate';
  readonly targetKinds?: readonly string[];
  readonly locations?: readonly ReferenceLocation[];
  readonly context?: ReferenceSubject;
}
