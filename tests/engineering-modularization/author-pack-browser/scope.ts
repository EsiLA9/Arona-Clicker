import { IndexedDbPackSnapshotStore } from '../../../src/data-services/datapack/pack-storage';
import { preparePackImport } from '../../../src/data-services/datapack/pack-authoring-source';
import { AronaClickerRuntime } from '../../../src/arona-clicker/runtime/runtime';
import { readWorkingProject, workingFileText } from '../../../src/data-services/datapack/working-copy';
import { UIController } from '../../../src/ui/controller/controller';
import JSZip from 'jszip';

export async function run(){
        const scopeStore = IndexedDbPackSnapshotStore.openGameLibrary('pack-scope-ui');
        const scopeRuntime = new AronaClickerRuntime();
        const root = document.body.appendChild(document.createElement('main'));
        let controller:UIController|undefined;
        try {
          await scopeRuntime.restorePackManager(scopeStore);
          await scopeRuntime.workingCopies.restore(scopeStore);
          scopeRuntime.applyEnabledPacks();
          const catalog = scopeRuntime.getPackCatalog().entries;
          const base = catalog.find(entry => entry.modName === 'base');
          const optional = catalog.find(entry => entry.modName === 'gameplay-b');
          if (!base || !optional) throw new Error('Missing built-in test packs');
          const spot = scopeRuntime.getPackRecord(optional.id)?.datapack.spots[0];
          if (!spot) throw new Error('Optional pack must provide a Spot');
          const fork = await scopeRuntime.createAuthorEditingPack(optional.id, 'scope-test');
          const id = fork.packRecordId;
          if (!fork.ok || !id) throw new Error(fork.message);
          controller = new UIController(scopeRuntime, root);
          const target = { kind: 'spot' as const, id: spot.id };
          const request = { origin: 'instance-link' as const, sourceKey: 'pack:' + id,
            resource: { providerKey: 'world', kind: 'spot' as const, id: spot.id, resourceKey: 'spot:' + spot.id } };
          const fromFork = () => controller!.editor.openWorldResource(target, true, 'pack:' + id);
          if (fromFork()) throw new Error('A registered but inactive author pack was visible in World');
          const plan = { enabledIds: [base.id, id], order: scopeRuntime.getPackConfiguration().order };
          const first = await scopeRuntime.applyWorkspaceConfiguration(plan, true);
          if (!first.ok) throw new Error(first.message);
          const loadedRevision = scopeRuntime.getRunningPackRevision();
          const preview = scopeRuntime.previewAuthorFilePack.bind(scopeRuntime);
          let returnPreview: (()=>void)|undefined;
          scopeRuntime.previewAuthorFilePack = async recordId => {
            const snapshot = await preview(recordId);
            await new Promise<void>(resolve => { returnPreview = resolve; });
            return snapshot;
          };
          const lateRead = scopeRuntime.openAuthoringWorkingView(id, () =>
            loadedRevision === scopeRuntime.getRunningPackRevision() && scopeRuntime.getRunningPackId('gameplay-b') === id)
            .then(() => false, () => true);
          while (!returnPreview) await new Promise(resolve => setTimeout(resolve, 5));
          const stopped = await scopeRuntime.applyWorkspaceConfiguration({ ...plan, enabledIds: [base.id] }, true);
          const restarted = await scopeRuntime.applyWorkspaceConfiguration(plan, true);
          scopeRuntime.previewAuthorFilePack = preview;
          (returnPreview as ()=>void)();
          if (!stopped.ok || !restarted.ok || !await lateRead || scopeRuntime.workingCopies.owns(id)) {
            throw new Error('A read from an earlier activation of the same record attached to the workbench');
          }
          if (!fromFork()) throw new Error('Enabling the author pack did not expose its Spot');
          for (let i = 0; i < 30 && !root.querySelector<HTMLInputElement>('[data-ias-working-fields] input'); i++) {
            await new Promise(resolve => setTimeout(resolve, 20));
          }
          const oldInput = root.querySelector<HTMLInputElement>('[data-ias-working-fields] input');
          if (!oldInput) throw new Error('An enabled source did not expose editable fields');
          const oldCopy = scopeRuntime.workingCopies.get(id);
          const disabled = await scopeRuntime.applyWorkspaceConfiguration({ ...plan, enabledIds: [base.id] }, true);
          controller.render();
          oldInput.value = 'stale input';
          oldInput.dispatchEvent(new Event('input', { bubbles: true }));
          if (!disabled.ok || fromFork() || controller.editor.dispatchEditorResource(request)
            || scopeRuntime.workingCopies.get(id) !== oldCopy || !root.textContent.includes('所选来源不可用') || !!root.querySelector('[data-ias-working-fields] input')) {
            throw new Error('An inactive source still exposed editing or a stale navigation action');
          }
          const manage = root.querySelector<HTMLElement>('[data-editor-work-type="pack-management"]');
          manage?.click();
          const pick = [...root.querySelectorAll<HTMLElement>('[data-pack-select]')].find(button => button.dataset.packSelect === id);
          pick?.click();
          let inspector = root.querySelector('[data-pack-work-state="' + id + '"] [data-pack-work-details] p');
          for (let i = 0; i < 30 && !inspector?.textContent?.includes('历史最近成功运行 r0'); i++){ await new Promise(resolve => setTimeout(resolve, 20)); inspector=root.querySelector('[data-pack-work-state="'+id+'"] [data-pack-work-details] p'); }
          if (!inspector?.textContent.includes('历史最近成功运行 r0') || !inspector.textContent.includes('当前未装载')) {
            throw new Error('The inspector omitted the stopped pack’s persisted run');
          }
          const record = scopeRuntime.getPackCatalog().entries.find(entry => entry.id === id);
          const digests = [record?.contentDigest, record?.sourceDigest];
          const integrity = root.querySelector<HTMLDetailsElement>('[data-pack-integrity]');
          if (digests.some(value => !value) || !integrity || integrity.open
            || digests.some(value => root.innerText.includes(value!))) {
            throw new Error('Data pack digests must be absent from the ordinary editor view');
          }
          integrity.querySelector<HTMLElement>('summary')!.click();
          const fullDigests = [...integrity.querySelectorAll('code')].map(code => code.textContent);
          if (!integrity.open || digests.some((value, index) => fullDigests[index] !== value)) {
            throw new Error('Explicit verification omitted the record or fork-source digest');
          }
          integrity.querySelector<HTMLElement>('summary')!.click();
          if(root.querySelector('[data-pack-working-files]') || controller.editor.openAuthorMaintenance(id)) throw new Error('Inactive author editor opened');
          for (let i = 0; i < 30 && !document.querySelector('[data-working-text]'); i++) {
            await new Promise(resolve => setTimeout(resolve, 20));
          }
          if (document.querySelector('[data-working-text]') || scopeRuntime.getRunningPackId('gameplay-b')) {
            throw new Error('Management must not open inactive author content or load its services');
          }
          controller.modal.close();
          const readopt=await scopeRuntime.applyWorkspaceConfiguration(plan,true);
          if(!readopt.ok)throw new Error(readopt.message);
          controller.render();
          if(!controller.editor.openAuthorMaintenance(id))throw new Error('Adopted editable source could not open authoring');
          for(let i=0;i<30&&!root.querySelector('[data-author-maintenance-files]');i++)await new Promise(resolve=>setTimeout(resolve,20));
          root.querySelector<HTMLButtonElement>('[data-author-maintenance-files]')?.click();
          for(let i=0;i<30&&!document.querySelector('[data-working-text]');i++)await new Promise(resolve=>setTimeout(resolve,20));
          if(!document.querySelector('[data-working-text]'))throw new Error('Adopted author content is not available');
          controller.modal.close();
          const readState = async () => (await scopeRuntime.readPackWorkStates([id]))[0];
          const copy = scopeRuntime.workingCopies.get(id)!;
          const row = (await readWorkingProject(copy)).definitions.find(row => row.table === 'spots' && (row.value as {id:string}).id === spot.id);
          if(!row)throw new Error('Missing editable spot');
          const path = row.source.path;
          const idText = spot.id;
          const files = (name:string) => {
            const document = JSON.parse(workingFileText(copy, copy.baseline.find(file => file.path === path)!));
            document.spots.find((spot:{id:string;name:string}) => spot.id === idText).name = name;
            return [{ path, text: JSON.stringify(document) }];
          };
          const edited = scopeRuntime.workingCopies.write(id, copy.revision, files('0494 first run'));
          const editing = await readState();
          if (!editing.hasUnsavedInput || editing.savedRevision !== 0 || editing.lastSuccessfulRevision !== 0 || !editing.running) {
            throw new Error('The active edit, stored baseline and past run were not distinguished');
          }
          const forRelease = await scopeRuntime.savePackWorkForRelease(id, scopeRuntime.workingCopies.workingStamp(edited)!);
          if (forRelease.savedRevision !== 1 || (await readState()).hasUnsavedInput) throw new Error('Hard save did not update the work state');
          const run = await scopeRuntime.applyWorkspaceConfiguration(plan, true);
          const loadedName = scopeRuntime.registry.spots.get(idText)?.name;
          if (!run.ok || loadedName !== '0494 first run') throw new Error('Saved content did not run: ' + run.message + ' / ' + loadedName);
          const newer = scopeRuntime.workingCopies.write(id, edited.revision, files('0494 saved but untested'));
          await scopeRuntime.workingCopies.flush(newer);
          const pending = scopeRuntime.workingCopies.write(id, newer.revision, [], [{
            path, table: 'spots', id: idText, field: 'name', baseRevision: newer.revision,
            original: JSON.stringify('0494 saved but untested'), raw: 'not a JSON string',
          }]);
          await scopeRuntime.workingCopies.flush(pending);
          const saved = await readState();
          if (saved.savedRevision !== 2 || saved.lastSuccessfulRevision !== 1 || saved.hasUnsavedInput
            || saved.pendingInputCount !== 1 || saved.savedPendingInputCount !== 1) {
            throw new Error('Persisting recovery moved the saved file or running revision');
          }
          const failed = await scopeRuntime.applyWorkspaceConfiguration(plan, true);
          if (failed.ok || !failed.message.includes(path) || !failed.message.includes(idText + '.name')
            || scopeRuntime.registry.spots.get(idText)?.name !== '0494 first run') throw new Error('Invalid recovery replaced a successful run');
          const stoppedForRelease = await scopeRuntime.applyWorkspaceConfiguration({ ...plan, enabledIds: [base.id] }, true);
          if (!stoppedForRelease.ok || (await readState()).lastSuccessfulRevision !== 1) throw new Error('Deactivation lost the past author revision');
          const peerStore = IndexedDbPackSnapshotStore.openGameLibrary('pack-scope-ui');
          const peer = new AronaClickerRuntime();
          try {
            await peer.restorePackManager(peerStore);
            if(await peer.openAuthoringWorkingView(id).then(()=>true,()=>false))throw new Error('Unadopted peer reopened editor');
            if ((await peerStore.readAuthorRecovery(id))[0]?.rawInput !== 'not a JSON string') throw new Error('Reopen lost stored recovery');
          } finally {
            peer.dispose();
            await peerStore.close();
          }

          const flush = scopeRuntime.workingCopies.flush.bind(scopeRuntime.workingCopies);
          const commit = scopeStore.commitAuthorAction.bind(scopeStore);
          let releaseAutosave!:()=>void;
          const autosaveGate = new Promise<void>(resolve => { releaseAutosave = resolve; });
          scopeStore.commitAuthorAction = async (recordId, change) => {
            if (recordId === id) await autosaveGate;
            return commit(recordId, change);
          };
          const unsaved = scopeRuntime.workingCopies.write(id, pending.revision, files('0494 unsaved'), []);
          controller.render();
          const find = async (selector:string) => {
            for (let i = 0; i < 60; i++) {
              const node = document.querySelector<HTMLElement>(selector);
              if (node) return node;
              await new Promise(resolve => setTimeout(resolve, 15));
            }
            throw new Error('Missing UI control: ' + selector);
          };
          (await find('[data-editor-work-type="pack-management"]')).click();
          (await find('[data-pack-select="'+id+'"]')).click();
          let exported:Awaited<ReturnType<typeof scopeRuntime.exportAuthorArchive>>|undefined;
          const readExport=()=>exported;
          const exportArchive = scopeRuntime.exportAuthorArchive.bind(scopeRuntime);
          scopeRuntime.exportAuthorArchive = async (...args) => exported = await exportArchive(...args);
          try {
            (await find('[data-pack-export-runtime]')).click();
            const chooseSaved = await find('[data-modal-action="release-saved"]');
            if (!document.querySelector('[data-modal-action="release-save"]')) throw new Error('Unsaved input lacked the save option');
            chooseSaved.parentElement!.querySelector<HTMLElement>('.modal-close')!.click();
            if (exported || !(await readState()).hasUnsavedInput) throw new Error('Cancellation consumed pending edits');
            (await find('[data-pack-export-runtime]')).click();
            (await find('[data-modal-action="release-saved"]')).click();
            for (let i = 0; i < 60 && !exported; i++) await new Promise(resolve => setTimeout(resolve, 15));
            if (readExport()?.savedRevision !== 2 || (await readState()).lastSuccessfulRevision !== 1
              || !(await readState()).hasUnsavedInput) throw new Error('Release changed the active editor or running revision');
            if ((await scopeStore.readAuthorRecovery(id))[0]?.rawInput !== 'not a JSON string') throw new Error('Release discarded stored recovery');
            const report = await find('[data-pack-release-report]');
            if (!report.textContent!.includes('gameplay-b@scope-test') || !report.textContent!.includes('r2')) {
              throw new Error('The release modal omitted the fixed target identity');
            }
            const fixedInputs = readExport()!.report!.inputs.filter(row => row.contentDigest);
            if (!fixedInputs.length || !report.textContent!.includes('固定来源')
              || fixedInputs.some(row => report.textContent!.includes(row.contentDigest!))) {
              throw new Error('The release report must retain fixed inputs without printing any digest');
            }
            const zip = await JSZip.loadAsync(readExport()!.bytes);
            const bytes = await zip.file(path)?.async('string');
            if (!bytes?.includes('0494 saved but untested') || bytes.includes('0494 unsaved')) throw new Error('ZIP used the wrong author input');
          } finally {
            scopeRuntime.exportAuthorArchive = exportArchive;
            scopeStore.commitAuthorAction = commit;
            releaseAutosave();
          }
          await flush(unsaved);
          const staleRelease = await exportArchive(id, 'runtime', { savedRevision: 2, savedStamp: saved.savedStamp! }).then(() => false,
            error => /修订已变化/.test(String(error)));
          if (!staleRelease) throw new Error('A stale release confirmation silently selected a newer revision');
          if (!readExport()!.bytes.length || scopeRuntime.getRunningPackId('gameplay-b')) {
            throw new Error('An inactive pack export changed the running scope');
          }
          const imported = await scopeRuntime.registerZipSource(await preparePackImport(new Blob([new Uint8Array(readExport()!.bytes)])));
          controller.modal.close();
          controller.closeEditorWorkspace();
          controller.navigateToService('datapack');
          const draft = controller.packConfiguration.read();
          if (!draft || controller.packConfiguration.move(draft.revision, scopeRuntime.getPackCatalog().entries,
            imported, true, 1) !== 'moved') throw new Error('Could not stage Settings enablement');
          if (scopeRuntime.getRunningPackId('gameplay-b')) throw new Error('A Settings draft changed the running scope');
          controller.render();
          root.querySelector<HTMLElement>('[data-pack-apply]')?.click();
          await find('[data-modal-action="apply-datapack"]');
          const summary = await find('[data-pack-application-states] li');
          const planned = root.ownerDocument.querySelector('[data-pack-application-summary]');
          if (!summary.parentElement!.textContent!.includes('将启用') || !planned?.textContent.includes('接着当前进度')) {
            throw new Error('Apply review omitted the added package or progress outcome');
          }
          document.querySelector<HTMLElement>('[data-modal-action="apply-datapack"]')?.click();
          for (let i = 0; i < 60 && scopeRuntime.getRunningPackId('gameplay-b') !== imported; i++) {
            await new Promise(resolve => setTimeout(resolve, 20));
          }
          if (scopeRuntime.getRunningPackId('gameplay-b') !== imported || scopeRuntime.isPackInteractionBlocked()) {
            throw new Error('Settings Apply did not publish the regular pack');
          }
        } finally {
          controller?.destroy();
          root.remove();
          scopeRuntime.dispose();
          await scopeStore.close();
        }

}
