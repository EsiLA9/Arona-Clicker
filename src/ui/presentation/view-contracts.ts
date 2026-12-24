import type { BackgroundLayerDef, PresentationDecorationStyle, PresentationShape, PresentationLayerDef,
  PlacementAnchor, PresentationRegion, PresentationTextColorMode, PresentationHostState, MotionDef, StateAppearanceDef } from '../../engine/types/theme';
import type { VarLookup } from '../../engine/core/color';

export interface BackgroundInk {
  /** 合成后的代表色（#rrggbb；半透明时 alpha 另见下方字段）。 */
  color: string;
  /** 代表色的合成 alpha（0~1）：<1 表示其下仍有未知底层。 */
  alpha: number;
  /** 代表色的 WCAG 相对亮度（0~1）。 */
  luminance: number;
  /** true = 底亮，其上应用深色文字。 */
  light: boolean;
  /** 该背景上应使用的文字色。 */
  text: string;
  /** 供 data-theme-text-mode 消费的取值：底暗 → 'light'（白字），底亮 → 'dark'。 */
  textColorMode: 'light' | 'dark';
  /** 参与合成的图层数（0 表示仅由 base 决定）。 */
  layers: number;
}

export interface BackgroundViewLayer {
  id?: string;
  kind: BackgroundLayerDef['kind'];
  value: string;
  opacity: number;
  position: string;
  size: string;
  repeat: string;
  blendMode: string;
  attachment: string;
  scale?: number;
  rotation?: number;
  enabled?: boolean;
}

export interface BackgroundDecorationView {
  color?: string;
  width?: number;
  inset?: number;
  opacity?: number;
  style?: PresentationDecorationStyle;
}

export interface BackgroundView {
  next?: boolean;
  layers: readonly BackgroundViewLayer[];
  systemColorLayerIgnored?: boolean;
  shape?: PresentationShape;
  cornerRadius?: number;
  skewXDeg?: number;
  decoration?: BackgroundDecorationView;
  /**
   * 多图层合成后的代表色与文字色判定；**惰性求值**（首次读取时才计算，
   * 并按图层内容签名在 backgroundInkService 内记忆）。无可解析图层时为 null。
   */
  readonly ink?: BackgroundInk | null;
  /**
   * 该作用域的可信变量表；**仅当调用方传入 vars 时存在**。
   * 宿主背景叠在本背景之上二次合成时复用它，保证同作用域内判定一致。
   */
  readonly themeVars?: VarLookup;
}

export interface PresentationViewLayer {
  id?: string;
  kind: PresentationLayerDef['kind'];
  value: string;
  opacity: number;
  position: string;
  size: string;
  repeat: string;
  blendMode: string;
  attachment: string;
  scale?: number;
  rotation?: number;
  enabled?: boolean;
}

export interface ResolvedAssetView {
  ref: string;
  url: string;
  alt: string;
  fit: 'cover' | 'contain' | 'natural';
}

export interface ComponentView extends ResolvedAssetView {
  id: string;
  parent: string;
  anchor: PlacementAnchor;
  offset: { x: number; y: number; unit: 'percent' | 'px' };
  size?: { width?: number; height?: number; unit: 'percent' | 'px' | 'auto' };
}

export interface PresentationRegionView {
  layers: readonly PresentationViewLayer[];
  components: readonly ComponentView[];
}

export interface PresentationHostView {
  layers: readonly PresentationViewLayer[];
  opacity: number;
  shape?: PresentationShape;
  cornerRadius?: number;
  skewXDeg?: number;
  decoration?: BackgroundDecorationView;
  textColorMode?: PresentationTextColorMode;
  layerOrder?: readonly string[];
  states?: ReadonlyMap<PresentationHostState, PresentationHostStateView>;
}

export interface PresentationHostStateView {
  layers: readonly PresentationViewLayer[];
  decoration?: BackgroundDecorationView;
  layerOrder?: readonly string[];
  textColorMode?: PresentationTextColorMode;
}

export interface PresentationView {
  region(region: PresentationRegion): PresentationRegionView;
  host(id: string): PresentationHostView;
  shapeForHost(id: string): PresentationShape | undefined;
  shapeParametersForHost(id: string): Pick<PresentationHostView, 'shape' | 'cornerRadius' | 'skewXDeg'>;
  hasHost(id: string): boolean;
  panelOpacity(region: PresentationRegion): number;
  asset(ref: string): ResolvedAssetView | undefined;
  motion(name: string): MotionDef | undefined;
  stateAppearance(state: StateAppearanceDef['state']): StateAppearanceDef | undefined;
}
