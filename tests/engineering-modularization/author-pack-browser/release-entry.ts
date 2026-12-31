import { IndexedDbPackSnapshotStore } from '../../../src/data-services/datapack/pack-storage';
import { PackageLibrary } from '../../../src/data-services/datapack/package-library';
import { AronaClickerRuntime } from '../../../src/arona-clicker/runtime/runtime';
import { prepareLibraryImport } from '../../../src/data-services/datapack/pack-editable-archive';

import { exerciseRelease } from './release';
import {execute} from './execute';
void execute(()=>exerciseRelease(IndexedDbPackSnapshotStore, PackageLibrary, AronaClickerRuntime, prepareLibraryImport));
