import { IndexedDbPackSnapshotStore } from '../../../src/data-services/datapack/pack-storage';
import { AronaClickerRuntime } from '../../../src/arona-clicker/runtime/runtime';
import { readWorkingProject } from '../../../src/data-services/datapack/working-copy';
import { createAuthoringProjectIndex } from '../../../src/data-services/authoring/authoring-project-index';

export async function run(){
        const baseStore = IndexedDbPackSnapshotStore.openGameLibrary('bundled-base-references');
        try {
          const runtime = new AronaClickerRuntime();
          await runtime.restorePackManager(baseStore);
          const base = runtime.getPackCatalog().entries.find(entry => entry.modName === 'base');
          if (!base) throw new Error('Bundled base pack is missing');
          const fork = await runtime.createAuthorEditingPack(base.packRecordId ?? base.id, '1.0.3-author-test');
          if (!fork.ok || !fork.packRecordId) throw new Error(fork.message);
          const adoption=await runtime.applyWorkspaceConfiguration({enabledIds:[fork.packRecordId],order:runtime.getPackConfiguration().order},true);
          if(!adoption.ok)throw new Error(adoption.message);
          const copy = await runtime.openAuthoringWorkingView(fork.packRecordId);
          const project = await readWorkingProject(copy);
          const index = createAuthoringProjectIndex([{ recordId: fork.packRecordId, revision: copy.revision, label: 'base', project }]);
          const issues = index?.referenceDiagnostics();
          if (!issues || project.status !== 'complete' || issues.length) {
            throw new Error(JSON.stringify([project.diagnostics, issues?.map(issue => issue.reference)]));
          }
          const exported = await runtime.exportAuthorArchive(fork.packRecordId, 'runtime');
          if (!exported.bytes.length) throw new Error('The initial author revision must be exportable without edits');
          runtime.dispose();
        } finally {
          await baseStore.close();
        }

}
