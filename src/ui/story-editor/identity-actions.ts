import type { StoryDocumentSession } from './document-session';

import { applyContentChange, planContentChange, type ContentChangePlan } from '../../data-services/authoring/content-change-plan';
import { neoLine, neoValue } from './neo-fields';
import type { ContentGap, ContentQuery } from '../../data-services/authoring/content-query';

import { STORY_AUTHORING_TABLES } from '../../data-services/authoring/story-authoring';

import { acceptEditorStoryRename, knownModStoryIds, planEditorStoryRename, storyEditingMod, storyEditingMods } from './identity';

import { openStoryEditorDialog } from './editor-dialog';

import { currentAuthoringDraft, type StoryEditorTarget } from './model';

import { parseEntityId } from '../../engine/core/entity-id';

import { changeWorkingDefinitions, retainedDefinitionFields, workingDefinitionFiles, type WorkingDefinition, type WorkingDefinitionChange } from '../../data-services/datapack/working-definitions';

import type { StoryEditorHost } from './host';
import type { UIContext } from '../runtime/context';

import { createStoryEditorState, currentDraft, newStory, storyDefinitionFromDraft } from './model';

import { cachedWorkingProject, readWorkingProject } from '../../data-services/datapack/working-copy';

import type { PackCatalogRecord } from '../../arona-clicker/contracts/runtime/runtime';

import type {WorkingDeclarationReview} from './working-declaration-dialog';

export function storyRenameBlock(reasons: readonly string[], gaps: readonly ContentGap[]) {
  const incomplete = gaps.filter(gap => gap.code === 'source-incomplete' && reasons.includes(gap.message));
  const others = [...new Set(reasons.filter(reason => !incomplete.some(gap => gap.message === reason)))];
  if (!incomplete.length) return others.join('\n');
  const locations = new Set(incomplete.map(gap => [gap.sourceLabel ?? gap.source, gap.path].filter(Boolean).join(' · ')).filter(Boolean));
  return ['引用检查不完整，暂时无法更改 ID。未检查的剧情或入口可能仍指向旧 ID，导致跳转失败。',
    ...locations, ...new Set(incomplete.map(gap => gap.message)), ...others, '请检查相关数据包的文件和加载状态，修复后重新打开此窗口。'].join('\n');
}

interface StoryIdentityPorts{
  documents:StoryDocumentSession;game:StoryEditorHost['game'];commands:Pick<StoryEditorHost['commands'],'renameStoryInPack'>;root:HTMLElement;runtime():StoryEditorHost['workbenchContentRuntime'];
  modal:StoryEditorHost['modal'];toast:StoryEditorHost['toast'];context():UIContext;open():boolean;writeBlocked():boolean;refresh():void;
  dialog:HTMLElement|undefined;reviewChange:WorkingDeclarationReview;browse(target:StoryEditorTarget,duplicate?:boolean,source?:string):void;
  closePreview():void;closeDialog():void;closeTheme():void;closeNavi():void;closeFlags():void;
}
/** Creating, renaming and removing a Story are document operations. Native
 * ContentChangePlan remains the authority for reference rewrites. */
export class StoryIdentityActions {
  constructor(private readonly port:StoryIdentityPorts){}
  get state(){return this.port.documents.state;}
  private get editorDialog(){return this.port.dialog;}
  private set editorDialog(value:HTMLElement|undefined){this.port.dialog=value;}
  addWorkingStoryDeclaration(packId: string, value: WorkingDefinition, targetPath: string, afterSave?: () => void): void {
    const canWrite = this.port.documents.authorViewGuard();
    if (!canWrite()) return;
    const copies = this.port.runtime()?.workingCopies;
    const copy = copies?.get(packId);
    if (!copies || !copy) throw new Error('所选包的工作副本不可用。');
    const files = workingDefinitionFiles(copy, ['stories']);
    const target = files.find(file => file.path === targetPath
      && (Array.isArray(file.document.stories) || copy.source === 'generated' && files.length === 1));
    if (!target && !copy.entityFileMod) throw new Error('目标 Story 工作文件已变化，请重新选择。');
    const next = this.port.documents.changeWorkingDefinitions(copies, packId, copy.revision, [
      { kind: 'add', path: target?.path ?? '', table: 'stories', id: value.id, value },
    ]);
    void (async () => {
      await copies.flush(next);
      await readWorkingProject(next);
      if (!canWrite() || !this.port.open() || copies.get(packId)?.revision !== next.revision) return;
      afterSave?.();
      if (this.state.sourceSelection !== `pack:${packId}`) return;
      if (this.state.target?.kind === 'story' && this.state.target.id === value.id) this.state.target = null;
      this.port.documents.syncSource(true);
      this.port.browse({ kind: 'story', id: value.id }, false, `pack:${packId}`);
      this.port.refresh();
    })().catch(error => this.port.toast.show(`Story 工作文件保存失败：${String(error)}`, 'error'));
  }

  renameWorkingStory(packId: string, fromId: string, toId: string,
    beforePack: PackCatalogRecord['datapack'], afterPack: PackCatalogRecord['datapack']): ReturnType<typeof changeWorkingDefinitions> {
    const runtime = this.port.runtime();
    const copies = runtime?.workingCopies;
    const copy = copies?.get(packId);
    if (!copies || !copy || !runtime?.checkLegacyStoryRenameScope) throw new Error('Story 来源或改名检查不可用。');
    runtime.checkLegacyStoryRenameScope(packId, fromId, toId);
    const files = workingDefinitionFiles(copy, STORY_AUTHORING_TABLES);
    const edits: WorkingDefinitionChange[] = [];
    for (const table of STORY_AUTHORING_TABLES) {
      const before = (beforePack[table] ?? []) as unknown as WorkingDefinition[];
      const after = (afterPack[table] ?? []) as unknown as WorkingDefinition[];
      const beforeRows = new Map(before.map(row => [row.id, row]));
      const afterRows = new Map(after.map(row => [row.id, row]));
      for (const row of before) {
        const next = afterRows.get(row.id);
        if (next && JSON.stringify(next) === JSON.stringify(row)) continue;
        const locations = files.flatMap(file => file.rows.filter(item => item.table === table && item.id === row.id)
          .map(item => ({ file, value: item.value })));
        if (locations.length !== 1) throw new Error(`无法唯一定位 ${table}.${row.id}。`);
        const { file } = locations[0];
        if (!next) edits.push({ kind: 'remove', path: file.path, table, id: row.id });
        else edits.push(...retainedDefinitionFields({ path: file.path, table, id: row.id }, locations[0].value, next));
      }
      for (const row of after) if (!beforeRows.has(row.id)) {
        if (table !== 'stories' || row.id !== toId) throw new Error(`改 ID 计划意外新增 ${table}.${row.id}。`);
        const original = files.flatMap(file => file.rows.filter(item => item.table === 'stories' && item.id === fromId)
          .map(item => file.path));
        if (original.length !== 1) throw new Error(`无法唯一定位 ${fromId} 的原始文件。`);
        const path = original[0]!;
        edits.push({ kind: 'add', path, table: 'stories', id: toId, value: row });
      }
    }
    if (!edits.length) throw new Error('当前工作文件没有可修改的 Story 定义。');
    return this.port.documents.changeWorkingDefinitions(copies, packId, copy.revision, edits);
  }

  createStoryInMod(): void {
    const canWrite=this.port.documents.authorViewGuard();
    if(!canWrite())return;
    if (this.state.storageBlocked) return;
    const packs=storyEditingMods(this.port.game), e=this.port.context().escapeHtml;
    const preferred=currentAuthoringDraft(this.state)?.targetPackId ?? this.state.targetPackId;
    const defaultId = packs.some(pack => (pack.packRecordId ?? pack.id) === preferred) ? preferred! : packs[0]?.packRecordId ?? packs[0]?.id ?? '';
    const storyFiles = (id: string): string => {
      const copy = this.port.runtime()?.workingCopies.get(id);
      if (!copy) return '';
      const files = workingDefinitionFiles(copy, ['stories']);
      const targets = files.filter(file => Array.isArray(file.document.stories));
      return (targets.length ? targets : copy.source === 'generated' && files.length === 1 ? files : [])
        .map(file => `<option value="${e(file.path)}">${e(file.path)}</option>`).join('');
    };
    const panel = this.port.modal.open({appearance:'editor',title:'选择新 Story 所属 Mod',panelClass:'story-editor-identity',width:520,
      body:`<label class="editor-author-property">编辑态 Mod<select data-story-new-mod>${packs.map(pack=>`<option value="${e(pack.packRecordId ?? pack.id)}"${(pack.packRecordId ?? pack.id)===defaultId?' selected':''}>${e(pack.name)} · ${e(pack.modName)} · ${e(pack.version)}</option>`).join('')}</select></label><label class="editor-author-property" data-story-new-file-label${this.port.runtime()?.workingCopies.get(defaultId)?.entityFileMod ? ' hidden' : ''}>目标 JSON 文件<select data-story-new-file>${storyFiles(defaultId)}</select></label>${packs.length?'':'<p>请先在数据包管理创建编辑态包。</p>'}<p class="editor-author-error" data-story-identity-error hidden></p>`,
      footer:`<button type="button" class="modal-close">取消</button><button type="button" class="mini-action" data-modal-action="create-story-in-mod"${packs.length?'':' disabled'}>确认并新建</button>`,
      onAction:action=>{
        if (action!=='create-story-in-mod' || !this.port.open() || !canWrite() || this.state.storageBlocked) return;
        try {
          const id=document.querySelector<HTMLSelectElement>('[data-story-new-mod]')?.value ?? '';
          const path=document.querySelector<HTMLSelectElement>('[data-story-new-file]')?.value ?? '';
          const {record}=storyEditingMod(this.port.game,id);
          const copy=this.port.runtime()?.workingCopies.get(id);
          if (!copy) throw new Error('请选择有工作副本的编辑态 Mod。');
          if (!this.port.documents.save(false,false)) throw new Error(this.state.error ?? '请先保存当前草稿。');
          if (this.state.sourceOptions) this.port.documents.selectSource(`pack:${id}`);
          const declared = workingDefinitionFiles(copy, ['stories']).flatMap(file => file.rows.map(row => row.id));
          const candidate = createStoryEditorState();
          const draft = newStory(candidate, record.manifest.modName,
            new Set([...this.port.documents.registry.stories.keys(), ...knownModStoryIds(this.port.game, record.manifest.modName), ...declared]), id);
          const startAreaId = workingDefinitionFiles(copy, ['areas']).flatMap(file => file.rows)[0]?.id ?? record.datapack.areas?.[0]?.id;
          if (!startAreaId) throw new Error('所选包没有可用于新 Story 的起始场景。');
          draft.document = { ...draft.document, startContext: { type: 'area', areaId: startAreaId } };
          const projected = storyDefinitionFromDraft(draft);
          if (!projected.ok) throw new Error(projected.message);
          this.port.closePreview();this.port.closeTheme();
          this.port.modal.close();
          if (!path && !copy.entityFileMod) throw new Error('请选择目标 Story 文件。');
          this.addWorkingStoryDeclaration(id, projected.story as unknown as WorkingDefinition, path);
        } catch (error) {
          const message=document.querySelector<HTMLElement>('[data-story-identity-error]');
          if(message){message.textContent=error instanceof Error?error.message:String(error);message.hidden=false;}
        }
      }});
    panel.querySelector<HTMLSelectElement>('[data-story-new-mod]')?.addEventListener('change', event => {
      const id = (event.currentTarget as HTMLSelectElement).value;
      const select = panel.querySelector<HTMLSelectElement>('[data-story-new-file]');
      if (select) select.innerHTML = storyFiles(id);
      panel.querySelector('[data-story-new-file-label]')?.toggleAttribute('hidden', Boolean(this.port.runtime()?.workingCopies.get(id)?.entityFileMod));
    });
  }

  changeStoryId(trigger?: HTMLElement): void {
    const canWrite=this.port.documents.authorViewGuard();
    if(!canWrite())return;
    if (this.reviewWorkingStoryFile(true, trigger)) return;
    const draft=currentDraft(this.state);
    const runtime = this.port.runtime();
    const recordId = this.state.sourceSelection?.startsWith('pack:') ? this.state.sourceSelection.slice(5) : draft?.targetPackId;
    if (recordId && runtime?.workingCopies.isAuthorView(recordId)) {
      this.port.toast.show('无法确认当前 Story 的唯一作者文件，请重新打开该声明。', 'error');
      return;
    }
    const fileBacked = Boolean(draft?.targetPackId && runtime?.workingCopies.owns(draft.targetPackId));
    if (!draft || this.port.writeBlocked() && !fileBacked) return;
    const fromId=draft.document.id, mod=fromId.split(':')[0], e=this.port.context().escapeHtml;
    const packs=storyEditingMods(this.port.game).filter(pack=>pack.modName===mod && (!draft.targetPackId || (pack.packRecordId ?? pack.id)===draft.targetPackId));
    const preferred=draft.targetPackId ?? this.state.targetPackId ?? (packs.length===1 ? packs[0].packRecordId ?? packs[0].id : '');
    let selected: ReturnType<typeof storyEditingMod> | undefined;
    let reviewedSelection: string | undefined;
    const showError = (error: unknown) => {
      message.textContent = error instanceof Error ? error.message : String(error);
      message.hidden = false;
    };
    const toStoryId = () => `${mod}:story:${name.value.trim()}`;
    const selectPack=()=>{
      const id = packSelect.value;
      selected=undefined;
      preview.textContent = '请选择编辑副本并输入有效的新名称。';
      try {
        selected=storyEditingMod(this.port.game,id);
        const to = toStoryId();
        runtime?.checkLegacyStoryRenameScope?.(id, fromId, to);
        reviewedSelection = JSON.stringify(runtime?.getPackConfiguration());
        const workingCopy = this.port.runtime()?.workingCopies.get(id);
        const workingProject = workingCopy && cachedWorkingProject(workingCopy);
        if (workingCopy && workingProject?.status !== 'complete') throw new Error('工作文件尚未完整读取，无法核对 ID。');
        const sourcePack = workingProject?.status === 'complete' ? workingProject.datapack : selected.record.datapack;
        const plan=planEditorStoryRename(this.state,id,sourcePack,draft.draftId,to,new Set([...this.port.documents.registry.stories.keys(),...knownModStoryIds(this.port.game,mod)]));
        preview.textContent=`${fromId} → ${to}\n${plan.published?'确认后将保存到此 Mod，重新载入后生效。':'仅修改草稿，正式保存沿用目标 Mod。'}\n${plan.references.length} 处引用${plan.references.length?'：\n'+plan.references.map(ref=>`${ref.id} ${ref.path}`).join('\n'):''}`;
        message.hidden = true;
      } catch(error) {showError(error);}
    };
    const panel = openStoryEditorDialog(this.port.modal, {
      title: '更改 Story ID', panelClass: 'story-editor-identity story-id-dialog', overlayScrollbar: true,
      body: `<div class="neo-fields">
        ${neoValue(this.port.context(), 'mod', '所属 Mod ID', mod, 'fixed')}
        ${neoLine(this.port.context(), 'story-id', 'Story ID 名称', 'edit', `<input data-story-new-id value="${e(fromId.split(':')[2])}" placeholder="story_1">`)}
        ${neoLine(this.port.context(), 'pack', '保存到编辑副本', 'edit', `<select data-story-rename-mod><option value="">选择编辑副本</option>${packs.map(pack=>`<option value="${e(pack.packRecordId ?? pack.id)}"${(pack.packRecordId ?? pack.id)===preferred?' selected':''}>${e(pack.name)} · ${e(pack.modName)}</option>`).join('')}</select>`)}
      </div>
      ${packs.length ? '' : '<p>请先为此 Mod 创建编辑副本。</p>'}
      <p class="editor-author-error" data-story-identity-error hidden></p>
      <section class="story-id-review" aria-label="引用影响">
        <h3>引用影响</h3><div data-story-rename-preview role="status"></div>
      </section>`,
      footer:'<button type="button" class="modal-close">取消</button><button type="button" class="primary-button" data-modal-action="rename-story-id">确认更改</button>',
      onClose: () => { this.editorDialog = undefined; },
      onAction:action=>{
        if(action!=='rename-story-id' || !this.port.open() || !canWrite() || currentDraft(this.state)!==draft || draft.document.id!==fromId)return;
        try {
          if(!selected)throw new Error('请选择编辑态 Mod。');
          const selectedCopy = this.port.runtime()?.workingCopies.get(selected.record.packRecordId);
          if (this.port.writeBlocked() && !selectedCopy) throw new Error('目标 Mod 已变化，暂时无法保存。');
          const packId=selected.record.packRecordId, live=storyEditingMod(this.port.game,packId);
          if(live.entry.contentDigest!==selected.entry.contentDigest)throw new Error('目标 Mod 已变化，请重新选择 Mod 并核对引用。');
          const toId = toStoryId();
          if (reviewedSelection !== JSON.stringify(runtime?.getPackConfiguration())) throw new Error('启用选择已变化，请重新选择并核对引用。');
          runtime?.checkLegacyStoryRenameScope?.(packId, fromId, toId);
          const copies = this.port.runtime()?.workingCopies;
          const workingCopy = copies?.get(packId);
          const workingProject = workingCopy && cachedWorkingProject(workingCopy);
          if (workingCopy && workingProject?.status !== 'complete') throw new Error('工作文件尚未完整读取，无法安全更改 ID。');
          const sourcePack = workingProject?.status === 'complete' ? workingProject.datapack : live.record.datapack;
          const plan=planEditorStoryRename(this.state,packId,sourcePack,draft.draftId,toId,new Set([...this.port.documents.registry.stories.keys(),...knownModStoryIds(this.port.game,mod)]));
          if (workingCopy && workingProject?.status === 'complete') {
            const next = this.renameWorkingStory(packId, fromId, toId, sourcePack, plan.datapack);
            void copies!.flush(next).then(() => readWorkingProject(next)).then(() => {
              if (copies!.get(packId)?.revision !== next.revision || this.state.sourceSelection !== `pack:${packId}`) return;
              this.port.documents.syncSource(true);
              this.port.refresh();
            }).catch(error => this.port.toast.show(`Story ID 工作文件保存失败：${String(error)}`, 'error'));
          } else if(plan.published){
            const result=this.port.commands.renameStoryInPack?.(packId,{fromId,toId,expectedDigest:selected.entry.contentDigest ?? '',patch:plan.patch});
            if(!result?.ok)throw new Error(result?.message ?? '当前运行环境不支持包内更改 ID。');
          } else {
            const candidate={...this.state,drafts:plan.drafts,target:this.state.target ? {...this.state.target}:null,visits:this.state.visits.map(visit=>({...visit,target:{...visit.target}}))};
            acceptEditorStoryRename(candidate,plan.drafts,fromId,toId);
            if(!this.port.documents.persist(candidate))throw new Error(candidate.error ?? '草稿保存失败，原 ID 已保留。');
          }
          this.port.closePreview();this.port.closeTheme();this.port.closeNavi();this.port.closeFlags();
          acceptEditorStoryRename(this.state,plan.drafts,fromId,toId);this.state.targetPackId=packId;
          if (plan.published && this.state.sourceOptions) this.port.documents.refreshPackSource(packId, live.entry.contentDigest);
          const tab=this.port.documents.inspectorTabs.get(fromId);if(tab){this.port.documents.inspectorTabs.set(toId,tab);this.port.documents.inspectorTabs.delete(fromId);}
          for(const [key,value] of this.port.documents.inspectorScroll){const parts=JSON.parse(key);if(parts[0]?.kind==='story' && parts[0].id===fromId){parts[0].id=toId;this.port.documents.inspectorScroll.set(JSON.stringify(parts),value);this.port.documents.inspectorScroll.delete(key);}}
          const saved=this.port.documents.save(false,false);
          this.state.notice=plan.published?(saved?'Story ID 与引用已保存到 Mod，请重新载入后使用。':'Mod 已保存，但本地草稿保存失败；当前内容仍在编辑中，请勿关闭。'):'Story ID 与草稿引用已更新。';
          this.port.closeDialog();this.port.refresh();
        }catch(error){showError(error);}
      },
    }, trigger);
    this.editorDialog = panel;
    const name = panel.querySelector<HTMLInputElement>('[data-story-new-id]')!;
    const packSelect = panel.querySelector<HTMLSelectElement>('[data-story-rename-mod]')!;
    const preview = panel.querySelector<HTMLElement>('[data-story-rename-preview]')!;
    const message = panel.querySelector<HTMLElement>('[data-story-identity-error]')!;
    packSelect.addEventListener('change', selectPack);
    name.addEventListener('input', selectPack);
    name.focus({ preventScroll: true });
    selectPack();
  }

  reviewWorkingStoryFile(rename: boolean, trigger?: HTMLElement): boolean {
    if(!this.port.documents.authorViewWritable)return true;
    const opened = this.port.documents.readWorkingTarget();
    if (opened?.kind !== 'story' || (!opened.copy.entityFileMod && (!rename || !opened.copies.isAuthorView(opened.copy.recordId))) || this.state.storageBlocked) return false;
    const identity = parseEntityId(opened.id);
    if (!identity) return false;
    const actor = trigger ?? this.port.root;
    const e = this.port.context().escapeHtml;
    if (!rename) {
      this.port.reviewChange(actor, '删除 Story', `<p>删除 ${e(opened.id)}？</p><p>其他对象的引用会保留，可从引用诊断定位。</p>`,
        opened, async (panel, current, canWrite) => {
          const next = this.port.documents.changeWorkingDefinitions(current.copies, current.copy.recordId, current.copy.revision,
            [{ kind: 'remove', path: current.path, table: 'stories', id: current.id, pointer: current.row.pointer }],
            undefined, current.copy);
          await current.copies.flush(next);
          await readWorkingProject(next);
          if (!canWrite() || !this.port.open() || this.editorDialog !== panel || current.copies.get(next.recordId) !== next) return;
          this.state.target = null;
          this.port.documents.syncSource(true);
          this.port.modal.close();
          this.port.refresh();
        }, 'confirm-working-story-file');
      return true;
    }
    const runtime = this.port.runtime();
    if (!runtime?.openWorkingContentQuery) {
      this.port.toast.show('当前工作台无法产生经过核对的改名计划。', 'error');
      return true;
    }
    let query: ContentQuery | undefined;
    let plan: ContentChangePlan | undefined;
    const ctx = this.port.context();
    this.port.reviewChange(actor, '更改 Story ID',
      `<div class="neo-fields">
        ${neoValue(ctx, 'mod', '所属 Mod ID', identity.mod, 'fixed')}
        ${neoLine(ctx, 'story-id', 'Story ID 名称', 'edit', `<input data-working-story-id value="${e(identity.name)}" autocomplete="off" spellcheck="false">`)}
        ${neoLine(ctx, 'destination', '目标文件（可选）', 'edit', `<input data-working-story-destination placeholder="${e(opened.path)}" spellcheck="false">`)}
      </div>
      <p class="story-id-help">留空则保留原文件。更改 ID 时会一并更新已核对的引用。</p>
      <section class="story-id-review"><h3>引用检查</h3>
        <div data-working-story-plan role="status">正在检查剧情和入口引用…</div>
      </section>`,
      opened, async (panel, current, canWrite) => {
        if (plan?.status !== 'ready' || plan.intent.kind !== 'rename-story') throw new Error('还没有可确认的改名计划。');
        if (!query || query.scope.kind !== 'working' || query.at(plan.target.at).status !== 'ok') throw new Error('启用选择或作者文件已变化，请重新打开改名窗口。');
        const scope = query.scope.selectionId;
        const intent = plan.intent, previous = plan;
        const checked = await runtime.openWorkingContentQuery!([], undefined, current.copy.recordId);
        if (checked.kind !== 'ready') throw new Error(checked.reason);
        if (!canWrite() || !panel.isConnected || this.editorDialog !== panel
          || checked.query.scope.kind !== 'working' || checked.query.scope.selectionId !== scope) {
          checked.query.close();
          throw new Error('启用选择已变化，请重新打开改名窗口。');
        }
        const declaration = checked.query.declaration(current.copy.recordId, { table: 'stories', key: current.id });
        const fresh = declaration.status === 'ok' && declaration.value.status === 'unique'
          ? planContentChange(current.copies, checked.query, { ...intent, occurrence: declaration.value.rows[0].at }) : undefined;
        if (fresh?.status !== 'ready' || JSON.stringify(fresh.expected) !== JSON.stringify(previous.expected)
          || JSON.stringify(fresh.rewrites) !== JSON.stringify(previous.rewrites)) {
          checked.query.close();
          throw new Error('引用检查结果已变化，请重新打开改名窗口检查。');
        }
        query.close();
        query = checked.query;
        plan = fresh;
        const next = applyContentChange(current.copies, plan);
        const destination = intent.newKey;
        try { await current.copies.flush(next); }
        catch (error) {
          throw new Error('改名和移动已进入共享工作副本，但还没确认落盘；请从工作文件检查或重试原操作。' + String(error));
        }
        await readWorkingProject(next);
        if (!canWrite() || !this.port.open() || this.editorDialog !== panel || current.copies.get(next.recordId) !== next) return;
        this.state.target = null;
        this.port.documents.syncSource(true);
        this.port.browse({ kind: 'story', id: destination }, false, `pack:${next.recordId}`);
        this.port.modal.close();
        this.port.refresh();
      }, 'confirm-working-story-file', () => { query?.close(); }, 'story-id-dialog');
    const panel = this.editorDialog;
    if (!panel) return true;
    const input = panel.querySelector<HTMLInputElement>('[data-working-story-id]')!;
    const destination = panel.querySelector<HTMLInputElement>('[data-working-story-destination]')!;
    const confirmation = panel.querySelector<HTMLButtonElement>('[data-modal-action="confirm-working-story-file"]')!;
    const feedback = panel.querySelector<HTMLElement>('[data-working-story-plan]')!;
    const renderPlan = () => {
      confirmation.disabled = true;
      plan = undefined;
      if (!query) return;
      feedback.dataset.state = 'blocked';
      const declaration = query.declaration(opened.copy.recordId, { table: 'stories', key: opened.id });
      if (declaration.status !== 'ok' || declaration.value.status !== 'unique') {
        feedback.textContent = declaration.status !== 'ok' ? declaration.reason : '此 Story 尚没有唯一可写地址。';
        return;
      }
      plan = planContentChange(runtime.workingCopies, query, { kind: 'rename-story', occurrence: declaration.value.rows[0].at,
        newKey: `${identity.mod}:story:${input.value.trim()}`, destinationPath: destination.value.trim() || undefined });
      if (plan.status === 'blocked') {
        feedback.textContent = storyRenameBlock(plan.reasons, declaration.coverage.gaps);
        return;
      }
      feedback.dataset.state = plan.status;
      if (plan.status === 'noop') { feedback.textContent = '输入新名称或目标文件后，可在此核对改动。'; return; }
      feedback.textContent = `${opened.id} → ${plan.intent.kind === 'rename-story' ? plan.intent.newKey : ''}\n`
        + `声明文件：${opened.path} → ${plan.intent.destinationPath ?? opened.path}\n`
        + plan.rewrites.map(rewrite => rewrite.path + '#' + rewrite.pointer).join('\n') + '\n'
        + plan.advisories.join('\n');
      confirmation.disabled = false;
    };
    confirmation.disabled = true;
    input.focus({ preventScroll: true });
    input.select();
    input.addEventListener('input', renderPlan);
    destination.addEventListener('input', renderPlan);
    void runtime.openWorkingContentQuery([], undefined, opened.copy.recordId).then(result => {
      if (!panel.isConnected || this.editorDialog !== panel) {
        if (result.kind === 'ready') result.query.close();
        return;
      }
      if (result.kind !== 'ready') { feedback.dataset.state = 'blocked'; feedback.textContent = result.reason; return; }
      query = result.query;
      renderPlan();
    }, error => {
      if (panel.isConnected) { feedback.dataset.state = 'blocked'; feedback.textContent = String(error); }
    });
    return true;
  }
}
