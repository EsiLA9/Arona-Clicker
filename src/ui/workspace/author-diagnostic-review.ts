import { planContentChange, applyContentChange, type ContentChangePlan } from '../../data-services/authoring/content-change-plan';
import type { ContentDiagnostic, ContentQuery, DiagnosticLocation, ContentRow, QueryPage } from '../../data-services/authoring/content-query';
import type { PackWorkingCopy } from '../../data-services/datapack/working-copy';
import type { PackConfigurationDraft } from '../../data-services/datapack/pack-manager';
import type { UIController } from '../controller/controller';
import { escapeHtml } from '../runtime/context';
import { openExactPackWorkingFile, type WorkbenchContentRuntime } from './pack-working-files';

export function openAuthorDiagnosticReview(ctrl: UIController, runtime: WorkbenchContentRuntime, recordId: string,
  selection: PackConfigurationDraft, owner: () => boolean): void {
  if (!owner() || !runtime.openWorkingContentQuery) return;
  let query: ContentQuery | undefined;
  let generation = 0;
  let busy = false;
  let ready: Extract<ContentChangePlan, { status: 'ready' }> | undefined;
  const panel = ctrl.modal.open({
    title: '内容诊断与修复预览', appearance: 'editor',
    body: `<p role="status" data-diagnostic-review-status>正在读取作者报告…</p><div data-diagnostic-review-list></div>
      <section><h3>经核对的 Story ID 修复</h3><label>声明来源<select data-diagnostic-story></select></label>
      <label>完整新 ID<input data-diagnostic-new-id spellcheck="false"></label>
      <button type="button" data-diagnostic-preview>预览改名及影响</button><div data-diagnostic-plan></div></section>`,
    footer: '<button type="button" data-modal-action="reload-report">重新读取</button><button type="button" data-modal-action="accept-plan" disabled>提交所示更改</button><button class="modal-close">关闭</button>',
    onClose: () => { generation++; query?.close(); ready = undefined; },
    onAction: action => {
      if (!live() || busy) return;
      if (action === 'reload-report') void load();
      if (action === 'accept-plan') void apply();
    },
  });
  const live = () => panel.isConnected && owner();
  const status = panel.querySelector<HTMLElement>('[data-diagnostic-review-status]')!;
  const list = panel.querySelector<HTMLElement>('[data-diagnostic-review-list]')!;
  const story = panel.querySelector<HTMLSelectElement>('[data-diagnostic-story]')!;
  const newId = panel.querySelector<HTMLInputElement>('[data-diagnostic-new-id]')!;
  const preview = panel.querySelector<HTMLButtonElement>('[data-diagnostic-preview]')!;
  const plan = panel.querySelector<HTMLElement>('[data-diagnostic-plan]')!;
  const accept = panel.querySelector<HTMLButtonElement>('[data-modal-action="accept-plan"]')!;
  let locations: DiagnosticLocation[] = [];
  let stories: ContentRow[] = [];
  let fixes: ContentRow[] = [];
  let repair: ContentRow | undefined;
  let nextPage: (() => void) | undefined;
  const resetPlan = () => { ready = undefined; accept.disabled = true; plan.replaceChildren(); };
  const identity = (point: DiagnosticLocation) =>
    `${point.sourceLabel} · ${point.recordId} · ${point.path}${point.pointer === undefined ? '' : '#' + point.pointer}`;
  const locationMarkup = (point: DiagnosticLocation) => {
    const slot = locations.push(point) - 1;
    return `<code>${escapeHtml(identity(point))}</code>${point.recordEpoch && point.fileToken !== undefined
      ? ` <button type="button" data-diagnostic-location="${slot}">定位原文</button>` : ' · 无已证明的作者文件位置'}`;
  };
  const rowMarkup = (row: ContentRow) => {
    const source = row.source;
    return `<li>${escapeHtml(row.status)} · ${escapeHtml(row.name || row.key || row.table)} · ${source.kind !== 'file'
      ? escapeHtml(row.sourceLabel) + ' · 只读来源'
      : locationMarkup({ recordId: row.recordId, sourceLabel: row.sourceLabel, recordEpoch: row.recordEpoch, path: source.path,
        pointer: source.pointer, fileToken: source.fileToken, at: row.at })}</li>`;
  };
  async function load() {
    const issued = ++generation;
    const current = () => live() && issued === generation;
    query?.close(); query = undefined;
    resetPlan(); nextPage = undefined; repair = undefined; preview.textContent = '预览改名及影响'; list.replaceChildren(); story.replaceChildren(); preview.disabled = true;
    status.textContent = '正在读取作者报告…';
    try {
      if (runtime.canOpenAuthorFilePack?.(recordId) && !runtime.workingCopies.get(recordId)) {
        await runtime.openAuthoringWorkingView(recordId, current);
      }
      if (!current()) return;
      const focus = runtime.getPackCatalog().entries.map(entry => entry.packRecordId ?? entry.id);
      const result = await runtime.openWorkingContentQuery!([...new Set([recordId, ...focus])], selection);
      if (!current()) { if (result.kind === 'ready') result.query.close(); return; }
      if (result.kind !== 'ready') { status.textContent = result.reason; return; }
      const report = query = result.query;
      const issues = report.diagnostics({ limit: 100 });
      const declared = report.list({ view: 'declared', recordId, table: 'stories' }, { limit: 100 });
      if (issues.status !== 'ok' || declared.status !== 'ok') { status.textContent = '报告已变化，请重新读取。'; return; }
      locations = []; fixes = [];
      stories = declared.value.rows.filter(row => row.source.kind === 'file' && row.source.writable && row.key);
      for (const [index, row] of stories.entries()) {
        const option = document.createElement('option');
        option.value = String(index);
        option.textContent = `${row.key} · ${row.source.kind === 'file' ? row.source.path : ''}`;
        story.append(option);
      }
      preview.disabled = !stories.length;
      const stack = document.createElement('ol');
      const more = document.createElement('button');
      more.type = 'button'; more.dataset.diagnosticMore = ''; more.textContent = '继续读取诊断';
      list.append(stack, more);
      const renderPage = (page: QueryPage<ContentDiagnostic>) => {
        stack.insertAdjacentHTML('beforeend', page.rows.map(issue => {
        const point = issue.location;
        const found = point?.at && report.at(point.at);
        const row = found && found.status === 'ok' ? found.value.row : undefined;
        const other = row?.key ? report.candidates({ table: row.table, key: row.key }, { limit: 20 }) : undefined;
        const fix = row?.source.kind === 'file' && row.source.writable && row.status === 'effective'
          && ['activeStories', 'passiveStories'].includes(row.table) && issue.reference?.status === 'missing'
          && point?.pointer === row.source.pointer + '/storyId' ? fixes.push(row) - 1 : undefined;
        return `<li><strong>${escapeHtml([issue.stage, issue.code, issue.blocks].filter(Boolean).join(' · ') || '内容诊断')}</strong>
          <p>${escapeHtml(issue.message)}</p>${fix !== undefined ? `<button type="button" data-diagnostic-repair="${fix}">修复此 Entry 的 Story 引用</button>` : ''}${point ? locationMarkup(point) : escapeHtml(issue.path)}
          ${issue.relatedLocations.length ? '<ul>' + issue.relatedLocations.map(p => '<li>' + locationMarkup(p) + '</li>').join('') + '</ul>' : ''}
          ${other?.status === 'ok' && other.value.count > 1 ? '<details><summary>同 ID 的来源链</summary><ul>'
            + other.value.rows.map(rowMarkup).join('') + '</ul></details>' : ''}</li>`;
        }).join(''));
        more.hidden = !page.next;
        const cursor = page.next;
        nextPage = cursor ? () => {
          if (!current() || query !== report) return;
          const next = report.diagnostics({ limit: 100, cursor });
          if (next.status === 'ok') renderPage(next.value);
          else status.textContent = next.reason;
        } : undefined;
      };
      renderPage(issues.value);

      status.textContent = `报告 ${report.scope.reportId} · ${issues.value.count} 条诊断 · ${issues.coverage.complete ? '覆盖完整' : '部分来源待确认'}`;
      if (declared.value.next) status.textContent += ' · 改名选单仅列前 100 个 Story；其余请从 Story 工具打开。';
      if (!issues.coverage.complete) {
        const notes = document.createElement('ul');
        for (const gap of issues.coverage.gaps) {
          const li = document.createElement('li'); li.textContent = gap.message; notes.append(li);
        }
        list.append(notes);
      }
    } catch (error) { if (current()) status.textContent = String(error); }
  }
  async function locate(location: DiagnosticLocation) {
    const issued = generation;
    const current = () => live() && issued === generation;
    if (query?.diagnostics({ limit: 1 }).status !== 'ok' || !location.recordEpoch || location.fileToken === undefined) {
      status.textContent = '报告或来源位置已过期，请重新读取。'; return;
    }
    const copies = runtime.workingCopies;
    let copy: PackWorkingCopy | undefined = copies.get(location.recordId);
    try {
      // No ID fallback: an unopened source is usable only if its pinned durable file is still the same.
      if (!copy && typeof location.fileToken === 'number' && runtime.canOpenAuthorFilePack?.(location.recordId)) {
        copy = await runtime.openAuthoringWorkingView(location.recordId, current);
      }
      if (!current()) return;
      const vector = copy && (typeof location.fileToken === 'number'
        ? copies.isDirty(copy.recordId) ? undefined : copies.savedStamp(copy.recordId)
        : copies.workingFileVector(copy));
      if (!copy || vector?.recordEpoch !== location.recordEpoch
        || !vector.files.some(file => file.path === location.path && file.fileRevision === location.fileToken)) {
        status.textContent = '该来源不可写或文件版本已变化，请重新读取报告。'; return;
      }
      if (!openExactPackWorkingFile(ctrl, runtime, copy, location.path, location.pointer, owner)) {
        status.textContent = '无法定位该文件；不会打开其他来源。'; return;
      }
      query?.close(); query = undefined; generation++;
    } catch (error) { if (current()) status.textContent = String(error); }
  }
  list.addEventListener('click', event => {
    if (!live() || busy || !(event.target instanceof Element)) return;
    if (event.target.closest('[data-diagnostic-more]')) { nextPage?.(); return; }
    const chosen = event.target.closest<HTMLElement>('[data-diagnostic-repair]');
    if (chosen) {
      repair = fixes[Number(chosen.dataset.diagnosticRepair)];
      if (!repair) return;
      resetPlan();
      status.textContent = '为 ' + repair.key + ' 选择唯一有效的 Story 完整 ID。';
      preview.textContent = '预览修复引用';
      preview.disabled = false;
      newId.focus();
      return;
    }
    const button = event.target.closest<HTMLElement>('[data-diagnostic-location]');
    const location = button && locations[Number(button.dataset.diagnosticLocation)];
    if (location && live() && !busy) void locate(location);
  });
  preview.addEventListener('click', () => {
    resetPlan();
    const row = repair ?? stories[Number(story.value)];
    if (!query || !row || !live() || busy) return;
    const result = planContentChange(runtime.workingCopies, query, { kind: repair ? 'repair-entry-story' : 'rename-story', occurrence: row.at, newKey: newId.value.trim() });
    if (result.status !== 'ready') {
      plan.textContent = result.status === 'noop' ? '输入与原值相同，没有修改。' : result.reasons.join('；');
      return;
    }
    ready = result;
    plan.innerHTML = '<ul>' + result.rewrites.map(row => `<li><code>${escapeHtml(row.path + '#' + row.pointer)}</code>
      ${escapeHtml(row.before)} → ${escapeHtml(row.after)}</li>`).join('') + '</ul><p>' + escapeHtml(result.advisories.join('；')) + '</p>';
    accept.disabled = false;
  });
  story.addEventListener('change', () => { repair = undefined; preview.textContent = '预览改名及影响'; resetPlan(); });
  newId.addEventListener('input', resetPlan);
  async function apply() {
    if (!ready) return;
    const applyPlan = ready;
    resetPlan();
    busy = true;
    try {
      const next = applyContentChange(runtime.workingCopies, applyPlan);
      status.textContent = '已受理这笔更改，正在等待存储回执…';
      try { await runtime.workingCopies.flush(next); }
      catch (error) { if (live()) status.textContent = '工作更改仍保留；持久化未确认，请打开工作文件核查：' + String(error); return; }
      if (live()) {
        await load();
        if (live()) status.textContent += ' · 已保存；可在工作文件中一次撤销。';
      }
    } catch (error) { if (live()) status.textContent = String(error); }
    finally { busy = false; }
  }
  void load();
}
