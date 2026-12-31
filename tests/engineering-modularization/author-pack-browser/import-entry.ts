import { IndexedDbPackSnapshotStore } from '../../../src/data-services/datapack/pack-storage';
import { PackageLibrary } from '../../../src/data-services/datapack/package-library';
import { preparePackImport } from '../../../src/data-services/datapack/pack-authoring-source';
import { AronaClickerRuntime } from '../../../src/arona-clicker/runtime/runtime';
import { ImportExportService } from '../../../src/ui/utilities/import-export';
import { createRuntimeUiHost } from '../../../src/arona-clicker/runtime/runtime-ui-host';
import { createRuntimeUiReadModel } from '../../../src/arona-clicker/runtime/runtime-ui-read-model';
import { createGameCommands } from '../../../src/arona-clicker/runtime/runtime-commands';
import { changeWorkingDefinitions, workingDefinitionFiles } from '../../../src/data-services/datapack/working-definitions';
import { workingFileText } from '../../../src/data-services/datapack/working-copy';
import { openPackWorkingFiles } from '../../../src/ui/workspace/pack-working-files';
import { ModalManager } from '../../../src/ui/interaction/modal';
import { prepareLibraryImport } from '../../../src/data-services/datapack/pack-editable-archive';
import JSZip from 'jszip';

import { exerciseImport } from './import';
import {execute} from './execute';
void execute(()=>exerciseImport(IndexedDbPackSnapshotStore, PackageLibrary, AronaClickerRuntime, JSZip, preparePackImport, ImportExportService, changeWorkingDefinitions, workingDefinitionFiles, workingFileText, openPackWorkingFiles, ModalManager, prepareLibraryImport, createRuntimeUiHost, createRuntimeUiReadModel, createGameCommands));
