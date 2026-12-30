import type { UIContext } from '../runtime/context';
import { isWorkingMarkdown, matchesWorkingFile, workingJsonRewriteText, type PackWorkingCopy } from '../../data-services/datapack/working-copy';
import { normalizeProjectPath } from '../../data-services/datapack/project-source';
import type { BrowseInstanceSeed } from './browse-instance-manager';
import type { EditorBrowseInstanceState, WorkbenchToolState } from './editor-browse-instances';
import type { WorkbenchToolProvider } from './editor-workbench';
import type { EditorResourceOpenRequest } from './editor-resource-request';
import type { WorkbenchContentRuntime } from './pack-working-files';
import { createEditorWorkspaceColumn } from './editor-workspace-frame';
import { editorToolIcon } from './editor-workspace';
import { AuthorViewSave, authorViewSaveLabel, type AuthorViewSaveObserver } from './author-view-save';
import { createAuthorEditorHistory } from './author-editor-history';
import { neoLine,neoAction } from '../components/shared/neo-controls';

export const markdownProviderKey = 'author-markdown';
type Address = readonly [record: string, epoch: string, path: string];
interface Draft {
  readonly address: Address;
  readonly view?: number;
  copy?: PackWorkingCopy;
  input?: string;
  composing?: boolean;
  accepted?: PackWorkingCopy;
  generation: number;
  restoreHead?: number;
  restoreBlocked?: boolean;
  save?: AuthorViewSave;
}
type Seed = BrowseInstanceSeed<EditorBrowseInstanceState>;
type Port = {
  runtime(): WorkbenchContentRuntime | undefined;
  open(seed: Seed, duplicate?: true): boolean;
  refresh(state: WorkbenchToolState): void;
  current(): boolean;
  active(state: WorkbenchToolState): boolean;
};

function markdownField(ctx: UIContext, text: string, readonly: boolean): string {
  return '<div class="neo-fields">'+neoLine(ctx,'markdown','Markdown 原文',readonly?'locked':'edit',
    '<textarea class="neo-markdown-text" rows="18" data-author-markdown spellcheck="false"'
      +(readonly?' readonly':'')+'>\n'+ctx.escapeHtml(text)+'</textarea>')+'</div>';
}

export function markdownRequest(record: string, epoch: string, path: string): EditorResourceOpenRequest {
  const id = JSON.stringify([record, epoch, path]);
  return { origin: 'instance-link', sourceKey: 'pack:' + record, declarationPath: path,
    resource: { providerKey: markdownProviderKey, kind: 'markdown', id, resourceKey: id } };
}
function address(id: string): Address | undefined {
  try {
    const value = JSON.parse(id);
    if (Array.isArray(value) && value.length === 3 && value.every(part => typeof part === 'string' && part)
      && isWorkingMarkdown(value[2]) && normalizeProjectPath(value[2]) === value[2] && JSON.stringify(value) === id) return value as unknown as Address;
  } catch { /* invalid saved descriptor */ }
}
let nextView = 0;
function seed(address: Address, head: number, copy?: PackWorkingCopy): Seed {
  const id = JSON.stringify(address);
  return { kind: 'tool', providerKey: markdownProviderKey, resourceKey: id, reuseKey: id,
    target: { view: 'record', kind: markdownProviderKey, id: JSON.stringify([id, head]) },
    state: { tool: { address, copy, view: ++nextView, generation: 0, restoreHead: copy ? undefined : head } satisfies Draft },
    presentation: { title: address[2].split('/').at(-1)!, icon: editorToolIcon('edit') } };
}

export function authorMarkdownTool(port: Port): WorkbenchToolProvider {
  const source = (draft: Draft) => {
    const writes = port.runtime()?.workingCopies;
    const copy = writes?.get(draft.address[0]);
    const stamp = copy && writes?.workingStamp(copy);
    const file = copy?.baseline.find(file => file.path === draft.address[2]);
    return !draft.restoreBlocked && draft.restoreHead === undefined && writes && copy && stamp?.recordEpoch === draft.address[1] && file ? { writes, copy, file } : undefined;
  };
  const conflict = (draft: Draft, next: NonNullable<ReturnType<typeof source>>) =>
    draft.input !== undefined && (!draft.copy || next.writes.workingStamp(draft.copy)?.sessionId !== next.writes.workingStamp(next.copy)?.sessionId
      || !matchesWorkingFile(next.copy, draft.address[2], draft.copy.revision));
  const saveFor = (draft: Draft, next: NonNullable<ReturnType<typeof source>>) => draft.save ??= new AuthorViewSave(next.writes);
  async function submit(draft: Draft, observer: AuthorViewSaveObserver, generation = draft.generation) {
    if(draft.composing)throw new Error('请先完成输入法组字。');
    const current = () => port.current() && observer.current() && generation === draft.generation;
    const next = source(draft);
    if (!current() || !next) throw new Error('原作者文件不可用，未提交输入仍保留。');
    if (conflict(draft, next)) throw new Error('当前文件已变化，不能覆盖；请复制输入并重新打开。');
    if (draft.input !== undefined) {
      const original = workingJsonRewriteText(next.copy, next.file);
      const normalized = original.replace(/\r\n?/g, '\n');
      const endings = new Set(original.match(/\r\n|\r|\n/g));
      const ending = endings.size === 1 ? endings.values().next().value : '\n';
      // Browser textareas normalize line endings even on read. An unchanged
      // view never rewrites source bytes; preserve the source's uniform style.
      const text = draft.input === normalized ? original : draft.input.replace(/\n/g, ending ?? '\n');
      const accepted = next.writes.writeFrom(next.copy, [{ path: draft.address[2], text }]);
      draft.accepted = draft.copy = accepted;
      draft.input = undefined;
    }
    const copy = draft.accepted;
    if (!copy) throw new Error('没有需要保存的编辑。');
    const save = saveFor(draft, next);
    const kind = save.state(copy).kind;
    return kind === 'failed' || kind === 'checking'
      ? save.retry(copy, { ...observer, current }) : save.save(copy, { ...observer, current });
  }

  return {
    id: markdownProviderKey, documentOnly: true, name: '作者 Markdown', icon: editorToolIcon('edit'),supportsNeo:()=>true,
    create() { throw new Error('请从作者工作文件打开 Markdown。'); },
    open(request) {
      if (!port.current()) return false;
      const identity = address(request.resource.id);
      if (!identity || request.resource.kind !== 'markdown' || request.resource.resourceKey !== request.resource.id
        || request.sourceKey !== 'pack:' + identity[0] || request.declarationPath !== identity[2]) return false;
      const next = source({ address: identity, generation: 0 });
      const saved = next?.writes.savedStamp(identity[0]);
      const head = saved?.files.some(file => file.path === identity[2]) ? saved.head : undefined;
      return Boolean(next && head !== undefined && port.open(seed(identity, head, next.copy)));
    },
    restore(target) {
      if (!port.current() || target.view !== 'record') return;
      try {
        const pair = JSON.parse(target.id);
        const identity = Array.isArray(pair) && pair.length === 2 && typeof pair[0] === 'string' && address(pair[0]);
        if (identity && Number.isSafeInteger(pair[1]) && pair[1] >= 0) return seed(identity, pair[1]);
      } catch { /* invalid saved descriptor */ }
    },
    duplicate(instance) {
      if (!port.current() || !('tool' in instance.state)) return false;
      const old = instance.state.tool as Draft;
      const next = source(old);
      const saved = next?.writes.savedStamp(old.address[0]);
      const head = saved?.files.some(file => file.path === old.address[2]) ? saved.head : undefined;
      return Boolean(next && head !== undefined && port.open(seed(old.address, head, next.copy), true));
    },
    fileVersions(_ctx, state) {
      const runtime = port.runtime();
      const draft = state.tool as Draft;
      const next = source(draft);
      if (!runtime || !next) return;
      return { runtime, copy: next.copy, path: next.file.path,
        isCurrent: () => port.current() && port.active(state) && port.runtime() === runtime
          && Boolean(source(draft)),
        replacementBlocked: () => draft.input === undefined&&!draft.composing ? undefined : '此标签有未提交的 Markdown 输入。请先保存或处理输入。',
        onChanged: copy => {
          draft.copy = draft.accepted = copy;
          saveFor(draft, next);
          port.refresh(state);
        } };
    },
    hasPendingInput: (state,recordId) => {const draft=state.tool as Draft;return (!recordId||recordId===draft.address[0])&&(draft.input!==undefined||!!draft.composing);},
    hasComposingInput: state => !!(state.tool as Draft).composing,
    closePlan(state) {
      const draft = state.tool as Draft;
      const localInput = draft.input !== undefined || !!draft.composing;
      const accepted = draft.accepted && draft.save?.state(draft.accepted);
      if (!localInput && (!accepted || ['saved', 'superseded', 'fenced'].includes(accepted.kind))) return;
      const generation = draft.generation;
      return { localInput, save: observer => submit(draft, observer, generation), cancelWait: () => draft.save?.invalidate() };
    },
    dispose(state) {
      const draft = state.tool as Draft;
      draft.save?.dispose();
    },
    project(ctx, state, _slots, fileView) {
      const draft = state.tool as Draft;
      const historical = fileView?.historical;
      const next = historical ? undefined : source(draft);
      const canWrite = () => !historical && (fileView?.canWrite() ?? true);
      let text = historical?.document?.text ?? '';
      let reason = historical?.document && historical.document.text === undefined ? '此版不是可读取的 Markdown 文本。' : '';
      if (!historical) try {
        if (!next) throw new Error(draft.restoreHead === undefined ? '原作者包或文件不可用；请核对作者来源。' : '正在核对原作者文件…');
        text = workingJsonRewriteText(next.copy, next.file);
        if (conflict(draft, next)) reason = '当前文件已变化，不能覆盖；可复制未提交输入再打开当前文件。';
        else if (draft.input === undefined) draft.copy = next.copy;
      } catch (err) { reason = String((err as Error).message); }
      const projection = { status: reason || '作者 Markdown', canDuplicate: Boolean(next),
        columns: [createEditorWorkspaceColumn(ctx, {
          slot: 'center', key: 'author-markdown', hostId: 'author-markdown', workspaceOwner: 'editor-workbench',className:'neo-controls neo-markdown-document',
          bindingKey: 'author-markdown:' + draft.view + ':' + (draft.restoreHead === undefined ? 'current' : 'restore') + ':' + fileView?.generation, themeScope: 'center.editor', title: draft.address[2],
          content: markdownField(ctx, historical ? text : draft.input ?? text, Boolean(historical || reason))
            + '<p role="status" data-markdown-status>' + ctx.escapeHtml(reason || (historical ? '历史版本 · 只读' : draft.input !== undefined ? '未提交输入' : draft.accepted && draft.save
              ? authorViewSaveLabel(draft.save.state(draft.accepted)) : '')) + '</p>'
            + '<div class="neo-document-actions">'+neoAction(ctx,'保存 Markdown','data-markdown-save'+(reason||historical?' disabled':''))
            +neoAction(ctx,'撤销','data-markdown-history="undo"'+(reason||historical?' disabled':''))
            +neoAction(ctx,'重做','data-markdown-history="redo"'+(reason||historical?' disabled':''))+'</div>',
          bind(root, signal) {
            if (historical) return;
            const live = () => canWrite() && port.current() && port.active(state) && !signal.aborted && root.isConnected;
            const say = (message: string) => {
              const notice = live() && root.querySelector<HTMLElement>('[data-markdown-status]');
              if (notice) notice.textContent = message;
            };
            const generation = draft.generation;
            const observer = { current: () => live() && generation === draft.generation && draft.input === undefined, publish: (save: Parameters<typeof authorViewSaveLabel>[0]) => say(authorViewSaveLabel(save)) };
            let history: ReturnType<typeof createAuthorEditorHistory> | undefined;
            let historyGeneration: number | undefined;
            signal.addEventListener('abort', () => history?.dispose(), { once: true });
            const stop = draft.accepted && draft.save?.watchPending(draft.accepted, observer);
            if (stop) signal.addEventListener('abort', stop, { once: true });
            let queued = false;
            const refresh = () => {
              if (queued || !live()) return;
              queued = true;
              queueMicrotask(() => { if (live()) port.refresh(state); queued = false; });
            };
            const runtime = port.runtime();
            const unsub = runtime?.workingCopies.subscribe(draft.address[0], refresh);
            if (unsub) signal.addEventListener('abort', unsub, { once: true });
            const head = draft.restoreHead;
            if (head !== undefined && runtime) {
              const [record, epoch, path] = draft.address;
              void (async () => {
                if (!runtime.workingCopies.get(record) && runtime.canOpenAuthorFilePack(record)) {
                  await runtime.openAuthoringWorkingView(record, live);
                }
                if (!live()) return;
                const stamp = runtime.workingCopies.savedStamp(record);
                const valid = stamp?.recordEpoch === epoch && await runtime.authorPathContinues(record, path, head, stamp.head);
                if (!live() || draft.restoreHead !== head) return;
                const latest = runtime.workingCopies.savedStamp(record);
                draft.restoreBlocked = !valid || latest?.head !== stamp?.head || latest?.recordEpoch !== stamp?.recordEpoch;
                draft.restoreHead = undefined;
                refresh();
              })().catch(error => {
                if (live()) say(String(error));
              });
            }
            root.addEventListener('input', event => {
              const area = event.target;
              if (!live() || !(area instanceof HTMLTextAreaElement) || !area.matches('[data-author-markdown]') || area.readOnly) return;
              draft.input = area.value;
              draft.generation++;
              say('未提交输入');
            }, { signal });
            root.addEventListener('compositionstart',event=>{const area=event.target;if(live()&&area instanceof HTMLTextAreaElement&&area.matches('[data-author-markdown]')&&!area.readOnly){draft.composing=true;area.setAttribute('data-author-composing','');say('正在输入。');}},{signal});
            root.addEventListener('compositionend',event=>{const area=event.target;if(area instanceof HTMLTextAreaElement&&area.matches('[data-author-markdown]')){draft.composing=false;area.removeAttribute('data-author-composing');if(live()&&!area.readOnly){draft.input=area.value;draft.generation++;say('未提交输入');}}},{signal});
            signal.addEventListener('abort',()=>{draft.composing=false;root.querySelector('[data-author-markdown]')?.removeAttribute('data-author-composing');},{once:true});
            root.addEventListener('click', event => {
              const control = event.target;
              if (!live() || !(control instanceof HTMLButtonElement) || control.disabled) return;
              if (control.matches('[data-markdown-save]')) {
                void submit(draft, { ...observer, current: live }).catch(error => say(String(error)));
                return;
              }
              if (!control.matches('[data-markdown-history]')) return;
              const next = source(draft);
              if (!next || draft.input !== undefined) { say('请先处理未提交输入。'); return; }
              history ??= createAuthorEditorHistory(next.writes, draft.address[0], {
                current: expected => live() && (!expected || source(draft)?.copy === expected),
                accept: copy => { draft.copy = copy; },
                announce: message => { if (historyGeneration === draft.generation) say(message); },
              });
              historyGeneration = draft.generation;
              history.move(control.dataset.markdownHistory === 'undo' ? 'undo' : 'redo');
            }, { signal });
          },
        })] };
      return projection;
    },
  };
}
