import { openAuthorNavi } from './author-navi';
import { naviResults } from './author-navi-query';
import { bookmarks, type Bookmark } from './author-bookmarks';
import {
  isAuthorControl, planAuthorOrganization, readAuthorOrganization, type AuthorAddress, type AuthorGroupEdit, type AuthorOrganizationAction,
} from '../../data-services/datapack/author-organization';
import { isWorkingMarkdown, type PackWorkingCopies } from '../../data-services/datapack/working-copy';

export function bindAuthorOrganization(root: HTMLElement, copies: Pick<PackWorkingCopies, 'authorSnapshot' | 'commitAuthorOrganization'>, id: string,
  file: HTMLSelectElement, openFile: (path: string) => boolean,
  openMember: (record: string, address: AuthorAddress) => Promise<boolean>,
  canEdit: () => boolean, escape: (value: string) => string, loaded: (record: string) => boolean,
  pathContinues: (record: string, path: string, from: number, through?: number) => Promise<boolean>): () => void {
  const panel = root.querySelector<HTMLElement>('[data-author-organization]')!;
  const content = panel.querySelector<HTMLElement>('[data-author-organization-fields]')!;
  const feedback = panel.querySelector<HTMLElement>('[data-author-organization-status]')!;
  const editor = root.querySelector<HTMLTextAreaElement>('[data-working-text]')!;
  const groupPanel = root.querySelector<HTMLElement>('[data-author-groups]')!;
  const groupFields = groupPanel.querySelector<HTMLElement>('[data-author-group-fields]')!;
  const groupFeedback = groupPanel.querySelector<HTMLElement>('[data-author-group-status]')!;
  let request = 0;
  let busy = false;
  let rendered: { preview: unknown; path: string } | undefined;
  let state: Awaited<ReturnType<typeof readAuthorOrganization>> | undefined;
  let snapshot = copies.authorSnapshot(id);
  let selectedGroupPath = '';
  let createdGroupId: string | undefined;
  let stageFilter: string | null | undefined;
  const getValue = (container: HTMLElement, selector: string) =>
    container.querySelector<HTMLInputElement | HTMLSelectElement>(selector)?.value ?? '';
  const current = () => root.isConnected && canEdit();
  const option = (value: string, label: string, selected = false) =>
    `<option value="${escape(value)}"${selected ? ' selected' : ''}>${escape(label)}</option>`;
  const button = (action: string, label: string, value?: string) =>
    `<button type="button" class="mini-action" data-org-action="${action}"${value === undefined ? '' : ` data-org-value="${escape(value)}"`}>${label}</button>`;
  const navigate = (record: string, address: AuthorAddress, status: HTMLElement): void => {
    void openMember(record, address).then(opened => {
      if (status.isConnected) status.textContent = opened ? '' : '目标当前不可用，请核对装载来源及工作文件。';
    }, error => {
      if (status.isConnected) status.textContent = error instanceof Error ? error.message : String(error);
    });
  };

  const favorites = document.createElement('details');
  favorites.dataset.authorBookmarks = '';
  groupPanel.before(favorites);
  let favoritesRequest = 0;
  async function renderFavorites() {
    if (busy || !state || !snapshot?.root) return;
    const serial = ++favoritesRequest;
    const origin = snapshot;
    const path = file.value;
    const latest = () => !busy && serial === favoritesRequest && current() && copies.authorSnapshot(id) === origin && file.value === path;
    const revision = snapshot.root.head;
    const index = state.memberIndex;
    const findBookmarkTarget = (address: AuthorAddress) => {
      if (!address.table || !address.id) return index.resolve(address);
      const matches = index.members.filter(member => member.address.table === address.table && member.address.id === address.id);
      return matches.length === 1 ? matches[0] : undefined;
    };
    const section = document.createElement('div');
    const add = (label: string, action: () => void) => {
      const control = document.createElement('button');
      control.type = 'button';
      control.className = 'mini-action';
      control.textContent = label;
      control.onclick = () => {
        if (!latest()) return;
        try { action(); } catch (error) { section.append(String(error)); }
      };
      section.append(control);
    };
    try {
      const store = bookmarks();
      const status = document.createElement('p');
      status.setAttribute('role', 'status');
      const rows = store.read();
      const missing = new Set(await Promise.all(rows
        .filter(row => !row.missing && !row.address.table && loaded(row.record))
        .map(async row => await pathContinues(row.record, row.address.path, row.revision) ? undefined : row)));
      if (!latest()) return;
      const invalid = rows.filter(row => missing.has(row));
      try {
        if (invalid.length) store.invalidate(invalid);
      } catch {
        status.textContent = '无法保存收藏失效状态，仍可查看现有收藏。';
      }
      for (const member of index.members.filter(m => m.address.path === path)) {
        const item: Bookmark = { record: id, address: member.address, title: member.label, revision };
        if (loaded(id) && !rows.some(row => !missing.has(row) && !row.missing && row.record === id
          && findBookmarkTarget(row.address) === member)) add('收藏 ' + member.label, () => {
          if (loaded(id)) store.set(item, true);
          void renderFavorites();
        });
      }
      for (const row of rows) {
        const member = row.record === id && !row.missing && findBookmarkTarget(row.address);
        section.append(document.createElement('br'), row.record + ' · ');
        if (!loaded(row.record)) section.append(row.title + '（未装载）');
        else if (row.missing || missing.has(row) || row.record === id && !member) section.append(row.title + '（已失效）');
        else add(row.title, () => {
          if (row.address.table) { navigate(row.record, row.address, status); return; }
          void pathContinues(row.record, row.address.path, row.revision).then(valid => {
            if (!latest() || !loaded(row.record)) return;
            if (valid) navigate(row.record, row.address, status);
            else void renderFavorites();
          }, error => { if (latest()) status.textContent = String(error); });
        });
        add('移除', () => { store.set(row, false); void renderFavorites(); });
      }
      section.append(status);
    } catch (error) { section.append(String(error)); }
    if (!latest()) return;
    const summary = document.createElement('summary');
    summary.textContent = '本地收藏';
    favorites.replaceChildren(summary, section);
  }

  const groupRows = () => (state?.groups ?? []).map(group => ({ kind: 'group', source: id, path: group.path,
    label: group.name, value: group.id, stage: group.stage ?? undefined, group }));

  function renderGroups(): void {
    if (!state) return;
    if (typeof stageFilter === 'string' && !state.stages.includes(stageFilter)) stageFilter = undefined;
    const groups = naviResults(groupRows(), 'group', '', stageFilter).map(row => row.group);
    const group = groups.find(item => item.path === selectedGroupPath);
    selectedGroupPath = group?.path ?? '';
    const list = group?.members.map(({ address, resolved }, index) => {
      const value = resolved?.address ?? address;
      const label = resolved?.label ?? address.id ?? address.path;
      const location = value.path + (value.documentPointer ? ` · ${value.documentPointer}` : '');
      return `<li>${resolved ? button('group-open', escape(label), String(index)) : `${escape(label)} · 无法定位`}
        <small>${escape(location)}</small> ${button('group-remove', '移出', String(index))}</li>`;
    }).join('');
    const candidates = state.memberIndex.members;
    groupFields.innerHTML = `<label>阶段筛选<select data-group-stage-filter>
      ${option('', '全部阶段', stageFilter === undefined)}
      ${option('null', '未设阶段', stageFilter === null)}
      ${state.stages.map(stage => option(JSON.stringify(stage), stage, stageFilter === stage)).join('')}
      </select></label>
      ${button('group-search', '搜索意群')}
      <label>意群<select data-group-select>${option('', '新建意群', !group)}
      ${groups.map(item => option(item.path, `${item.name} · ${item.stage ?? '未设阶段'}`, item === group)).join('')}</select></label>
      <label>名称<input data-group-name value="${escape(group?.name ?? '')}"></label>
      <label>阶段<input data-group-stage value="${escape(group?.stage ?? '')}"></label>
      ${button('group-save', group ? '保存意群' : '创建意群')}
      ${group ? button('group-delete', '删除意群') + (list ? `<ol>${list}</ol>` : '<p>暂无成员。</p>')
        + (candidates.length ? `<label>已保存成员<select data-group-candidate>${candidates.map(({ address, label }, index) =>
          option(String(index), address.id ? `${label} · ${address.id} · ${address.path}` : label)).join('')}</select></label>`
          + button('group-add', '加入成员') : '<p>保存实体或 Markdown 后即可加入。</p>') : ''}`;
    groupPanel.hidden = false;
  }

  groupFields.addEventListener('change', event => {
    if (!(event.target instanceof HTMLSelectElement) || busy || !current()) return;
    if (event.target.matches('[data-group-stage-filter]')) {
      stageFilter = event.target.value ? JSON.parse(event.target.value) : undefined;
      renderGroups();
      groupFields.querySelector<HTMLElement>('[data-group-stage-filter]')?.focus({ preventScroll: true });
    } else if (event.target.matches('[data-group-select]')) {
      selectedGroupPath = event.target.value;
      renderGroups();
      groupFields.querySelector<HTMLElement>('[data-group-select]')?.focus({ preventScroll: true });
    }
  });

  async function refresh(): Promise<void> {
    const serial = ++request;
    const path = file.value;
    const preview = copies.authorSnapshot(id);
    if (snapshot !== preview) {
      // Old member addresses must never be actionable against the next revision.
      state = undefined;
      rendered = undefined;
      groupFields.replaceChildren();
      content.replaceChildren();
      favorites.replaceChildren();
    }
    snapshot = preview;
    if (!preview?.root) {
      panel.hidden = groupPanel.hidden = true;
      return;
    }
    if (rendered?.preview === preview && rendered.path === path) return;
    const data = await readAuthorOrganization(preview);
    if (serial !== request || !current() || copies.authorSnapshot(id) !== preview || snapshot !== preview) return;
    const refreshGroups = state !== data;
    state = data;
    void renderFavorites();
    rendered = { preview, path };
    if (refreshGroups) {
      if (createdGroupId) {
        const group = data.groups.find(item => item.id === createdGroupId);
        if (group) {
          selectedGroupPath = group.path;
          if (stageFilter !== undefined && (group.stage ?? null) !== stageFilter) stageFilter = undefined;
          createdGroupId = undefined;
        }
      }
      renderGroups();
    }
    const markdown = isWorkingMarkdown(path) && !isAuthorControl(path);
    const storedMarkdown = markdown && data.markdownPaths.includes(path);
    const stories = data.stories.filter(story => story.address.path === path);
    const links = data.associations.filter(link => markdown ? link.target.path === path
      : link.story?.address.path === path || link.source.path === path);
    panel.hidden = !markdown && !stories.length && !data.diagnostics.length;
    if (panel.hidden) return;
    const diagnostics = data.diagnostics.length ? `<ul>${data.diagnostics.map(issue => `<li>${escape(issue)}</li>`).join('')}</ul>` : '';
    const related = links.length ? `<ul>${links.map(link => {
      const destination = markdown ? link.story?.address.path : link.targetExists ? link.target.path : undefined;
      const label = markdown ? link.story?.label ?? link.source.id ?? link.source.path : link.target.path;
      return `<li>${destination ? button('open', escape(label), destination) : escape(label)} ${button('unlink', '解除关联', link.id)}</li>`;
    }).join('')}</ul>` : '';
    const candidates = markdown ? data.stories : stories;
    const attach = candidates.length && (storedMarkdown || (!markdown && data.markdownPaths.length))
      ? `<label>Story<select data-org-story>${candidates.map(story =>
        option(JSON.stringify(story.address), `${story.label} · ${story.address.id}`)).join('')}</select></label>`
        + (!markdown ? `<label>Markdown<select data-org-note>${data.markdownPaths.map(note => option(note, note)).join('')}</select></label>` : '')
        + button('associate', '关联资料') : '';
    const mark = data.marks.get(path) ?? '';
    const documentActions = storedMarkdown
      ? `<label>发行标注<select data-org-mark>${option('', '默认', !mark)}${option('allow', '放行', mark === 'allow')}${option('exclude', '排除', mark === 'exclude')}</select></label>`
        + button('mark', '保存标注')
        + `<label>目标包内路径<input type="text" data-org-move value="${escape(path)}" spellcheck="false"></label>`
        + button('move', '移动文件')
      : markdown ? '<p>保存这份 Markdown 后即可关联、标注或移动。</p>' : '';
    const stale = [...data.marks].filter(([marked]) => isWorkingMarkdown(marked) && !data.markdownPaths.includes(marked));
    const clearMarks = stale.map(([marked]) => `<p>${escape(marked)} ${button('clear-mark', '清除此失效标注', marked)}</p>`).join('');
    content.innerHTML = related + attach + documentActions + diagnostics + clearMarks;
  }

  root.addEventListener('click', event => {
    if (!(event.target instanceof Element) || busy || !current()) return;
    const target = event.target.closest<HTMLElement>('[data-org-action]');
    if (!target || !state || !snapshot || copies.authorSnapshot(id) !== snapshot) return;
    const { orgAction, orgValue } = target.dataset;
    if (orgAction === 'open' && orgValue) {
      if (!openFile(orgValue)) feedback.textContent = '文件当前不可用，请核对工作副本。';
      return;
    }
    const path = file.value;
    const value = (selector: string) => getValue(content, selector);
    let action: AuthorOrganizationAction;
    const inGroups = groupPanel.contains(target);
    const status = inGroups ? groupFeedback : feedback;
    if (inGroups) {
      const group = state.groups.find(item => item.path === selectedGroupPath);
      const index = Number(orgValue);
      let edit: AuthorGroupEdit;
      if (orgAction === 'group-search') {
        const origin = snapshot;
        openAuthorNavi(groupRows(), 'group', row => {
          if (!current() || busy || copies.authorSnapshot(id) !== origin) return false;
          selectedGroupPath = row.path;
          stageFilter = row.stage ?? null;
          renderGroups();
          return true;
        }, stageFilter, () => current() && !busy && copies.authorSnapshot(id) === origin);
        return;
      }
      if (orgAction === 'group-open') {
        const member = group?.members[index]?.resolved;
        if (member && loaded(id)) navigate(id, member.address, status);
        else status.textContent = member && openFile(member.address.path) ? '' : '成员当前不可用，请核对工作副本。';
        return;
      }
      if (orgAction === 'group-save') {
        const name = getValue(groupFields, '[data-group-name]');
        const stage = getValue(groupFields, '[data-group-stage]');
        edit = group ? { kind: 'update', path: group.path, name, stage } : { kind: 'create', id: crypto.randomUUID(), name, stage };
      } else {
        if (!group) return;
        if (orgAction === 'group-delete') {
          if (!window.confirm(`删除意群「${group.name}」？`)) return;
          edit = { kind: 'delete', path: group.path };
        } else if (orgAction === 'group-remove') edit = { kind: 'remove', path: group.path, index };
        else if (orgAction === 'group-add') {
          const member = state.memberIndex.members[Number(getValue(groupFields, '[data-group-candidate]'))];
          if (!member) return;
          edit = { kind: 'add', path: group.path, member: member.address };
        } else return;
      }
      action = { kind: 'group', edit };
    } else if (orgAction === 'associate') {
      const story = state.stories.find(row => JSON.stringify(row.address) === value('[data-org-story]'));
      if (!story) return;
      action = { kind: 'associate', source: story.address, targetPath: isWorkingMarkdown(path) ? path : value('[data-org-note]') };
    } else if (orgAction === 'unlink' && orgValue) action = { kind: 'unlink', id: orgValue };
    else if (orgAction === 'clear-mark' && orgValue) action = { kind: 'mark', path: orgValue };
    else if (orgAction === 'mark') {
      const mark = value('[data-org-mark]');
      action = { kind: 'mark', path, mark: mark === 'allow' || mark === 'exclude' ? mark : undefined };
    } else if (orgAction === 'move') action = { kind: 'move', from: path, to: value('[data-org-move]').trim() };
    else return;
    busy = true;
    editor.disabled = file.disabled = true;
    const previousHead = snapshot.root?.head;
    const previousOrganization = state;
    createdGroupId = action.kind === 'group' && action.edit.kind === 'create' ? action.edit.id : undefined;
    groupFields.inert = true;
    status.textContent = '';
    void copies.commitAuthorOrganization(id, snapshot, preview => planAuthorOrganization(preview, action), current).then(async root => {
      let warning = '';
      if (action.kind === 'move' && previousHead !== undefined && root.head !== previousHead) {
        try {
          const store = bookmarks();
          const candidates = store.read().filter(item => item.record === id && !item.missing
            && item.address.path === action.from && item.revision <= previousHead);
          for (const row of candidates) {
            if (!row.address.table) {
              if (await pathContinues(id, action.from, row.revision, previousHead)) store.move(row, action.to, root.head);
            } else if (row.revision === previousHead && previousOrganization?.memberIndex.resolve(row.address)) {
              // The accepted organization action moved the entire file from this exact head.
              // Older declaration bookmarks must not infer continuity from a reused ID.
              store.move(row, { ...row.address, path: action.to }, root.head);
            }
          }
        }
        catch { warning = ' 收藏更新失败，请重新收藏。'; }
      }
      if (!current()) return;
      if (action.kind === 'move') openFile(action.to);
      status.textContent = root.head === previousHead ? '没有需要保存的变化。' : `已提交作者修订 r${root.head}。` + warning;
      return refresh();
    }, error => {
      createdGroupId = undefined;
      if (current()) status.textContent = error instanceof Error ? error.message : String(error);
    }).finally(() => {
      busy = false;
      editor.disabled = file.disabled = groupFields.inert = false;
      if (current()) void renderFavorites();
    });
  });

  return () => {
    void refresh().catch(error => { if (current()) feedback.textContent = error instanceof Error ? error.message : String(error); });
  };
}
