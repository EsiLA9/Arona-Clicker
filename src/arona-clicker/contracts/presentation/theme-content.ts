import type { GroupSpec, Issue, ThemeSpec } from '../../../engine/theme-next/types';
import type { SurfaceSpec } from '../../../engine/theme-next/surface-contract';
import type { ComponentPlacementDef, PresentationDef } from '../../../engine/types/theme';

export type ThemeOwner = { id:string; type:string; pack?:string; path?:string; declarationId?:string };
export type FieldMap = { source:string; target:string; rule:'direct'|'derived'|'default'|'rejected'|'shadowed'; raw?:unknown; winner?:string };
export type CompileOptions = {
  scopes?:Record<string,Partial<Record<string,string>>>;
  backgroundLayerOrder?:readonly string[];
  variant?:string;
  paletteUiEnabled?:readonly boolean[];
  groupOwner?:ThemeOwner;
};
export type CompiledTheme = {
  spec:ThemeSpec<SurfaceSpec>; issues:Issue[]; fieldMap:FieldMap[];
  group?:GroupSpec; components:readonly ComponentPlacementDef[];
  /** Authored non-paint metadata, retained without running the historical renderer. */
  presentationMetadata:Pick<PresentationDef,'infoItems'|'motions'|'states'|'panels'>;
};
