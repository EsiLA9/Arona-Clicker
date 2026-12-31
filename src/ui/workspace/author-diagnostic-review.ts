import type { AuthorDiagnosticActions } from './author-file-actions';
import { planContentChange, applyContentChange, recheckContentMove, type ContentChangeIntent, type ContentChangePlan } from '../../data-services/authoring/content-change-plan';
import type { ContentDiagnostic, ContentQuery, DiagnosticLocation, ContentRow, QueryPage } from '../../data-services/authoring/content-query';
import { editableWorkingFile, type PackWorkingCopy } from '../../data-services/datapack/working-copy';
import type { PackConfigurationDraft } from '../../data-services/datapack/pack-manager';
import { escapeHtml } from '../presentation/view-format';
import { openAuthorNavi } from './author-navi';
import type { NaviRow } from './author-navi-query';
import type { WorkbenchContentRuntime } from './pack-working-files';

const batch = 40;
const movePageSize = 200;
type MoveCandidate = { readonly row: ContentRow; readonly path: string; readonly fields: readonly string[] };
const sameOccurrence = (a: ContentRow | undefined, b: ContentRow): boolean => !!a
  && a.at.reportId === b.at.reportId && a.at.sourceSlot === b.at.sourceSlot && a.at.occurrenceId === b.at.occurrenceId;
const moveWords = (input: string) => input.trim().toLocaleLowerCase().split(/\s+/u).filter(Boolean);
let nextReview = 0;
const fieldLabels: Readonly<Record<string, string>> = {
  storyId: '关联剧情', initId: '所属世界', areaId: '区域', spotId: '地点', id: 'ID', name: '名称', version: '版本',
};
const message = (error: unknown) => error instanceof Error ? error.message : String(error);
const fieldName = (point?: string) => point ? fieldLabels[point.split('/').at(-1) ?? ''] : undefined;

export function authorDiagnosticSummary(issue: ContentDiagnostic): { heading: string; impact: string; next: string } {
  const label = fieldName(issue.location?.pointer ?? issue.documentPointer);
  if (issue.reference) {
    const type = label ?? '引用';
    switch (issue.reference.status) {
      case 'missing': return { heading: type + '找不到目标', impact: '这项内容无法连到它原本指向的对象。', next: '打开原文检查目标 ID，或者选一个明确存在的目标。' };
      case 'ambiguous': return { heading: type + '有多个来源', impact: '存在同 ID 的候选，不能猜用哪一份。', next: '核对列出的来源，处理重复定义或改用明确的目标。' };
      default: return { heading: type + '尚未核实', impact: '已读取的信息不足，不能判断它失效。', next: '先核对未读取的来源，然后重新检查。' };
    }
  }
  const code = issue.code ?? '';
  if (code.includes('duplicate') || code.includes('conflict')) return {
    heading: label ? label + '重复或冲突' : '发现重复或冲突的定义',
    impact: '程序不能安全地替你挑选应保留的内容。', next: '对照文件和相关位置，保留正确的一项后重新检查。',
  };
  if (issue.stage === 'decode' || /^(?:package|file|json)\./.test(code)) return {
    heading: '文件没有读完整', impact: '这个文件里的部分内容没有参与检查。',
    next: '按下方位置打开原文，修正文件后重新检查；不要从报告里猜值。',
  };
  if (code.includes('depend')) return {
    heading: '依赖包尚未就绪', impact: '依赖它的内容还无法确认。',
    next: '先到数据包页面核对依赖和启用状态，再回来检查。',
  };
  return {
    heading: label ? label + '需要核对' : '有一处内容需要核对',
    impact: issue.blocks === 'package' ? '这项问题会阻止此包完成准备。' : '这项检查有结果，但没有证明整个包能用于游戏。',
    next: '按文件位置检查这项内容；需要具体原因时可展开技术详情。',
  };
}

/** The classic dialog and the Workbench tool mount the very same pinned report and confirmation. */
export function openAuthorDiagnosticReview(ctrl: AuthorDiagnosticActions, runtime: WorkbenchContentRuntime, recordId: string,
  selection: PackConfigurationDraft, owner: () => boolean): void {
  if (!owner() || !runtime.openWorkingContentQuery || !runtime.getEditorPackSources?.().some(row=>row.packRecordId===recordId && row.editingMode==='editing')) return;
  let dispose: (() => void) | undefined;
  const panel = ctrl.modal.open({
    title: '整理与检查', appearance: 'editor',
    body: '<div data-author-review-host></div>',
    footer: '<button type="button" class="mini-action modal-close">关闭</button>',
    onClose: () => dispose?.(),
  });
  dispose = mountAuthorDiagnosticReview(ctrl, runtime, recordId, selection, panel.querySelector<HTMLElement>('[data-author-review-host]')!, owner);
}

export function mountAuthorDiagnosticReview(ctrl: AuthorDiagnosticActions, runtime: WorkbenchContentRuntime, recordId: string,
  selection: PackConfigurationDraft, root: HTMLElement, owner: () => boolean): () => void {
  const events = new AbortController();
  const signal = events.signal;
  let query: ContentQuery | undefined;
  let generation = 0;
  let busy = false;
  let ready: Extract<ContentChangePlan, { status: 'ready' }> | undefined;
  let closePicker: (() => void) | undefined;
  let repair: ContentRow | undefined;
  let move: ContentRow | undefined;
  let locationList: DiagnosticLocation[] = [];
  let fixes: ContentRow[] = [];
  let moveCandidates: readonly MoveCandidate[] | undefined;
  let moves: MoveCandidate[] = [];
  let moveOverflow = false;
  let lastSearch: string | undefined;
  let composingSearch = false;
  let nextPage: (() => void) | undefined;
  const sourceRevision=runtime.getRunningPackRevision?.();
  const live = () => !signal.aborted && root.isConnected && owner()
    && runtime.getRunningPackRevision?.()===sourceRevision
    && !!runtime.getEditorPackSources?.().some(row=>row.packRecordId===recordId && row.editingMode==='editing');
  function closeReport(): void {
    generation++; closePicker?.(); closePicker = undefined; query?.close(); query = undefined;
    moveCandidates = undefined; moves = []; moveOverflow = false; lastSearch = undefined;
  }
  function dispose(): void { events.abort(); closeReport(); ready = undefined; }
  if (!live() || !runtime.openWorkingContentQuery) return dispose;
  const destinationList = 'author-move-destinations-' + ++nextReview;
  root.innerHTML = '<div class="editor-author-actions" role="group" aria-label="整理与检查">'
    + '<button type="button" class="mini-action" data-diagnostic-mode="issues" aria-pressed="true">内容检查</button>'
    + '<button type="button" class="mini-action" data-diagnostic-mode="move" aria-pressed="false">移动声明</button>'
    + '<button type="button" class="mini-action" data-diagnostic-action="reload-report">重新检查</button></div>'
    + '<p role="status" data-diagnostic-review-status></p>'
    + '<section data-diagnostic-issues><div data-diagnostic-review-list></div><p data-diagnostic-repair-help hidden></p></section>'
    + '<section data-diagnostic-move hidden><p>把一个声明移到本包的另一个 JSON 文件。不会自动调整剧情目录，也不会替你采用到游戏。</p>'
    + '<label class="editor-author-property">查找要移动的内容<input type="search" data-diagnostic-move-query placeholder="名称、ID 或文件名"></label>'
    + '<div data-diagnostic-move-list></div><label class="editor-author-property">目标文件<input data-diagnostic-move-path'
    + ' list="'+destinationList+'" placeholder="选已有文件，或输入新文件的包内路径"></label><datalist id="'+destinationList+'"></datalist>'
    + '<button type="button" class="mini-action" data-diagnostic-action="preview-move" disabled>预览移动</button></section>'
    + '<section data-diagnostic-confirmation hidden><div data-diagnostic-plan></div>'
    + '<div class="editor-author-actions"><button type="button" class="mini-action" data-diagnostic-action="accept-plan" disabled>确认更改并保存</button>'
    + '<button type="button" class="mini-action" data-diagnostic-action="clear-plan">放弃预览</button></div></section>';
  const status = root.querySelector<HTMLElement>('[data-diagnostic-review-status]')!;
  const issuesPane = root.querySelector<HTMLElement>('[data-diagnostic-issues]')!;
  const list = root.querySelector<HTMLElement>('[data-diagnostic-review-list]')!;
  const repairHelp = root.querySelector<HTMLElement>('[data-diagnostic-repair-help]')!;
  const movePane = root.querySelector<HTMLElement>('[data-diagnostic-move]')!;
  const moveQuery = root.querySelector<HTMLInputElement>('[data-diagnostic-move-query]')!;
  const moveList = root.querySelector<HTMLElement>('[data-diagnostic-move-list]')!;
  const destination = root.querySelector<HTMLInputElement>('[data-diagnostic-move-path]')!;
  const destinationOptions = root.querySelector<HTMLDataListElement>('datalist')!;
  const previewMove = root.querySelector<HTMLButtonElement>('[data-diagnostic-action="preview-move"]')!;
  const confirmation = root.querySelector<HTMLElement>('[data-diagnostic-confirmation]')!;
  const plan = root.querySelector<HTMLElement>('[data-diagnostic-plan]')!;
  const accept = root.querySelector<HTMLButtonElement>('[data-diagnostic-action="accept-plan"]')!;
  const modes = [...root.querySelectorAll<HTMLButtonElement>('[data-diagnostic-mode]')];
  const resetPlan = () => { ready = undefined; accept.disabled = true; confirmation.hidden = true; plan.replaceChildren(); };
  const sourceNames = new Map((runtime.getEditorPackSources?.()??[]).map(entry =>
    [entry.packRecordId, [entry.name, entry.version].filter(Boolean).join(' · ')]));
  const sourceName = (record: string, fallback: string) => sourceNames.get(record) ?? fallback;
  const locationMarkup = (point: DiagnosticLocation) => {
    const shown = escapeHtml([sourceName(point.recordId, point.sourceLabel), point.path].filter(Boolean).join(' · '));
    if (!point.recordEpoch || point.fileToken === undefined) return shown + '（没有可定位的原文件）';
    const slot = locationList.push(point) - 1;
    return shown + ' <button type="button" class="mini-action" data-diagnostic-location="'+slot+'">打开这一处</button>';
  };
  function allRows(report: ContentQuery, view: 'declared' | 'effective', table?: string, limit = 100): ContentRow[] | undefined {
    const rows: ContentRow[] = [];
    let cursor: string | undefined;
    do {
      const page = report.list({ view, table, ...(view === 'declared' && { recordId }) }, { limit, cursor });
      if (page.status !== 'ok' || !page.value.exact) return;
      rows.push(...page.value.rows);
      cursor = page.value.next;
    } while (cursor);
    return rows;
  }
  function staleMoveSearch(reason: string): void {
    moveCandidates = undefined; moves = []; moveOverflow = false; lastSearch = undefined;
    move = undefined; previewMove.disabled = true; resetPlan();
    moveList.textContent = reason;
  }
  function validMoveReport(report: ContentQuery): boolean {
    // Check the pinned report's revision/configuration without rescanning its declarations.
    if (report.dependencies().status === 'ok') return true;
    staleMoveSearch('这份检查已过期或尚未读完整，无法移动。');
    return false;
  }
  function renderMoves(): void {
    const report = query;
    if (!report) { staleMoveSearch('先检查这个包，再选择要移动的内容。'); return; }
    if (!validMoveReport(report)) return;
    const words = moveWords(moveQuery.value);
    const term = words.join(' ');
    if (term === lastSearch) return;
    if (!moveCandidates) {
      const rows = allRows(report, 'declared', undefined, movePageSize);
      if (!rows) { staleMoveSearch('这份检查已过期或尚未读完整，无法移动。'); return; }
      moveCandidates = rows.flatMap((row): MoveCandidate[] => {
        const source = row.source;
        return row.key && source.kind === 'file' && source.writable && source.pointer && /\/\d+$/.test(source.pointer)
          ? [{ row, path: source.path, fields: [row.name, row.key, source.path].map(text => text.toLocaleLowerCase()) }] : [];
      });
    }
    if (lastSearch !== undefined) {
      move = undefined; previewMove.disabled = true; resetPlan();
    }
    const next: MoveCandidate[] = [];
    let overflow = false;
    for (const candidate of moveCandidates) {
      if (!words.every(word => candidate.fields.some(field => field.includes(word)))) continue;
      if (next.length === batch) { overflow = true; break; }
      next.push(candidate);
    }
    const unchanged = lastSearch !== undefined && overflow === moveOverflow
      && next.length === moves.length && next.every((item, index) => item === moves[index]);
    lastSearch = term; moveOverflow = overflow; moves = next;
    if (unchanged) { reflectMoveSelection(); return; }
    moveList.innerHTML = (overflow ? '<p>先显示 '+batch+' 条。可继续输入名称或文件名缩小范围。</p>' : '')
      + (moves.length ? '<ul>' + moves.map(({row, path}, index) => '<li><button type="button" class="mini-action" data-diagnostic-move-row="'+index
        +'" aria-pressed="'+String(sameOccurrence(move, row))+'">' + escapeHtml(row.name || row.key || row.table) + '</button> '
        + escapeHtml(path) + '</li>').join('') + '</ul>' : '<p>没有找到可以从文件中移动的声明。</p>');
  }
  function reflectMoveSelection(): void {
    for (const button of moveList.querySelectorAll<HTMLButtonElement>('[data-diagnostic-move-row]')) {
      const row = moves[Number(button.dataset.diagnosticMoveRow)]?.row;
      const pressed = String(!!row && sameOccurrence(move, row));
      if (button.getAttribute('aria-pressed') !== pressed) button.setAttribute('aria-pressed', pressed);
    }
  }
  function showPlan(intent: ContentChangeIntent, detail: string): void {
    resetPlan();
    if (!query || busy || !live()) return;
    const result = planContentChange(runtime.workingCopies, query, intent);
    confirmation.hidden = false;
    if (result.status !== 'ready') {
      plan.textContent = result.status === 'noop' ? '内容已经是这个样子，没有更改。' : result.reasons.join('；');
      return;
    }
    ready = result;
    plan.innerHTML = '<h3>还没有写入文件</h3><p>' + escapeHtml(detail) + '</p>'
      + (result.rewrites.length ? '<ul>' + result.rewrites.map(row => '<li><small>' + escapeHtml(row.path) + '</small> '
        + escapeHtml(row.before) + ' → ' + escapeHtml(row.after) + '</li>').join('') + '</ul>' : '')
      + '<p>确认后只保存作者工作稿。游戏中的版本不会改变。</p>';
    accept.disabled = false;
  }
  async function load(): Promise<void> {
    closeReport();
    const issued = generation;
    const current = () => live() && issued === generation;
    delete root.dataset.diagnosticReady;
    resetPlan(); nextPage = undefined; repair = undefined; move = undefined; previewMove.disabled = true;
    repairHelp.hidden = true; list.replaceChildren(); moveList.replaceChildren(); destination.value = '';
    destinationOptions.replaceChildren();
    status.textContent = '正在检查当前数据包与所选来源…';
    try {
      if (runtime.canOpenAuthorFilePack?.(recordId) && !runtime.workingCopies.get(recordId)) {
        await runtime.openAuthoringWorkingView(recordId, current);
      }
      if (!current()) return;
      const paths = runtime.workingCopies.get(recordId)?.baseline ?? [];
      destinationOptions.replaceChildren(...paths.filter(file => editableWorkingFile(file.path)).map(file => {
        const option = root.ownerDocument.createElement('option'); option.value = file.path; return option;
      }));
      // The service also includes the selected packages. Do not let unrelated disabled packages pollute this check.
      const result = await runtime.openWorkingContentQuery!([recordId], selection);
      if (!current()) { if (result.kind === 'ready') result.query.close(); return; }
      if (result.kind !== 'ready') { status.textContent = '这次没有完成检查：' + result.reason; return; }
      const report = query = result.query;
      const issues = report.diagnostics({ limit: batch });
      if (issues.status !== 'ok') { status.textContent = '这份检查已过期，请重新检查。'; return; }
      locationList = []; fixes = [];
      const stack = document.createElement('ol');
      const more = document.createElement('button');
      more.type = 'button'; more.className = 'mini-action'; more.dataset.diagnosticMore = '';
      more.textContent = '查看后续问题';
      list.append(stack, more);
      const renderPage = (page: QueryPage<ContentDiagnostic>) => {
        stack.insertAdjacentHTML('beforeend', page.rows.map(issue => {
          const point = issue.location;
          const found = point?.at && report.at(point.at);
          const row = found && found.status === 'ok' ? found.value.row : undefined;
          const fix = row?.source.kind === 'file' && row.source.writable && row.status === 'effective'
            && ['activeStories', 'passiveStories'].includes(row.table) && issue.reference?.status === 'missing'
            && point?.pointer === row.source.pointer + '/storyId' && issues.coverage.complete ? fixes.push(row) - 1 : undefined;
          const summary = authorDiagnosticSummary(issue);
          const technical = [issue.stage, issue.code, issue.blocks, issue.documentPointer, issue.message].filter(Boolean).join(' · ');
          return '<li><strong>' + escapeHtml(summary.heading) + '</strong>'
            + (row?.key || row?.name ? '<p>内容：'+escapeHtml(row.name || row.key || '')+'</p>' : '')
            + (issue.reference?.value ? '<p>当前引用：'+escapeHtml(issue.reference.value)+'</p>' : '')
            + '<p>位置：' + (point ? locationMarkup(point) : escapeHtml(issue.path) + '（没有可定位的原文件）') + '</p>'
            + '<p>影响：'+escapeHtml(summary.impact)+'</p><p>下一步：'+escapeHtml(summary.next)+'</p>'
            + (fix !== undefined ? '<button type="button" class="mini-action" data-diagnostic-repair="'+fix+'">选择要关联的剧情…</button>' : '')
            + (issue.relatedLocations.length ? '<ul>'+issue.relatedLocations.map(p => '<li>'+locationMarkup(p)+'</li>').join('')+'</ul>' : '')
            + (technical ? '<details><summary>技术详情</summary><code>'+escapeHtml(technical)+'</code></details>' : '') + '</li>';
        }).join(''));
        more.hidden = !page.next;
        const cursor = page.next;
        nextPage = cursor ? () => {
          if (!current() || query !== report) return;
          const next = report.diagnostics({ limit: batch, cursor });
          if (next.status === 'ok') renderPage(next.value);
          else { resetPlan(); status.textContent = '这份检查已过期，请重新检查。'; }
        } : undefined;
      };
      renderPage(issues.value);
      status.textContent = (issues.value.count
        ? '这次检查发现'+(issues.value.exact ? ' ' : '至少 ')+issues.value.count+' 项需要处理或核对。'
        : '这次检查没有发现已核对的问题。' ) + ' 这不是应用到游戏的验证。';
      if (!selection.enabledIds.includes(recordId)) status.textContent += ' 此包当前未启用；未判定它在游戏中会怎样运行。';
      if (!issues.coverage.complete) {
        const notes = document.createElement('ul');
        for (const gap of issues.coverage.gaps) {
          const li = document.createElement('li');
          li.textContent = '未能确认：' + gap.message + (gap.path ? ' · ' + gap.path : '');
          notes.append(li);
        }
        list.append(notes);
      }
      if (!movePane.hidden) renderMoves();
      root.dataset.diagnosticReady = '';
    } catch (error) { if (current()) status.textContent = '这次没有完成检查：' + message(error); }
  }
  async function locate(location: DiagnosticLocation): Promise<void> {
    const issued = generation;
    const current = () => live() && issued === generation;
    if (query?.diagnostics({ limit: 1 }).status !== 'ok' || !location.recordEpoch || location.fileToken === undefined) {
      resetPlan(); status.textContent = '原文件位置已过期，请重新检查。'; return;
    }
    const copies = runtime.workingCopies;
    let copy: PackWorkingCopy | undefined = copies.get(location.recordId);
    try {
      if (!copy && typeof location.fileToken === 'number' && runtime.canOpenAuthorFilePack?.(location.recordId)) {
        copy = await runtime.openAuthoringWorkingView(location.recordId, current);
      }
      if (!current()) return;
      const vector = copy && (typeof location.fileToken === 'number'
        ? copies.isDirty(copy.recordId) ? undefined : copies.savedStamp(copy.recordId)
        : copies.workingFileVector(copy));
      if (!copy || vector?.recordEpoch !== location.recordEpoch
        || !vector.files.some(file => file.path === location.path && file.fileRevision === location.fileToken)) {
        resetPlan(); status.textContent = '这个位置已不可用或文件已变化；没有打开别的文件。请重新检查。'; return;
      }
      if (!ctrl.openExact(runtime, copy, location.path, location.pointer, owner)) {
        status.textContent = '没有打开文件，来源已变化或无法确认。'; return;
      }
      if (current()) { resetPlan(); status.textContent = '已打开确切原文件。如果修改了它，请回来重新检查。'; }
    } catch (error) { if (current()) status.textContent = '没有打开文件：' + message(error); }
  }
  function chooseRepair(row: ContentRow): void {
    resetPlan();
    const report = query;
    const stories = report && allRows(report, 'effective', 'stories');
    if (!report || !stories || report.at(row.at).status !== 'ok') {
      status.textContent = '这份检查已过期，无法核对剧情来源。请重新检查。';
      return;
    }
    const rows: NaviRow[] = stories.flatMap(story => !story.key ? [] : [{
      kind: 'story', value: story.key, label: story.name || story.key, source: story.recordId,
      sourceLabel: sourceName(story.recordId, story.sourceLabel), path: story.source.kind === 'file' ? story.source.path : '',
    }]);
    if (!rows.length) { status.textContent = '没有已经核实、可替换到这条引用的剧情。'; return; }
    repair = row;
    repairHelp.hidden = false; repairHelp.textContent = '正在修复「'+(row.name || row.key)+'」的关联剧情，选中结果只会生成预览。';
    closePicker?.();
    closePicker = openAuthorNavi(rows, 'story', candidate => {
      if (!live() || busy || query !== report || repair !== row) return false;
      const effective = report.effective({ table: 'stories', key: candidate.value });
      if (effective.status !== 'ok' || effective.value.status !== 'one' || effective.value.row.recordId !== candidate.source) return false;
      showPlan({ kind:'repair-entry-story', occurrence: row.at, newKey: candidate.value },
        '把「'+(row.name || row.key)+'」的关联剧情改为「'+candidate.label+'」。');
      return true;
    }, undefined, () => live() && !busy && query === report && repair === row);
  }
  async function apply(): Promise<void> {
    if (!ready || busy || !live()) return;
    let applyPlan = ready;
    const report = query;
    const picked = move;
    const intent = applyPlan.intent;
    resetPlan();
    busy = true;
    let checked: ContentQuery | undefined;
    try {
      if (intent.kind === 'move-declaration' && report && !report.closed && report.at(applyPlan.target.at).status !== 'ok') {
        status.textContent = '正在核对同一声明和两个文件…';
        const result = await runtime.openWorkingContentQuery!([recordId], selection);
        if (result.kind === 'ready') checked = result.query;
        if (!live() || query !== report) return;
        if (move !== picked || destination.value.trim() !== intent.destinationPath) {
          status.textContent = '移动目标已变更，没有写入文件。';
          return;
        }
        if (!checked) throw new Error('这次没能重新核对原文件，请重新检查。');
        const plan = recheckContentMove(runtime.workingCopies, applyPlan, checked);
        if (plan.status !== 'ready') throw new Error(plan.status === 'blocked' ? plan.reasons.join('；') : '原位置已变化，请重新预览。');
        applyPlan = plan;
      }
      const next = applyContentChange(runtime.workingCopies, applyPlan);
      status.textContent = '更改已提交给存储，正在等保存结果…';
      try { await runtime.workingCopies.flush(next); }
      catch (error) {
        if (live()) status.textContent = '工作稿仍保留，但没收到保存确认。请到工作文件查看：' + message(error);
        return;
      }
      if (live()) {
        await load();
        if (live()) status.textContent += ' 更改已保存，可在工作文件中一次撤销。';
      }
    } catch (error) { if (live()) status.textContent = '未写入：' + message(error); }
    finally { checked?.close(); busy = false; }
  }
  root.addEventListener('click', event => {
    if (!live() || busy || !(event.target instanceof Element)) return;
    const mode = event.target.closest<HTMLButtonElement>('[data-diagnostic-mode]')?.dataset.diagnosticMode;
    if (mode) {
      closePicker?.(); closePicker = undefined; resetPlan(); repairHelp.hidden = true;
      issuesPane.hidden = mode !== 'issues'; movePane.hidden = mode !== 'move';
      modes.forEach(button => button.setAttribute('aria-pressed', String(button.dataset.diagnosticMode === mode)));
      if (!movePane.hidden) renderMoves();
      return;
    }
    if (event.target.closest('[data-diagnostic-more]')) { nextPage?.(); return; }
    const chosen = event.target.closest<HTMLButtonElement>('[data-diagnostic-repair]')?.dataset.diagnosticRepair;
    if (chosen !== undefined && fixes[Number(chosen)]) { chooseRepair(fixes[Number(chosen)]); return; }
    const place = event.target.closest<HTMLButtonElement>('[data-diagnostic-location]')?.dataset.diagnosticLocation;
    if (place !== undefined && locationList[Number(place)]) { void locate(locationList[Number(place)]); return; }
    const selected = event.target.closest<HTMLButtonElement>('[data-diagnostic-move-row]');
    if (selected) {
      if (movePane.hidden || !moveList.contains(selected) || !query || !validMoveReport(query)) return;
      move = moves[Number(selected.dataset.diagnosticMoveRow)]?.row;
      previewMove.disabled = !move;
      resetPlan(); reflectMoveSelection(); destination.focus(); return;
    }
    const action = event.target.closest<HTMLButtonElement>('[data-diagnostic-action]')?.dataset.diagnosticAction;
    if (action === 'reload-report') void load();
    if (action === 'accept-plan') void apply();
    if (action === 'clear-plan') resetPlan();
    if (action === 'preview-move' && move?.source.kind === 'file') {
      const path = destination.value.trim();
      if (!path || !editableWorkingFile(path)) { resetPlan(); status.textContent = '请输入目标 JSON 文件的完整包内路径。'; return; }
      showPlan({ kind:'move-declaration', occurrence: move.at, destinationPath:path },
        '将「'+(move.name || move.key)+'」从 '+move.source.path+' 移到 '+path+'。两份文件的 JSON 排版可能更新；ID 不改。');
    }
  }, { signal });
  moveQuery.addEventListener('compositionstart', () => { composingSearch = true; }, { signal });
  moveQuery.addEventListener('compositionend', () => { composingSearch = false; if (live() && !movePane.hidden) renderMoves(); }, { signal });
  moveQuery.addEventListener('input', event => {
    if (live() && !movePane.hidden && !composingSearch && !(event instanceof InputEvent && event.isComposing)) renderMoves();
  }, { signal });
  destination.addEventListener('input', resetPlan, { signal });
  void load();
  return dispose;
}
