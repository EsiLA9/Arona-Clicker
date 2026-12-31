import { IndexedDbPackSnapshotStore } from '../../../src/data-services/datapack/pack-storage';
import { PackageLibrary } from '../../../src/data-services/datapack/package-library';
import { AronaClickerRuntime } from '../../../src/arona-clicker/runtime/runtime';
import { createWorkingDefinitionFile } from '../../../src/data-services/datapack/working-definitions';
import { readAuthorOrganization } from '../../../src/data-services/datapack/author-organization';
import { openPackWorkingFiles } from '../../../src/ui/workspace/pack-working-files';
import { ModalManager } from '../../../src/ui/interaction/modal';
import { UIController } from '../../../src/ui/controller/controller';
import { prepareLibraryImport } from '../../../src/data-services/datapack/pack-editable-archive';

import { exerciseOrganization } from './organization';
import {execute} from './execute';
void execute(()=>exerciseOrganization(IndexedDbPackSnapshotStore, PackageLibrary, AronaClickerRuntime, openPackWorkingFiles, ModalManager, createWorkingDefinitionFile, prepareLibraryImport, UIController, readAuthorOrganization));
