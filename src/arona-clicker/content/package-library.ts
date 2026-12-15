import { declarationOrder } from '../../data-services/datapack/declarations';
import { parsePackManifest } from '../../data-services/datapack/manifest';
import { PackageLibrary } from '../../data-services/datapack/package-library';
import type { StoredPack } from '../../data-services/datapack/pack-manager';
import type { PackSnapshotStore } from '../../data-services/datapack/pack-storage';
import { defaultDatapack } from './default-datapack';
import bundledBaseManifest from './base-pack/datapack.json';
import { gameplayBMapDatapack } from './gameplay-b/gameplay-b-map-datapack';

export function createProductPackageLibrary(store?: PackSnapshotStore, onPersistenceError?: (error: unknown) => void): PackageLibrary {
  return new PackageLibrary({
    store,
    onPersistenceError,
    bundled: [createBundledBasePack(), createBundledGameplayBMapPack()],
    enabledBundleIds: ['gameplay-b@1.0.0'],
    retiredBundleIds: ['gameplay-b-strategy-park@1.0.0'],
  });
}

function createBundledBasePack(): StoredPack {
  const id = `${bundledBaseManifest.modName}@${bundledBaseManifest.version}`;
  return {
    id,
    manifest: parsePackManifest(bundledBaseManifest),
    datapack: defaultDatapack,
    images: [],
    sourceKind: 'bundle',
    importedAt: 0,
  };
}

function createBundledGameplayBMapPack(): StoredPack {
  return {
    id: 'gameplay-b@1.0.0',
    packRecordId: 'gameplay-b@1.0.0',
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
