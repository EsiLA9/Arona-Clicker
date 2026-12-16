import type { VariantTrainingPort } from '../character/variant-training';

export type DevelopmentGrantLookup =
  | { readonly kind: 'resource' | 'character' | 'spot'; readonly id: string; readonly label: string }
  | { readonly error: string };

/** Local playground only. A binding addresses one game instance, never a future adopted instance. */
export interface DevelopmentCommands {
  readonly currentAreaContext: () => { readonly activeInit: string };
  readonly hasCharacter: (id: string) => boolean;
  readonly spotLevel: (id: string) => number;
  findGrantTarget(modId: string, typeId: string, itemId: string): DevelopmentGrantLookup;
  grantResource(id: string, amount: number): number;
  raiseSpotLevel(id: string): number;
  grantCharacter(id: string): { duplicate: boolean; shards: number };
  readonly variantTraining: VariantTrainingPort;
}
