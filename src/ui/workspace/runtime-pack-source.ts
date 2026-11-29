import type { PackCatalogReadModel } from '../../arona-clicker/contracts/runtime/runtime';
import type { UIContext } from '../runtime/context';
import type { WorldEntityRef } from '../runtime-editor/world-browser-provider';

export function runtimePackId(query: Partial<PackCatalogReadModel>, modName: string): string | undefined {
  return query.getRunningPackId ? query.getRunningPackId(modName) : query.getRunningStoryPackId?.(modName);
}

export function runtimeWorldPack(ctx: UIContext, { kind, id }: WorldEntityRef): string | undefined {
  const registry = ctx.game.registry;
  const owner = kind === 'init' ? registry.initOwnerOf?.(id) : kind === 'area' ? registry.areaOwnerOf?.(id) : registry.spotOwnerOf?.(id);
  const query = ctx.game as typeof ctx.game & Partial<PackCatalogReadModel>;
  return owner && runtimePackId(query, owner);
}
