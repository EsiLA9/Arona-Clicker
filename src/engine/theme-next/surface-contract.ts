// Raw authored declarations. No CSS, DOM node or former resolved view crosses this boundary.
import type { LayerColor, PaintColor, Role, Slot, State } from './types';
import type { PaintPolicy, ThemeReach } from '../types/theme';

export interface ThemeDeclarationSource {
  readonly ownerId: string;
  readonly path: string;
  readonly revision: string;
}
/** The raw source, never a snapshot of its resolved/inherited Scheme. */
export interface LocalThemeSource extends ThemeDeclarationSource {
  readonly reach: ThemeReach;
  readonly palette: readonly Slot[];
  readonly roles: Readonly<Partial<Record<Role, PaintColor>>>;
}

export interface SurfaceKey {
  readonly viewId: string;
  readonly hostId: string;
  readonly instanceId: string;
}
export type SurfaceState = State | 'inactive';
export type Linear = { readonly kind: 'linear'; readonly angle: number };
export type Radial = { readonly kind: 'radial'; readonly center: readonly [number, number]; readonly shape?: 'circle' | 'ellipse'; readonly size?: string };
/** Bare numbers remain normalized percentages; px are explicit local offsets. */
export type PositionAxis = number | `${number}px`;
export type LayerPosition = readonly [PositionAxis,PositionAxis];
export type Paint =
  | { readonly kind: 'solid'; readonly color: LayerColor }
  | { readonly kind: 'gradient'; readonly geometry: Linear | Radial; readonly stops: readonly {readonly at: number; readonly color: LayerColor}[] }
  | { readonly kind: 'image'; readonly picId: string; readonly fit: 'cover' | 'contain'; readonly position: LayerPosition }
  | { readonly kind: 'empty' };
export interface Layer {
  /** Unique within the local declaration. A state patch may replace the base layer by the same ID. */
  readonly id?: string;
  readonly paint: Paint;
  readonly opacity?: number;
  readonly enabled?: boolean;
  readonly scale?: number;
  readonly rotation?: number;
  readonly repeat?: 'repeat' | 'repeat-x' | 'repeat-y' | 'no-repeat' | 'space' | 'round';
  readonly attachment?: 'scroll' | 'fixed' | 'local';
  readonly size?: string;
  readonly blendMode?: string;
  readonly position?: LayerPosition;
}
export interface Geometry {
  readonly shape?: 'rounded-rectangle' | 'rounded-parallelogram';
  readonly cornerRadius?: number;
  readonly skewXDeg?: number;
  /** A positioned existing host (e.g. fixed canvas) must not have its positioning changed. */
  readonly positioned?: boolean;
}
export interface Decoration {
  readonly color?: LayerColor;
  readonly width?: number;
  readonly inset?: number;
  readonly opacity?: number;
  readonly style?: 'solid' | 'dashed' | 'dotted';
}
export interface Patch {
  readonly roles?: Readonly<Partial<Record<Role, PaintColor>>>;
  readonly layers?: readonly Layer[];
  readonly order?: readonly string[];
  readonly clearBase?: boolean;
  readonly fixedInk?: PaintColor;
  readonly decoration?: Decoration;
  /** Applied once to the composited stack, never to content or individual layers. */
  readonly opacity?: number;
}
export interface SurfaceSpec {
  readonly hostId: string;
  readonly parentHostId?: string;
  readonly localTheme?: LocalThemeSource;
  readonly paintPolicy?: PaintPolicy;
  readonly paintPolicySource?: ThemeDeclarationSource;
  readonly geometry?: Geometry;
  readonly decoration?: Decoration;
  readonly base: Patch;
  readonly states?: Readonly<Partial<Record<SurfaceState, Patch>>>;
}
