import { IndexedDbPackSnapshotStore } from '../../../src/data-services/datapack/pack-storage';
import { PackageLibrary } from '../../../src/data-services/datapack/package-library';
import { AronaClickerRuntime } from '../../../src/arona-clicker/runtime/runtime';
import { changeWorkingDefinitions, createWorkingDefinitionFile, removeWorkingDefinitionFile } from '../../../src/data-services/datapack/working-definitions';
import { readWorkingProject } from '../../../src/data-services/datapack/working-copy';
import { openPackWorkingFiles } from '../../../src/ui/workspace/pack-working-files';
import { ModalManager } from '../../../src/ui/interaction/modal';

import { exerciseCapacity } from './capacity';
import {execute} from './execute';
void execute(()=>exerciseCapacity(IndexedDbPackSnapshotStore, PackageLibrary, AronaClickerRuntime, readWorkingProject, createWorkingDefinitionFile, removeWorkingDefinitionFile, changeWorkingDefinitions, openPackWorkingFiles, ModalManager));
