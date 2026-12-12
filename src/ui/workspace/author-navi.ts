export interface NaviRow {
  kind: string;
  value: string;
  label: string;
  source: string;
  path: string;
  stage?: string;
  disabled?: boolean;
}

export function naviResults<T extends NaviRow>(rows: readonly T[], kind: string, text: string, stage?: string | null) {
  const needle = text.trim().toLowerCase();
  const rank = (row: T) => Number(row.value.toLowerCase() !== needle);
  return rows.filter(row => row.kind === kind && (kind !== 'group' || stage === undefined || (row.stage ?? null) === stage)
    && [row.value, row.label, row.source, row.path].some(key => key.toLowerCase().includes(needle)))
    .sort((a,b) => rank(a) - rank(b) || a.label.localeCompare(b.label, 'zh') || a.value.localeCompare(b.value)
      || a.source.localeCompare(b.source) || a.path.localeCompare(b.path));
}

// A synchronous snapshot binds both result views. Validate again at the caller's write boundary.
export function openAuthorNavi(rows: NaviRow[], kind: string, select: (row: NaviRow) => boolean,
  stage?: string | null, initial = '') {
  const panel = document.createElement('dialog');
  const input = document.createElement('input');
  input.type = 'search';
  input.placeholder = '名称、ID、来源或路径';
  input.value = initial;
  const filter = document.createElement('select');
  filter.hidden = kind !== 'group';
  filter.add(new Option('全部阶段', ''));
  filter.add(new Option('未设阶段', 'null'));
  for (const name of new Set(rows.flatMap(r => r.stage ? [r.stage] : []))) filter.add(new Option(name, JSON.stringify(name)));
  filter.value = JSON.stringify(stage) ?? '';
  const list = document.createElement('div');
  const message = document.createElement('p');
  const cancel = document.createElement('button');
  cancel.textContent = '取消';
  cancel.onclick = () => panel.close();
  panel.append(input, filter, cancel, message, list);
  const render = () => {
    const results = naviResults(rows, kind, input.value, filter.value ? JSON.parse(filter.value) : undefined);
    message.textContent = results.length ? '' : '无匹配结果';
    list.replaceChildren(...results.map(row => {
      const button = document.createElement('button');
      button.className = 'story-editor-list-item';
      button.textContent = [row.label, row.value, row.source, row.path, row.stage].filter(Boolean).join(' · ');
      button.disabled = Boolean(row.disabled);
      button.onclick = () => {
        if (select(row)) panel.close();
        else message.textContent = '来源或编辑位置已变化，请重新搜索。';
      };
      return button;
    }));
  };
  input.oninput = filter.onchange = render;
  panel.onclose = () => panel.remove();
  document.body.append(panel);
  render();
  panel.showModal();
  input.focus();
}
