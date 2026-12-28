import {builtinAssetForSource} from './builtin-pictures';
import { declarationOrder } from '../../data-services/datapack/declarations';
import { parsePackManifest } from '../../data-services/datapack/manifest';
import { PackageLibrary } from '../../data-services/datapack/package-library';
import type { StoredPack } from '../../data-services/datapack/pack-manager';
import type { PackSnapshotStore } from '../../data-services/datapack/pack-storage';
import type { Datapack } from '../../data-services/contracts/datapack';
import { defaultDatapack } from './default-datapack';
import bundledBaseManifest from './base-pack/datapack.json';
import { gameplayBMapDatapack } from './gameplay-b/gameplay-b-map-datapack';

export function createProductPackageLibrary(store?: PackSnapshotStore, onPersistenceError?: (error: unknown) => void, localBase?: Datapack): PackageLibrary {
  const gameplay=createBundledGameplayBMapPack();
  return new PackageLibrary({
    store,
    onPersistenceError,
    bundled: [createBundledBasePack(localBase), gameplay],
    enabledBundleIds: [gameplay.id],
    retiredBundleIds: ['gameplay-b-strategy-park@1.0.0'],
  });
}

function createBundledBasePack(localBase?: Datapack): StoredPack {
  // Same detached JSON and declaration order used by the Base export script.
  const datapack:Datapack = localBase ? JSON.parse(JSON.stringify({...localBase,modName:'base'})) : defaultDatapack;
  // Compiled source can travel alone. A library record (and its author files)
  // stores each embedded vector as a normal physical asset, just like an import.
  const images=new Map<string,string>();
  const pics=datapack.pics?.map(pic=>{
    const asset=builtinAssetForSource(pic.src);
    if(!asset)return pic;
    images.set(asset.packagePath,asset.sourceUrl);
    return {...pic,src:'zip:'+asset.packagePath};
  });
  const manifest = parsePackManifest(localBase
    ? {...bundledBaseManifest,name:datapack.name,version:datapack.version,order:declarationOrder(datapack)}
    : bundledBaseManifest);
  const id = `${manifest.modName}@${manifest.version}`;
  return {
    id,
    manifest,
    datapack: pics?{...datapack,pics}:datapack,
    images: [...images].map(([path,url])=>({path,url})),
    sourceKind: 'bundle',
    importedAt: 0,
  };
}

function createBundledGameplayBMapPack(): StoredPack {
  const id=`${gameplayBMapDatapack.modName}@${gameplayBMapDatapack.version}`;
  return {
    id,
    packRecordId: id,
    manifest: {
      formatVersion: 2, definitions: ['content.json'], order: declarationOrder(gameplayBMapDatapack),
      modName: gameplayBMapDatapack.modName!,
      name: gameplayBMapDatapack.name,
      version: gameplayBMapDatapack.version,
      author: 'AronaClicker',
      dependencies: ['base'],
    },
    datapack: gameplayBMapDatapack,
    images: [],
    sourceKind: 'bundle',
    importedAt: 0,
  };
}
