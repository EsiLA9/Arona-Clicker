import type { Issue } from '../../engine/theme-next/types';
import type { Layer, LayerPosition, Paint, Patch } from '../../engine/theme-next/surface-contract';

/** Geometry is a shared value projection, independent of a resolved image URL. */
export interface VisualLayerGeometry {
  readonly opacity:number;
  readonly scale:number;
  readonly rotation:number;
  readonly repeat:NonNullable<Layer['repeat']>;
  readonly attachment:NonNullable<Layer['attachment']>;
  readonly size:string;
  readonly position:LayerPosition;
  readonly blendMode:string;
}

export interface NextVisualLayer extends VisualLayerGeometry {
  key:string;
  paint:Paint;
}
export interface NextVisualStack {
  part:string;
  entity:{kind:'area'|'spot'|'enhancement'|'variant'|'item';id:string};
  source:string;
  hostId:string;
  opacity:number;
  roles?:Patch['roles'];
  cleared:boolean;
  layers:readonly NextVisualLayer[];
  issues:readonly Issue[];
}
/** Minimal shared paint projection; independent pages need no Area or Spot facts. */
export interface NextPageVisualModel {
  sources:readonly NextVisualStack[];
  visualVariantId?:string;
}
