import type { PackCatalogReadModel } from '../../arona-clicker/contracts/runtime/runtime';
import type { UIContext } from '../runtime/context';
import type { WorldEntityRef } from '../runtime-editor/world-browser-provider';
import type { BrowseInstanceSeed, BrowsePackHint } from './browse-instance-manager';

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

/** Browse identity follows the logical entity; the exact record still owns every read/write. */
export function browsePackHint(query: Partial<PackCatalogReadModel>, recordId: string | undefined): BrowsePackHint | undefined {
  if (!recordId) return;
  const running = query.getRunningPackSources?.().find(pack=>pack.packRecordId===recordId);
  const known = query.getPackCatalog?.().entries.find(pack=>(pack.packRecordId??pack.id)===recordId);
  const source = running ?? known;
  return source && {recordId,modName:source.modName,version:source.version,digest:known?.contentDigest};
}

/** Older descriptors may not carry all hints; the retained catalog record fills them in. */
export function rememberedBrowsePack(query:Partial<PackCatalogReadModel>,recordId:string|undefined,mod?:string,version?:string,digest?:string):BrowsePackHint|undefined{
  if(!recordId)return;
  const known=browsePackHint(query,recordId);
  if(mod&&known&&mod!==known.modName)return;
  const owner=mod||known?.modName;
  return owner?{modName:owner,recordId,version:version||known?.version,digest:digest||known?.digest}:undefined;
}

export function browseContentKey(mod: string, type: string, id: string): string {
  return JSON.stringify([mod,type,id]);
}

export function withBrowsePackHint<T>(seed: BrowseInstanceSeed<T>, hint: BrowsePackHint | undefined, type: string, id: string): BrowseInstanceSeed<T> {
  return hint ? {...seed,packHint:hint,reuseKey:browseContentKey(hint.modName,type,id)} : seed;
}

/** Only the uniquely adopted record of the same mod can replace a previous source. */
export function currentBrowsePack(query: Partial<PackCatalogReadModel>, previousRecord: string | undefined, rememberedMod?: string): BrowsePackHint | undefined {
  if (query.isPackInteractionBlocked?.()) return;
  const previous=browsePackHint(query,previousRecord);
  const mod=rememberedMod || previous?.modName;
  if (!mod || previous && previous.modName!==mod) return;
  const sources=query.getRunningPackSources?.();
  if(sources){
    const matches=sources.filter(source=>source.modName===mod);
    if(matches.length!==1)return;
    return browsePackHint(query,matches[0].packRecordId);
  }
  const id=runtimePackId(query,mod);
  return id ? browsePackHint(query,id) : undefined;
}

export function browseSourceChanged(a?: BrowsePackHint,b?: BrowsePackHint): boolean {
  return Boolean(a&&b&&a.modName===b.modName&&(a.recordId!==b.recordId||a.version!==undefined&&b.version!==undefined&&a.version!==b.version||a.digest!==undefined&&b.digest!==undefined&&a.digest!==b.digest));
}

export function noteBrowseSource<T>(seed: BrowseInstanceSeed<T>, previous: BrowsePackHint | undefined): BrowseInstanceSeed<T> {
  if(!browseSourceChanged(previous,seed.packHint))return seed;
  const before=previous!.version??previous!.recordId,after=seed.packHint!.version??seed.packHint!.recordId;
  const message=previous!.recordId===seed.packHint!.recordId&&before===after?'当前数据包内容已更新，已打开当前声明。':
    '数据包来源已变化：'+(before===after?'同版本不同来源 ('+after+')':before+' → '+after)+'，已打开当前声明。';
  return {...seed,sourceNotice:message,presentation:{...seed.presentation,status:message}};
}
