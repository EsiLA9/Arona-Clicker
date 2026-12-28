import type { ColorGroupDef } from '../../../data-services/contracts/color';
import type { ThemeDef, ComponentPlacementDef } from '../../../engine/types/theme';
import type { GroupSpec, Issue, ThemeSpec } from '../../../engine/theme-next/types';
import type { SurfaceSpec } from '../../../engine/theme-next/surface-contract';
import type { CompileOptions, CompiledTheme, FieldMap } from './theme-content';

export interface ThemeDisplayContext {
  viewId:string;mode:'game'|'selector'|'replay'|'editor';
  initId?:string;areaId?:string;characterId?:string;owner?:string|null;focusId?:string;variant?:string;
  contentRevision:string;sessionRevision:number;
  selectorKind?:'init'|'global-enh';includeResumedArea?:boolean;resumedAreaId?:string;
}
export interface RawThemeSource extends CompileOptions {
  theme:ThemeDef;sourceId:string;owner?:string;sourceKind?:string;pack?:string;type?:string;
  revision?:string;group?:ColorGroupDef;
  declarationId?: string;
}
export interface ThemeSelection {
  override?:RawThemeSource;
  /** Explicitly inspect the declared scene regardless of player/transient selection. */
  sceneOnly?:boolean;customThemeAvailable?:boolean;
}
export interface ThemeInput {
  display:ThemeDisplayContext; local?:ThemeSpec<SurfaceSpec>;init?:ThemeSpec<SurfaceSpec>;
  groups:ReadonlyMap<string,GroupSpec>;sourceKind:string;sourceId?:string;
  issues:readonly Issue[];fieldMaps:readonly FieldMap[];
  definition?:ThemeDef;override?:RawThemeSource;components:readonly ComponentPlacementDef[];
  localContent?:CompiledTheme;initContent?:CompiledTheme;
}
