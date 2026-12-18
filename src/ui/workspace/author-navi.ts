import type { RunningPackSource } from '../../arona-clicker/contracts/runtime/runtime';
import type { AuthoringProjectIndex } from '../../data-services/authoring/authoring-project-index';
import type { StoryDef } from '../../data-services/contracts/story';
import { searchStorySubject, storySearchToken, type StorySearchSubject } from './story-search';

export interface NaviRow {
  kind: string;
  value: string;
  label: string;
  source: string;
  path: string;
  stage?: string;
  sourceLabel?: string;
  occurrence?: string;
  inScope?: boolean;
  disabled?: boolean;
  storySearch?: StorySearchSubject;
}

export function storyNaviRows(packs: readonly RunningPackSource[], record: string,
  index: AuthoringProjectIndex | undefined, readReleased?: (recordId: string) => readonly StoryDef[] | undefined): NaviRow[] {
  const byMod = new Map(packs.map(pack => [pack.modName, pack]));
  const owner = packs.find(pack => pack.packRecordId === record);
  const allowed = new Set<string>();
  function visit(pack: RunningPackSource | undefined): void {
    if (!pack || allowed.has(pack.packRecordId)) return;
    allowed.add(pack.packRecordId);
    for (const dependency of pack.dependencies) visit(byMod.get(dependency));
  }
  if (owner) {
    visit(owner);
    visit(byMod.get('base'));
  }
  const rows = packs.flatMap(pack => {
    const declarations = index?.declarationsForRecord(pack.packRecordId);
    const source = pack.packRecordId;
    const sourceLabel = [pack.name, pack.version && 'v' + pack.version].filter(Boolean).join(' · ');
    const subject = (id: string, label: string, path: string, definition?: StoryDef): StorySearchSubject => ({
      kind: 'story', id, label, definition, sourceKey: source, resourceKey: JSON.stringify([source, 'story', id]),
      metadata: [sourceLabel, source, path],
    });
    if (declarations?.length) return declarations.flatMap(({ declaration }) =>
      declaration.record.table !== 'stories' || !declaration.key ? [] : [{
        kind: 'story', source, sourceLabel, occurrence: declaration.record.occurrenceId, value: declaration.key, label: declaration.name || declaration.key,
        path: declaration.record.source.path, disabled: declaration.state === 'duplicate',
        storySearch: subject(declaration.key, declaration.name || declaration.key, declaration.record.source.path, declaration.record.value as StoryDef),
      }]);
    const released = new Map(readReleased?.(source)?.map(story => [story.id, story]));
    return pack.stories.map(story => ({ kind: 'story', source, sourceLabel, value: story.id, label: story.label, path: '', disabled: false,
      storySearch: subject(story.id, story.label, '', released.get(story.id)) }));
  });
  const counts = new Map<string, number>();
  for (const row of rows) counts.set(row.value, (counts.get(row.value) ?? 0) + 1);
  return rows.map(row => ({
    ...row, inScope: allowed.has(row.source),
    disabled: row.disabled || !allowed.has(row.source) || counts.get(row.value) !== 1,
  }));
}

type NaviSelect = (row: NaviRow) => boolean;

function resultButton(row: NaviRow, select: () => void): HTMLButtonElement {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'story-editor-list-item';
  button.textContent = [row.label, row.value, row.source, row.path, row.stage].filter(Boolean).join(' · ');
  button.onclick = select;
  return button;
}

function bindResultKeys(input: HTMLInputElement, results: HTMLElement): void {
  const navigate = (event: KeyboardEvent) => {
    if (event.isComposing || (event.key !== 'ArrowDown' && event.key !== 'ArrowUp')) return;
    const buttons = [...results.querySelectorAll<HTMLButtonElement>('button:not(:disabled)')];
    if (!buttons.length) return;
    const current = buttons.findIndex(button => button === document.activeElement);
    const next = current < 0 ? (event.key === 'ArrowDown' ? 0 : buttons.length - 1)
      : current + (event.key === 'ArrowDown' ? 1 : -1);
    event.preventDefault();
    event.stopPropagation();
    (buttons[next] ?? input).focus();
  };
  input.addEventListener('keydown', navigate);
  results.addEventListener('keydown', navigate);
}

export function openAuthorNaviDropdown(anchor: HTMLButtonElement, rows: readonly NaviRow[],
  select: (row: NaviRow) => string | undefined, more: (query: string) => void): () => void {
  const doc = anchor.ownerDocument;
  const panel = doc.createElement('span');
  panel.className = 'story-editor-required-flag-options linked-story-quick';
  panel.dataset.authorNaviDropdown = '';
  const input = doc.createElement('input');
  input.type = 'search'; input.autocomplete = 'off';
  input.placeholder = '剧情名称或 ID';
  input.setAttribute('aria-label', '快选关联剧情');
  const results = doc.createElement('span');
  const message = doc.createElement('span');
  message.setAttribute('role', 'status');
  const browse = doc.createElement('button');
  browse.type = 'button'; browse.className = 'mini-action'; browse.textContent = '查看全部结果';
  let closed = false;
  const close = () => {
    if (closed) return;
    closed = true; panel.remove(); anchor.setAttribute('aria-expanded', 'false');
  };
  const restoreFocus = () => {
    // Focus restoration must not reopen or mutate the field.
    if (anchor.isConnected && !anchor.disabled) anchor.focus({ preventScroll: true });
  };
  browse.onclick = () => {
    if (closed) return;
    const query = input.value; close(); more(query);
  };
  const render = () => {
    const matches = naviResults(rows, 'story', input.value).filter(row => !row.disabled).slice(0, 8);
    message.textContent = matches.length ? '' : '没有可选用的剧情。';
    results.replaceChildren(...matches.map(row => {
      const button = resultButton(row, () => {
        if (closed || !panel.isConnected) return;
        const error = select(row);
        if (error) { message.textContent = error; return; }
        close(); restoreFocus();
      });
      button.textContent = row.label;
      const identity = doc.createElement('small');
      identity.textContent = [row.sourceLabel, row.value].filter(Boolean).join(' · ');
      button.append(identity);
      button.title = [row.label, row.sourceLabel, row.value].filter(Boolean).join(' · ');
      return button;
    }));
  };
  panel.addEventListener('input', event => event.stopPropagation());
  panel.addEventListener('click', event => event.stopPropagation());
  input.oninput = event => { if (!(event instanceof InputEvent && event.isComposing)) render(); };
  panel.addEventListener('focusout', event => {
    if (!(event.relatedTarget instanceof Node && panel.contains(event.relatedTarget))) close();
  });
  panel.addEventListener('keydown', event => {
    if (event.key !== 'Escape' || event.isComposing) return;
    event.preventDefault(); event.stopPropagation(); close(); restoreFocus();
  });
  bindResultKeys(input, results);
  panel.append(input, results, message, browse);
  anchor.after(panel); anchor.setAttribute('aria-expanded', 'true');
  render(); input.focus();
  return close;
}

export function naviResults<T extends NaviRow>(rows: readonly T[], kind: string, text: string, stage?: string | null) {
  const needle = text.trim().toLowerCase();
  const rank = (row: T) => Number(row.value.toLowerCase() !== needle);
  const token = storySearchToken(text);
  return rows.filter(row => row.kind === kind && (kind !== 'group' || stage === undefined || (row.stage ?? null) === stage)
    && (!needle || (row.storySearch ? searchStorySubject(row.storySearch, token).length > 0
      : (kind !== 'story' || token.mode === 'text') && [row.value, row.label, row.source, row.path].some(key => key.toLowerCase().includes(needle)))))
    .sort((a,b) => rank(a) - rank(b) || a.label.localeCompare(b.label, 'zh') || a.value.localeCompare(b.value)
      || a.source.localeCompare(b.source) || a.path.localeCompare(b.path));
}

// A synchronous snapshot binds both result views. Validate again at the caller's write boundary.
export function openAuthorNavi(rows: NaviRow[], kind: string, select: NaviSelect,
  stage?: string | null): () => void {
  const panel = document.createElement('dialog');
  panel.dataset.authorNaviDialog = '';
  panel.className = 'editor-modal-panel';
  panel.setAttribute('aria-label', kind === 'group' ? '搜索意群' : '搜索关联剧情');
  panel.addEventListener('keydown', event => {
    if (event.key === 'Escape') event.stopPropagation();
  });
  const input = document.createElement('input');
  input.type = 'search';
  input.setAttribute('aria-label', '名称、ID、来源或路径');
  input.placeholder = '名称、ID、来源或路径';
  const filter = document.createElement('select');
  filter.hidden = kind !== 'group';
  filter.setAttribute('aria-label', '阶段筛选');
  filter.add(new Option('全部阶段', ''));
  filter.add(new Option('未设阶段', 'null'));
  for (const name of new Set(rows.flatMap(r => r.stage ? [r.stage] : []))) filter.add(new Option(name, JSON.stringify(name)));
  filter.value = JSON.stringify(stage) ?? '';
  const list = document.createElement('div');
  const message = document.createElement('p');
  message.setAttribute('role', 'status');
  const cancel = document.createElement('button');
  cancel.textContent = '取消';
  cancel.onclick = () => panel.close();
  panel.append(input, filter, cancel, message, list);
  const render = () => {
    const results = naviResults(rows, kind, input.value, filter.value ? JSON.parse(filter.value) : undefined);
    message.textContent = results.length ? '' : '无匹配结果';
    list.replaceChildren(...results.map(row => {
      const line = document.createElement('div');
      const button = resultButton(row, () => {
        if (select(row)) panel.close();
        else message.textContent = '来源或编辑位置已变化，请重新搜索。';
      });
      button.disabled = Boolean(row.disabled);
      line.append(button);
      return line;
    }));
  };
  input.oninput = filter.onchange = render;
  bindResultKeys(input, list);
  panel.onclose = () => panel.remove();
  document.body.append(panel);
  render();
  panel.showModal();
  input.focus();
  return () => panel.close();
}
