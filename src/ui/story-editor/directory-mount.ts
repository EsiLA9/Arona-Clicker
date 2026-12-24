import type { AuthorFileView } from '../workspace/author-file-versions';
import type { StoryDirectoryManagementState,StoryDirectoryResourceRef } from './directory-management-state';
import type { createStoryDirectoryManagement } from './directory-management';
import type { StoryDraft } from './model';
import type { EditorResourceOpenRequest } from '../workspace/editor-resource-request';
import type { ToastLevel } from '../components/shared/toast';
import { editorDirectoryClick,setEditorDirectoryExpanded } from '../workspace/editor-directory';
import { captureFocusWithin,restoreFocusWithin } from '../interaction/focus';
import { patchEditorDOM } from '../workspace/editor-dom';

type DirectoryProjection = ReturnType<typeof createStoryDirectoryManagement>;
export interface DirectoryMountPort {
  appRoot:HTMLElement;
  active():boolean;
  revision():number|undefined;
  blocked():boolean;
  packAvailable(id:string,revision?:number):boolean;
  fileGeneration():number;
  directory(state:StoryDirectoryManagementState):DirectoryProjection;
  subscribe(id:string,notify:()=>void):()=>void;
  prepareFiles(id:string,current:()=>boolean,after:()=>void):void;
  packSource(id:string):StoryDraft['packSource'];
  activeEditing(id:string,mod:string):boolean;
  pickEditablePack(trigger:HTMLElement,owner:string|undefined,select:(id:string)=>void):void;
  dispatch(request:EditorResourceOpenRequest):boolean;
  syncIdentity():void;
  openDirectory(resource:StoryDirectoryResourceRef):boolean;
  openDocument(kind:'story'|'entry',id:string,source:string):boolean;
  toast(text:string,level:ToastLevel):void;
  render():void;
  refreshHistorical():void;
  dismiss(node:HTMLElement):void;
}

/** One physical directory mount, with per-placement selection and revision-bound events. */
export function bindDirectoryMount(root:HTMLElement,state:StoryDirectoryManagementState,port:DirectoryMountPort,
  fileView?:AuthorFileView,readOnlyDirectory?:DirectoryProjection):()=>void {
    const abort = new AbortController();
    const options = { signal: abort.signal };
    const managementState = state;
    const revision = port.revision();
    const current = () => !abort.signal.aborted && (fileView?.canWrite() ?? true) && (!fileView||port.fileGeneration()===fileView.generation) && port.active()
      && !port.blocked() && port.revision() === revision
      && (!managementState.resource.sourceKey.startsWith('pack:')
        || port.packAvailable(managementState.resource.sourceKey.slice(5),revision));
    const currentDirectory = () => readOnlyDirectory ?? port.directory(managementState);
    const previewPackIds = new Set([managementState.writeBinding?.packRecordId, managementState.archiveTarget?.targetPackId]);
    const unsubscribers = [...previewPackIds].flatMap(packId => packId ? [port.subscribe(packId,()=>{if(current())port.render();})] : []);
    const prepareDirectoryFiles = (packId:string,after:()=>void) => port.prepareFiles(packId, () => current()&&port.packAvailable(packId,revision), after);
    root.addEventListener('click', event => {
      if (!root.isConnected || !port.active()
        || fileView && port.fileGeneration() !== fileView.generation) return;
      const element = event.target instanceof Element ? event.target : null;
      const treeRoot = element?.closest<HTMLElement>('[data-directory-explorer]');
      if (treeRoot && root.contains(treeRoot)) {
        const directory = currentDirectory();
        const scope = treeRoot.dataset.directoryExplorer;
        const handled = editorDirectoryClick(treeRoot, event, row =>
          directory.treePositions(scope).find(position => position.placementKey === row.dataset.editorPlacementKey), {
          expand: (placementKey, toggle, open) => {
            if (scope === 'contents') directory.fold(placementKey, open);
            setEditorDirectoryExpanded(toggle, open);
          },
          select: placementKey => {
            for (const row of treeRoot.querySelectorAll<HTMLElement>('[data-editor-placement-select]')) {
              row.setAttribute('aria-pressed', String(row.dataset.editorPlacementKey === placementKey));
            }
          },
          open: request => port.dispatch(request),
          onCommand: () => { port.syncIdentity(); port.render(); },
        });
        if (handled) return;
      }
      const reference = element?.closest<HTMLButtonElement>('[data-directory-reference-kind]');
      if (reference && root.contains(reference)) {
        event.preventDefault();
        event.stopPropagation();
        const kind = reference.dataset.directoryReferenceKind;
        const id = reference.dataset.directoryReferenceId;
        const sourceKey = reference.dataset.directoryReferenceSource ?? managementState.resource.sourceKey;
        const opened = kind === 'directory' && id
          ? port.openDirectory({ sourceKey, initId: reference.dataset.directoryReferenceInit ?? managementState.resource.initId,
              logicalDirectoryKey: id, ownerModName: reference.dataset.directoryReferenceOwner ?? id.split(':')[0] })
          : (kind === 'story' || kind === 'entry') && id
            ? port.openDocument(kind, id, sourceKey)
            : false;
        if (!opened) port.toast('关联资源无法打开；当前目录工作状态已保留。', 'error');
        return;
      }
      const action = element?.closest<HTMLButtonElement>('[data-directory-setup-pack], [data-directory-create], [data-directory-action], [data-column-action^="directory-tab:"]');
      if (!action || !root.contains(action) || action.disabled) return;
      if (readOnlyDirectory) {
        const browse = action.dataset.directoryAction ?? action.dataset.columnAction?.slice('directory-'.length);
        if (!browse || !(/^tab:|^candidate:/.test(browse) || browse === 'view-design')) return;
        event.preventDefault(); event.stopPropagation();
        readOnlyDirectory.action(browse, root);
        port.refreshHistorical();
        return;
      }
      if (!current()) return;
      event.preventDefault();
      event.stopPropagation();
      const focusSnapshot = captureFocusWithin(port.appRoot);
      const focusedField = document.activeElement instanceof HTMLInputElement || document.activeElement instanceof HTMLTextAreaElement
        ? document.activeElement : undefined;
      const selection = focusedField && 'selectionStart' in focusedField
        ? [focusedField.selectionStart, focusedField.selectionEnd] as const : undefined;
      if (action.dataset.directoryAction === 'reload-latest') {
        const binding = managementState.writeBinding;
        const latest = binding && port.packSource(binding.packRecordId);
        if (!binding || !latest || !port.activeEditing(binding.packRecordId,binding.modName)) {
          port.toast('原编辑态包已不可用；输入仍保留在此目录实例中。', 'error');
          return;
        }
        if (!window.confirm('重新载入会丢弃此目录实例的未保存输入，并采用当前编辑态包版本。继续吗？')) return;
        managementState.writeBinding = { ...binding, expectedDigest: latest.digest };
        managementState.working = { editingDesign: false, values: new Map(), moving: false, moveQuery: '',
          moveParent: undefined, sorting: undefined, removing: false, status: '已载入编辑态包的最新版本。' };
        port.render();
        return;
      }
      const setupPack = action.dataset.directorySetupPack;
      if (setupPack && (setupPack === managementState.writeBinding?.packRecordId
        || setupPack === managementState.archiveTarget?.targetPackId)) {
        prepareDirectoryFiles(setupPack, () => {});
        return;
      }
      const creation = action.dataset.directoryCreate;
      if (creation) {
        const owner = action.dataset.directoryCreateOwner;
        port.pickEditablePack(action,owner,packId => {
            if (!current()||!root.isConnected) return;
            const pack = port.packSource(packId);
            if (!pack || !port.activeEditing(packId,pack.modName)) {
              managementState.working.status = '该包已不在当前活跃的编辑态中，目录修改仍保留。';
              port.render();
              return;
            }
            managementState.writeBinding = { packRecordId: packId, modName: pack.modName,
              expectedDigest: pack.digest, purpose: 'new-directory' };
            prepareDirectoryFiles(packId, () => {
              port.directory(managementState).action(creation, root);
              port.render();
            });
        });
        return;
      }
      currentDirectory().action(action.dataset.directoryAction ?? action.dataset.columnAction?.slice('directory-'.length) ?? '', root);
      port.syncIdentity();
      port.render();
      restoreFocusWithin(port.appRoot, focusSnapshot);
      if (selection && document.activeElement instanceof HTMLInputElement || selection && document.activeElement instanceof HTMLTextAreaElement) {
        const active = document.activeElement as HTMLInputElement | HTMLTextAreaElement;
        active.setSelectionRange(selection[0], selection[1]);
      }
    }, options);
    root.addEventListener('input', event => {
      if (!current()) return;
      const field = event.target;
      if (!(field instanceof HTMLInputElement || field instanceof HTMLTextAreaElement || field instanceof HTMLSelectElement)
        || !field.hasAttribute('data-directory-field')) return;
      const directory = currentDirectory();
      const update = directory.input(field);
      const status = root.querySelector<HTMLElement>('[data-editor-key="directory-status"]');
      if (status && status.textContent !== directory.status() && !directory.hasWriteConflict()) {
        status.textContent = directory.status();
        status.hidden = !directory.status();
      }
      if (update === 'preview') {
        const preview = root.querySelector<HTMLElement>('[data-directory-preview]');
        if (preview) {
          const next = preview.cloneNode(false) as HTMLElement;
          next.innerHTML = directory.renderPreview();
          patchEditorDOM(preview, next, removed => port.dismiss(removed));
        }
      } else if (update === 'region') {
        const current = root.querySelector<HTMLElement>('[data-editor-key="directory-details"]');
        if (current) {
          const next = current.cloneNode(false) as HTMLElement;
          next.innerHTML = directory.renderDetails();
          patchEditorDOM(current, next, removed => port.dismiss(removed));
        }
      }
    }, options);
    root.addEventListener('change', event => {
      if (!current()) return;
      const field = event.target;
      if (!(field instanceof HTMLInputElement || field instanceof HTMLTextAreaElement || field instanceof HTMLSelectElement)
        || !field.hasAttribute('data-directory-field')) return;
      currentDirectory().input(field);
    }, options);
    return () => { abort.abort(); unsubscribers.forEach(unsubscribe => unsubscribe()); };
}
