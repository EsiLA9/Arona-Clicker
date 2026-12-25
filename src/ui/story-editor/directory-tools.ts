

import type { StoryDocumentSession } from './document-session';
import type { AuthorFileActions } from '../workspace/author-file-actions';

import { createDirectoryReferenceProjection } from './directory-reference-projection';

import { bindDirectoryMount } from './directory-mount';

import { contentIdForDeclaration } from '../../data-services/authoring/content-id';

import { openPackWorkingFiles } from '../workspace/pack-working-files';
import type { AuthorFileVersionTarget, AuthorFileView } from '../workspace/author-file-versions';

import { runtimePackAvailable } from '../workspace/runtime-pack-source';
import { type StoryEntryDef } from '../../data-services/contracts/story-entry';
import { emptyStoryAuthoring, validateStoryAuthoringShape } from '../../data-services/authoring/story-authoring';

import { storyDirectoryReferences } from '../../data-services/authoring/story-directory-references';
import type { StoryDirectoryDocument } from '../../arona-clicker/contracts/story/story-directory-view';
import { storyEditingMod, storyEditingMods } from './identity';

import { isActiveEditingPack, openActiveEditingPackPicker } from '../components/shared/active-editing-pack-picker';
import { openStoryCatalogDialog, type CatalogDialogMemory } from './catalog-dialog';
import { createStoryDirectoryManagement } from './directory-management';
import { createStoryDirectoryManagementState, restoreDirectoryPreview, type StoryDirectoryArchiveTarget, type StoryDirectoryManagementState, type StoryDirectoryResourceRef } from './directory-management-state';
import { createStoryDirectoryBrowseSeed, directoryBrowseStateIsDirty, storyDirectoryBrowseProviderKey, storyDirectoryResourceKey, type StoryDirectoryBrowseState } from './directory-instance';

import { hydrateStoryAuthoring, structuredKey } from './authoring-model';

import { currentAuthoringDraft, storyEntries, type StoryDraft, type StoryEditorTarget } from './model';

import { storyHierarchyNodeId } from '../../arona-clicker/content/story/story-directory';

import { workingDefinitionButton } from '../workspace/pack-working-definitions';
import { changeWorkingDefinitions, retainedDefinitionFields, workingDefinitionFiles, workingEntityFiles, type WorkingDefinitionChange } from '../../data-services/datapack/working-definitions';
import type { RuntimeWorkingCopyPort } from '../../arona-clicker/runtime/runtime-ui-host';
import type { StoryDirectoryDef, StoryEntryDirectoryPlacement } from '../../data-services/contracts/story-directory';
import { type ValuePath } from './structured-value';

import type { StoryEditorHost } from './host';
import type { UIContext } from '../runtime/context';
import { createUIContext, createNextUIContext } from '../runtime/context';
import { currentDraft, selectStory } from './model';

import { cachedWorkingProject, readWorkingProject, type PackWorkingCopy } from '../../data-services/datapack/working-copy';

import { parseStoryExplorerSource, storyDatapackFromProject, storyPackSource, storySourceGame, type StoryExplorerProjection } from './pack-source';
import { createStoryDirectoryBusinessProjection } from './view';

import type { EditorWorkbenchBusinessProjection } from '../workspace/editor-workbench';
import { type EditorResourceOpenRequest } from '../workspace/editor-resource-request';
import { editorDirectoryContentOwner, sidebarInitIds } from './sidebar-tree';

interface StoryDirectoryPorts{
  documents:StoryDocumentSession;authorFiles:AuthorFileActions;game:StoryEditorHost['game'];workbench:Pick<StoryEditorHost['workbench'],'session'|'authorFileView'>;
  browseInstances:StoryEditorHost['browseInstances'];modal:StoryEditorHost['modal'];toast:StoryEditorHost['toast'];popovers:StoryEditorHost['popovers'];root:HTMLElement;runtime():StoryEditorHost['workbenchContentRuntime'];
  sourceKey():string;sourceProjection(source:ReturnType<typeof parseStoryExplorerSource> & {}):StoryExplorerProjection;context():UIContext;themedContext():UIContext;nextTheme():boolean;
  dispatch(request:EditorResourceOpenRequest):boolean;openDirectory(resource:StoryDirectoryResourceRef):boolean;openDocument(target:StoryEditorTarget,source:string):boolean;
  render():void;refreshHistorical():void;refreshStory():void;storyOpen():boolean;writeBlocked():boolean;dialog:HTMLElement|undefined;closeDialog():void;
}
/** Owns directory browser state and the real directory/catalog operations.
 * It uses the existing tree management and shared author file writes. The
 * document session supplies the source projection, not a second tree. */
export class StoryDirectoryTools{
  constructor(private readonly port:StoryDirectoryPorts){}
  get state(){return this.port.documents.state;}
  private get editorDialog(){return this.port.dialog;}
  private set editorDialog(value:HTMLElement|undefined){this.port.dialog=value;}
  takeReveal():boolean{const reveal=this.pendingDirectoryReveal;this.pendingDirectoryReveal=false;return reveal;}
  private readonly catalogMemory: CatalogDialogMemory = { expanded: new Set(), treeScroll: 0 };

  private pendingDirectoryReveal = false;

  directoryRootResource(initId = this.port.game.state.activeInit): StoryDirectoryResourceRef {
    return { sourceKey: this.port.sourceKey(), initId, logicalDirectoryKey: '' };
  }

  directoryArchiveRequest(): { resource: StoryDirectoryResourceRef; target: StoryDirectoryArchiveTarget } | undefined {
    const target = this.state.target;
    const draft = currentAuthoringDraft(this.state);
    const selection = this.state.sourceSelection ?? '';
    if (!target) return undefined;
    const packId = selection.startsWith('pack:') ? selection.slice(5) : !selection ? draft?.targetPackId : undefined;
    const copy = packId && this.port.documents.packSource(packId) ? this.port.runtime()?.workingCopies.get(packId) : undefined;
    const pack = copy ? this.port.documents.packQuery.getPackRecord?.(copy.recordId) : undefined;
    if (copy && pack?.editingMode === 'editing' && !this.state.suspendedDraftId) {
      try {
        const files = workingDefinitionFiles(copy, target.kind === 'story' ? ['stories'] : ['activeStories', 'passiveStories']);
        const matches = files.flatMap(file => file.rows.filter(row => row.id === target.id));
        if (matches.length !== 1) return undefined;
        const definition = matches[0].value;
        const inits = Array.isArray(definition.availableInits) ? definition.availableInits : [];
        const initId = (target.kind === 'story' ? definition.initId : inits[0]) || this.port.game.state.activeInit;
        if (typeof initId !== 'string') return undefined;
        const placements = Array.isArray(definition.directoryPlacements) ? definition.directoryPlacements as StoryEntryDirectoryPlacement[] : [];
        const directoryId = target.kind === 'story' ? definition.directoryId : placements.find(item => item.initId === initId)?.directoryId;
        const sourceKey = `pack:${copy.recordId}`;
        const modName = pack.manifest.modName;
        return { resource: { sourceKey, initId, logicalDirectoryKey: typeof directoryId === 'string' ? directoryId : '', ownerModName: modName },
          target: { ...target, sourceKey, targetPackId: copy.recordId, modName, initId } };
      } catch { return undefined; }
    }
    if (!draft || this.state.storageBlocked || this.state.readOnlyReason || this.port.writeBlocked()) return undefined;
    const sourceProjection = this.port.sourceProjection(parseStoryExplorerSource(selection) ?? { kind: 'runtime' });
    const document = target.kind === 'story' ? draft.document
      : storyEntries({ drafts: sourceProjection.drafts }, sourceProjection.sourceRegistry?.storyEntries ?? this.port.documents.registry.storyEntries).get(target.id);
    if (!document) return undefined;
    const initId = target.kind === 'story'
      ? (document as StoryDraft['document']).initId ?? this.port.game.state.activeInit
      : ((document as StoryEntryDef).availableInits[0] ?? this.port.game.state.activeInit);
    const logicalDirectoryKey = target.kind === 'story'
      ? (document as StoryDraft['document']).directoryId ?? ''
      : (document as StoryEntryDef).directoryPlacements?.find(row => row.initId === initId)?.directoryId ?? '';
    const modName = this.port.documents.registry.storyDirectoryContentOwner(target.id, target.kind) ?? target.id.split(':')[0];
    const packSource = draft.packSource;
    return {
      resource: { sourceKey: this.port.sourceKey(), initId, logicalDirectoryKey, ownerModName: modName },
      target: { kind: target.kind, id: target.id, sourceKey: selection, draftId: draft.draftId,
        targetPackId: draft.targetPackId, modName, initId, expectedDigest: packSource?.digest },
    };
  }

  createDirectoryBrowseSeed(resource: StoryDirectoryResourceRef, archiveTarget?: StoryDirectoryArchiveTarget) {
    const normalized = parseStoryExplorerSource(resource.sourceKey) ?? { kind: 'runtime' as const };
    const sourceProjection = this.port.sourceProjection(normalized);
    if (!sourceProjection.available) return undefined;
    const packId = normalized.kind === 'pack' && this.port.documents.packSource(normalized.packId)?.packRecordId === normalized.packId
      ? normalized.packId : !resource.sourceKey && resource.ownerModName ? this.port.documents.packQuery.getRunningStoryPackId?.(resource.ownerModName) : undefined;
    const packSource = packId ? this.port.documents.packSource(packId) : undefined;
    const writeBinding = packSource && storyEditingMods(this.port.game).some(pack => (pack.packRecordId ?? pack.id) === packId)
      ? { packRecordId: packId!, modName: packSource.modName, expectedDigest: packSource.digest, purpose: 'directory' as const }
      : undefined;
    const management = createStoryDirectoryManagementState({ resource: { ...resource }, writeBinding, archiveTarget });
    const title = this.buildDirectoryManagement(management).title();
    restoreDirectoryPreview(management);
    return createStoryDirectoryBrowseSeed({ management }, title);
  }

  private readonly historicalDirectoryViews = new WeakMap<StoryDirectoryBrowseState, {
    generation: number; state: StoryDirectoryManagementState;
  }>();

  prepareDirectoryProjection(ctx: UIContext, instance: import('../workspace/browse-instance-manager').BrowseInstance<StoryDirectoryBrowseState>) {
    const state = instance.state.management;
    const management = this.buildDirectoryManagement(state);
    const target = this.directoryFileVersionTarget(instance, management) ?? null;
    return { target, project: (view?: AuthorFileView) => this.directoryBusinessProjection(ctx, instance, management, target, view) };
  }

  private directoryBusinessProjection(ctx: UIContext, instance: import('../workspace/browse-instance-manager').BrowseInstance<StoryDirectoryBrowseState>,
    management: ReturnType<StoryDirectoryTools['buildDirectoryManagement']>, fileVersions: AuthorFileVersionTarget | null,
    fileView?: AuthorFileView): EditorWorkbenchBusinessProjection {
    const state = instance.state.management;
    const bindingKey = [instance.id,state.writeBinding?.packRecordId ?? ''].join(':');
    const declaration = fileView?.declaration;
    const historical = fileView && declaration && declaration.mode !== 'current' ? {
      view:fileView, definition:declaration.value as StoryDirectoryDef | undefined, definitionId:declaration.key.id, modName:declaration.key.mod,
    } : undefined;
    let read = management;
    if (historical) {
      let display = this.historicalDirectoryViews.get(instance.state);
      if (!display || display.generation !== historical.view.generation) {
        const origin = historical.definition;
        const key = origin?.hierarchyString ? storyHierarchyNodeId(origin.hierarchyString) : historical.definitionId;
        display = { generation:historical.view.generation, state:createStoryDirectoryManagementState({
          resource:{ ...state.resource, initId:origin?.initId ?? state.resource.initId, logicalDirectoryKey:key },
          navigation:{ tab:state.navigation.tab, selectedDesignId:historical.definitionId },
        }) };
        this.historicalDirectoryViews.set(instance.state, display);
      }
      read = this.buildDirectoryManagement(display.state, historical);
    } else this.historicalDirectoryViews.delete(instance.state);
    const projection = {
      ...createStoryDirectoryBusinessProjection(ctx, read, bindingKey,
        root => this.bindDirectoryInstance(root, instance, fileView, historical ? read : undefined)),
      fileVersions,
    };
    if (historical) return projection;
    const packId = state.writeBinding?.packRecordId;
    const edit = packId && runtimePackAvailable(this.port.documents.packQuery, packId)
      ? workingDefinitionButton(ctx, packId, 'storyDirectories', management.selectedOwnedDefinition()?.id) : '';
    return edit ? { ...projection, columns: projection.columns.map(column => column.slot === 'right'
      ? { ...column, content: `${edit}${column.content}` } : column) } : projection;
  }

  directoryFileVersionTarget(instance: import('../workspace/browse-instance-manager').BrowseInstance<StoryDirectoryBrowseState>,
    projected?: ReturnType<StoryDirectoryTools['buildDirectoryManagement']>): AuthorFileVersionTarget | undefined {
    const runtime = this.port.runtime();
    const { management, unavailable } = instance.state;
    const binding = management.writeBinding;
    const copy = binding && runtime?.workingCopies.get(binding.packRecordId);
    const revision = this.port.documents.packQuery.getRunningPackRevision?.();
    if (!runtime || !copy || !binding || unavailable || !runtimePackAvailable(this.port.documents.packQuery, copy.recordId, revision)) return;
    try {
      const selected = (projected ?? this.buildDirectoryManagement(management)).selectedOwnedDefinition()?.id;
      if (!selected) return;
      const { selectedDirectoryKey, selectedDesignId } = management.navigation;
      const same = () => management.writeBinding === binding
        && management.navigation.selectedDirectoryKey === selectedDirectoryKey && management.navigation.selectedDesignId === selectedDesignId
        && runtimePackAvailable(this.port.documents.packQuery, copy.recordId, revision);
      const matches = workingEntityFiles(copy, ['storyDirectories'], selected)
        .flatMap(file => file.rows.filter(row => row.id === selected).map(row => ({path:file.path, value:row.value})));
      if (matches.length !== 1) return;
      const mod = this.port.documents.packQuery.getRunningPackSources?.().find(pack => pack.packRecordId === copy.recordId)?.modName;
      const contentId = contentIdForDeclaration(mod, { table:'storyDirectories', key:selected, value:matches[0].value });
      if (!contentId) return;
      return { runtime, copy, path:matches[0].path, contentId, contentValue:matches[0].value, isCurrent:same,
        declarationRestoreBlocked: () => directoryBrowseStateIsDirty(management) ? '请先处理目录页尚未提交的输入或预览。' : undefined,
        replacementBlocked: () => directoryBrowseStateIsDirty(management) ? '请先处理目录页未提交的输入或预览。' : undefined,
        // Directory saves normally persist immediately after their accepted working-file mutation.
        onChanged: next => { void runtime.workingCopies.flush(next).catch(error =>
          this.port.toast.show('目录工作文件保存失败：' + String(error), 'error')); } };
    } catch { return; }
  }

  private bindDirectoryInstance(root: HTMLElement, instance: import('../workspace/browse-instance-manager').BrowseInstance<StoryDirectoryBrowseState>,
    fileView?: AuthorFileView, readOnlyDirectory?: ReturnType<StoryDirectoryTools['buildDirectoryManagement']>): () => void {
    const state=instance.state.management;
    const active=()=>this.port.browseInstances.activeId===instance.id;
    return bindDirectoryMount(root,state,{
      appRoot:this.port.root,active,revision:()=>this.port.documents.packQuery.getRunningPackRevision?.(),
      blocked:()=>!!this.port.documents.packQuery.isPackInteractionBlocked?.(),packAvailable:(id,revision)=>runtimePackAvailable(this.port.documents.packQuery,id,revision),
      fileGeneration:()=>this.port.workbench.authorFileView().generation,directory:state=>this.buildDirectoryManagement(state),
      subscribe:(id,notify)=>this.port.runtime()?.workingCopies.subscribe(id,notify)??(()=>{}),
      prepareFiles:(id,current,after)=>{
        const runtime=this.port.runtime();
        if(!runtime||!current())return;
        if(runtime.workingCopies.owns(id)){after();return;}
        openPackWorkingFiles(this.port.authorFiles,runtime,id,()=>{this.port.modal.close();if(active()&&current()){after();this.port.render();}},current);
      },
      packSource:id=>this.port.documents.packSource(id),activeEditing:(id,mod)=>isActiveEditingPack(this.port.documents.packQuery,id,mod),
      pickEditablePack:(trigger,owner,select)=>{
        this.port.closeDialog();
        this.editorDialog=openActiveEditingPackPicker(this.port.modal,{catalog:this.port.documents.packQuery,escapeHtml:this.port.context().escapeHtml,
          trigger,accept:pack=>!owner||pack.modName===owner,onClose:()=>{this.editorDialog=undefined;},onSelect:select});
      },
      dispatch:request=>this.port.dispatch(request),syncIdentity:()=>this.syncDirectoryBrowseIdentity(instance),
      openDirectory:resource=>this.port.openDirectory(resource),
      openDocument:(kind,id,source)=>this.openDirectoryDocumentReference(kind,id,source),
      toast:(text,level)=>this.port.toast.show(text,level),render:()=>this.port.render(),
      refreshHistorical:()=>this.port.refreshHistorical(),dismiss:node=>this.port.popovers.dismissBeforeRootMutation(node),
    },fileView,readOnlyDirectory);
  }

  openDirectoryDocumentReference(kind: 'story' | 'entry', id: string, sourceKey: string): boolean {
    return this.port.openDocument({ kind, id }, sourceKey);
  }

  private syncDirectoryBrowseIdentity(instance: import('../workspace/browse-instance-manager').BrowseInstance<StoryDirectoryBrowseState>): void {
    const state = instance.state;
    const resourceKey = storyDirectoryResourceKey(state.management.resource);
    if (resourceKey === instance.resourceKey && resourceKey === instance.reuseKey) return;
    const collision = this.port.browseInstances.findReusable(storyDirectoryBrowseProviderKey, resourceKey);
    if (collision && collision.id !== instance.id) {
      state.unavailable = { reason: '目录身份已被另一个打开的实例占用；当前工作状态已保留，请处理冲突后再继续。' };
      this.port.toast.show(state.unavailable.reason, 'error');
      return;
    }
    const title = this.buildDirectoryManagement(state.management).title();
    const updated = this.port.browseInstances.update(instance.id, { resourceKey, reuseKey: resourceKey,
      presentation: { ...instance.presentation, title, kind: 'directory', typeLabel: '目录' } });
    if (!updated.ok) {
      state.unavailable = { reason: updated.message };
      this.port.toast.show(updated.message, 'error');
    }
  }

  private readonly referenceReads=new WeakMap<PackWorkingCopy,{session:object|undefined;browse:string|undefined;revision:number|undefined;resource:string|undefined}>();
  private readReferenceProject(copy:PackWorkingCopy):void {
    const runtime=this.port.runtime(),session=this.port.workbench.session,browse=this.port.browseInstances.activeId;
    const revision=this.port.documents.packQuery.getRunningPackRevision?.(),resource=this.port.browseInstances.active?.resourceKey;
    const old=this.referenceReads.get(copy);
    if(old&&old.session===session&&old.browse===browse&&old.revision===revision&&old.resource===resource)return;
    const read={session,browse,revision,resource};this.referenceReads.set(copy,read);
    void readWorkingProject(copy).then(()=>{
      if(this.referenceReads.get(copy)!==read)return;
      this.referenceReads.delete(copy);
      if(this.port.runtime()===runtime&&runtime?.workingCopies.get(copy.recordId)===copy&&this.port.workbench.session===session
        &&this.port.browseInstances.activeId===browse&&this.port.browseInstances.active?.resourceKey===resource&&this.port.documents.packQuery.getRunningPackRevision?.()===revision)this.port.render();
    },()=>{if(this.referenceReads.get(copy)===read)this.referenceReads.delete(copy);});
  }
  private directoryReferences(packId: string, id: string, automatic: boolean) {
    const own = this.port.documents.packSource(packId)?.modName;
    const refs=createDirectoryReferenceProjection(this.state.sourceSelection??'');
    const add=refs.add;
    for (const draft of [...this.state.drafts, ...(this.state.parkedDrafts ?? [])]) {
      if (automatic && (draft.packSource?.modName ?? draft.document.id.split(':')[0]) === own) continue;
      const parked = !this.state.drafts.includes(draft);
      add(storyDirectoryReferences(id, {
        stories: draft.entryOnly ? [] : [draft.document], activeStories: draft.authoring?.activeStories ?? [], passiveStories: draft.authoring?.passiveStories ?? [],
      }), parked ? `draft:${draft.draftId}` : undefined, '草稿');
    }
    for (const entry of this.port.documents.storyPackEntries()) {
      const recordId = entry.packRecordId ?? entry.id;
      if (recordId === packId ? automatic : entry.modName === own) continue;
      const copy = this.port.runtime()?.workingCopies.get(recordId);
      const project = copy && cachedWorkingProject(copy);
      if (copy && !project) this.readReferenceProject(copy);
      if (project?.status === 'complete') {
        add(storyDirectoryReferences(id, project.datapack), `pack:${recordId}`, `${entry.name} · ${entry.version}`);
        continue;
      }
      if (this.port.runtime()?.workingCopies.isAuthorView(recordId)) {
        if (project) add(storyDirectoryReferences(id, storyDatapackFromProject(project, entry.modName)),
          `pack:${recordId}`, `${entry.name} · ${entry.version}`);
        continue;
      }
      const root = this.port.documents.packQuery.getPackRecord?.(recordId)?.datapack
        ?? this.port.documents.packQuery.getStoryPackSources?.(storyPackSource(entry)).datapacks.at(-1);
      if (root?.modName === entry.modName) add(storyDirectoryReferences(id, root), `pack:${recordId}`, `${entry.name} · ${entry.version}`);
    }
    const registry = this.port.documents.registry;
    add(storyDirectoryReferences(id, {
      storyDirectories: [...registry.storyDirectories.values()].filter(row => row.modName !== own).map(row => row.definition),
      stories: [...registry.stories.values()].filter(row => registry.storyDirectoryContentOwner(row.id, 'story') !== own),
      activeStories: [...registry.activeStories.values()].filter(row => registry.storyDirectoryContentOwner(row.id) !== own),
      passiveStories: [...registry.passiveStories.values()].filter(row => registry.storyDirectoryContentOwner(row.id) !== own),
    }));
    return refs.values();
  }

  private saveWorkingDirectory(copies: RuntimeWorkingCopyPort, packId: string,
    updates: readonly StoryDirectoryDef[], remove: boolean, creationPath?: string): void {
    const copy = copies.get(packId);
    if (!copy) throw new Error('目录来源的工作副本不可用。');
    const files = workingDefinitionFiles(copy, ['storyDirectories']);
    if (!updates.length || new Set(updates.map(row => row.id)).size !== updates.length) throw new Error('目录提交需使用唯一的定义 ID。');
    const edits: WorkingDefinitionChange[] = updates.map(update => {
      const matches = files.filter(file => file.rows.some(row => row.id === update.id));
      if (matches.length > 1) throw new Error(`无法唯一定位目录 ${update.id}。`);
      const present = matches[0];
      if (present) {
        if (creationPath !== undefined) throw new Error(`已有同 ID 的目录 ${update.id}。`);
        const old = present.rows.find(row => row.id === update.id)!.value;
        if (!remove && (old.initId !== update.initId || old.characterId !== update.characterId)) throw new Error('目录身份和 Init 在建立后固定。');
        return remove ? { kind: 'remove', path: present.path, table: 'storyDirectories', id: update.id }
          : { kind: 'replace', path: present.path, table: 'storyDirectories', id: update.id, value: { ...update } };
      }
      if (!remove && copy.entityFileMod) return { kind: 'add', path: '', table: 'storyDirectories', id: update.id, value: { ...update } };
      const targets = files.filter(file => Array.isArray(file.document.storyDirectories));
      const candidates = targets.length ? targets : copy.source === 'generated' ? files : [];
      const target = creationPath !== undefined ? candidates.find(file => file.path === creationPath)
        : candidates.length === 1 ? candidates[0] : undefined;
      if (remove || !target) throw new Error(`无法确定 ${update.id} 的目录文件。`);
      return { kind: 'add', path: target.path, table: 'storyDirectories', id: update.id, value: { ...update } };
    });
    const next = this.port.documents.changeWorkingDefinitions(copies, packId, copy.revision, edits);
    void copies.flush(next).catch(error => this.port.toast.show(`目录工作文件保存失败：${String(error)}`, 'error'));
  }

  private placeWorkingDocument(copies: RuntimeWorkingCopyPort, packId: string, kind: 'story' | 'entry', id: string,
    initId: string, placement: Omit<StoryEntryDirectoryPlacement, 'initId'> | undefined): string | undefined {
    try {
      const copy = copies.get(packId);
      if (!copy) throw new Error('归档目标的工作副本不可用。');
      const files = workingDefinitionFiles(copy, kind === 'story' ? ['stories'] : ['activeStories', 'passiveStories']);
      const locations = files.flatMap(file => file.rows.filter(row => row.id === id).map(row => ({ ...row, path: file.path })));
      if (locations.length !== 1) throw new Error(`无法唯一定位归档目标 ${id}。`);
      const { path, table, value } = locations[0];
      const next = { ...value };
      if (kind === 'story') {
        delete next.directoryId;
        delete next.hierarchyString;
        if (placement) {
          if (initId) next.initId = initId;
          if (placement.directoryId) next.directoryId = placement.directoryId;
          if (placement.hierarchyString) next.hierarchyString = placement.hierarchyString;
        }
      } else {
        if (!Array.isArray(value.availableInits) || value.availableInits.length && !value.availableInits.includes(initId)) {
          throw new Error('此入口不适用于该世界线。');
        }
        if (value.directoryPlacements !== undefined && !Array.isArray(value.directoryPlacements)) throw new Error('归档字段格式无效。');
        const placements = (value.directoryPlacements as StoryEntryDirectoryPlacement[] | undefined)?.filter(row => row.initId !== initId) ?? [];
        if (placement) placements.push({ initId, ...placement });
        if (placements.length) next.directoryPlacements = placements;
        else delete next.directoryPlacements;
      }
      const changed = this.port.documents.changeWorkingDefinitions(copies, packId, copy.revision, retainedDefinitionFields({ path, table, id }, value, next));
      void copies.flush(changed).catch(error => this.port.toast.show(`归档工作文件保存失败：${String(error)}`, 'error'));
      this.port.toast.show('归档位置已写入工作文件。');
    } catch (error) { return error instanceof Error ? error.message : String(error); }
  }

  buildDirectoryManagement(state: StoryDirectoryManagementState, historical?: Parameters<typeof createStoryDirectoryManagement>[2]) {
    const resource = state.resource;
    const source = parseStoryExplorerSource(resource.sourceKey) ?? { kind: 'runtime' as const };
    const sourceProjection = this.port.sourceProjection(source);
    const archiveSource = state.archiveTarget && state.archiveTarget.sourceKey !== resource.sourceKey
      ? parseStoryExplorerSource(state.archiveTarget.sourceKey) : undefined;
    const archiveProjection = archiveSource ? this.port.sourceProjection(archiveSource) : sourceProjection;
    const sourceGame=storySourceGame(this.port.game,sourceProjection);
    const input=this.port.nextTheme()?this.port.themedContext().next?.input:undefined;
    const ctx=input?createNextUIContext(sourceGame,input):createUIContext(sourceGame);
    const registry = ctx.game.registry;
    const directoryDrafts = [...new Map([...sourceProjection.drafts, ...archiveProjection.drafts].map(draft => [draft.draftId, draft])).values()];
    const archiveRegistry = archiveProjection.sourceRegistry ?? registry;
    const entryRegistry = new Map([...registry.storyEntries, ...archiveRegistry.storyEntries]);
    const entries = new Map(storyEntries({ drafts: directoryDrafts }, entryRegistry));
    const targetRef = historical ? undefined : state.archiveTarget;
    const id = targetRef?.id;
    const stories = new Map<string, StoryDirectoryDocument>([...registry.stories, ...archiveRegistry.stories]);
    for (const item of directoryDrafts) {
      if (item.sourceId && item.sourceId !== item.document.id) stories.delete(item.sourceId);
      if (!item.entryOnly || !stories.has(item.document.id)) stories.set(item.document.id, item.document);
    }
    const modName = targetRef?.modName ?? (id ? registry.storyDirectoryContentOwner(id, targetRef?.kind) ?? id.split(':')[0] : undefined);
    const selection = resource.sourceKey;
    const binding = historical ? undefined : state.writeBinding;
    const copies = this.port.runtime()?.workingCopies;
    const workingCopyId = binding && this.port.documents.packSource(binding.packRecordId) && copies?.owns(binding.packRecordId)
      ? binding.packRecordId : undefined;
    const directoryFiles = () => {
      const copy = workingCopyId && copies?.get(workingCopyId);
      return copy ? workingDefinitionFiles(copy, ['storyDirectories']) : [];
    };
    const directoryCopy = workingCopyId && copies?.get(workingCopyId);
    const archiveCopy = targetRef?.targetPackId && this.port.documents.packSource(targetRef.targetPackId) && copies?.get(targetRef.targetPackId);
    const ownerOf = (copy: PackWorkingCopy) => JSON.stringify([copy.recordId, copy.sourceVersion,
      copies?.authorSnapshot(copy.recordId)?.root?.recordEpoch]);
    const directoryOwner = directoryCopy ? ownerOf(directoryCopy) : undefined;
    const archiveOwner = archiveCopy ? ownerOf(archiveCopy) : undefined;
    let workingIssue: string | undefined;
    if (workingCopyId) {
      try { directoryFiles(); } catch (error) { workingIssue = error instanceof Error ? error.message : String(error); }
    }
    for (const copy of new Set([directoryCopy, archiveCopy])) {
      if (!copy) continue;
      try {
        const files = workingDefinitionFiles(copy, ['stories', 'activeStories', 'passiveStories']);
        const original = this.port.documents.packQuery.getPackRecord?.(copy.recordId)?.datapack;
        for (const row of original?.stories ?? []) stories.delete(row.id);
        for (const row of [...(original?.activeStories ?? []), ...(original?.passiveStories ?? [])]) entries.delete(row.id);
        for (const { rows } of files) for (const row of rows) {
          if (row.table === 'stories' && typeof row.value.name === 'string') stories.set(row.id, row.value as unknown as StoryDirectoryDocument);
          else if ((row.table === 'activeStories' || row.table === 'passiveStories') && typeof row.value.storyId === 'string'
            && Array.isArray(row.value.availableInits) && row.value.activation && typeof row.value.activation === 'object') {
            entries.set(row.id, row.value as unknown as StoryEntryDef);
          }
        }
      } catch (error) { workingIssue = error instanceof Error ? error.message : String(error); }
    }
    const packSource = binding && this.port.documents.packSource(binding.packRecordId);
    const creatingPackDirectory = binding?.purpose === 'new-directory';
    const sourceLabel = packSource
      ? `${packSource.label}${creatingPackDirectory || !selection ? ' · 目录资料保存后需应用到当前游戏' : ''}`
      : sourceProjection.sourceOptions.find(item => item.value === selection)?.label ?? '当前游戏';
    return createStoryDirectoryManagement(ctx, {
      state, stories, entries, directoryOwner, archiveOwner,
      canCreateWorkingDirectory: !historical && Boolean(copies),
      setupPacks: !historical && copies ? [...new Set([binding?.packRecordId, targetRef?.targetPackId])]
        .filter((id): id is string => Boolean(id && this.port.documents.packSource(id) && !copies.owns(id))) : [],
      defaultEntityFiles: Boolean(directoryCopy && directoryCopy.entityFileMod),
      directoryCreationFiles: directoryCopy && !directoryCopy.entityFileMod && !workingIssue ? directoryFiles()
        .filter(file => directoryCopy.source === 'generated' || Array.isArray(file.document.storyDirectories)).map(file => file.path) : undefined,
      appliedCatalog: () => this.port.game.registry,
      sourceMod: sourceProjection.sourceMod,
      initIds: sidebarInitIds(ctx, sourceProjection), contentOwner: editorDirectoryContentOwner(ctx, sourceProjection),
      sourceLabel: workingIssue ?? sourceLabel,
      workingDirectories: workingCopyId && !workingIssue ? () => directoryFiles().flatMap(file => file.rows.flatMap(row =>
        typeof row.value.initId === 'string' ? [row.value as unknown as StoryDirectoryDef] : [])) : undefined,
      writeField: workingCopyId && copies && !workingIssue ? (id, field, value) => {
        try {
          const copy = copies.get(workingCopyId);
          const matches = directoryFiles().filter(file => file.rows.some(row => row.id === id));
          if (!copy || matches.length !== 1) throw new Error(`无法唯一定位目录 ${id}。`);
          if (field === 'acceptExternalEntries' && value === false
            && matches[0].rows.find(row => row.id === id)?.value.acceptExternalEntries === true
            && this.directoryReferences(workingCopyId, id, true).some(reference => reference.kind === 'entry')) {
            throw new Error('目录仍有外部 Entry 引用，请先调整归档。');
          }
          const next = this.port.documents.changeWorkingDefinitions(copies, workingCopyId, copy.revision, [
            { kind: 'field', path: matches[0].path, table: 'storyDirectories', id, field,
              raw: value === undefined ? '' : String(value), asText: typeof value === 'string', unset: value === undefined },
          ]);
          void copies.flush(next).catch(error => this.port.toast.show(`目录工作文件保存失败：${String(error)}`, 'error'));
          return { ok: true, message: '资料已写入工作文件，待返回游戏应用。' };
        } catch (error) { return { ok: false, message: error instanceof Error ? error.message : String(error) }; }
      } : undefined,
      references: (packId, node) => this.directoryReferences(packId, node.id, node.source === 'AutoCreated'),
      save: workingCopyId && copies && !workingIssue ? (packId, directory, remove, creationPath) => {
        if (packId !== workingCopyId) return { ok: false, message: '当前目录工作副本来源已变化。' };
        try {
          this.saveWorkingDirectory(copies, packId, 'id' in directory ? [directory] : directory, Boolean(remove), creationPath);
          this.pendingDirectoryReveal = true;
          return { ok: true, message: '目录已写入工作文件，正在保存。返回游戏时应用。' };
        } catch (error) { return { ok: false, message: error instanceof Error ? error.message : String(error) }; }
      } : undefined,
      place: (initId, placement) => {
        if (placement?.order !== undefined && !Number.isFinite(placement.order)) return '请填写有效的顺序。';
        if (!id || !targetRef?.targetPackId || !copies?.owns(targetRef.targetPackId)) return '请先建立归档目标的工作副本。';
        return this.placeWorkingDocument(copies, targetRef.targetPackId, targetRef.kind, id, initId, placement);
      },
    }, historical);
  }

  editEntryCatalog(trigger: HTMLElement, draft: StoryDraft): void {
    const table = trigger.dataset.authoringCatalog;
    if (table !== 'activeStories' && table !== 'passiveStories') return;
    const index = Number(trigger.dataset.authoringIndex);
    const entry = draft.authoring?.[table][index];
    if (!entry || this.state.target?.kind !== 'entry' || this.state.target.id !== entry.id) return;
    const scope = '$authoring';
    const path = [table, index, 'catalog'];
    const pendingOrderKey = structuredKey(draft, scope, [...path, 'order']);
    const signature = JSON.stringify(entry.catalog);
    const entries = storyEntries(this.state, this.port.documents.registry.storyEntries);
    const editTargets = this.catalogEditTargets(entries);
    const originalCatalogs = new Map([...entries].map(([id, row]) => [id, JSON.stringify(row.catalog)]));
    const draftNames = new Map(this.state.drafts.map(item => [item.document.id, item.document.name]));
    const ctx = this.port.context();
    this.port.closeDialog();
    this.editorDialog = openStoryCatalogDialog(this.port.modal, ctx, trigger, {
      entry,
      entries,
      storyName: id => draftNames.get(id) ?? ctx.game.registry.stories.get(id)?.name,
      canEdit: row => editTargets.has(row.id),
      memory: this.catalogMemory,
      pendingOrder: draft.structuredInputs?.[pendingOrderKey]?.text,
      beforeRemove: element => this.port.popovers.dismissBeforeRootMutation(element),
      onClose: () => { this.editorDialog = undefined; },
      commit: (value, orders) => {
        if (!this.port.storyOpen() || this.port.writeBlocked() || this.state.target?.kind !== 'entry' || this.state.target.id !== entry.id
          || currentAuthoringDraft(this.state) !== draft || draft.authoring?.[table][index] !== entry
          || JSON.stringify(entry.catalog) !== signature) return '目录位置已变化，请关闭后重新打开。';
        const live = storyEntries(this.state, this.port.documents.registry.storyEntries);
        const changes = new Map<string, StoryEntryDef['catalog']>();
        if (JSON.stringify(value) !== signature || editTargets.has(entry.id) && draft.structuredInputs?.[pendingOrderKey]) changes.set(entry.id, value);
        for (const [id, order] of orders) {
          const peer = live.get(id);
          if (!peer?.catalog || JSON.stringify(peer.catalog) !== originalCatalogs.get(id)) return '同级条目的目录位置已变化，请重新打开。';
          if (peer.catalog.order === order) continue;
          const catalog = { ...peer.catalog };
          if (order === undefined) delete catalog.order;
          else catalog.order = order;
          changes.set(id, catalog);
        }
        if (!changes.size) return;
        const liveTargets = this.catalogEditTargets(new Map([...live].filter(([id]) => changes.has(id))));
        const candidate = { ...this.state, drafts: [...this.state.drafts] };
        const writes: { owner: StoryDraft; row: StoryEntryDef; catalog: StoryEntryDef['catalog']; packId: string; path: ValuePath }[] = [];
        try {
          for (const [id, catalog] of changes) {
            const pack = liveTargets.get(id);
            const peer = live.get(id);
            if (!pack || pack.packRecordId !== editTargets.get(id)?.packRecordId || !peer) return '条目所属 Mod 已不再可编辑，请重新打开。';
            const ownerTable = peer.activation.kind === 'active' ? 'activeStories' : 'passiveStories';
            const owners = candidate.drafts.filter(item => item.authoring?.[ownerTable].some(row => row.id === id));
            if (owners.length > 1) return '条目在多个草稿中存在，请先处理冲突。';
            let owner: StoryDraft | undefined = owners[0];
            if (!owner) {
              const source = this.port.documents.registry.stories.get(peer.storyId) ?? pack.datapack.stories.find(story => story.id === peer.storyId);
              if (!source || !selectStory(candidate, `source:${peer.storyId}`, new Map([[source.id, source]]))) return '找不到条目所属 Story。';
              owner = currentDraft(candidate);
              if (!owner) return '找不到条目所属草稿。';
              if (this.state.drafts.includes(owner)) {
                const position = candidate.drafts.indexOf(owner);
                owner = { ...owner };
                candidate.drafts[position] = owner;
              }
              hydrateStoryAuthoring(owner, this.port.documents.registry);
            }
            const rowIndex = owner.authoring?.[ownerTable].findIndex(row => row.id === id) ?? -1;
            const row = owner.authoring?.[ownerTable][rowIndex];
            if (!row) return '找不到条目所属草稿。';
            if (this.state.sourceOptions && !owner.packSource) {
              owner.packSource = this.port.documents.packSource(pack.packRecordId);
              owner.targetPackId = pack.packRecordId;
            }
            const checked = { ...row };
            if (catalog) checked.catalog = catalog;
            else delete checked.catalog;
            validateStoryAuthoringShape({ ...emptyStoryAuthoring(), [ownerTable]: [checked] }, true);
            writes.push({ owner, row, catalog, packId: pack.packRecordId, path: [ownerTable, rowIndex, 'catalog'] });
          }
        } catch (error) {
          return error instanceof Error ? error.message : String(error);
        }
        for (const write of writes) {
          if (write.catalog) write.row.catalog = write.catalog;
          else delete write.row.catalog;
          write.owner.targetPackId ??= write.packId;
          write.owner.dirty = true;
          const key = structuredKey(write.owner, scope, write.path);
          for (const input of Object.keys(write.owner.structuredInputs ?? {})) {
            if (input === key || input.startsWith(key.slice(0, -1) + ',')) delete write.owner.structuredInputs![input];
          }
        }
        this.state.drafts = candidate.drafts;
        this.port.refreshStory();
      },
    });
  }

  private catalogEditTargets(entries: ReadonlyMap<string, StoryEntryDef>) {
    const packs = storyEditingMods(this.port.game).flatMap(pack => {
      try {
        const { record } = storyEditingMod(this.port.game, pack.packRecordId ?? pack.id);
        return [{ record, stories: new Set(record.datapack.stories.map(story => story.id)),
          entries: new Set([...(record.datapack.activeStories ?? []), ...(record.datapack.passiveStories ?? [])].map(row => row.id)) }];
      } catch {
        return [];
      }
    });
    const owners = new Map(this.state.drafts.flatMap(draft =>
      [...(draft.authoring?.activeStories ?? []), ...(draft.authoring?.passiveStories ?? [])].map(row => [row.id, draft] as const)));
    const targets = new Map<string, (typeof packs)[number]['record']>();
    for (const [id, row] of entries) {
      const owner = owners.get(id);
      const matches = packs.filter(pack => {
        if (this.state.sourceOptions && pack.record.packRecordId !== currentAuthoringDraft(this.state)?.targetPackId) return false;
        if (owner?.targetPackId && owner.targetPackId !== pack.record.packRecordId) return false;
        const mod = pack.record.manifest.modName;
        const ownsStory = pack.stories.has(row.storyId)
          || owner?.targetPackId === pack.record.packRecordId && row.storyId.startsWith(`${mod}:`);
        return (this.state.sourceOptions && pack.entries.has(id)) || ownsStory && (pack.entries.has(id) || owner?.document.id === row.storyId && id.startsWith(`${mod}:`));
      });
      if (matches.length === 1) targets.set(id, matches[0].record);
    }
    return targets;
  }
}
