/** Current authored JSON shape, not the linker or a registry of runtime objects. */
export type ShapeNode =
  | { readonly kind: 'string' | 'number' | 'boolean' | 'null' | 'reject' }
  | { readonly kind: 'literal'; readonly value: string | number | boolean }
  | { readonly kind: 'array'; readonly element: number }
  | { readonly kind: 'tuple'; readonly elements: readonly number[]; readonly minimum: number; readonly rest?: number }
  | { readonly kind: 'sum'; readonly alternatives: readonly number[]; readonly discriminator?: string }
  | { readonly kind: 'object'; readonly fields: Readonly<Record<string, ShapeField>>;
    readonly stringIndex?: number; readonly numericIndex?: number };

export interface ShapeField {
  readonly node: number;
  readonly required: boolean;
  readonly help?: string;
}

export interface CurrentContentSchema {
  readonly format: 'ac-content-shape-1';
  readonly sources: readonly string[];
  readonly manifest: number;
  readonly currentManifest: number;
  readonly fragment: number;
  readonly roots: Readonly<Record<string, ShapeField>>;
  readonly nodes: readonly ShapeNode[];
}
