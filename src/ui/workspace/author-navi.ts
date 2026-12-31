import type { RunningPackSource } from '../../arona-clicker/contracts/runtime/runtime';
import type { AuthoringProjectIndex } from '../../data-services/authoring/authoring-project-index';
import type { StoryDef } from '../../data-services/contracts/story';
import { searchStorySubject, storySearchToken, type StorySearchSubject } from './story-search';
import { bindNaviChooser, renderNaviChooser, type NaviChooserState, type NaviItem } from '../components/shared/navi';
import { bindOverlayScrollbars } from '../interaction/overlay-scrollbar';
import { escapeHtml } from '../presentation/view-format';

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
  index: AuthoringProjectIndex | undefined, readReleased?: (recordId: string) => readonly StoryDef[] | undefined,
  onlyId?: string): NaviRow[] {
  // Exact owner first; other Mods use the existing adopted selection (listed
  // first), not an unrelated newly-opened author version.
  const byMod = new Map([...packs].reverse().map(pack => [pack.modName, pack]));
  const owner = packs.find(pack => pack.packRecordId === record);
  if(owner)byMod.set(owner.modName,owner);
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
  const exact = onlyId === undefined ? undefined : index?.candidates('stories', onlyId) ?? [];
  const rows = packs.flatMap(pack => {
    const declarations = index?.declarationsForRecord(pack.packRecordId);
    const source = pack.packRecordId;
    const sourceLabel = [pack.name, pack.version && 'v' + pack.version].filter(Boolean).join(' · ');
    const subject = (id: string, label: string, path: string, definition?: StoryDef): StorySearchSubject => ({
      kind: 'story', id, label, definition, sourceKey: source, resourceKey: JSON.stringify([source, 'story', id]),
      metadata: [sourceLabel, source, path],
    });
    if (declarations?.length) return (exact ? exact.filter(row => row.recordId === source) : declarations).flatMap(({ declaration }) =>
      declaration.record.table !== 'stories' || !declaration.key ? [] : [{
        kind: 'story', source, sourceLabel, occurrence: declaration.record.occurrenceId, value: declaration.key, label: declaration.name || declaration.key,
        path: declaration.record.source.path, disabled: declaration.state === 'duplicate',
        storySearch: subject(declaration.key, declaration.name || declaration.key, declaration.record.source.path, declaration.record.value as StoryDef),
      }]);
    const listed = onlyId === undefined ? pack.stories : pack.stories.filter(story => story.id === onlyId);
    if (!listed.length) return [];
    const definitions = readReleased?.(source);
    const released = onlyId === undefined ? new Map(definitions?.map(story => [story.id, story])) : undefined;
    const definition = onlyId === undefined ? undefined : definitions?.find(story => story.id === onlyId);
    return listed.map(story => ({ kind: 'story', source, sourceLabel, value: story.id, label: story.label, path: '', disabled: false,
      storySearch: subject(story.id, story.label, '', released?.get(story.id) ?? definition) }));
  });
  const counts = new Map<string, { own: number; visible: number }>();
  for (const row of rows) if (allowed.has(row.source)) {
    const count = counts.get(row.value) ?? { own:0, visible:0 };
    if (row.source === record) count.own++;
    count.visible++;
    counts.set(row.value, count);
  }
  return rows.map(row => {
    const count = counts.get(row.value);
    const resolves = count && (count.own ? count.own === 1 && row.source === record : count.visible === 1);
    return { ...row, inScope: allowed.has(row.source), disabled: row.disabled || !allowed.has(row.source) || !resolves };
  });
}

type NaviSelect = (row: NaviRow) => boolean;

function bindResultKeys(input: HTMLInputElement, results: HTMLElement, selectable: (value: string) => boolean): void {
  const navigate = (event: KeyboardEvent) => {
    if (event.isComposing || (event.key !== 'ArrowDown' && event.key !== 'ArrowUp')) return;
    const buttons = [...results.querySelectorAll<HTMLButtonElement>('button[data-nv-value]:not(:disabled)')]
      .filter(button => selectable(button.dataset.nvValue ?? ''));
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

/** Field lookup accepts independent fragments across the Story name, ID and source. */
export function linkedStoryNaviResults(rows: readonly NaviRow[], text: string): NaviRow[] {
  const token = storySearchToken(text);
  if (token.mode === 'reference' || !token.query) return naviResults(rows, 'story', text);
  const fold = (value: string) => value.normalize('NFKC').toLocaleLowerCase();
  const query = fold(token.query);
  const words = query.split(/\s+/u).filter(Boolean);
  const matches = rows.flatMap(row => {
    const identity = [fold(row.value), fold(row.label)];
    const haystack = identity.concat(fold(row.sourceLabel ?? ''), fold(row.path), fold(row.source));
    const rank = identity.includes(query) ? 0
      : identity.some(str => str.startsWith(query)) ? 1
      : words.every(word => haystack.some(str => str.includes(word))) ? 2
      : row.storySearch && searchStorySubject(row.storySearch, token).length ? 3 : undefined;
    return rank === undefined ? [] : [{ row, rank }];
  });
  return matches.sort((a,b) => a.rank - b.rank || a.row.label.localeCompare(b.row.label, 'zh')
    || a.row.value.localeCompare(b.row.value) || a.row.source.localeCompare(b.row.source)).map(hit => hit.row);
}

// A synchronous snapshot binds both result views. Validate again at the caller's write boundary.
export function openAuthorNavi(rows: NaviRow[], kind: string, select: NaviSelect,
  stage?: string | null, live: () => boolean = () => true): () => void {
  // A group's id or a Story id is not a file/report identity. Keep the actual
  // row behind a local chooser key and never pass that key to author writes.
  const key = (row: NaviRow) => JSON.stringify([row.kind,row.source,row.path,row.occurrence,row.value,row.stage??null]);
  type Choice = NaviItem & { original: NaviRow };
  const counts = new Map<string,number>();
  for(const row of rows) counts.set(key(row),(counts.get(key(row))??0)+1);
  const choices: Choice[] = rows.map(original=>({
    value:key(original),displayValue:original.value,label:original.label,source:original.source,
    sourceLabel:original.sourceLabel,path:original.path,occurrence:original.occurrence,
    note:kind==='group'?original.stage??'未设阶段':undefined,
    disabled:original.disabled||counts.get(key(original))!==1,original,
  }));
  const byRow = new Map(choices.map(choice=>[choice.original,choice]));
  const stageLabel = (name: string|null) => name===null?'未设阶段':'阶段：'+name;
  const stages = [null,...new Set(rows.flatMap(row=>row.stage?[row.stage]:[]))];
  const title = kind==='group'?'搜索意群':'搜索关联剧情';
  const panel = document.createElement('dialog');
  panel.dataset.authorNaviDialog = '';
  panel.className = 'modal-panel editor-modal-panel nv-picker';
  panel.setAttribute('aria-label', title);
  const trigger=document.activeElement;
  const state:NaviChooserState<Choice>={
    f:{key:'author-'+kind,kind,label:title,scope:'author-selection',owner:'author-selection',values:[],required:true,recent:false},
    p:{escape:escapeHtml,rows:()=>choices,
      ...(kind==='group'?{filters:async()=>stages.map(stage=>({label:stageLabel(stage),matches:(row:Choice)=>(row.original.stage??null)===stage}))}:{}),
    },
    rows:choices,
    matches:query=>(kind==='story'?linkedStoryNaviResults(rows,query):naviResults(rows,kind,query)).map(row=>byRow.get(row)!),
    initialFilter:kind==='group'&&stage!==undefined?stageLabel(stage):undefined,
    valid:()=>panel.isConnected&&live(),
    commit(values){
      const candidates=choices.filter(row=>row.value===values[0]&&!row.disabled);
      if(!panel.isConnected||!live()||values.length!==1||candidates.length!==1||!select(candidates[0].original))
        return '来源或编辑位置已变化，请重新搜索。';
      close();return '';
    },
  };
  panel.addEventListener('keydown', event => {
    if (event.key === 'Escape') event.stopPropagation();
  });
  panel.innerHTML='<header class="modal-head"><span class="eyebrow">'+escapeHtml(title)+'</span></header>'
    +'<div class="modal-body">'+renderNaviChooser(state,'',true)+'</div>';
  if(kind==='group'){
    const label=panel.querySelector('[data-filter]')!.parentElement!;
    label.firstChild!.textContent='阶段筛选';
    panel.querySelector('[data-filter]')!.setAttribute('aria-label','阶段筛选');
  }
  document.body.append(panel);
  panel.showModal();
  const binding=bindNaviChooser(panel,state,()=>close());
  const bars=bindOverlayScrollbars(panel,true);
  const observer=new MutationObserver(()=>{if(!live())close();});
  observer.observe(document.body,{childList:true,subtree:true});
  const input=panel.querySelector<HTMLInputElement>('input[type=search]')!;
  bindResultKeys(input,panel.querySelector<HTMLElement>('[data-nv-hits]')!,value=>choices.some(row=>row.value===value&&!row.disabled));
  let closed=false;
  function cleanup(){
    if(closed)return;closed=true;observer.disconnect();binding.release();bars.dispose();panel.remove();
    if(trigger instanceof HTMLElement&&trigger.isConnected&&live())trigger.focus({preventScroll:true});
  }
  function close(){if(panel.open)panel.close();cleanup();}
  panel.addEventListener('close',cleanup,{once:true});
  return close;
}
