import type { PackCatalogReadModel } from '../../arona-clicker/contracts/runtime/runtime';
import type { UIContext } from '../runtime/context';
import type { WorldEntityRef } from '../runtime-editor/world-browser-provider';

export function runtimePackId(query: Partial<PackCatalogReadModel>, modName: string): string | undefined {
  return query.getRunningPackId ? query.getRunningPackId(modName) : query.getRunningStoryPackId?.(modName);
}

export function runtimePackAvailable(query: Partial<PackCatalogReadModel>, recordId: string,
  revision = query.getRunningPackRevision?.()): boolean {
  if (query.isPackInteractionBlocked?.() || query.getRunningPackRevision?.() !== revision) return false;
  const sources = query.getRunningPackSources?.();
  return sources ? sources.some(source => source.packRecordId === recordId)
    : Boolean(query.getPackCatalog?.().entries.some(entry =>
      (entry.packRecordId ?? entry.id) === recordId && runtimePackId(query, entry.modName) === recordId));
}

export function runtimeWorldPack(ctx: UIContext, { kind, id }: WorldEntityRef): string | undefined {
  const query = ctx.game as typeof ctx.game & Partial<PackCatalogReadModel>;
  if (query.isPackInteractionBlocked?.()) return undefined;
  const registry = ctx.game.registry;
  const owner = kind === 'init' ? registry.initOwnerOf?.(id) : kind === 'area' ? registry.areaOwnerOf?.(id) : registry.spotOwnerOf?.(id);
  return owner && runtimePackId(query, owner);
}
