import type { UIContext } from '../runtime/context';
import type { PanelState } from '../components/shared/app-shell';
import type { WorkspaceRoute, WorkspaceServicePage } from './workspace-router';
import { refreshNextRecordsPage, renderNextRecordsPage } from '../components/shared/next-records-page';

/** A player preference is not a mounted page or a color-engine session. */
export type GamePagePreference = 'legacy' | 'next';
export type GamePageKey = Exclude<WorkspaceRoute['kind'], 'service'> | `service:${WorkspaceServicePage}`;
export interface NextGamePage {
  render(ctx: UIContext, state: PanelState, route: WorkspaceRoute): string;
  /** Only pages with a real retained data update opt in; others use the normal mount flow. */
  refresh?(root: HTMLElement, ctx: UIContext, beforeRemove: (node: HTMLElement) => void): void;
}
export type GamePageRegistry = Readonly<Partial<Record<GamePageKey, NextGamePage>>>;
export type GamePageResolution =
  | { renderer: 'legacy'; preference: GamePagePreference; route: WorkspaceRoute }
  | { renderer: 'next'; preference: 'next'; route: WorkspaceRoute; implementation: NextGamePage };

/** Capability and implementation are the same declaration. Instance IDs never register pages. */
export const gamePageRenderers: GamePageRegistry = {
  'service:records': { render: renderNextRecordsPage, refresh: refreshNextRecordsPage },
};
export function gamePageKey(route: WorkspaceRoute): GamePageKey {
  return route.kind === 'service' ? `service:${route.page}` : route.kind;
}
export function selectGamePage(preference: GamePagePreference, route: WorkspaceRoute,
  registry: GamePageRegistry = gamePageRenderers): GamePageResolution {
  const implementation = preference === 'next' ? registry[gamePageKey(route)] : undefined;
  return implementation ? { renderer: 'next', preference: 'next', route, implementation }
    : { renderer: 'legacy', preference, route };
}