import { IndexedDbPackSnapshotStore } from '../../../src/data-services/datapack/pack-storage';
import { PackageLibrary } from '../../../src/data-services/datapack/package-library';
import { AronaClickerRuntime } from '../../../src/arona-clicker/runtime/runtime';
import { exerciseHistoricalImport } from './historical-import';
import {execute} from './execute';
void execute(()=>exerciseHistoricalImport(IndexedDbPackSnapshotStore,PackageLibrary,AronaClickerRuntime));
