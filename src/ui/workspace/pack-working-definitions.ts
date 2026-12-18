import { AuthorFileVersionSelection, authorVersionAction, authorVersionButtons, authorVersionRow } from './author-file-versions';
import { parseAuthorJsonForRewrite } from '../../data-services/authoring/json-source';
import { createAuthorEditorHistory } from './author-editor-history';
import type { DatapackListField } from '../../data-services/datapack/fragment-parser';
import { changeWorkingDefinitions, resolveWorkingFieldConflict, type WorkingDefinition, type WorkingDefinitionChange } from '../../data-services/datapack/working-definitions';
import { editableWorkingFile, readWorkingProject, type PackWorkingCopy } from '../../data-services/datapack/working-copy';
import type { SourceFile } from '../../data-services/datapack/project-source';
import { showPackWorkState } from './pack-work-state';
import type { UIController } from '../controller/controller';
import { createUIContext, type UIContext } from '../runtime/context';
import type { PackCatalogReadModel } from '../../arona-clicker/contracts/runtime/runtime';
import { openPackWorkingFile, openPackWorkingFiles, type WorkbenchContentRuntime } from './pack-working-files';

const labels = {
  stories: 'Story', activeStories: '主动 Entry', passiveStories: '被动 Entry', storyDirectories: 'Directory',
  inits: 'Init', areas: 'Area', spots: 'Spot',
} as const satisfies Partial<Record<DatapackListField, string>>;
type WorkingTable = keyof typeof labels;
const tables = Object.keys(labels) as WorkingTable[];

export function workingDefinitionButton(ctx: UIContext, recordId: string | undefined,
  table?: WorkingTable | 'entry', id?: string): string {
  if (!recordId || !(ctx.game as Partial<PackCatalogReadModel>).getPackCatalog?.().entries.some(pack =>
    (pack.packRecordId ?? pack.id) === recordId && pack.editingMode === 'editing')) return '';
  const e = ctx.escapeHtml;
  return `<button type="button" class="mini-action" data-working-definitions="${e(recordId)}" data-working-table="${table ?? ''}" data-working-id="${e(id ?? '')}">编辑定义字段</button>`;
}

export function openPackWorkingDefinitions(ctrl: UIController, runtime: WorkbenchContentRuntime,
  packId: string, table?: string, id?: string, canEdit: () => boolean = () => true): void {
  const visibleTables = table === 'entry' ? ['activeStories', 'passiveStories'] as const : tables.filter(key => !table || table === key);
  if (!visibleTables.length || !runtime.getPackCatalog().entries.some(pack => (pack.packRecordId ?? pack.id) === packId && pack.editingMode === 'editing')) return;
  openPackWorkingFiles(ctrl, runtime, packId, copy => openDefinitions(ctrl, runtime, copy, visibleTables, id, canEdit), canEdit);
}

function openDefinitions(ctrl: UIController, runtime: WorkbenchContentRuntime, initial: PackWorkingCopy,
  visibleTables: readonly WorkingTable[], initialId: string | undefined, canEdit: () => boolean): void {
  const copies = runtime.workingCopies;
  const id = initial.recordId;
  const inputChannel = crypto.randomUUID();
  const ctx = createUIContext(ctrl.game);
  const e = ctx.escapeHtml;
  const versions = new AuthorFileVersionSelection();
  const authorFiles = copies.isAuthorView(id);
  let composing = false;
  const unacceptedFields = new Set<string>();
  let refreshDeferred = false;
  let versionSelectable = false;
  let copy = initial;
  let stale = false;
  let awaitingProjection = false;
  let writing = false;
  let changed = false;
  let selected: { recordId: string; revision: number; path: string; table: WorkingTable; id: string; pointer: string; ordinal: number } | undefined;
  let files: { path: string; document: Record<string, unknown>; rows: { table: WorkingTable; id: string; value: WorkingDefinition; pointer: string; ordinal: number }[] }[] = [];
  let readGeneration = 0;
  const save = () => {
    if (history.owns(copy)) return;
    const saving = copy;
    void copies.flush(saving).then(() => { if (copy === saving && !stale) showStatus(); }, error => {
      if (copy === saving) status.textContent = `保存失败：${message(error)}`;
    });
  };
  ctrl.modal.close();
  const dialog = ctrl.modal.open({
    title: '数据包定义字段', appearance: 'editor', width: 960,
    body: '<div class="editor-author-actions"><label>定义 <select data-working-definition-list></select></label>'
      + (authorFiles ? '<span class="editor-author-actions" data-working-definition-version-controls>' + authorVersionButtons(false) + '</span>' : '')
      + '</div><div data-working-definition-version-notice></div><div data-working-definition-version-content></div>'
      + '<div data-working-definition-live><p data-working-definition-address></p><div data-working-definition-fields></div>'
      + '<p role="status" data-working-definition-status></p><p data-working-definition-diagnostics hidden></p></div>',
    footer: '<span data-working-definition-live-actions style="display:contents"><button class="mini-action" data-modal-action="open-file">打开当前文件</button><button class="mini-action" data-modal-action="reload">重新读取</button><button class="mini-action" data-modal-action="undo">撤销编辑</button><button class="mini-action" data-modal-action="redo">重做</button><button class="mini-action" data-modal-action="save">立即保存</button></span><button class="modal-close">完成</button>',
    onClose: () => {
      const reviewing = Boolean(versions.current());
      versions.clear();
      history.dispose(); unsubscribe(); unsubscribePersistence();
      if (changed || !reviewing) save();
    },
    onAction: action => {
      if (versions.current() || awaitingProjection) return;
      if (!canEdit()) { status.textContent = '数据包来源已变化，请从数据包管理重新打开。'; return; }
      if (action === 'open-file') {
        if (stale || !selected || selected.recordId !== copy.recordId || selected.revision !== copy.revision) return;
        const path = selected.path;
        ctrl.modal.close();
        openPackWorkingFile(ctrl, runtime, id, path, canEdit);
        return;
      }
      if (action === 'reload') { copy = copies.get(id) ?? copy; stale = false; refresh(); return; }
      if (stale) return;
      if (action === 'undo' || action === 'redo') {
        writing = true;
        try { history.move(action); } finally { writing = false; }
        return;
      }
      if (action === 'save' && history.retry(copy)) return;
      save();
    },
  });
  const versionControls = dialog.querySelector<HTMLElement>('[data-working-definition-version-controls]');
  const live = dialog.querySelector<HTMLElement>('[data-working-definition-live]')!;
  const liveActions = dialog.querySelector<HTMLElement>('[data-working-definition-live-actions]')!;
  const versionNotice = dialog.querySelector<HTMLElement>('[data-working-definition-version-notice]')!;
  const versionContent = dialog.querySelector<HTMLElement>('[data-working-definition-version-content]')!;
  const list = dialog.querySelector<HTMLSelectElement>('[data-working-definition-list]')!;
  const fields = dialog.querySelector<HTMLElement>('[data-working-definition-fields]')!;
  const address = dialog.querySelector<HTMLElement>('[data-working-definition-address]')!;
  const status = dialog.querySelector<HTMLElement>('[data-working-definition-status]')!;
  const diagnostics = dialog.querySelector<HTMLElement>('[data-working-definition-diagnostics]')!;
  const history = createAuthorEditorHistory(copies, id, {
    current: expected => dialog.isConnected && canEdit() && !stale && (!expected || copies.get(id) === expected && copy === expected),
    accept: (next, _path) => { copy = next; refresh(); },
    announce: message => { statusRequest++; status.textContent = message; },
  });
  const unsubscribe = copies.subscribe(id, next => {
    if (!dialog.isConnected) { unsubscribe(); return; }
    if (writing || next === copy) return;
    stale = true;
    awaitingProjection = false;
    reflectVersions();
    status.textContent = '工作文件已变化，请重新读取后继续编辑。';
  });
  const message = (error: unknown) => error instanceof Error ? error.message : String(error);
  let statusRequest = 0;
  const showStatus = () => {
    if (history.owns(copy)) return;
    const request = ++statusRequest;
    void showPackWorkState(status, () => runtime.readPackWorkStates([id]), () => !stale && request === statusRequest);
  };
  const unsubscribePersistence = copies.subscribePersistence(id, (saved, error) => {
    if (history.owns(copy) || copy !== saved || stale) return;
    if (error) {
      statusRequest++;
      status.textContent = `保存失败：${message(error)}`;
    } else showStatus();
  });
  const hasLocalInput = () => composing || unacceptedFields.size > 0 || Boolean(fields.querySelector<HTMLTextAreaElement>('[data-working-new-value]')?.value.trim());
  let renderedVersion = '';
  const reflectVersions = () => {
    if (!dialog.isConnected || !versionControls) return;
    const item = versions.current();
    live.hidden = live.inert = Boolean(item);
    const blocked = Boolean(item) || awaitingProjection;
    list.disabled = blocked;
    fields.inert = awaitingProjection;
    liveActions.inert = blocked;
    liveActions.style.display = blocked ? 'none' : 'contents';
    for (const button of liveActions.querySelectorAll<HTMLButtonElement>('button')) button.disabled = blocked;
    versions.reflect(versionControls);
    if (!versionSelectable || stale || awaitingProjection) {
      for (const button of versionControls.querySelectorAll<HTMLButtonElement>('[data-author-version="baseline"],[data-author-version="applied"]')) button.disabled = true;
    }
    versionNotice.innerHTML = versions.notice(ctx);
    const content = versions.content(ctx);
    if (renderedVersion !== content) versionContent.innerHTML = renderedVersion = content;
    if (!item && refreshDeferred && !stale && !hasLocalInput()) {
      refreshDeferred = false;
      refresh();
    }
  };
  versionControls?.addEventListener('click', event => {
    const control = event.target instanceof Element ? event.target.closest<HTMLButtonElement>('[data-author-version]') : null;
    const action = control && !control.disabled ? authorVersionAction(control) : undefined;
    if (!action) return;
    if (action === 'use') { void versions.use(reflectVersions); return; }
    if (action === 'cancel') { versions.cancel(reflectVersions); return; }
    if (action === 'current') { versions.clear(); reflectVersions(); return; }
    const owner = selected;
    if (!versionSelectable || stale || !owner || !canEdit() || copies.get(id) !== copy
      || owner.recordId !== copy.recordId || owner.revision !== copy.revision) return;
    if (composing) { status.textContent = '请先完成当前输入，再查看历史版本。'; return; }
    const choice = list.value;
    const epoch = copies.authorSnapshot(id)?.root?.recordEpoch;
    const same = () => dialog.isConnected && canEdit() && selected === owner && list.value === choice
      && copies.authorSnapshot(id)?.root?.recordEpoch === epoch;
    versions.choose(action, { runtime, copy, path: owner.path, isCurrent: same,
      replacementBlocked: () => hasLocalInput() ? '定义表单有未提交的输入，请先处理。' : undefined,
      renderReadOnly: (_ctx, document) => {
        const definition = authorVersionRow(document, owner.table, owner.id);
        return '<p>声明：' + e(owner.id) + '</p><pre data-working-definition-version-row>' + e(JSON.stringify(definition, null, 2)) + '</pre>';
      },
      onChanged: next => {
        if (!same()) return;
        copy = next;
        changed = true;
        stale = refreshDeferred = false;
        awaitingProjection = true;
        status.textContent = '文件已替换，正在读取当前声明…';
        refresh();
      } }, reflectVersions);
  });
  let options: Array<NonNullable<typeof selected>> = [];
  const refresh = () => {
    const snapshot = copy;
    const generation = ++readGeneration;
    void readWorkingProject(snapshot).then(project => {
      if (!dialog.isConnected || !canEdit() || generation !== readGeneration || copy !== snapshot || copies.get(id) !== snapshot) return;
      if (versions.current()) { refreshDeferred = true; return; }
      diagnostics.hidden = !project.diagnostics.length;
      diagnostics.textContent = project.diagnostics.map(item => `${item.path} · ${item.message}`).join(' / ');
      const sourceFiles = project.files.filter((file): file is SourceFile & { raw: Record<string, unknown> } =>
        editableWorkingFile(file.path) && file.raw !== undefined);
      files = sourceFiles.map(file => ({ path: file.path, document: file.raw, rows: project.definitions
        .filter(row => row.source.path === file.path && visibleTables.includes(row.table as WorkingTable)
          && typeof (row.value as { id?: unknown } | null)?.id === 'string' && Boolean((row.value as { id: string }).id))
        .map(row => ({ table: row.table as WorkingTable, id: (row.value as WorkingDefinition).id,
          value: row.value as WorkingDefinition, pointer: row.source.documentPointer!, ordinal: row.ordinal })) }));
      options = files.flatMap(file => file.rows.map(row => ({ recordId: id, revision: snapshot.revision,
        table: row.table, id: row.id, path: file.path, pointer: row.pointer, ordinal: row.ordinal })))
        .sort((a, b) => visibleTables.indexOf(a.table) - visibleTables.indexOf(b.table) || a.ordinal - b.ordinal);
      const previous = selected?.id ?? initialId;
      const index = selected ? options.findIndex(row => row.id === selected?.id && row.path === selected.path && row.table === selected.table)
        : previous ? options.findIndex(row => row.id === previous) : -1;
      list.innerHTML = `<option value="">${previous && index < 0 ? '原定义无法定位 · 选择其他定义' : '选择定义'}</option>` + options.map((row, i) =>
        `<option value="${i}" data-record-id="${e(row.recordId)}" data-revision="${row.revision}" data-path="${e(row.path)}" data-table="${e(row.table)}" data-id="${e(row.id)}" data-pointer="${e(row.pointer)}">${e(`${labels[row.table]} · ${row.id} · ${row.path}`)}</option>`).join('');
      list.value = index >= 0 ? String(index) : '';
      awaitingProjection = false;
      renderFields();
      showStatus();
    }, error => {
      if (dialog.isConnected && generation === readGeneration && copy === snapshot && copies.get(id) === snapshot) {
        if (awaitingProjection) { awaitingProjection = false; stale = true; reflectVersions(); }
        status.textContent = `读取失败：${message(error)}`;
      }
    });
  };
  const renderFields = () => {
    unacceptedFields.clear();
    selected = list.value ? options[Number(list.value)] : undefined;
    const file = files.find(item => item.path === selected?.path);
    const row = file?.rows.find(item => item.table === selected?.table && item.id === selected.id && item.pointer === selected.pointer);
    const conflicts = selected ? files.flatMap(item => item.rows.filter(candidate => candidate.table === selected!.table && candidate.id === selected!.id)
      .map(candidate => `${item.path}#${candidate.pointer}`)) : [];
    const ambiguous = conflicts.length > 1;
    versionSelectable = Boolean(row) && !ambiguous;
    reflectVersions();
    address.textContent = selected ? `读取地址：${selected.recordId} · r${selected.revision} · ${selected.path} · ${selected.table} · ${selected.id} · ${selected.pointer}` : '';
    const pending = (copy.fieldInputs ?? []).map((input, i) => ({ input, i })).filter(({ input }) =>
      visibleTables.includes(input.table as WorkingTable));
    const fieldForm = row && selected ? Object.entries(row.value).map(([name, value]) => {
      const draft = pending.find(({ input }) => input.id === row.id && input.table === row.table && input.path === file?.path && input.field === name)?.input;
      const currentOriginal = JSON.stringify(value);
      const conflict = draft && draft.original !== currentOriginal;
      const asText = typeof value === 'string';
      const raw = draft?.raw ?? (asText ? value : JSON.stringify(value, null, 2));
      const control = asText && name === 'id' ? `<input data-working-field="${e(name)}" data-working-as-text value="${e(raw)}">`
        : `<textarea data-working-field="${e(name)}" ${asText ? 'data-working-as-text' : ''} rows="${asText ? 2 : 4}" spellcheck="false">${e(raw)}</textarea>`;
      const resolution = conflict ? `<p role="alert">${e(name)} 的文件值已被 JSON 编辑更改：${e(currentOriginal ?? '（字段不存在）')}；表单仍保留：${e(draft.raw)}。
        <button type="button" class="mini-action" data-working-input-resolution="use-file" data-working-input-field="${e(name)}">采用文件值</button>
        <button type="button" class="mini-action" data-working-input-resolution="retry-input" data-working-input-field="${e(name)}">基于文件新值重试</button></p>` : '';
      return `<label class="editor-author-property">${e(name)}${asText ? '' : '（JSON）'}${control}</label>${resolution}`;
    }).join('') : '';
    const create = files.length ? `<details><summary>新增定义</summary><label>文件 <select data-working-new-path>${files.map(item => `<option>${e(item.path)}</option>`).join('')}</select></label>
      <label>类型 <select data-working-new-table>${visibleTables.map(key => `<option value="${key}">${labels[key]}</option>`).join('')}</select></label>
      <label>定义 JSON <textarea data-working-new-value rows="5" spellcheck="false"></textarea></label><button type="button" class="mini-action" data-working-add>新增</button></details>` : '';
    fields.innerHTML = `${ambiguous ? `<p role="alert">同包存在重复定义，已阻断编辑：${e(conflicts.join('、'))}</p>` : ''}${ambiguous ? '' : fieldForm}${row && !ambiguous ? '<button type="button" class="mini-action" data-working-remove>删除定义</button>' : ''}${create}` + pending.map(({ input, i }) =>
      `<p>${e(`${input.path} · ${input.id}.${input.field} 的待修正输入：${input.raw}`)} <button type="button" class="mini-action" data-working-discard="${i}">丢弃此输入</button></p>`).join('');
  };
  const write = (edit: WorkingDefinitionChange, updateView = false) => {
    if (stale || awaitingProjection || versions.current()) return;
    if (!canEdit()) { status.textContent = '数据包来源已变化，请从数据包管理重新打开。'; return; }
    if (selected) {
      const matches = files.flatMap(item => item.rows.filter(row => row.table === selected!.table && row.id === selected!.id));
      if (matches.length > 1) { status.textContent = `同包定义 ID 有歧义，已阻断编辑：${matches.map(row => `${row.id} (${row.pointer})`).join('、')}`; return; }
      edit = { ...edit, pointer: selected.pointer };
    }
    writing = true;
    try {
      const next = changeWorkingDefinitions(copies, id, copy.revision, [edit], edit.kind === 'field' ? inputChannel : undefined, copy);
      changed ||= next !== copy;
      copy = next;
      if (edit.kind === 'field') unacceptedFields.delete(edit.field);
      if (selected) {
        selected = { ...selected, revision: copy.revision };
        address.textContent = `读取地址：${selected.recordId} · r${selected.revision} · ${selected.path} · ${selected.table} · ${selected.id} · ${selected.pointer}`;
      }
      if (edit.kind === 'field' && edit.field === 'id' && selected && !copy.fieldInputs?.some(input =>
        input.path === edit.path && input.table === edit.table && input.id === edit.id && input.field === 'id')) {
        selected = { ...selected, id: edit.raw };
      }
      if (updateView) refresh();
      else showStatus();
    } catch (error) {
      if (edit.kind === 'field') unacceptedFields.add(edit.field);
      status.textContent = message(error);
    } finally { writing = false; }
  };
  list.addEventListener('change', refreshSelection);
  function refreshSelection() {
    versions.clear();
    reflectVersions();
    selected = list.value ? options[Number(list.value)] : undefined;
    if (selected) refresh();
    else renderFields();
  }
  fields.addEventListener('compositionstart', () => { composing = true; });
  fields.addEventListener('compositionend', () => { composing = false; });
  fields.addEventListener('input', event => {
    const field = (event.target as HTMLElement).closest<HTMLInputElement | HTMLTextAreaElement>('[data-working-field]');
    if (field && selected) {
      write({ ...selected, kind: 'field', field: field.dataset.workingField!, raw: field.value, asText: field.hasAttribute('data-working-as-text') });
    }
  });
  fields.addEventListener('change', event => {
    const field = (event.target as HTMLElement).closest<HTMLInputElement>('[data-working-field="id"]');
    if (field && selected && !versions.current() && !unacceptedFields.size) refresh();
  });
  fields.addEventListener('click', event => {
    const button = (event.target as HTMLElement).closest<HTMLButtonElement>('button');
    if (!button || stale || awaitingProjection || !canEdit() || versions.current()) return;
    if (button.hasAttribute('data-working-remove') && selected) {
      if (window.confirm(`删除 ${selected.id}？`)) write({ ...selected, kind: 'remove' }, true);
    } else if (button.hasAttribute('data-working-add')) {
      try {
        const path = fields.querySelector<HTMLSelectElement>('[data-working-new-path]')!.value;
        const value = parseAuthorJsonForRewrite(fields.querySelector<HTMLTextAreaElement>('[data-working-new-value]')!.value,
          path) as WorkingDefinition;
        const table = fields.querySelector<HTMLSelectElement>('[data-working-new-table]')!.value as WorkingTable;
        write({ path, table, id: value.id, value, kind: 'add' }, true);
      } catch (error) { status.textContent = message(error); }
    } else if (button.dataset.workingDiscard !== undefined) {
      try {
        writing = true;
        const index = Number(button.dataset.workingDiscard);
        copy = copies.writeFrom(copy, [], copy.fieldInputs?.filter((_, i) => i !== index));
        refresh();
        save();
      } catch (error) { status.textContent = message(error); }
      finally { writing = false; }
    } else if (button.dataset.workingInputResolution && selected) {
      const field = button.dataset.workingInputField;
      if (!field) return;
      writing = true;
      try {
        copy = resolveWorkingFieldConflict(copies, id, copy.revision,
          { path: selected.path, table: selected.table, id: selected.id, field },
          button.dataset.workingInputResolution as 'use-file' | 'retry-input');
        selected = { ...selected, revision: copy.revision };
        refresh();
        save();
      } catch (error) { status.textContent = message(error); }
      finally { writing = false; }
    }
  });
  reflectVersions();
  refresh();
}

export function openLegacyDraftReview(ctrl: UIController, draft: unknown, importDraft?: () => Promise<string>): void {
  const e = createUIContext(ctrl.game).escapeHtml;
  ctrl.modal.close();
  const dialog = ctrl.modal.open({
    title: '历史草稿', appearance: 'editor', width: 960,
    body: `<label>历史草稿 JSON <textarea readonly rows="16" data-legacy-draft-review>${e(JSON.stringify(draft, null, 2))}</textarea></label>
      <p data-legacy-draft-status role="status">${importDraft ? '核对来源后可导入工作副本。' : '可复制原文保留或人工比对。此草稿没有可验证的基础版本。'}</p>`,
    footer: `${importDraft ? '<button class="mini-action" data-modal-action="import-working-draft">导入工作副本</button>' : ''}<button class="modal-close">完成</button>`,
    onAction: () => {
      if (!importDraft) return;
      const button = dialog.querySelector<HTMLButtonElement>('[data-modal-action="import-working-draft"]')!;
      const status = dialog.querySelector<HTMLElement>('[data-legacy-draft-status]')!;
      button.disabled = true;
      void importDraft().then(message => { status.textContent = message; }, error => {
        status.textContent = error instanceof Error ? error.message : String(error);
        button.disabled = false;
      });
    },
  });
}
