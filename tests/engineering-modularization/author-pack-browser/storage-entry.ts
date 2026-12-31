import { IndexedDbPackSnapshotStore } from '../../../src/data-services/datapack/pack-storage';
import { PackageLibrary } from '../../../src/data-services/datapack/package-library';

import { exerciseStorage } from './storage';
import {execute} from './execute';
void execute(()=>exerciseStorage(IndexedDbPackSnapshotStore, PackageLibrary));
