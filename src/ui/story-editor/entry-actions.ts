import {captureEntityDeletionScope,deleteWorkingEntity} from '../../data-services/datapack/delete-working-entity';
import type { StoryDocumentSession } from './document-session';

import { editorLayout } from '../workspace/editor-workspace';
import { parsePropertyPath } from './property-inspector';

import { referenceFields, resolveReference } from '../workspace/author-reference';

import { storyNaviRows, type NaviRow } from '../workspace/author-navi';
import { editorPackSources } from '../workspace/runtime-pack-source';

import { currentStoryFlagCatalog } from './flag-catalog-view';
import { changeEntryActivation, defaultEntryActivation, type EntryActivation } from './entry-activation';
import { type StoryEntryDef } from '../../data-services/contracts/story-entry';
import { emptyStoryAuthoring, validateStoryAuthoringShape } from '../../data-services/authoring/story-authoring';

import { openConditionDialog } from '../components/shared/conditions/dialog';
import { entryConditionPurpose } from '../components/shared/conditions/policy';

import { entryConditionField } from './condition-fields';

import { structuredKey, writeStructuredValue, addStoryAuthoringRow } from './authoring-model';

import { storyFlagNames } from './flag-catalog';

import { currentAuthoringDraft, type StoryDraft } from './model';
import { entryOutcomeReferenceIssue, entryOutcomeRow, isEntryOutcomeField } from './working-entry-outcomes';
import { locateWorkingPool, openWorkingPoolDialog, poolCycle, planWorkingPoolFields, poolTargetsEntry, workingPoolKey, workingPoolOptions, type WorkingPoolAddress } from './working-pool-editor';
import { workingEntryReferenceBlockers, planWorkingEntryField } from './working-entry-commands';
import { parseEntityId } from '../../engine/core/entity-id';
import { workingEntryInput } from './working-entry-fields';

import { validateStoryEntryActivation } from '../../data-services/validation/story-entry';
import { storyReferenceOptions } from './property-options';
import { openWorkingListDialog } from '../workspace/working-list-controls';

import { changeWorkingDefinitions, retainedDefinitionFields, workingDefinitionFiles, type WorkingDefinition, type WorkingDefinitionChange } from '../../data-services/datapack/working-definitions';

import { presetValue, readStructuredInput, setValueAt, valueAt, type ValuePath } from './structured-value';

import type { StoryEditorHost } from './host';
import type { UIContext } from '../runtime/context';
import { createUIContext } from '../runtime/context';

import { readWorkingProject, type PackWorkingCopy } from '../../data-services/datapack/working-copy';
import type { AuthoringProjectIndex } from '../../data-services/authoring/authoring-project-index';

import { type StoryPackEntry } from './pack-source';

import type {WorkingDeclarationReview} from './working-declaration-dialog';
import { reviewWorkingIdentityChange } from './working-identity-dialog';

interface StoryEntryPorts{
  documents:StoryDocumentSession;game:StoryEditorHost['game'];workbench:Pick<StoryEditorHost['workbench'],'session'>;runtime():StoryEditorHost['workbenchContentRuntime'];
  modal:StoryEditorHost['modal'];toast:StoryEditorHost['toast'];popovers:StoryEditorHost['popovers'];
  context():UIContext;index():AuthoringProjectIndex|undefined;projectIndex():AuthoringProjectIndex|undefined;open():boolean;writeBlocked():boolean;refresh():void;
  dialog:HTMLElement|undefined;reviewChange:WorkingDeclarationReview;
  directory: (ctx:UIContext)=>NonNullable<Parameters<typeof openConditionDialog>[3]['directory']>;
  browseReference?:Parameters<typeof openConditionDialog>[3]['browseReference'];
}
/** Entry fields, activation, conditions, rewards and pools all write the same
 * qualified working declaration. The Story canvas only binds their controls. */
export class StoryEntryActions {
  constructor(private readonly port:StoryEntryPorts){}
  get state(){return this.port.documents.state;}
  private get editorDialog(){return this.port.dialog;}
  private set editorDialog(value:HTMLElement|undefined){this.port.dialog=value;}
  reviewEntryActivation(draft: import('./model').StoryDraft, next: EntryActivation, entry?: StoryEntryDef): void {
    const canWrite=this.port.documents.authorViewGuard();if(!canWrite())return;
    const e=this.port.context().escapeHtml;
    const previous=entry ? JSON.stringify(entry.activation) : undefined;
    const describe=(value:EntryActivation):string=>value.kind==='active'?`主动接取；${value.fallback?.kind==='fixed-area'?`接取地区 ${value.fallback.areaId}`:value.fallback?'当前地区兜底':'不兜底投放'}`:value.kind==='random'?`随机抽取；基础权重 ${value.weight}；${value.repeatable?'可重复触发':'单次触发'}；冷却 ${value.cooldownFrames ?? 0} 帧`:`角色阶段；${value.when.kind==='level'?`好感等级 ${value.when.level}`:`前置故事 ${value.when.storyId}`}；冷却 ${value.cooldownFrames ?? 0} 帧`;
    this.port.modal.open({appearance:'editor',title:entry?'更改激活配置':'新建好感／角色阶段入口',width:560,
      body:`${entry?`<p>确认替换当前激活配置？</p><p>当前：${e(describe(entry.activation))}</p><p>替换为：${e(describe(next))}</p>${next.kind==='active'?'<p>当前被动播放限制和完结后的对话暂停配置也将移除。</p>':''}`:''}${next.kind==='affection'?`<label>归属角色<select data-entry-activation-owner><option value="">选择角色</option>${[...this.port.documents.registry.characterVariants.values()].map(role=>`<option value="${e(role.id)}"${entry?.owner===role.id?' selected':''}>${e(role.displayName)} · ${e(role.id)}</option>`).join('')}</select></label>`:''}<p class="editor-author-error" data-entry-activation-error hidden></p>`,
      footer:'<button type="button" class="modal-close">取消</button><button type="button" class="mini-action" data-modal-action="confirm-entry-activation">确认</button>',
      onAction:action=>{
        if(action!=='confirm-entry-activation'||!canWrite()||currentAuthoringDraft(this.state)!==draft||this.port.writeBlocked())return;
        try{
          const owner=next.kind==='affection'?document.querySelector<HTMLSelectElement>('[data-entry-activation-owner]')?.value:entry?.owner;
          if(next.kind==='affection'&&(!owner||!this.port.documents.registry.characterVariants.has(owner)))throw new Error('请选择归属角色。');
          const candidate=structuredClone(draft);
          if(entry){
            if(JSON.stringify(entry.activation)!==previous)throw new Error('当前激活配置已变化，请关闭后重新核对。');
            if(next.kind!=='random'&&[...this.port.documents.registry.passivePools.values()].some(pool=>pool.children.some(child=>child.id===entry.id)&&!draft.authoring?.passivePools.some(row=>row.id===pool.id)))throw new Error('请先从关联抽取池中移除此 Entry。');
            changeEntryActivation(candidate,entry.id,next,owner);
          }else addStoryAuthoringRow(candidate,'passiveStories',owner);
          const pending={...this.state,drafts:this.state.drafts.map(row=>row===draft?candidate:row)};
          if(!this.port.documents.persist(pending))throw new Error(pending.error ?? '草稿保存失败，原配置已保留。');
          Object.assign(draft,candidate);
          this.state.error=null;
          this.port.modal.close();this.port.refresh();
        }catch(error){const node=document.querySelector<HTMLElement>('[data-entry-activation-error]');if(node){node.textContent=error instanceof Error?error.message:String(error);node.hidden=false;}}
      }});
  }

  editWorkingEntryInput(target: HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement, eventType: string): void {
    if(!this.port.documents.authorViewWritable)return;
    const working = this.port.documents.readWorkingTarget();
    if (working?.kind !== 'entry' || this.state.storageBlocked || target.disabled
      || target.closest<HTMLElement>('[data-working-entry-id]')?.dataset.workingEntryId !== working.row.id) return;
    if ((target instanceof HTMLSelectElement || target instanceof HTMLInputElement && target.type === 'checkbox')
      && eventType !== 'change') return;
    if (target instanceof HTMLSelectElement && target.selectedOptions[0]?.disabled) return;
    try {
      const {copy,row}=working;
      const plan=planWorkingEntryField({path:working.path,row,
        pending:copy.fieldInputs?.filter(input=>input.path===working.path&&input.table===row.table&&input.id===row.id),
        hasPending:working.hasPending,currentAreaId:()=>this.port.game.state.currentAreaId,
        known:(ref,value)=>!this.workingEntryReference(ref,value),spotInArea:(spot,area)=>this.port.documents.registry.spots.get(spot)?.areaId===area},
        {field:target.dataset.workingEntryField!,value:target.value,...(target instanceof HTMLInputElement?{checked:target.checked}:{})});
      if(!plan)return;
      switch(plan.kind){
        case 'activation':this.reviewWorkingEntryActivation(target,plan.activation,working);return;
        case 'outcome':this.writeWorkingEntryOutcome(working,[plan.field],plan.value);return;
        case 'linked-story':
          try{this.writeWorkingEntryStory(working,plan.storyId);}
          catch(error){target.value=String(row.value.storyId??'');throw error;}
          return;
        case 'edits':this.commitWorkingEntryEdits(working,plan.edits);return;
      }
    } catch(error){this.port.toast.show(error instanceof Error?error.message:String(error),'error');}
  }

  applyNavi(working: NonNullable<ReturnType<StoryDocumentSession['readWorkingTarget']>>,
    field: import('../components/shared/navi').NaviField, values: string[]) {
    const {row,copy}=working;
    const key=field.key;
    if (!['storyId','tags','availableInits','owner','activation.fallback.areaId','activation.fallback.spotId','activation.when.storyId'].includes(key)) return false;
    const pending=copy.fieldInputs?.filter(input=>input.path===working.path&&input.table===row.table&&input.id===row.id);
    const [head,...path]=key.split('.');
    const accepted=workingEntryInput(row.value,pending,head);
    const current=path.reduce<unknown>((item,part)=>item && typeof item==='object'?(item as Record<string,unknown>)[part]:undefined,accepted);
    const before=Array.isArray(current)?current.map(item=>Array.isArray(item)?item.join('/'):item):current?[current]:[];
    if(JSON.stringify(before)!==JSON.stringify(field.values))return false;
    if(key==='storyId'){
      this.writeWorkingEntryStory(working,values[0]);
      return true;
    }
    const value=key==='tags'?JSON.stringify(values.map(id=>id.split('/'))):key==='availableInits'?JSON.stringify(values):values[0]??'';
    const plan=planWorkingEntryField({path:working.path,row,pending,hasPending:working.hasPending,
      currentAreaId:()=>this.port.game.state.currentAreaId,known:(ref,v)=>!this.workingEntryReference(ref,v),
      spotInArea:(spot,area)=>this.port.documents.registry.spots.get(spot)?.areaId===area},{field:key,value});
    if(plan?.kind!=='edits')return false;
    this.commitWorkingEntryEdits(working,plan.edits);
    return true;
  }

  linkedStoryRows(record: string, index: AuthoringProjectIndex|undefined, onlyId?: string) {
    const packs = editorPackSources(this.port.documents.packQuery);
    const copies = this.port.runtime()?.workingCopies;
    return storyNaviRows(packs, record, index, id => this.port.documents.packQuery.getPackRecord?.(id)?.datapack.stories, onlyId)
      .filter(row => row.path || !copies?.isAuthorView(row.source));
  }

  writeWorkingEntryStory(working: NonNullable<ReturnType<StoryDocumentSession['readWorkingTarget']>>,
    storyId: string, expected?: NaviRow): void {
    const { copy, row } = working;
    const rows = this.linkedStoryRows(copy.recordId, this.port.projectIndex(), storyId);
    const candidate = rows && resolveReference(referenceFields.linkedStory, storyId, rows).target;
    const valid = rows ? candidate && (!expected || (candidate.source === expected.source
        && candidate.path === expected.path && candidate.occurrence === expected.occurrence))
      : !expected && !this.workingEntryReference('story', storyId);
    if (!valid) throw new Error('请选择当前包或已装载依赖中的唯一关联剧情。');
    if (working.row.value.storyId === storyId && !working.hasPending('storyId')) return;
    this.commitWorkingEntryEdits(working, [{ kind: 'field', path: working.path, table: row.table, id: row.id,
      pointer: row.pointer, field: 'storyId', raw: JSON.stringify(storyId) }]);
  }

  workingEntryReference(ref: Parameters<typeof storyReferenceOptions>[1], value: unknown): boolean {
    const ctx = { ...this.port.context(), authoringProjectIndex: this.port.index() };
    return !storyReferenceOptions(ctx, ref, this.state).some(option => option.value === value && !option.disabled);
  }

  commitWorkingEntryEdits(working: NonNullable<ReturnType<StoryDocumentSession['readWorkingTarget']>>,
    edits: readonly WorkingDefinitionChange[]) {
    const { copies, copy } = working;
    const next = this.port.documents.changeWorkingDefinitions(copies, copy.recordId, copy.revision, edits);
    void copies.flush(next).catch(error => this.port.toast.show(`工作文件保存失败：${String(error)}`, 'error'));
    return next;
  }

  workingEntryTables(copy: PackWorkingCopy, table: 'activeStories' | 'passiveStories', sourcePath: string) {
    const files = workingDefinitionFiles(copy, ['stories', 'activeStories', 'passiveStories']);
    const declared = files.filter(file => Array.isArray(file.document[table]));
    return declared.length ? declared : files.filter(file => file.path === sourcePath);
  }

  async checkWorkingEntryChange(working: NonNullable<ReturnType<StoryDocumentSession['readWorkingTarget']>>,
    change?: { table: 'activeStories' | 'passiveStories'; activation: string }): Promise<void> {
    const canWrite = this.port.documents.authorViewGuard();
    if (!canWrite()) throw new Error('历史版本只读，未修改 Entry。');
    const loaded = this.port.documents.storyPackEntries();
    const captureLoadedCopies = (packs: StoryPackEntry[]) => new Map(packs.flatMap(pack => {
      const id = pack.packRecordId ?? pack.id;
      const copy = working.copies.get(id);
      return copy ? [[id, copy] as const] : [];
    }));
    const copies = captureLoadedCopies(loaded);
    const revision = this.port.documents.packQuery.getRunningPackRevision?.();
    const fallback = loaded
      .flatMap(pack => {
        const record = this.port.documents.packQuery.getPackRecord?.(pack.packRecordId ?? pack.id);
        return record ? [record.datapack] : [];
      });
    const table = working.row.table === 'activeStories' ? 'activeStories' : 'passiveStories';
    const blockers = await workingEntryReferenceBlockers(copies, fallback, working.row.id, table, change);
    const latest = captureLoadedCopies(this.port.documents.storyPackEntries());
    if (!canWrite() || revision !== this.port.documents.packQuery.getRunningPackRevision?.() || copies.size !== latest.size
      || [...copies].some(([id, copy]) => latest.get(id) !== copy)) throw new Error('引用来源已变化，请重新核对。');
    if (blockers.length) throw new Error(`请先处理 Entry 引用：${blockers.join('、')}`);
  }

  reviewWorkingEntryActivation(trigger: HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement, next: EntryActivation,
    opened: NonNullable<ReturnType<StoryDocumentSession['readWorkingTarget']>>): void {
    const previous = valueAt(opened.row.value.activation, ['kind']);
    if (typeof previous === 'string') trigger.value = previous;
    if (next.kind === previous) return;
    if (opened.hasPending('activation')) { this.port.toast.show('请先修正当前激活配置。', 'error'); return; }
    const from = opened.row.table;
    const to = next.kind === 'active' ? 'activeStories' : 'passiveStories';
    const files = this.workingEntryTables(opened.copy, to, opened.path);
    const preferred = files.find(file => file.path === opened.path)?.path ?? (files.length === 1 ? files[0].path : undefined);
    const ctx = { ...this.port.context(), authoringProjectIndex: this.port.index() };
    const e = ctx.escapeHtml;
    const owners = next.kind === 'affection' ? storyReferenceOptions(ctx, 'variant') : [];
    const names = { active: '主动接取', random: '随机抽取', affection: '好感／角色阶段' };
    this.port.reviewChange(trigger, '更改激活配置', `<p>将 ${e(opened.row.id)} 改为${names[next.kind]}。</p>
      ${next.kind === 'active' ? '<p>会移除被动播放的限制和暂停配置。</p>' : ''}
      ${next.kind === 'affection' ? `<label>归属角色<select data-entry-activation-owner><option value="">请选择</option>${owners.map(option =>
        `<option value="${e(option.value)}"${opened.row.value.owner === option.value ? ' selected' : ''}${option.disabled ? ' disabled' : ''}>${e(option.label)}</option>`).join('')}</select></label>` : ''}
      ${from !== to && !opened.copy.entityFileMod ? `<label>目标工作文件<select data-working-entry-file><option value="">请选择</option>${files.map(file =>
        `<option value="${e(file.path)}"${file.path === preferred ? ' selected' : ''}>${e(file.path)}</option>`).join('')}</select></label>` : ''}`,
    opened, async (panel, current, canWrite) => {
      const owner = panel.querySelector<HTMLSelectElement>('[data-entry-activation-owner]')?.value;
      if (next.kind === 'affection' && this.workingEntryReference('variant', owner)) throw new Error('请选择归属角色。');
      const dest = panel.querySelector<HTMLSelectElement>('[data-working-entry-file]')?.value;
      if (from !== to && !current.copy.entityFileMod && !files.some(file => file.path === dest)) throw new Error('请选择目标工作文件。');
      const candidate: WorkingDefinition = { ...current.row.value, activation: next, ...(owner ? { owner } : {}) };
      if (to === 'activeStories') for (const key of ['block', 'interruptible', 'leaveArea', 'blocksInteraction']) delete candidate[key];
      validateStoryEntryActivation(candidate, to === 'activeStories' ? 'active' : 'passive');
      if (next.kind !== 'random' || from !== to) await this.checkWorkingEntryChange(current, { table: to, activation: next.kind });
      if (!canWrite() || this.editorDialog !== panel || this.port.documents.readWorkingTarget()?.copy !== current.copy) return;
      const address = { table: from, path: current.path, id: candidate.id, pointer: current.row.pointer };
      this.commitWorkingEntryEdits(current, from === to ? retainedDefinitionFields(address, current.row.value, candidate) : [
        { ...address, kind: 'remove' }, { kind: 'add', path: dest ?? '', table: to, id: candidate.id, value: candidate },
      ]);
      this.port.modal.close();
      this.port.refresh();
    }, 'confirm-entry-activation');
  }

  reviewWorkingEntryIdentity(trigger: HTMLButtonElement): void {
    if(!this.port.documents.authorViewWritable)return;
    const opened = this.port.documents.readWorkingTarget();
    if (opened?.kind !== 'entry' || this.state.storageBlocked) return;
    const rename = trigger.dataset.workingEntryAction === 'rename';
    const identity = parseEntityId(opened.row.id);
    if (!identity) return;
    const e = this.port.context().escapeHtml;
    type WorkingTarget = NonNullable<ReturnType<StoryDocumentSession['readWorkingTarget']>>;
    const validateName = (current: WorkingTarget, name: string): string => {
      const id = `${identity.mod}:${identity.type}:${name}`;
      if (!parseEntityId(id)) throw new Error('ID 名称只能使用小写字母、数字、下划线和连字符。');
      if (id !== current.row.id && (workingDefinitionFiles(current.copy, ['activeStories', 'passiveStories']).some(file => file.rows.some(row => row.id === id))
        || this.port.index()?.candidates('storyEntries', id).length)) throw new Error(`Entry ID 已存在：${id}`);
      return id;
    };
    const query=this.port.documents.packQuery;
    const scope=()=>captureEntityDeletionScope(opened.copies,editorPackSources(query),query.getRunningPackRevision?.());
    const confirmation=scope();
    const commit = async (panel: HTMLElement, current: WorkingTarget, canWrite: () => boolean, name?: string) => {
      const id = name === undefined ? undefined : validateName(current, name);
      if (id === current.row.id) return;
      if (!current.copy.entityFileMod) await this.checkWorkingEntryChange(current);
      if (!canWrite() || this.editorDialog !== panel || this.port.documents.readWorkingTarget()?.copy !== current.copy) return;
      if (name !== undefined) validateName(current, name);
      const address = { table: current.row.table, path: current.path, id: current.row.id, pointer: current.row.pointer };
      const edits: WorkingDefinitionChange[] = [{ ...address, kind: 'remove' }];
      if (id !== undefined) edits.push({ ...address, kind: 'add', id, value: { ...current.row.value, id } });
      const browse = this.port.documents.activeBrowseInstance;
      const session = this.port.workbench.session;
      const source = this.state.sourceSelection;
      const next = id!==undefined ? this.commitWorkingEntryEdits(current,edits) : deleteWorkingEntity(current.copies,
        (...args)=>this.port.documents.changeWorkingDefinitions(...args),current.copy,address,confirmation,scope,()=>this.port.projectIndex());
      if(id===undefined) void current.copies.flush(next).catch(error=>this.port.toast.show(`工作文件保存失败：${String(error)}`,'error'));
      this.port.modal.close();
      if (id !== undefined) {
        await readWorkingProject(next);
        // The accepted rename intentionally removed the target addressed by canWrite.
        // Follow it only in the still-open originating view; this step performs no writes.
        if (!this.port.open() || this.port.workbench.session !== session || this.port.documents.activeBrowseInstance.id !== browse.id
          || this.port.documents.activeBrowseInstance.state !== browse.state || this.state.sourceSelection !== source
          || this.port.documents.workingTargetSource()?.copy !== next || this.state.target?.id !== opened.row.id) return;
        this.state.target = null;
        this.port.documents.syncSource(true);
        this.port.documents.selectBrowseTarget({ kind: 'entry', id });
      }
      this.port.refresh();
    };
    if (!rename) {
      this.port.reviewChange(trigger, '删除入口', `<p>从工作文件删除 ${e(opened.row.id)}？</p>`, opened,
        (panel,current,canWrite)=>commit(panel,current,canWrite));
      return;
    }
    let reviewReferences: Promise<void> | undefined;
    reviewWorkingIdentityChange<string>({
      ctx:this.port.context(),trigger,opened,reviewChange:this.port.reviewChange,
      getPanel:()=>this.editorDialog,kind:'Entry',mod:identity.mod,name:identity.name,
      nameAttribute:'data-working-entry-new-name',planAttribute:'data-working-entry-plan',actionName:'confirm-working-entry-identity',
      help:'保留当前 Entry 类型，按原有文件规则更改名称。本次不会自动替换其他声明中的旧 ID。',
      prepare:request=>{
        const current=this.port.documents.readWorkingTarget();
        if(!this.port.documents.authorViewWritable||this.state.storageBlocked||current?.copy!==opened.copy||current.row.id!==opened.row.id)
          return {state:'blocked',text:'声明来源已变化，请重新打开。'};
        const id=validateName(current,request.name);
        if(id===opened.row.id)return {state:'noop',text:'输入新名称后，可在此核对改动。'};
        const text=`${opened.row.id} → ${id}\n声明文件：${opened.path}\n`;
        if(current.copy.entityFileMod)return {state:'ready',plan:request.name,
          text:text+'按实体文件改名规则写入。其他对象对旧 ID 的引用不会自动重写。'};
        return (reviewReferences??=this.checkWorkingEntryChange(current)).then(()=>({
          state:'ready' as const,plan:request.name,text:text+'现有可核对的入口引用未阻止本次改名。确认时将重新核对引用与版本。'}));
      },
      commit:(panel,current,canWrite,name)=>commit(panel,current,canWrite,name),
    });
  }
  reviewWorkingEntryCreation(trigger: HTMLButtonElement): void {
    if(!this.port.documents.authorViewWritable)return;
    const opened = this.port.documents.readWorkingTarget();
    const kind = trigger.dataset.workingEntryCreate;
    if (opened?.kind !== 'story' || this.state.storageBlocked || kind !== 'active' && kind !== 'random' && kind !== 'affection') return;
    const identity = parseEntityId(opened.row.id);
    if (!identity) return;
    const table = kind === 'active' ? 'activeStories' : 'passiveStories';
    const files = this.workingEntryTables(opened.copy, table, opened.path);
    const preferred = files.find(file => file.path === opened.path)?.path ?? (files.length === 1 ? files[0].path : undefined);
    const ctx = { ...this.port.context(), authoringProjectIndex: this.port.index() };
    const e = ctx.escapeHtml;
    this.port.reviewChange(trigger, '新增 Entry', `<label>入口名称<input data-working-entry-new-name value="${e(identity.name)}"></label>
      ${opened.copy.entityFileMod ? '' : `<label>目标工作文件<select data-working-entry-file><option value="">请选择</option>${files.map(file =>
        `<option value="${e(file.path)}"${file.path === preferred ? ' selected' : ''}>${e(file.path)}</option>`).join('')}</select></label>`}
      ${kind === 'affection' ? `<label>归属角色<select data-entry-activation-owner><option value="">请选择</option>${storyReferenceOptions(ctx, 'variant').map(option =>
        `<option value="${e(option.value)}"${option.disabled ? ' disabled' : ''}>${e(option.label)}</option>`).join('')}</select></label>` : ''}`,
    opened, async (panel, current, canWrite) => {
      const name = panel.querySelector<HTMLInputElement>('[data-working-entry-new-name]')?.value.trim() ?? '';
      const id = `${identity.mod}:${kind === 'active' ? 'activestory' : 'passivestory'}:${name}`;
      if (!parseEntityId(id)) throw new Error('ID 名称只能使用小写字母、数字、下划线和连字符。');
      const path = panel.querySelector<HTMLSelectElement>('[data-working-entry-file]')?.value;
      if (!current.copy.entityFileMod && !files.some(file => file.path === path)) throw new Error('请选择目标工作文件。');
      if (workingDefinitionFiles(current.copy, ['activeStories', 'passiveStories']).some(file => file.rows.some(row => row.id === id))
        || this.port.index()?.candidates('storyEntries', id).length) throw new Error(`Entry ID 已存在：${id}`);
      const owner = panel.querySelector<HTMLSelectElement>('[data-entry-activation-owner]')?.value;
      if (kind === 'affection' && this.workingEntryReference('variant', owner)) throw new Error('请选择归属角色。');
      const row = { id, storyId: current.row.id, availableInits: [], triggerCondition: { type: 'OR', conditions: [] },
        activation: defaultEntryActivation(kind), ...(owner ? { owner } : {}) };
      validateStoryEntryActivation(row, kind === 'active' ? 'active' : 'passive');
      const next = this.commitWorkingEntryEdits(current, [{ kind: 'add', table, path: path ?? '', id, value: row }]);
      this.port.modal.close();
      await readWorkingProject(next);
      if (!canWrite() || !this.port.open() || this.port.documents.workingTargetSource()?.copy !== next || this.state.target?.id !== current.row.id) return;
      this.port.documents.syncSource(true);
      this.port.documents.browseTarget({ kind: 'entry', id });
      this.port.refresh();
    }, 'create-working-entry');
  }

  editWorkingPool(trigger: HTMLButtonElement): void {
    if(!this.port.documents.authorViewWritable)return;
    const entry = this.port.documents.readWorkingTarget();
    if (entry?.kind !== 'entry' || this.state.storageBlocked) return;
    const action = trigger.dataset.workingPoolAction;
    if (action === 'create') { this.reviewWorkingPoolCreation(trigger, entry); return; }
    const key = parsePropertyPath(trigger.closest<HTMLElement>('[data-working-pool]')?.dataset.workingPool);
    if (!key || key.length !== 3 || !key.every(item => typeof item === 'string')) return;
    const [recordId, path, id] = key as [string, string, string];
    if (!this.port.documents.packSource(recordId)) return;
    const address: WorkingPoolAddress = { recordId, path, id };
    const opened = locateWorkingPool(entry.copies, address);
    const entryAddress={recordId:entry.copy.recordId,id:entry.id,path:entry.path};
    const linkedView=()=>{const active=this.port.documents.readWorkingTarget(),context=this.state.entryPoolContext;
      return active?.kind==='entry'&&active.copy.recordId===entryAddress.recordId&&active.id===entryAddress.id&&active.path===entryAddress.path
        &&context?.entryId===entryAddress.id&&context.recordId===entryAddress.recordId&&context.path===entryAddress.path
        &&context.poolKeys.includes(workingPoolKey(address))&&poolTargetsEntry(this.port.projectIndex(),recordId,entryAddress);};
    if (!opened || !linkedView()) return;
    const ctx = { ...createUIContext(this.port.game), authoringProjectIndex: this.port.index() };
    const onClose = () => { this.editorDialog = undefined; };
    const commit = (next: Record<string, unknown>, retain = false): string | undefined => {
      if (!this.port.documents.authorViewWritable || !this.port.documents.packSource(recordId)) return '抽取池来源已卸载或已进入只读状态。';
      const current = locateWorkingPool(entry.copies, address);
      if (!this.port.open() || this.state.storageBlocked || this.state.target?.id !== entry.id || !trigger.isConnected
        || !current || current.copy !== opened.copy || current.row.pointer !== opened.row.pointer || !linkedView()) return '抽取池来源已变化，请重新打开。';
      const edits=planWorkingPoolFields(address,current.row.pointer,opened.fields,opened.inputs,next,action==='editor',retain);
      if (!edits.length) return;
      try {
        const snapshot = this.port.documents.changeWorkingDefinitions(entry.copies, recordId, current.copy.revision, edits);
        void entry.copies.flush(snapshot).catch(error => this.port.toast.show(`工作文件保存失败：${String(error)}`, 'error'));
        this.port.refresh();
      } catch (error) { return error instanceof Error ? error.message : String(error); }
    };
    if (action === 'condition') {
      this.editorDialog = openConditionDialog(this.port.modal, ctx, trigger, {
        original: opened.fields.condition, label: '抽取池条件', purpose: 'entry.pool', scope: recordId,
        currentContext:()=>({...this.port.context(),authoringProjectIndex:this.port.index()}),
        state: this.state, directory:this.port.directory(ctx), browseReference:this.port.browseReference, availableInits: [], globalFlags: storyFlagNames(currentStoryFlagCatalog(ctx, this.state), 'global'),
        beforeRemove: node => this.port.popovers.dismissBeforeRootMutation(node), onClose,
        commit: condition => commit({ condition }),
        commitIncomplete: condition => commit({ condition }, true),
      });
    } else if (action === 'clear-condition') {
      const error = commit({});
      if (error) this.port.toast.show(error, 'error');
    } else if (action === 'editor') {
      const options = workingPoolOptions(ctx, recordId);
      this.editorDialog = openWorkingPoolDialog(this.port.modal, ctx, trigger, {
        label: `抽取池 · ${id}`, value: opened.fields, choices: options.choices, onClose,
        validate: children => {
          const latest = workingPoolOptions({ ...ctx, authoringProjectIndex: this.port.projectIndex() }, recordId);
          const invalid = children.findIndex(child => !latest.choices.some(choice => choice.value === valueAt(child, ['id']) && !choice.disabled));
          if (invalid >= 0) return `children[${invalid}].id：目标已变化或有冲突。`;
          return poolCycle(id, children, latest.pools) ? 'children：抽取池不能形成循环。' : undefined;
        },
        commit,
      });
    }
  }

  reviewWorkingPoolCreation(trigger: HTMLButtonElement, entry: NonNullable<ReturnType<StoryDocumentSession['readWorkingTarget']>>): void {
    if (valueAt(entry.row.value, ['activation', 'kind']) !== 'random') return;
    const identity = parseEntityId(entry.id);
    if (!identity) return;
    const files = workingDefinitionFiles(entry.copy, ['passivePools']);
    const declared = files.filter(file => Array.isArray(file.document.passivePools));
    const targets = declared.length ? declared : files.filter(file => file.path === entry.path);
    const preferred = targets.find(file => file.path === entry.path)?.path ?? (targets.length === 1 ? targets[0].path : undefined);
    const e = this.port.context().escapeHtml;
    this.port.reviewChange(trigger, '新增关联抽取池', `<label>池 ID 名称<input data-working-pool-name value="${e(identity.name)}"></label>
      ${entry.copy.entityFileMod ? '' : `<label>工作文件<select data-working-pool-file><option value="">请选择</option>${targets.map(file =>
        `<option value="${e(file.path)}"${file.path === preferred ? ' selected' : ''}>${e(file.path)}</option>`).join('')}</select></label>`}`,
    entry, async (panel, current) => {
      const name = panel.querySelector<HTMLInputElement>('[data-working-pool-name]')?.value.trim() ?? '';
      const id = `${identity.mod}:passivepool:${name}`;
      const path = panel.querySelector<HTMLSelectElement>('[data-working-pool-file]')?.value;
      if (!parseEntityId(id)) throw new Error('池 ID 名称只能使用小写字母、数字、下划线和连字符。');
      if (!current.copy.entityFileMod && (!path || !targets.some(file => file.path === path))) throw new Error('请选择目标工作文件。');
      this.commitWorkingEntryEdits(current, [{ kind: 'add', table: 'passivePools', path: path ?? '', id,
        value: { id, name, children: [{ id: current.id, weight: 1 }] } }]);
      this.port.modal.close();
      this.port.refresh();
    }, 'create-working-pool');
  }

  workingEntryOutcomeValue(working: NonNullable<ReturnType<StoryDocumentSession['readWorkingTarget']>>, path: ValuePath): unknown {
    const field = String(path[0]);
    const raw = working.copy.fieldInputs?.find(input => input.path === working.path && input.id === working.row.id
      && input.table === working.row.table && input.field === field);
    const value = workingEntryInput(working.row.value, raw ? [raw] : undefined, field);
    return path.length === 1 ? value : valueAt(value, path.slice(1));
  }

  writeWorkingEntryOutcome(working: NonNullable<ReturnType<StoryDocumentSession['readWorkingTarget']>>, path: ValuePath,
    value: unknown, remove = false, incomplete = false): void {
    if (!isEntryOutcomeField(path)) throw new Error('无法定位 Entry 字段。');
    const [field] = path;
    const { row } = working;
    const candidate = { ...row.value };
    candidate[field] = structuredClone(this.workingEntryOutcomeValue(working, [field]) ?? (field === 'completionReward' ? {} : undefined));
    if (!setValueAt(candidate, path, value, remove)) throw new Error('Entry 字段已变化，请重新打开。');
    const patch = emptyStoryAuthoring();
    const table = row.table === 'activeStories' ? 'activeStories' : 'passiveStories';
    const staged = { ...patch, [table]: [candidate] } as unknown as typeof patch;
    const issue = entryOutcomeReferenceIssue(field, candidate[field], (kind, value) => this.workingEntryReference(kind, value));
    let unresolved = incomplete || Boolean(issue);
    try { validateStoryAuthoringShape(staged); }
    catch { unresolved = true; }
    this.commitWorkingEntryEdits(working, [{ kind: 'field', field, path: working.path, table, id: row.id, pointer: row.pointer,
      raw: JSON.stringify(candidate[field] ?? null), unset: candidate[field] === undefined, unresolved }]);
    this.port.refresh();
  }

  editWorkingEntryOutcomeControl(target: HTMLElement): boolean {
    if(!this.port.documents.authorViewWritable)return false;
    const working = this.port.documents.readWorkingTarget();
    const path = parsePropertyPath(target.dataset.valuePath);
    if (working?.kind !== 'entry' || this.state.storageBlocked || !path || !isEntryOutcomeField(path)
      || target.closest<HTMLElement>('[data-working-entry-id]')?.dataset.workingEntryId !== working.row.id) return false;
    const action = target.dataset.valueAction;
    const current = this.workingEntryOutcomeValue(working, path);
    const write = (path: ValuePath, value: unknown, remove = false, incomplete = false) => this.writeWorkingEntryOutcome(working, path, value, remove, incomplete);
    try {
      if (action === 'remove') write(path, undefined, true);
      else if (action === 'up' || action === 'down') {
        const parent = path.slice(0, -1);
        const from = path.at(-1);
        const rows = this.workingEntryOutcomeValue(working, parent);
        if (!Array.isArray(rows) || typeof from !== 'number') return false;
        const to = from + (action === 'up' ? -1 : 1);
        if (to < 0 || to >= rows.length || from >= rows.length) return false;
        const next = [...rows];
        [next[from], next[to]] = [next[to], next[from]];
        write(parent, next);
      } else if (action === 'add') {
        if (Array.isArray(current) || current === undefined && path[0] === 'conditionalRewards') {
          const seed = path.length === 1 ? entryOutcomeRow(path[0])
            : path.at(-1) === 'prerequisites' ? { storyId: '', talkletIndex: -1 } : {};
          write(path, [...(current as unknown[] | undefined ?? []), seed]);
        } else {
          const section = target.closest('.story-editor-value');
          const key = section?.querySelector<HTMLInputElement>('[data-value-key]')?.value.trim();
          if (!key || !current || typeof current !== 'object' || Object.prototype.hasOwnProperty.call(current, key)) return false;
          write([...path, key], '');
        }
      } else if (target instanceof HTMLInputElement || target instanceof HTMLSelectElement) {
        if (target.disabled || target instanceof HTMLSelectElement && target.selectedOptions[0]?.disabled) return false;
        const kind = target.dataset.valueInput;
        if (kind) {
          const parsed = readStructuredInput(kind, target.value);
          write(path, parsed.ok ? parsed.value : target.value, false, !parsed.ok);
        } else if (target.hasAttribute('data-value-type') && target.value) write(path, presetValue(target.value));
        else return false;
      } else return false;
    } catch (error) { this.port.toast.show(error instanceof Error ? error.message : String(error), 'error'); }
    return true;
  }

  editWorkingEntryOutcomeDialog(trigger: HTMLButtonElement): void {
    if(!this.port.documents.authorViewWritable)return;
    const opened = this.port.documents.readWorkingTarget();
    if (opened?.kind !== 'entry' || this.state.storageBlocked) return;
    const list = trigger.dataset.workingList;
    const condition = trigger.dataset.workingEntryCondition;
    const path = parsePropertyPath(condition ?? (list?.startsWith('entry:') ? list.slice('entry:'.length) : JSON.stringify(list?.split('.'))));
    if (!path || !isEntryOutcomeField(path)) return;
    const field = entryConditionField(path);
    const original = this.workingEntryOutcomeValue(opened, path);
    const fingerprint = JSON.stringify(this.workingEntryOutcomeValue(opened, [path[0]]));
    const ctx = { ...this.port.context(), authoringProjectIndex: this.port.projectIndex() };
    const onClose = () => { this.editorDialog = undefined; };
    const commit = (value: unknown, incomplete = false): string | undefined => {
      const current = this.port.documents.readWorkingTarget();
      if (!this.port.documents.authorViewWritable || !this.port.open() || !trigger.isConnected || this.state.storageBlocked || !current || current.copy.recordId !== opened.copy.recordId || current.copy.revision !== opened.copy.revision
        || current.path !== opened.path || current.row.id !== opened.row.id || current.row.table !== opened.row.table
        || current.row.pointer !== opened.row.pointer || JSON.stringify(this.workingEntryOutcomeValue(current, [path[0]])) !== fingerprint) {
        return 'Entry 字段已变化，请关闭后重新打开。';
      }
      try { this.writeWorkingEntryOutcome(current, path, value, false, incomplete); }
      catch (error) { return error instanceof Error ? error.message : String(error); }
    };
    if (condition && field) {
      this.editorDialog = openConditionDialog(this.port.modal, ctx, trigger, {
        original, label: field.label, purpose: entryConditionPurpose(path)!, scope: opened.copy.recordId,
        currentContext:()=>({...this.port.context(),authoringProjectIndex:this.port.index()}),
        state: this.state, directory:this.port.directory(ctx), browseReference:this.port.browseReference, availableInits: Array.isArray(opened.row.value.availableInits) ? opened.row.value.availableInits : [],
        globalFlags: storyFlagNames(currentStoryFlagCatalog(ctx, this.state), 'global'),
        beforeRemove: node => this.port.popovers.dismissBeforeRootMutation(node), onClose,
        commit, commitIncomplete: value => commit(value, true),
      });
    } else if (path.at(-1) === 'effects' || path[0] === 'completionReward' && ['first', 'repeat'].includes(String(path[1]))) {
      this.editorDialog = openWorkingListDialog(this.port.modal, ctx, trigger, { kind: 'effect', path: path.join('.'),
        label: path[1] === 'first' ? '首次奖励' : path[1] === 'repeat' ? '重复奖励' : '编辑效果',
        original, onClose, commit, allowIncomplete: true, neo: editorLayout.state.neo, scope:opened.copy.recordId,currentIndex:()=>this.port.projectIndex() });
    }
  }

  editWorkingEntryTrigger(trigger: HTMLButtonElement): void {
    if(!this.port.documents.authorViewWritable)return;
    const opened = this.port.documents.readWorkingTarget();
    if (opened?.kind !== 'entry' || opened.hasPending('triggerCondition') || this.state.storageBlocked) return;
    const original = opened.row.value.triggerCondition;
    const ctx = { ...this.port.context(), authoringProjectIndex: this.port.index() };
    this.editorDialog = openConditionDialog(this.port.modal, ctx, trigger, {
      original, label: '触发条件', purpose: 'entry.trigger', scope: opened.copy.recordId,
      currentContext:()=>({...this.port.context(),authoringProjectIndex:this.port.index()}),
      state: this.state, directory:this.port.directory(ctx), browseReference:this.port.browseReference,
      availableInits: Array.isArray(opened.row.value.availableInits) ? opened.row.value.availableInits : [],
      globalFlags: storyFlagNames(currentStoryFlagCatalog(ctx, this.state), 'global'),
      beforeRemove: element => this.port.popovers.dismissBeforeRootMutation(element),
      onClose: () => { this.editorDialog = undefined; },
      commit: condition => {
        const current = this.port.documents.readWorkingTarget();
        if (!this.port.documents.authorViewWritable || this.state.storageBlocked || !this.port.open() || !trigger.isConnected || !current || current.copy.recordId !== opened.copy.recordId || current.copy.revision !== opened.copy.revision
          || current.path !== opened.path || current.row.id !== opened.row.id || current.row.table !== opened.row.table || current.row.pointer !== opened.row.pointer
          || current.hasPending('triggerCondition') || JSON.stringify(current.row.value.triggerCondition) !== JSON.stringify(original)) {
          return '触发条件已变化，请关闭后重新打开。';
        }
        const { copies, copy, path, row } = current;
        try {
          const next = this.port.documents.changeWorkingDefinitions(copies, copy.recordId, copy.revision, [{ kind: 'field', field: 'triggerCondition',
            path, table: row.table, id: row.id, pointer: row.pointer, raw: JSON.stringify(condition) }]);
          void copies.flush(next).catch(error => this.port.toast.show(`工作文件保存失败：${String(error)}`, 'error'));
        } catch (error) { return error instanceof Error ? error.message : String(error); }
      },
    });
  }

  editEntryCondition(trigger: HTMLButtonElement): void {
    if(!this.port.documents.authorViewWritable)return;
    const target = this.state.target;
    const draft = currentAuthoringDraft(this.state);
    if (target?.kind !== 'entry' || !draft?.authoring || this.port.writeBlocked()) return;
    const table = draft.authoring.activeStories.some(row => row.id === target.id) ? 'activeStories' : 'passiveStories';
    const index = draft.authoring[table].findIndex(row => row.id === target.id);
    const entry = draft.authoring[table][index];
    const path = parsePropertyPath(trigger.dataset.valuePath);
    if (!entry || path?.[0] !== table || path[1] !== index) return;
    const relative = path.slice(2);
    const field = entryConditionField(relative);
    if (!field || relative[0] === 'block' && table !== 'passiveStories') return;
    const scope = '$authoring';
    const parentPath = relative.slice(0, -1);
    const rule = valueAt(entry, parentPath);
    if (!rule || typeof rule !== 'object' || Array.isArray(rule)) return;
    const key = structuredKey(draft, scope, path);
    const original = valueAt(entry, relative);
    const originalSignature = JSON.stringify(original);
    const ctx = this.port.context();
    this.editorDialog = openConditionDialog(this.port.modal, ctx, trigger, {
      original,
      label: field.label,
      purpose: entryConditionPurpose(relative)!,
      plainRoot:false,
      currentContext:()=>this.port.context(),
      state: this.state, directory:this.port.directory(ctx), browseReference:this.port.browseReference,
      availableInits: entry.availableInits ?? [],
      globalFlags: storyFlagNames(currentStoryFlagCatalog(ctx, this.state), 'global'),
      pendingValue: suffix => draft.structuredInputs?.[structuredKey(draft, scope, [...path, ...suffix])]?.text,
      beforeRemove: element => this.port.popovers.dismissBeforeRootMutation(element),
      onClose: () => { this.editorDialog = undefined; },
      commit: condition => {
        if (!this.port.documents.authorViewWritable || !trigger.isConnected || !this.port.open() || this.port.writeBlocked() || this.state.target?.kind !== 'entry'
          || this.state.target.id !== target.id || currentAuthoringDraft(this.state) !== draft) {
          return '条件所属 Entry 已变化，请关闭后重新打开。';
        }
        const currentIndex = draft.authoring?.[table].findIndex(row => row === entry) ?? -1;
        const currentRelative = [...relative];
        if (relative.length === 3) {
          const rows = valueAt(entry, [relative[0]]);
          currentRelative[1] = Array.isArray(rows) ? rows.indexOf(rule) : -1;
        }
        const currentPath = [table, currentIndex, ...currentRelative];
        if (currentIndex < 0 || currentRelative[1] === -1 || structuredKey(draft, scope, currentPath) !== key
          || JSON.stringify(valueAt(entry, currentRelative)) !== originalSignature) {
          return '条件已变化，请关闭后重新打开。';
        }
        try {
          const candidate = structuredClone(entry);
          if (!setValueAt(candidate, currentRelative, condition)) return '无法写入条件。';
          validateStoryAuthoringShape({ ...emptyStoryAuthoring(), [table]: [candidate] }, true);
        } catch (error) {
          return error instanceof Error ? error.message : String(error);
        }
        if (!writeStructuredValue(draft, scope, currentPath, condition)) return '无法写入条件。';
        for (const values of [draft.structuredInputs, draft.structuredRows]) {
          if (!values) continue;
          for (const item of Object.keys(values)) if (item === key || item.startsWith(key.slice(0, -1) + ',')) delete values[item];
        }
        this.state.error = null;
        this.state.notice = null;
        this.port.refresh();
      },
    });
  }
}
