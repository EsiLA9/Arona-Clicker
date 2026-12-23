import { isLayerAttachment } from '../../engine/theme-next/scope-document';
import type { BackgroundLayerDef, PresentationDecorationDef, PresentationDecorationStyle, PresentationShape } from '../../engine/types/theme';
import type { ThemeTokens } from '../../engine/core/theme-runtime';
import type { PicQueryPort } from '../../arona-clicker/contracts/presentation/pic-query';
import { isDirectUrl } from '../../data-services/contracts/pic';
import { backgroundInkService, themeVarLookup, type BackgroundInk } from './background-color';
import type { VarLookup } from '../../engine/core/color';
import {
  LAYER_BLEND_PATTERN,
  LAYER_POSITION_PATTERN,
  LAYER_REPEAT_PATTERN,
  LAYER_SIZE_PATTERN,
  LAYER_VALUE_PATTERN,
  SYSTEM_COLOR_LAYER_ID,
  safeCss,
} from '../utilities/layer-css-safety';

export { SYSTEM_COLOR_LAYER_ID };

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

const SAFE_DECORATION_COLOR = /^(?:#[0-9a-f]{3,8}|(?:rgb|rgba|hsl|hsla)\([^;<>]+\)|var\(--[a-z0-9-]+\))$/i;

function escapeHtmlAttribute(value: string): string {
  return value.replace(/[&<>\"]/g, character => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;',
  }[character] ?? character));
}

function resolveValue(layer: BackgroundLayerDef, pics: PicQueryPort): string | undefined {
  if (layer.kind === 'empty') return 'transparent';
  if (layer.kind === 'image') {
    const def = pics.defOf(layer.value);
    const url = pics.urlOf(layer.value) ?? (def && isDirectUrl(def.src) ? def.src : undefined);
    if (url) return 'url(\"' + url.replace(/\"/g, '%22') + '\")';
    return undefined;
  }
  return LAYER_VALUE_PATTERN.test(layer.value.trim()) ? layer.value.trim() : undefined;
}

export function buildBackgroundView(
  layers: readonly BackgroundLayerDef[] | undefined,
  pics: PicQueryPort,
  tokens: ThemeTokens = {},
  systemColorLayerIgnored = false,
  palette: readonly string[] = [],
  /** 该渲染作用域实际写入 DOM 的变量表；缺省时合成色服务不解析 var() 图层。 */
  vars?: VarLookup,
  solidFallback = false,
): BackgroundView {
  const fallback = 'linear-gradient(135deg, ' + (tokens['bg'] ?? 'var(--canvas)') + ' 0%, ' + (tokens['bgAlt'] ?? 'var(--panel-light)') + ' 100%)';
  const resolved = (layers ?? []).flatMap(layer => {
    if (layer.enabled === false) return [];
    const value = resolveValue(layer, pics);
    if (!value) return [];
    return [{
      id: layer.id,
      kind: layer.kind,
      value,
      opacity: Math.max(0, Math.min(1, layer.opacity ?? 1)),
      position: safeCss(layer.position, LAYER_POSITION_PATTERN, 'center'),
      size: safeCss(layer.size, LAYER_SIZE_PATTERN, 'cover'),
      repeat: safeCss(layer.repeat, LAYER_REPEAT_PATTERN, 'no-repeat'),
      blendMode: safeCss(layer.blendMode, LAYER_BLEND_PATTERN, 'normal'),
      attachment: isLayerAttachment(layer.attachment) ? layer.attachment : 'fixed',
      scale: Math.max(0.05, Math.min(8, typeof layer.scale === 'number' && Number.isFinite(layer.scale) ? layer.scale : 1)),
      rotation: typeof layer.rotation === 'number' && Number.isFinite(layer.rotation) ? ((layer.rotation % 360) + 360) % 360 : 0,
    }];
  });
  const viewLayers: BackgroundViewLayer[] = resolved.length > 0 ? resolved : [{
    kind: solidFallback ? 'solid' : 'gradient', value: solidFallback ? tokens.bg ?? 'var(--canvas)' : fallback, opacity: 1, position: 'center', size: 'cover', repeat: 'no-repeat', blendMode: 'normal', attachment: 'fixed', scale: 1, rotation: 0,
  }];
  // 只有拿到「作用域真实变量表」才暴露 lookup：token 反推只对 :root 且无节点覆盖时成立，
  // 拿它去判别的 var() 图层会得出与渲染相反的文字色（选择页顶栏深底深字即此因）。
  const themeVars = vars ? themeVarLookup(tokens, palette, vars) : undefined;
  const inkLayers = viewLayers.map(layer => ({ id: layer.id, value: layer.value, opacity: layer.opacity, blendMode: layer.blendMode, enabled: layer.enabled }));
  return {
    systemColorLayerIgnored,
    layers: viewLayers,
    themeVars,
    // 与 renderBackground 的过滤规则保持一致：被关闭的系统颜色层不参与合成
    get ink(): BackgroundInk | null {
      return backgroundInkService.ink(inkLayers, {
        lookup: themeVars,
        ignoreLayerIds: systemColorLayerIgnored ? [SYSTEM_COLOR_LAYER_ID] : [],
      });
    },
  };
}

export function buildBackgroundDecorationView(decoration: PresentationDecorationDef | undefined): BackgroundDecorationView | undefined {
  if (!decoration) return undefined;
  const view: BackgroundDecorationView = {};
  if (decoration.color && SAFE_DECORATION_COLOR.test(decoration.color.trim())) view.color = decoration.color.trim();
  if (typeof decoration.width === 'number' && Number.isFinite(decoration.width)) view.width = Math.max(0, Math.min(12, decoration.width));
  if (typeof decoration.inset === 'number' && Number.isFinite(decoration.inset)) view.inset = Math.max(0, Math.min(24, decoration.inset));
  if (typeof decoration.opacity === 'number' && Number.isFinite(decoration.opacity)) view.opacity = Math.max(0, Math.min(1, decoration.opacity));
  if (decoration.style === 'dashed' || decoration.style === 'dotted' || decoration.style === 'solid') view.style = decoration.style;
  return view;
}

export function renderBackground(view: BackgroundView, className = 'console-background', hoverView?: BackgroundView, id?: string): string {
  const idAttribute = id ? ' id="' + escapeHtmlAttribute(id) + '"' : '';
  const shape = view.shape ? ' data-presentation-shape=\"' + escapeHtmlAttribute(view.shape) + '\"' : '';
  const single = view.next && view.layers.length === 1 && !hoverView ? view.layers[0] : undefined;
  const flat = single?.kind === 'solid' && single.opacity === 1 && single.blendMode === 'normal' && single.enabled !== false && !single.rotation && (single.scale ?? 1) === 1 ? single.value : '';
  const geometry = flat || view.cornerRadius !== undefined || view.skewXDeg !== undefined
    ? ' data-presentation-geometry=\"custom\" style=\"' + escapeHtmlAttribute([
      flat ? 'background:' + flat : '',
      view.cornerRadius !== undefined ? `--presentation-corner-radius:${view.cornerRadius}px` : '',
      view.skewXDeg !== undefined ? `--presentation-skew-x:${view.skewXDeg}deg` : '',
    ].filter(Boolean).join(';')) + '\"'
    : '';
  const renderLayers = (layers: readonly BackgroundViewLayer[], kind: 'base' | 'hover', zOffset = 0) => layers.filter(layer => layer.enabled !== false && !(view.systemColorLayerIgnored && layer.id === SYSTEM_COLOR_LAYER_ID)).map((layer, index) => {
    const themeBaseAttribute = layer.id === 'theme-cascade-base' ? ' data-theme-cascade-base="true"' : '';
    return '<div class=\"console-background-layer' + (kind === 'hover' ? ' presentation-host-hover-layer' : '') + '\" data-background-layer=\"' + index + '\" data-presentation-layer-kind=\"' + kind + '\"' + themeBaseAttribute + ' style=\"' + escapeHtmlAttribute('z-index:' + (zOffset + index + 1) + ';background:' + layer.value + ';opacity:' + layer.opacity + ';background-position:' + layer.position + ';background-size:' + layer.size + ';background-repeat:' + layer.repeat + ';background-blend-mode:' + layer.blendMode + ';background-attachment:' + layer.attachment + ';transform:scale(' + (layer.scale ?? 1) + ') rotate(' + (layer.rotation ?? 0) + 'deg)') + '\"></div>';
  }).join('');
  const renderDecoration = (decoration: BackgroundDecorationView | undefined, kind: 'base' | 'hover') => decoration && className !== 'console-background'
    ? `<div class=\"presentation-host-decoration${kind === 'hover' ? ' presentation-host-hover-layer' : ''}\" data-presentation-layer-kind=\"${kind}\" style=\"${escapeHtmlAttribute(`--presentation-decoration-color:${decoration.color ?? 'var(--theme-node-line)'};--presentation-decoration-width:${decoration.width ?? 1}px;--presentation-decoration-inset:${decoration.inset ?? 0}px;--presentation-decoration-opacity:${decoration.opacity ?? 1};--presentation-decoration-style:${decoration.style ?? 'solid'}`)}\"></div>`
    : '';
  return '<div' + idAttribute + ' class=\"' + className + '\"' + shape + geometry + ' aria-hidden=\"true\">'
    + (flat ? '' : renderLayers(view.layers, 'base'))
    + renderDecoration(view.decoration, 'base')
    + (hoverView ? renderLayers(hoverView.layers, 'hover', view.layers.length) + renderDecoration(hoverView.decoration, 'hover') : '')
    + '</div>';
}
