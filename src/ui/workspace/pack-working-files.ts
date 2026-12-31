import type { AuthorFileActions } from './author-file-actions';
import { AuthorViewSave, authorViewSaveLabel } from './author-view-save';
import { markdownRequest } from './author-markdown-workbench';
import { AuthorFileVersionSelection, authorRawFileVersionAction, authorVersionButtons, type AuthorVersionDocument } from './author-file-versions';
import { jsonSourceRange } from '../../data-services/authoring/json-source';
import { createAuthorEditorHistory } from './author-editor-history';
import { downloadBytes } from '../utilities/file-download';
import type { RuntimeWorkbenchPort } from '../../arona-clicker/runtime/runtime-ui-host';
import { editableWorkingFile, isWorkingMarkdown, readWorkingProject, workingFileText, type PackWorkingCopy } from '../../data-services/datapack/working-copy';
import { createWorkingDefinitionFile } from '../../data-services/datapack/working-definitions';
import { clearCreationFeedback, showCreationFeedback } from './definition-creation-feedback';
import { bindAuthorOrganization } from './author-organization-controls';
import { readAuthorOrganization, type AuthorAddress } from '../../data-services/datapack/author-organization';
import { escapeHtml } from '../presentation/view-format';
import { authorConflictControls, bindAuthorConflictControls } from './author-save-conflicts';
import { showPackWorkState } from './pack-work-state';

export type WorkbenchContentRuntime = RuntimeWorkbenchPort;

export function openPackWorkingFiles(ctrl: AuthorFileActions, runtime: WorkbenchContentRuntime, id: string,
  onOpen?: (copy: PackWorkingCopy) => void, canOpen: () => boolean = () => true): void {
  if (!canOpen()) return;
  const open = onOpen ?? (copy => openFiles(ctrl, runtime, copy, undefined, canOpen));
  if (runtime.canOpenAuthorFilePack?.(id)) {
    void runtime.openAuthoringWorkingView(id, canOpen).then(copy => {
      if (!canOpen()) return;
      ctrl.refresh();
      if (canOpen()) open(copy);
    },
      error => {
        if (!canOpen()) return;
        const message = document.createElement('span');
        message.textContent = error instanceof Error ? error.message : String(error);
        ctrl.toast(message.innerHTML, 'error');
      });
    return;
  }
  const copies = runtime.workingCopies;
  const existing = copies.get(id);
  if (existing) {
    open(existing);
    return;
  }
  if (runtime.legacyAuthoringRetired) {
    ctrl.toast('作者文件存储不可用，请重新打开包库。', 'error');
    return;
  }
  const dialog = ctrl.modal.open({
    title: '建立工作副本', appearance: 'editor',
    body: '<label>原始包 ZIP <input data-working-zip type="file" accept=".zip"></label><p role="status" data-working-status>提供源 ZIP 可还原原文件。包库有源时读取原文件，确实无源时才按类型生成文件。</p>',
    footer: '<button class="mini-action" data-modal-action="zip">导入 ZIP</button><button class="mini-action" data-modal-action="generated">从包库建立</button>',
    onAction: action => {
      const status = dialog.querySelector<HTMLElement>('[data-working-status]')!;
      const zip = action === 'zip' ? dialog.querySelector<HTMLInputElement>('[data-working-zip]')?.files?.[0] : undefined;
      if (action === 'zip' && !zip) { status.textContent = '请选择原始 ZIP。'; return; }
      const buttons = [...dialog.querySelectorAll<HTMLButtonElement>('[data-modal-action]')];
      buttons.forEach(button => { button.disabled = true; });
      void runtime.openPackWorkingCopy(id, zip).then(copy => {
        if (dialog.isConnected && canOpen()) {
          ctrl.refresh();
          open(copy);
        }
      }, error => {
        status.textContent = String(error instanceof Error ? error.message : error);
        buttons.forEach(button => { button.disabled = false; });
      });
    },
  });
}

export function openPackWorkingFile(ctrl: AuthorFileActions, runtime: WorkbenchContentRuntime, id: string, path: string,
  canOpen: () => boolean = () => true): void {
  openPackWorkingFiles(ctrl, runtime, id, copy => openFiles(ctrl, runtime, copy, path, canOpen), canOpen);
}

/** A report handoff may open only the exact file in the already verified copy. */
export function openExactPackWorkingFile(ctrl: AuthorFileActions, runtime: WorkbenchContentRuntime, copy: PackWorkingCopy,
  path: string, pointer: string | undefined, currentOwner: () => boolean): boolean {
  if (!currentOwner() || runtime.workingCopies.get(copy.recordId) !== copy || !copy.baseline.some(file => file.path === path)) return false;
  openFiles(ctrl, runtime, copy, path, currentOwner, { path, pointer });
  return true;
}

function openFiles(ctrl: AuthorFileActions, runtime: WorkbenchContentRuntime, initial: PackWorkingCopy, initialPath: string | undefined,
  canEdit: () => boolean, source?: { path: string; pointer?: string }): void {
  const copies = runtime.workingCopies;
  const id = initial.recordId;
  let copy = initial;
  const authorFiles = copies.isAuthorView(id);
  const isWritable = (path: string) => editableWorkingFile(path) || (authorFiles && isWorkingMarkdown(path));
  let changed = false;
  let composing = false;
  let unaccepted = false;
  let deferredFile = false;
  const versions = new AuthorFileVersionSelection();
  const editable = () => !versions.current() && canEdit();
  const viewSave=new AuthorViewSave(copies);
  const save = (observe=true): void => {
    const saving=copy;
    if(history.owns(saving))return;
    if(!observe){
      if(!['saving','checking'].includes(viewSave.state(saving).kind))void copies.flush(saving).catch(()=>{});
      return;
    }
    const path=select.value;
    const current=()=>dialog.isConnected&&editable()&&select.value===path&&copy===saving&&copies.get(id)===saving;
    const observer={current,publish:(state:ReturnType<typeof viewSave.state>)=>{
      if(!current())return;
      if(state.kind==='saved')showRevision();
      else{statusRequest++;status.textContent=authorViewSaveLabel(state);}
    }};
    if(viewSave.state(saving).kind==='failed')void viewSave.retry(saving,observer);
    else void viewSave.save(saving,observer);
  };
  const dialog = ctrl.modal.open({
    title: '数据包工作文件', appearance: 'editor', width: 960,
    body: '<div class="editor-author-actions"><label>文件 <select data-working-file></select></label>'
      + (authorFiles ? '<span class="editor-author-actions" data-working-file-version-controls>' + authorVersionButtons() + '</span>' : '')
      + '</div><section data-working-version-preview hidden><div data-working-version-notice></div>'
      + '<textarea data-working-version-text readonly hidden aria-label="历史文件内容（只读）" rows="20" spellcheck="false" style="width:100%;font-family:monospace"></textarea>'
      + '<p data-working-version-text-status></p></section><div data-working-file-live>'
      + '<textarea data-working-text aria-label="文件内容" rows="20" spellcheck="false" style="width:100%;font-family:monospace"></textarea><p role="alert" data-working-text-error hidden></p><p role="status" data-working-status></p>'
      + (authorFiles && ctrl.editorOpen() && ctrl.markdownProvider() ? '<button type="button" class="mini-action" data-workbench-open-markdown disabled>在工作台打开 Markdown</button>' : '')
      + (authorFiles ? '<details><summary>新建 Markdown</summary><label>包内路径<input type="text" data-working-markdown-path placeholder="notes/创作笔记.md" spellcheck="false"></label><button class="mini-action" data-modal-action="create-markdown">新建空文件</button></details>' : '')
      + (authorFiles && runtime.listAuthorSwitchRecovery ? '<details data-author-switch-drafts hidden><summary>切换前保留的草稿</summary><div data-author-switch-rows></div><p role="status" data-author-switch-status></p></details>' : '')
      + (authorFiles ? '<details data-author-groups hidden><summary>意群</summary><div data-author-group-fields></div><p role="status" data-author-group-status></p></details>' : '')
      + (authorFiles ? '<details data-author-organization hidden><summary>资料关联与发行</summary><div data-author-organization-fields></div><p role="status" data-author-organization-status></p></details>' : '')
      + (initial.entityFileMod ? '<details><summary>新建 Init</summary><label>ID 名称 <input data-author-init-id data-creation-field="id" required></label><label>显示名称 <input data-author-init-name data-creation-field="name" required></label><label>说明 <textarea data-author-init-description data-creation-field="description" required></textarea></label><p role="alert" data-author-init-error hidden></p><button class="mini-action" data-modal-action="create-init">新建 Init</button></details>' : '')
      + (authorFiles ? '<details><summary>历史修订、原件与冲突</summary><label>历史修订 <input type="number" min="0" step="1" data-author-history></label><button class="mini-action" data-modal-action="restore-history">取回此版</button>' + '<button class="mini-action" data-modal-action="download-raw">下载当前文件原件</button>' + authorConflictControls + '</details>' : '') + '</div>',
    footer: '<span data-working-file-live-actions style="display:contents">' + (authorFiles ? '<button class="mini-action mini-action--danger" data-modal-action="delete-markdown" hidden>删除 Markdown</button>' : '')
      + '<button class="mini-action" data-modal-action="undo">撤销编辑</button><button class="mini-action" data-modal-action="redo">重做</button><button class="mini-action" data-modal-action="save">立即保存</button></span><button class="modal-close">完成</button>',
    onClose: () => {
      const reviewing = Boolean(versions.current());
      versions.clear();
      history.dispose(); unsubscribe(); unsubscribePersistence();
      if (changed || !reviewing && !source) save(false);
      viewSave.dispose();
    },
    onAction: action => {
      if (versions.current()) return;
      if (!canEdit()) { status.textContent = '数据包来源已变化，请从数据包管理重新打开。'; return; }
      if (action === 'create-markdown' || action === 'delete-markdown') {
        if (!authorFiles) return;
        const creating = action === 'create-markdown';
        const raw = markdownPath?.value.trim() ?? '';
        const path = creating ? (raw && !raw.includes('/') ? `notes/${raw}` : raw) : select.value;
        try {
          if (!isWorkingMarkdown(path)) throw new Error('请填写以 .md 结尾的包内路径。');
          if (!creating && !window.confirm(`删除 Markdown 文件「${path}」？`)) return;
          copy = copies.writeFrom(copy, [creating ? { path, create: true, text: '' } : { path, text: null }]);
          if (creating) {
            select.value = path;
            markdownPath!.value = '';
            showFile();
            text.focus();
          }
          save();
        } catch (error) {
          statusRequest++;
          status.textContent = error instanceof Error ? error.message : String(error);
        }
        return;
      }
      if (action === 'create-init') {
        const idField = dialog.querySelector<HTMLInputElement>('[data-author-init-id]')!;
        const nameField = dialog.querySelector<HTMLInputElement>('[data-author-init-name]')!;
        const descriptionField = dialog.querySelector<HTMLTextAreaElement>('[data-author-init-description]')!;
        const form = idField.closest('details')!;
        const errorNotice = form.querySelector<HTMLElement>('[data-author-init-error]')!;
        clearCreationFeedback(form, errorNotice);
        try {
          const entityId = `${copy.entityFileMod}:init:${idField.value.trim()}`;
          const next = createWorkingDefinitionFile(copies, copy, 'inits', {
            id: entityId, name: nameField.value.trim(), description: descriptionField.value.trim(), defaultAreas: [],
          });
          select.value = next.baseline[next.baseline.length - 1].path;
          showFile();
          idField.value = nameField.value = descriptionField.value = '';
          save();
        } catch (error) { showCreationFeedback(form,errorNotice,error); }
        return;
      }
      if (action === 'download-raw') {
        const selected = copy.baseline.find(file => file.path === select.value);
        if (!selected) return;
        const bytes = selected.blob ? selected.blob.arrayBuffer().then(value => new Uint8Array(value))
          : Promise.resolve(typeof selected.content === 'string' || Object.prototype.hasOwnProperty.call(copy.changes, selected.path)
            ? new TextEncoder().encode(workingFileText(copy, selected)) : selected.content);
        void bytes.then(value => {
          if (dialog.isConnected && editable() && select.value === selected.path) downloadBytes(value, selected.path.split('/').at(-1)!, 'application/octet-stream');
        }).catch(error => { status.textContent = String(error); });
        return;
      }
      if (action === 'restore-history') {
        if (composing || unaccepted || deferredFile) { status.textContent = '请先处理当前文件输入，再取回指定修订。'; return; }
        const source = dialog.querySelector<HTMLInputElement>('[data-author-history]')?.valueAsNumber;
        const path = select.value;
        if (source === undefined || !path) {
          status.textContent = '当前文件没有可取回的指定修订。';
          return;
        }
        void runtime.restoreAuthorEditorFile(id, path, source, () => dialog.isConnected && editable() && select.value === path && !composing && !unaccepted && !deferredFile)
          .then(showRevision, error => { status.textContent = error instanceof Error ? error.message : String(error); });
        return;
      }
      if (action === 'undo' || action === 'redo') {
        writing = true;
        try { history.move(action); } finally { writing = false; }
        return;
      }
      if (action === 'save' && history.retry(copy)) return;
      save();
    },
  });
  const select = dialog.querySelector<HTMLSelectElement>('[data-working-file]')!;
  const text = dialog.querySelector<HTMLTextAreaElement>('[data-working-text]')!;
  const status = dialog.querySelector<HTMLElement>('[data-working-status]')!;
  const versionControls = dialog.querySelector<HTMLElement>('[data-working-file-version-controls]');
  const live = dialog.querySelector<HTMLElement>('[data-working-file-live]')!;
  const liveActions = dialog.querySelector<HTMLElement>('[data-working-file-live-actions]')!;
  const preview = dialog.querySelector<HTMLElement>('[data-working-version-preview]')!;
  const previewText = dialog.querySelector<HTMLTextAreaElement>('[data-working-version-text]')!;
  const previewStatus = dialog.querySelector<HTMLElement>('[data-working-version-text-status]')!;
  const notice = dialog.querySelector<HTMLElement>('[data-working-version-notice]')!;
  let shownVersion: AuthorVersionDocument | undefined;
  const reflectHistory = () => {
    const holding = history.blocked();
    for (const button of liveActions.querySelectorAll<HTMLButtonElement>('button[data-modal-action="undo"],button[data-modal-action="redo"]')) {
      button.disabled = Boolean(versions.current()) || holding;
      button.title = holding ? '等上一次撤销或重做保存；若保存失败，请点立即保存重试。' : '';
    }
  };
  const reflectVersions = () => {
    if (!dialog.isConnected || !versionControls) return;
    const item = versions.current();
    live.hidden = live.inert = select.disabled = Boolean(item);
    liveActions.inert = Boolean(item);
    liveActions.style.display = item ? 'none' : 'contents';
    for (const button of liveActions.querySelectorAll<HTMLButtonElement>('button')) button.disabled = Boolean(item);
    reflectHistory();
    preview.hidden = !item;
    versions.reflect(versionControls);
    notice.innerHTML = versions.notice({ escapeHtml });
    const doc = item?.document;
    previewText.hidden = doc?.text === undefined;
    if (shownVersion !== doc) {
      shownVersion = doc;
      previewText.value = doc?.text ?? '';
      previewText.scrollTop = 0;
      previewText.setSelectionRange(0, 0);
    }
    previewStatus.textContent = !doc ? '' : doc.text === undefined ? '此文件没有可显示的 UTF-8 文本；原始字节不变。'
      : doc.truncated ? '仅显示文件开头 256 KiB。替换仍影响整份文件。' : '';
    if (!item && deferredFile) {
      if (unaccepted || composing) status.textContent = '文件已更新；原输入仍保留。请复制所需内容，再重新选择文件。';
      else { showPaths(select.value); showFile(); showRevision(); }
    }
  };
  versionControls?.addEventListener('click', event => {
    const control = event.target instanceof Element ? event.target.closest<HTMLButtonElement>('[data-author-version]') : null;
    const action = control && !control.disabled ? authorRawFileVersionAction(control) : undefined;
    if (!action) return;
    if (action === 'use') { void versions.use(reflectVersions); return; }
    if (action === 'cancel') { versions.cancel(reflectVersions); return; }
    if (action === 'current') { versions.clear(); reflectVersions(); return; }
    const path = select.value;
    if (!path || !canEdit() || copies.get(id) !== copy) return;
    if (composing) { status.textContent = '请先完成当前输入，再查看历史版本。'; return; }
    const epoch = copies.authorSnapshot(id)?.root?.recordEpoch;
    const same = () => dialog.isConnected && canEdit() && select.value === path && copies.authorSnapshot(id)?.root?.recordEpoch === epoch;
    versions.choose(action, { runtime, copy, path, isCurrent: same,
      replacementBlocked: () => composing || unaccepted ? '请先处理此文件编辑框中尚未提交的输入。' : undefined,
      onChanged: next => {
        changed = true;
        if (same() && copies.get(id) === next) { copy = next; deferredFile = true; }
      } }, reflectVersions);
  });
  const openMarkdown = dialog.querySelector<HTMLButtonElement>('[data-workbench-open-markdown]');
  const markdownProvider = ctrl.markdownProvider();
  const openInWorkbench = (record: string, path: string) => {
    const epoch = copies.authorSnapshot(record)?.root?.recordEpoch;
    if (!editable() || !dialog.isConnected || !epoch || !markdownProvider
      || ctrl.markdownProvider() !== markdownProvider
      || !ctrl.openResource(markdownRequest(record, epoch, path))) return false;
    if (dialog.isConnected) ctrl.modal.close();
    return true;
  };
  openMarkdown?.addEventListener('click', () => {
    if (!editable()) return;
    const stamp = copies.savedStamp(id);
    if (!stamp?.files.some(file => file.path === select.value)) {
      status.textContent = '请先保存新建的 Markdown 文件再打开工作台标签。';
      return;
    }
    if (!openInWorkbench(id, select.value)) status.textContent = 'Markdown 工作台入口已失效，原文件未修改。';
  });
  const capsulePanel = dialog.querySelector<HTMLDetailsElement>('[data-author-switch-drafts]');
  if (capsulePanel && runtime.listAuthorSwitchRecovery) {
    const rows = capsulePanel.querySelector<HTMLElement>('[data-author-switch-rows]')!;
    const notice = capsulePanel.querySelector<HTMLElement>('[data-author-switch-status]')!;
    const refresh = async () => {
      const capsules = await runtime.listAuthorSwitchRecovery!(id);
      if (!dialog.isConnected || !canEdit()) return;
      rows.replaceChildren();
      capsulePanel.hidden = !capsules.length;
      for (const capsule of capsules) {
        const row = document.createElement('div');
        const label = document.createElement('p');
        label.textContent = `工作 r${capsule.stamp.revision} · ${capsule.paths.length} 个文件 · ${capsule.unfinishedCount} 个未提交输入`
          + (capsule.orphaned ? ' · 原作者记录已不在' : '');
        row.append(label);
        const addButton = (name: string, run: () => Promise<void>) => {
          const button = document.createElement('button');
          button.type = 'button';
          button.className = 'mini-action';
          button.textContent = name;
          button.addEventListener('click', () => {
            if (!editable()) return;
            button.disabled = true;
            void run().catch(error => { if (dialog.isConnected) notice.textContent = error instanceof Error ? error.message : String(error); })
              .finally(() => { button.disabled = false; });
          });
          row.append(button);
        };
        if (!capsule.orphaned && runtime.restoreAuthorSwitchRecovery) addButton('恢复到工作文件', async () => {
          const result = await runtime.restoreAuthorSwitchRecovery!(capsule.stamp, () => dialog.isConnected && editable());
          if (!dialog.isConnected || !canEdit()) return;
          notice.textContent = '草稿已恢复，核对后可保存。封存原件仍在。';
          if (result.unfinished?.fields.length) {
            const original = document.createElement('textarea');
            original.readOnly = true;
            original.value = result.unfinished.fields.map(field => field.path + '#' + field.documentPointer + '\n' + field.raw).join('\n\n');
            original.setAttribute('aria-label', '恢复的未提交输入，供复制');
            notice.append(original);
          }
        });
        if (runtime.exportAuthorSwitchRecovery) addButton('下载恢复材料', async () => {
          const bytes = await runtime.exportAuthorSwitchRecovery!(capsule.stamp);
          if (canEdit()) downloadBytes(bytes, `author-draft-r${capsule.stamp.revision}.zip`, 'application/zip');
        });
        if (runtime.discardAuthorSwitchRecovery) addButton('丢弃封存草稿', async () => {
          if (!window.confirm('丢弃这份封存草稿？已保存文件不会改变。')) return;
          if (!await runtime.discardAuthorSwitchRecovery!(capsule.stamp)) throw new Error('草稿已变化，未丢弃。');
          await refresh();
        });
        rows.append(row);
      }
    };
    void refresh().catch(error => {
      if (!dialog.isConnected) return;
      capsulePanel.hidden = false;
      notice.textContent = '无法读取切换草稿：' + String(error);
    });
  }
  const textError = dialog.querySelector<HTMLElement>('[data-working-text-error]')!;
  const markdownPath = dialog.querySelector<HTMLInputElement>('[data-working-markdown-path]');
  const deleteMarkdown = dialog.querySelector<HTMLButtonElement>('[data-modal-action="delete-markdown"]');
  bindAuthorConflictControls(dialog, copies, id, undefined, editable);
  const openFile = (path: string): boolean => {
    if (!copy.baseline.some(file => file.path === path)) return false;
    select.value = path;
    showFile();
    return true;
  };
  const loaded = (record: string) => !ctrl.blocked()
    && (runtime.getRunningPackSources?.().some(source => source.packRecordId === record) ?? false);
  let memberRequest = 0;
  const openMember = async (record: string, address: AuthorAddress): Promise<boolean> => {
    const request = ++memberRequest;
    const currentNavigation = ctrl.prepareNavigation();
    const originPath = select.value;
    const current = () => currentNavigation() && request === memberRequest && select.value === originPath && dialog.isConnected && editable() && loaded(record);
    if (!current()) return false;
    if (!copies.authorSnapshot(record) && runtime.canOpenAuthorFilePack(record)) {
      await runtime.openAuthoringWorkingView(record, current);
    }
    if (address.table && address.id && ctrl.editorOpen()) {
      // A declaration bookmark follows its key after a move. Only ordinary file bookmarks require path continuity.
      const sourceCopy = copies.get(record);
      if (!sourceCopy) return false;
      await readWorkingProject(sourceCopy);
      if (!current() || copies.get(record) !== sourceCopy) return false;
      if (!ctrl.openDeclaration(record, address.table, address.id, undefined, true)) return false;
      if (dialog.isConnected) ctrl.modal.close();
      return true;
    }
    const preview = copies.authorSnapshot(record);
    if (!current() || !preview?.root) return false;
    const { memberIndex } = await readAuthorOrganization(preview);
    const target = memberIndex.resolve(address)?.address;
    if (!current() || copies.authorSnapshot(record) !== preview || !target || target.path !== address.path) return false;
    if (record === id) return openFile(target.path);
    const sourceCopy = copies.get(record);
    if (!sourceCopy?.baseline.some(file => file.path === target.path)) return false;
    ctrl.modal.close();
    openFiles(ctrl, runtime, sourceCopy, target.path, () => loaded(record));
    return true;
  };
  const refreshOrganization = authorFiles
    ? bindAuthorOrganization(dialog, copies, id, select, openFile, openMember, editable, escapeHtml, loaded,
      (record, path, from, through) => runtime.authorPathContinues(record, path, from, through))
    : undefined;
  let writing = false;
  let statusRequest = 0;
  const showRevision = (): void => {
    if (history.owns(copy)) return;
    const request = ++statusRequest;
    const snapshot=copy,path=select.value;
    void showPackWorkState(status, () => runtime.readPackWorkStates([id]), () => dialog.isConnected&&editable()&&copy===snapshot&&select.value===path&&request===statusRequest);
  };
  const showFile = (): void => {
    composing = unaccepted = deferredFile = false;
    if (openMarkdown) openMarkdown.disabled = !isWorkingMarkdown(select.value);
    refreshOrganization?.();
    const file = copy.baseline.find(entry => entry.path === select.value)!;
    const markdown = isWorkingMarkdown(file.path);
    const invalidEncoding = authorFiles && (markdown || editableWorkingFile(file.path)) && Boolean(file.blob);
    if (deleteMarkdown) deleteMarkdown.hidden = !markdown;
    text.readOnly = !isWritable(file.path) || invalidEncoding && markdown
      || Boolean(authorFiles && copy.fieldInputs?.some(input => input.path === file.path));
    textError.hidden = !invalidEncoding;
    if (invalidEncoding) {
      text.value = '';
      textError.textContent = `[${file.path}] 文件含无效 UTF-8 字节，原始文件已保留。`;
      if (markdown) return;
    }
    const textual = /\.(json|txt|md|svg|csv|xml|ya?ml)$/i.test(file.path);
    text.value = (file.blob || typeof file.content !== 'string') && !textual
      ? '二进制文件' : workingFileText(copy, file);
    if (file.blob && textual) {
      const shown = copy;
      void file.blob.text().then(value => {
        if (!dialog.isConnected || select.value !== file.path || copy !== shown || unaccepted || composing) return;
        if (versions.current()) { deferredFile = true; return; }
        text.value = value;
      });
    }
  };
  const showPaths = (path?: string): void => {
    select.replaceChildren(...copy.baseline.map(file => {
      const option = document.createElement('option');
      option.value = file.path;
      option.textContent = file.path;
      return option;
    }));
    select.value = path && copy.baseline.some(file => file.path === path) ? path
      : copy.baseline.find(file => isWritable(file.path))?.path ?? copy.baseline[0].path;
  };
  const history = createAuthorEditorHistory(copies, id, {
    current: expected => dialog.isConnected && editable() && (!expected || copies.get(id) === expected && copy === expected),
    accept: (next, path) => {
      const selectedPath = select.value;
      const pathsChanged = copy.baseline !== next.baseline;
      copy = next;
      if (pathsChanged) showPaths(next.baseline.some(file => file.path === selectedPath) ? selectedPath : path);
      showFile();
    },
    announce: message => { statusRequest++; status.textContent = message; reflectHistory(); },
  });
  const unsubscribe = copies.subscribe(id, next => {
    if (writing || !dialog.isConnected) return;
    const pathsChanged = copy.baseline !== next.baseline;
    copy = next;
    if (versions.current() || unaccepted || composing) {
      deferredFile = true;
      reflectVersions();
      return;
    }
    if (pathsChanged) showPaths(select.value);
    showFile();
    showRevision();
    reflectVersions();
  });
  const unsubscribePersistence = copies.subscribePersistence(id, (saved, error) => {
    if (history.owns(copy) || copy !== saved || !dialog.isConnected || !editable()) return;
    if (error) {
      statusRequest++;
      status.textContent = `保存失败：${String(error instanceof Error ? error.message : error)}`;
    } else { showRevision(); refreshOrganization?.(); }
  });
  showPaths(initialPath);
  select.addEventListener('change', () => { versions.clear(); showFile(); reflectVersions(); });
  const recordInput = () => {
    if (text.readOnly || versions.current()) return;
    if (deferredFile) { status.textContent = '文件已更新；你的输入仍保留。请复制所需内容，再重新选择文件。'; return; }
    if (!canEdit()) { status.textContent = '数据包来源已变化，请从数据包管理重新打开。'; return; }
    writing = true;
    try { copy = copies.writeFrom(copy, [{ path: select.value, text: text.value }]); changed = true; unaccepted = false; }
    catch (error) { unaccepted = true; status.textContent = String(error instanceof Error ? error.message : error); return; }
    finally { writing = false; }
    showRevision();
  };
  text.addEventListener('input', event => {
    if (!(event instanceof InputEvent) || !event.isComposing) recordInput();
  });
  text.addEventListener('compositionstart', () => { composing = true; });
  text.addEventListener('compositionend', () => { composing = false; recordInput(); });
  showFile();
  showRevision();
  reflectVersions();
  if (source) {
    text.focus();
    const range = source.pointer && jsonSourceRange(text.value, source.pointer);
    if (range) text.setSelectionRange(...range);
    else if (source.pointer && textError.hidden) {
      textError.hidden = false;
      textError.textContent = `已打开 ${source.path}；原文不能精确定位 ${source.pointer}。`;
    }
  }
}
