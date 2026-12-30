import type { ToastService } from '../components/shared/toast';

// Editor resource/provider navigation is synchronous. Keep its finite shared
// surfaces ready with the UI module, regardless of which document is opened
// first. Story's actual business stylesheet remains a lazy private surface.
import '../css/editor-workspace.css';
import '../css/editor-directory.css';
import '../css/navi.css';
import '../css/neo-conditions.css';
import '../css/neo-document-shared.css';

const surfaceStyles = {
  story: () => import('../css/story-editor.css'),
  'world-editor': async () => {},
  runtime: () => import('../css/runtime-editor.css'),
  'field-trip': () => import('../css/field-trip.css'),
  'area-map': () => import('../css/area-map.css'),
  theme: () => import('../css/user-theme-editor.css'),
  collection: () => import('../css/codex.css'),
};
type Surface = keyof typeof surfaceStyles;
export type SurfaceStyleLoader = (surface: Surface) => Promise<void> | undefined;
const ready = new Set<Surface>(['world-editor']);
const pending = new Map<Surface, Promise<void>>();

export const loadSurfaceStyles: SurfaceStyleLoader = surface => {
  if (ready.has(surface)) return;
  const existing = pending.get(surface);
  if (existing) return existing;
  const loading = surfaceStyles[surface]().then(() => { ready.add(surface); }).finally(() => { pending.delete(surface); });
  pending.set(surface, loading);
  return loading;
};

const ownerLoads = new WeakMap<object, object>();

export function withSurfaceStyles(
  host: { loadSurfaceStyles?: SurfaceStyleLoader; toast: Pick<ToastService,'show'> },
  surface: Surface,
  trigger: Element,
  open: () => void,
  owns = () => true,
): void {
  if (trigger.getAttribute('aria-busy') === 'true') return;
  const request = {};
  ownerLoads.set(host, request);
  const current = () => trigger.isConnected && owns() && ownerLoads.get(host) === request;
  const loading = host.loadSurfaceStyles?.(surface);
  if (!loading) {
    if (current()) open();
    return;
  }
  trigger.setAttribute('aria-busy', 'true');
  void loading.then(() => {
    trigger.removeAttribute('aria-busy');
    if (current()) open();
  }, error => {
    trigger.removeAttribute('aria-busy');
    if (current()) host.toast.show('界面样式加载失败，请刷新页面后重试。', 'error');
    console.error(error);
  });
}
