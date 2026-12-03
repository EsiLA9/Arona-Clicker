import { restoreStoryDraftDesign } from './property-model';
import { validateStoryAuthoringShape } from '../../data-services/authoring/story-authoring';
import { LocalStorageAdapter, type StorageAdapter } from '../../data-services/persistence/storage-adapter';
import { cloneStory, currentAuthoringDraft, type StoryDraft, type StoryEditorState } from './model';
import { stripLegacyStoryReplies } from '../../data-services/authoring/story-definition-projection';
import type { LocalFlagInputs } from './flag-fields';
import { isStoryFlagValue } from '../../data-services/validation/story-run-flags';
import type { StoryEditorDraftState } from './model';

import { STORY_EDITOR_STORAGE_KEY } from '../utilities/legacy-authoring';
export { STORY_EDITOR_STORAGE_KEY } from '../utilities/legacy-authoring';
const record = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null && !Array.isArray(value);
const localId = (value: unknown): value is string => typeof value === 'string' && /^[A-Za-z][A-Za-z0-9_-]{0,63}$/.test(value);
const optionalString = (value: unknown): boolean => value === undefined || typeof value === 'string';
function validPresentation(value: unknown): boolean {
  return value === undefined || record(value)
    && (value.side === undefined || value.side === 'left' || value.side === 'right')
    && (value.align === undefined || ['left', 'center', 'right'].includes(String(value.align)))
    && optionalString(value.avatar)
    && (value.avatarMode === undefined || ['auto', 'hide', 'show'].includes(String(value.avatarMode)));
}
function validDocument(value: unknown): boolean {
  if (!record(value) || typeof value.id !== 'string' || !value.id || typeof value.name !== 'string'
    || !optionalString(value.initId)
    || value.startContext !== undefined && (!record(value.startContext)
      || value.startContext.type === 'area' && typeof value.startContext.areaId !== 'string'
      || value.startContext.type === 'chara' && typeof value.startContext.characterId !== 'string'
      || !['area', 'chara'].includes(String(value.startContext.type)))
    || !record(value.stages) || !Array.isArray(value.nodes)) return false;
  if (!Object.entries(value.stages).every(([key, stage]) => localId(key) && record(stage) && (stage.advance === 'auto' || stage.advance === 'input'))) return false;
  const ids = new Set<string>();
  return value.nodes.every(node => {
    if (!record(node) || !localId(node.id) || ids.has(node.id) || !optionalString(node.requiresFlag)) return false;
    ids.add(node.id);
    if (node.type === 'moveToArea') return optionalString(node.areaId);
    if (node.type === 'moveToCharaspace') return optionalString(node.characterId);
    if (node.type === 'operation') return node.action === undefined || record(node.action);
    if (node.type === 'transfer') return node.transfer === undefined || record(node.transfer);
    if (!localId(node.stageId)) return false;
    // Incomplete payloads are legal drafts; only the shape of what is already entered is constrained here.
    if (node.type === 'talklet') return record(node.content) && ['talk', 'narration'].includes(String(node.content.kind)) && optionalString(node.content.text)
      && optionalString(node.content.characterId) && optionalString(node.content.displayName) && optionalString(node.content.speaker) && optionalString(node.content.image) && validPresentation(node.presentation)
      && (node.pacing === undefined || record(node.pacing));
    if (node.type !== 'click' || !record(node.interaction)) return false;
    const interaction = node.interaction;
    if (interaction.kind === 'kizunaCard') return optionalString(interaction.buttonText); // Legacy runtime data remains round-trippable.
    if (interaction.kind === 'areaContinue') return optionalString(interaction.areaId) && optionalString(interaction.buttonText);
    return interaction.kind === 'button' ? optionalString(interaction.text)
      : interaction.kind === 'choice' ? (interaction.options === undefined || Array.isArray(interaction.options) && interaction.options.every(option => record(option) && optionalString(option.text)))
        : interaction.kind === 'entryCard' && (interaction.card === undefined || record(interaction.card) && optionalString(interaction.card.title) && optionalString(interaction.card.buttonText));
  });
}
function validFlagInputs(value: unknown, document: StoryDraft['document']): value is LocalFlagInputs | undefined {
  return value === undefined || record(value) && Object.entries(value).every(([id, input]) => document.nodes.some(node => node.id === id)
    && record(input) && ['string', 'number', 'boolean', 'null', 'structured'].includes(String(input.type)) && typeof input.text === 'string'
    && (input.type !== 'structured' || isStoryFlagValue(input.value)));
}
function validEditorState(value: unknown, document: StoryDraft['document']): value is StoryEditorDraftState | undefined {
  if (value === undefined) return true;
  if (!record(value) || value.version !== 1 || !record(value.branches) || !record(value.optionals) || !record(value.rows) || !record(value.rawInputs)
    || !record(value.optionalPaths) || !record(value.optionalBranches)) return false;
  const nodeIds = new Set(document.nodes.map(node => node.id));
  const validPath = (path: unknown): path is readonly (string | number)[] => Array.isArray(path) && path.every(part => typeof part === 'string' || Number.isInteger(part) && Number(part) >= 0);
  const validBucket = (bucket: Record<string, unknown>): boolean => Object.entries(bucket).every(([key, item]) => {
    const nodeId = key.slice(0, key.indexOf('|'));
    return key.includes('|') && nodeIds.has(nodeId) && (typeof item === 'string' || typeof item === 'boolean' || Array.isArray(item) || record(item));
  });
  if (!validBucket(value.branches) || !validBucket(value.optionals) || !validBucket(value.rows) || !validBucket(value.rawInputs)
    || !validBucket(value.optionalPaths) || !validBucket(value.optionalBranches)) return false;
  if (!Object.values(value.rows).every(rows => Array.isArray(rows) && rows.every(id => typeof id === 'string' && id.length > 0 && id.length <= 256) && new Set(rows).size === rows.length)) return false;
  if (!Object.entries(value.optionals).every(([, enabled]) => typeof enabled === 'boolean' || typeof enabled === 'string')) return false;
  if (!Object.values(value.rawInputs).every(raw => typeof raw === 'string') || !Object.values(value.optionalPaths).every(validPath)) return false;
  if (value.literalKinds !== undefined && (!record(value.literalKinds) || !validBucket(value.literalKinds)
    || !Object.values(value.literalKinds).every(kind => kind === 'string' || kind === 'number' || kind === 'boolean'))) return false;
  if (!Object.values(value.optionalBranches).every(guards => Array.isArray(guards) && guards.every(guard => record(guard) && Array.isArray(guard.path)
    && guard.path.every(part => typeof part === 'string')
    && ['kind', 'command', 'op', 'entryType', 'mode', 'valueKind', 'type', 'entityKind'].includes(String(guard.discriminator)) && typeof guard.value === 'string'))) return false;
  for (const name of ['sourceStageIds', 'sourceUnreferencedStageIds', 'inactiveStageIds'] as const) {
    if (value[name] !== undefined && (!Array.isArray(value[name]) || !value[name].every(localId))) return false;
  }
  return true;
}
const validFlagImports = (value: unknown): boolean => value === undefined || record(value) && Object.values(value).every(choice => typeof choice === 'boolean');
export class StoryDraftPersistence {
  private savedRows = new Map<string, Record<string, unknown>>();
  private recoveryRows = new Map<string, Record<string, unknown>>();
  constructor(private readonly storage: StorageAdapter = new LocalStorageAdapter()) {}

  load(state: StoryEditorState): void {
    try {
      const raw = this.storage.get(STORY_EDITOR_STORAGE_KEY);
      if (raw === null) return;
      const value: unknown = JSON.parse(raw);
      if (!record(value) || value.version !== 1 || !Array.isArray(value.drafts)) throw new Error('草稿版本或结构不受支持');
      if (value.recoveryDrafts !== undefined && !Array.isArray(value.recoveryDrafts)) throw new Error('恢复草稿结构不受支持');
      const recovery = new Map<string, Record<string, unknown>>();
      for (const row of value.recoveryDrafts ?? []) {
        if (!record(row) || typeof row.draftId !== 'string' || recovery.has(row.draftId)) throw new Error('恢复草稿身份无效');
        recovery.set(row.draftId, row);
      }
      const saved = new Map<string, Record<string, unknown>>();
      for (const row of value.drafts) {
        if (!record(row) || typeof row.draftId !== 'string' || saved.has(row.draftId)) throw new Error('草稿身份重复');
        saved.set(row.draftId, row);
      }
      const ids = new Set<string>();
      const documentIds = new Set<string>();
      const sources = new Set<string>();
      const drafts: StoryDraft[] = [];
      for (const draft of new Map([...saved, ...recovery]).values()) {
        const recovering = recovery.has(String(draft.draftId));
        if (!record(draft) || typeof draft.draftId !== 'string' || !draft.draftId || ids.has(draft.draftId)
          || !(draft.sourceId === null || typeof draft.sourceId === 'string') || !validDocument(draft.document)
          || !(recovering && draft.savedAt === null || typeof draft.savedAt === 'number' && Number.isFinite(draft.savedAt))) throw new Error('草稿数据不完整');
        const packSource = draft.packSource;
        if (packSource !== undefined && (!record(packSource) || typeof packSource.packRecordId !== 'string' || typeof packSource.modName !== 'string'
          || typeof packSource.label !== 'string' || !optionalString(packSource.digest) || !Array.isArray(packSource.dependencies)
          || !packSource.dependencies.every(id => typeof id === 'string'))) throw new Error('草稿所选数据包来源无效');
        if (!optionalString(draft.targetPackId) || !optionalString(draft.renamedFromId) || !optionalString(draft.entryOnly)) throw new Error('草稿所属 Mod 无效');
        const scope = String(record(packSource) ? packSource.packRecordId : draft.targetPackId ?? '');
        const sourceKey = JSON.stringify([scope, draft.entryOnly ?? '', draft.sourceId]);
        if (typeof draft.sourceId === 'string' && (sources.has(sourceKey) || (draft.document as Record<string, unknown>).id !== draft.sourceId
          && !(draft.renamedFromId === draft.sourceId && draft.targetPackId && draft.sourceId.split(':')[0] === String((draft.document as Record<string, unknown>).id).split(':')[0]))) throw new Error('来源身份冲突');
        const documentId = JSON.stringify([scope, draft.entryOnly ?? '', (draft.document as Record<string, unknown>).id]);
        if (documentIds.has(documentId)) throw new Error('Story 身份重复');
        documentIds.add(documentId);
        ids.add(draft.draftId);
        if (draft.sourceId) sources.add(sourceKey);
        // The envelope has been checked here; incomplete payloads remain draft nodes, never StoryDef.
        const document = cloneStory(draft.document) as StoryDraft['document'];
        if (stripLegacyStoryReplies(document)) throw new Error('Story 节点含有已退役的 reply 字段');
        if (!validFlagInputs(draft.localFlagInputs, document) || !validEditorState(draft.editorState, document)) throw new Error('编辑器分支输入草稿无效');
        if (!validFlagImports(draft.flagImports)) throw new Error('Entry flag 获取选择无效');
        if (draft.entryBaseline !== undefined && (!record(draft.entryBaseline)
          || !Object.values(draft.entryBaseline).every(digest => typeof digest === 'string' && /^[a-f0-9]{8}$/.test(digest)))) {
          throw new Error('Entry 草稿基准无效');
        }
        if (draft.authoring !== undefined) validateStoryAuthoringShape(draft.authoring as never, true);
        if (draft.structuredRows !== undefined && (!record(draft.structuredRows) || !Object.values(draft.structuredRows).every(rows => Array.isArray(rows) && rows.every(id=>typeof id==='string') && new Set(rows).size===rows.length))) throw new Error('结构化行身份无效');
        if (draft.structuredInputs !== undefined && (!record(draft.structuredInputs) || !Object.values(draft.structuredInputs).every(input => record(input) && typeof input.text === 'string' && (input.error === undefined || typeof input.error === 'string')))) throw new Error('结构化输入草稿无效');
        drafts.push({ draftId: draft.draftId, sourceId: draft.sourceId, document, savedAt: draft.savedAt as number | null,
          dirty: recovering, persisted: saved.has(draft.draftId),
          ...(packSource === undefined ? {} : { packSource: cloneStory(packSource) as unknown as StoryDraft['packSource'] }),
          ...(draft.entryOnly === undefined ? {} : { entryOnly: draft.entryOnly as string }),
          ...(draft.targetPackId === undefined ? {} : {targetPackId:draft.targetPackId as string}),
          ...(draft.renamedFromId === undefined ? {} : {renamedFromId:draft.renamedFromId as string}),
          ...(draft.localFlagInputs === undefined ? {} : { localFlagInputs: cloneStory(draft.localFlagInputs) }),
          ...(draft.editorState === undefined ? {} : { editorState: cloneStory(draft.editorState) }),
          ...(draft.flagImports === undefined ? {} : { flagImports: cloneStory(draft.flagImports) as Record<string, boolean> }),
          ...(draft.authoring === undefined ? {} : { authoring: cloneStory(draft.authoring) as never }),
          ...(draft.entryBaseline === undefined ? {} : { entryBaseline: cloneStory(draft.entryBaseline) as Record<string, string> }),
          ...(draft.structuredInputs === undefined ? {} : { structuredInputs: cloneStory(draft.structuredInputs) as never }),
          ...(draft.structuredRows === undefined ? {} : { structuredRows: cloneStory(draft.structuredRows) as Record<string,string[]> }) });
      }
      for (const draft of drafts) restoreStoryDraftDesign(draft);
      state.drafts = drafts;
      this.savedRows = saved;
      this.recoveryRows = recovery;
      if (typeof value.sourceSelection === 'string' && /^(pack|draft):.+/.test(value.sourceSelection)) state.sourceSelection = value.sourceSelection;
      const current = drafts.find(draft => draft.draftId === value.currentId);
      state.target = current ? current.entryOnly ? { kind: 'entry', id: current.entryOnly } : { kind: 'story', id: current.document.id } : null;
    } catch (error) {
      state.storageBlocked = true;
      state.error = `无法读取本地 Story 草稿，原数据已保留，请用当前格式重新导入或重建草稿：${error instanceof Error ? error.message : String(error)}`;
    }
  }

  save(state: StoryEditorState, force = false, canSave: (draft: StoryDraft) => boolean | 'read-only' = () => true): boolean {
    const allDrafts = [...state.drafts, ...(state.parkedDrafts ?? [])];
    for (const draft of allDrafts) if (stripLegacyStoryReplies(draft.document)) draft.dirty = true;
    if (!force && !allDrafts.some(draft => draft.dirty)) return true;
    if (state.storageBlocked) return false;
    const savedAt = Date.now();
    const drafts = allDrafts.filter(draft => draft.persisted || draft.dirty);
    try {
      const saved = new Map<string, Record<string, unknown>>();
      const recoveryDrafts = new Map<string, Record<string, unknown>>();
      const committed: StoryDraft[] = [];
      for (const draft of drafts) {
        const allowed = canSave(draft);
        const previous = this.savedRows.get(draft.draftId);
        if (allowed === 'read-only') {
          if (previous) saved.set(draft.draftId, previous);
          const recovery = this.recoveryRows.get(draft.draftId);
          if (recovery) recoveryDrafts.set(draft.draftId, recovery);
          continue;
        }
        if (!validDocument(draft.document) || !validFlagInputs(draft.localFlagInputs, draft.document) || !validEditorState(draft.editorState, draft.document) || !validFlagImports(draft.flagImports)) {
          throw new Error('草稿基本结构或节点身份无效');
        }
        const row = { draftId: draft.draftId, sourceId: draft.sourceId, document: draft.document, savedAt: allowed && draft.dirty ? savedAt : draft.savedAt,
          ...(draft.targetPackId === undefined ? {} : {targetPackId:draft.targetPackId}),
          ...(draft.packSource === undefined ? {} : {packSource:draft.packSource}),
          ...(draft.entryOnly === undefined ? {} : {entryOnly:draft.entryOnly}),
          ...(draft.renamedFromId === undefined ? {} : {renamedFromId:draft.renamedFromId}),
          ...(draft.localFlagInputs === undefined ? {} : { localFlagInputs: draft.localFlagInputs }),
          ...(draft.editorState === undefined ? {} : { editorState: draft.editorState }),
          ...(draft.flagImports === undefined ? {} : { flagImports: draft.flagImports }),
          ...(draft.authoring === undefined ? {} : { authoring: draft.authoring }),
          ...(draft.entryBaseline === undefined ? {} : { entryBaseline: draft.entryBaseline }),
          ...(draft.structuredInputs === undefined ? {} : { structuredInputs: draft.structuredInputs }),
          ...(draft.structuredRows === undefined ? {} : { structuredRows: draft.structuredRows }) };
        if (allowed) { saved.set(draft.draftId, cloneStory(row)); committed.push(draft); }
        else {
          if (previous) saved.set(draft.draftId, previous);
          if (draft.dirty) recoveryDrafts.set(draft.draftId, cloneStory(row));
        }
      }
      this.storage.set(STORY_EDITOR_STORAGE_KEY, JSON.stringify({ version: 1, currentId: state.suspendedDraftId ?? currentAuthoringDraft(state)?.draftId ?? null,
        ...(state.sourceSelection ? { sourceSelection: state.sourceSelection } : {}),
        drafts: [...saved.values()], ...(recoveryDrafts.size ? { recoveryDrafts: [...recoveryDrafts.values()] } : {}) }));
      this.savedRows = saved;
      this.recoveryRows = recoveryDrafts;
      for (const draft of committed) {
        if (draft.dirty) draft.savedAt = savedAt;
        draft.dirty = false;
        draft.persisted = true;
      }
      state.error = null;
      return true;
    } catch (error) {
      state.error = `草稿保存失败，内容仍保留在当前编辑中：${error instanceof Error ? error.message : String(error)}`;
      return false;
    }
  }
}
