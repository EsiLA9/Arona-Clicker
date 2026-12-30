import type { StoryEditorController } from '../story-editor/controller';
import type { EditorWorkbench } from '../workspace/editor-workbench';
import type { WorkbenchContentRuntime } from '../workspace/pack-working-files';
import type {PackCatalogReadModel} from '../../arona-clicker/contracts/runtime/runtime';
import {currentBrowsePack,noteBrowseSource,rememberedBrowsePack} from '../workspace/runtime-pack-source';
import type { UIContext } from '../runtime/context';
import type { AuthorFileView } from '../workspace/author-file-versions';
import type { EditorResourceOpenRequest } from '../workspace/editor-resource-request';
import type { EditorWorkbenchBusinessProjection } from '../workspace/editor-workbench';
import type { BrowseInstance, BrowseInstanceSeed } from '../workspace/browse-instance-manager';
import type { EditorBrowseInstanceState } from '../workspace/editor-browse-instances';
import { parseStoryExplorerSource } from '../story-editor/pack-source';
import { createStoryBrowseInstanceSeed, type StoryBrowseInstance, type StoryBrowseInstanceState } from '../story-editor/workspace-session';
import { directoryBrowseStateIsDirty, storyDirectoryBrowseProviderKey, type StoryDirectoryBrowseState } from '../story-editor/directory-instance';
import { worldBrowseProviderKey } from '../runtime-editor/world-browser-provider';
import { worldFileVersionTarget, worldWorkingClosePlan, type WorldEntityRef, type WorldBrowserSession } from '../runtime-editor/world-browser';

type OpenResource = (request: EditorResourceOpenRequest) => boolean;

export function registerWorkbenchDocuments(ctrl: {
  workbench:Pick<EditorWorkbench,'registerDocument'|'browseInstances'>;
  storyEditor:Pick<StoryEditorController,'state'|'executeRibbonCommand'|'isOpen'|'beforeLeave'|'activateWorkbenchWorkingSource'|
    'commitWorkbenchLeave'|'releaseWorkingSource'|'releaseAuthorAnalysis'|'clearClosedView'|'resolveNavigationTarget'|
    'workingFileVersionTarget'|'prepareManagedBrowseActivation'|'prepareWorkbenchPresentation'|'businessProjection'|
    'workspaceBack'|'duplicateActiveResource'|'workingClosePlan'|'hasLocalInput'|'hasLocalComposition'|'activeRecoveryIdentity'|'directoryTools'>;
  runtime():WorkbenchContentRuntime|undefined;
  packs():Partial<PackCatalogReadModel>;
  enterEditorRoute(kind:'story-editor'|'world-editor'):boolean;
  closeEditorWorkspace():void;
  closeEditorBrowseInstance(id:string):void;
}, ports: {
  openStoryResource: OpenResource;
  openDirectoryResource: OpenResource;
  openRecoveryResource: OpenResource;
  openWorldResourceRequest: OpenResource;
  worldResourceSeed(ref: WorldEntityRef, source?: string): BrowseInstanceSeed<EditorBrowseInstanceState> | undefined;
  projectWorldDocument(ctx: UIContext, world: WorldBrowserSession, view?: AuthorFileView): EditorWorkbenchBusinessProjection;
  activeWorldTarget(ctx: UIContext): { resourceKey: string; sourceKey?: string } | undefined;
  duplicateWorldResource(): boolean;
}) {
  const unavailable = () => new Error('无法准备工作台目标。');
  ctrl.workbench.registerDocument({
    commands: new Map((['preview', 'close-preview', 'restart-preview', 'check'] as const).map(action =>
      [action, (trigger: HTMLButtonElement) => ctrl.storyEditor.executeRibbonCommand(action, trigger)] as const)),
    id: 'story', open: request => ports.openStoryResource(request),
    hasPendingInput: (instance,recordId) => ctrl.storyEditor.hasLocalInput(instance as StoryBrowseInstance,recordId),
    hasComposingInput: instance => ctrl.storyEditor.hasLocalComposition(instance as StoryBrowseInstance),
    beforeLeave: () => ctrl.storyEditor.isOpen() && !ctrl.storyEditor.beforeLeave(false)
      ? { ok: false, message: '当前剧情草稿未能保存。' } : { ok: true, value: undefined },
    didActivate: () => ctrl.storyEditor.activateWorkbenchWorkingSource(),
    didLeave: () => ctrl.storyEditor.commitWorkbenchLeave(),
    endSession: () => {
      try { ctrl.storyEditor.releaseWorkingSource(); } finally { ctrl.storyEditor.releaseAuthorAnalysis(); }
    },
    closedLast: () => ctrl.storyEditor.clearClosedView(),
    describeRecord: instance => {
      const state = instance === ctrl.workbench.browseInstances.active ? ctrl.storyEditor.state
        : (instance.state as StoryBrowseInstanceState).snapshot;
      const target = state.target ?? (instance.state as StoryBrowseInstanceState).document?.target;
      if (target) return [state.sourceSelection ?? (instance.state as StoryBrowseInstanceState).snapshot.sourceSelection ?? '', target.kind, target.id, target.kind === 'entry' ? target.table ?? '' : '',
        instance.packHint?.modName??'',instance.packHint?.recordId??'',instance.packHint?.version??'',instance.packHint?.digest??''];
    },
    restoreRecord: ([source, kind, id, table, mod, record, version,digest]) => {
      if (!id || (kind !== 'entry' && kind !== 'story') || (table !== '' && table !== 'activeStories' && table !== 'passiveStories')) return;
      const previousRecord=record|| (source.startsWith('pack:')?source.slice(5):undefined);
      const previous=rememberedBrowsePack(ctrl.packs(),previousRecord,mod,version,digest);
      const current=source.startsWith('draft:')?undefined:currentBrowsePack(ctrl.packs(),previousRecord,mod);
      const scope=current&&previousRecord!==current.recordId?'pack:'+current.recordId:source;
      const seed=ctrl.storyEditor.resolveNavigationTarget(kind === 'story' ? { kind, id }
        : { kind, id, table: table || undefined }, scope);
      return seed&&noteBrowseSource(seed,previous);
    },
    fileVersions: () => ctrl.storyEditor.workingFileVersionTarget(),
    restore: target => {
      if (target.view !== 'blank') return;
      const seed = createStoryBrowseInstanceSeed();
      return { ...seed, target, reuseKey: 'blank', presentation: { ...seed.presentation, title: '故事首页' } };
    },
    prepare: (target, rollback, allowUnavailable) => {
      const undo = ctrl.storyEditor.prepareManagedBrowseActivation(target, allowUnavailable);
      if (!undo) throw unavailable();
      rollback(undo);
      if (!ctrl.enterEditorRoute('story-editor')) throw unavailable();
    },
    project: (ctx, _target, _slots, view) => {
      if (!view?.historical) ctrl.storyEditor.prepareWorkbenchPresentation();
      return ctrl.storyEditor.businessProjection(ctx, view, _slots?.length === 1 && _slots[0] === 'right');
    },
    back: () => ctrl.storyEditor.workspaceBack(),
    duplicate: () => ctrl.storyEditor.duplicateActiveResource(),
    closePlan: instance => ctrl.storyEditor.workingClosePlan(instance as StoryBrowseInstance),
    locate: active => {
      const recovery = ctrl.storyEditor.activeRecoveryIdentity();
      return active.resourceKey ? { type: 'story', resourceKey: recovery?.resourceKey ?? active.resourceKey,
        sourceKey: recovery?.sourceKey ?? ctrl.storyEditor.state.sourceSelection ?? '' } : undefined;
    },
  });
  ctrl.workbench.registerDocument({
    id: worldBrowseProviderKey, open: request => ports.openWorldResourceRequest(request),
    hasPendingInput:(instance,recordId)=>{const state=(instance as WorldBrowserSession).state;return (!recordId||recordId===state.provider.packRecordId)&&!!state.localInput?.pending;},
    hasComposingInput:instance=>!!(instance as WorldBrowserSession).state.localInput?.composing,
    describeRecord: instance => {
      const { target, packRecordId, recovery } = (instance as WorldBrowserSession).state.provider;
      if (target && !recovery) return [packRecordId ?? '', target.kind, target.id,instance.packHint?.modName??'',instance.packHint?.version??'',instance.packHint?.digest??''];
    },
    restoreRecord: ([record, kind, id,mod,version,digest]) => {
      if (!id || (kind !== 'init' && kind !== 'area' && kind !== 'spot')) return;
      const current=currentBrowsePack(ctrl.packs(),record,mod);
      const source=current?.recordId??record;
      const seed=ports.worldResourceSeed({ kind, id }, source ? 'pack:' + source : undefined);
      return seed&&noteBrowseSource(seed,rememberedBrowsePack(ctrl.packs(),record,mod,version,digest));
    },
    prepare: target => {
      const world = (target as WorldBrowserSession).state.provider;
      if (!(world.target || world.recovery) || !ctrl.enterEditorRoute('world-editor')) throw unavailable();
    },
    project: (ctx, target, _slots, view) => ports.projectWorldDocument(ctx, target as WorldBrowserSession, view),
    fileVersions: (ctx, target) => worldFileVersionTarget(ctx, target as WorldBrowserSession, ctrl.runtime()),
    back: () => ctrl.closeEditorWorkspace(),
    duplicate: () => ports.duplicateWorldResource(),
    closePlan: instance => worldWorkingClosePlan(instance as WorldBrowserSession, ctrl.runtime()?.workingCopies),
    locate: (_active, ctx) => {
      const target = ports.activeWorldTarget(ctx);
      return target && { type: 'world', ...target };
    },
  });
  ctrl.workbench.registerDocument({
    id: storyDirectoryBrowseProviderKey,
    hasPendingInput:(instance,recordId)=>{const management=(instance.state as StoryDirectoryBrowseState).management;return (!recordId||management.writeBinding?.packRecordId===recordId||management.resource.sourceKey==='pack:'+recordId)&&directoryBrowseStateIsDirty(management);},
    confirmClose: instance => !directoryBrowseStateIsDirty((instance.state as StoryDirectoryBrowseState).management)
      || window.confirm('目录有未保存的编辑过程。放弃这些修改并关闭目录实例吗？'),
    open: request => ports.openDirectoryResource(request),
    describeRecord: instance => {
      const ref = (instance.state as StoryDirectoryBrowseState).management.resource;
      return [ref.sourceKey, ref.initId, ref.logicalDirectoryKey, ref.ownerModName ?? ''];
    },
    restoreRecord: ([sourceKey, initId, logicalDirectoryKey, owner]) => {
      if (initId && typeof logicalDirectoryKey === 'string' && parseStoryExplorerSource(sourceKey)) {
        return ctrl.storyEditor.directoryTools.createDirectoryBrowseSeed({ sourceKey, initId, logicalDirectoryKey, ownerModName: owner || undefined });
      }
    },
    prepare: target => {
      const directory = (target as BrowseInstance<StoryDirectoryBrowseState>).state;
      if (directory.unavailable || !directory.management.resource.initId) throw unavailable();
    },
    prepareVersionProjection: (ctx, target) => ctrl.storyEditor.directoryTools.prepareDirectoryProjection(ctx, target as BrowseInstance<StoryDirectoryBrowseState>),
    project: (ctx, target, _slots, view) => ctrl.storyEditor.directoryTools.prepareDirectoryProjection(ctx, target as BrowseInstance<StoryDirectoryBrowseState>).project(view),
    fileVersions: (_ctx, target) => ctrl.storyEditor.directoryTools.directoryFileVersionTarget(target as BrowseInstance<StoryDirectoryBrowseState>),
    back: target => { ctrl.closeEditorBrowseInstance(target.id); },
    locate: active => active.resourceKey ? { type: 'story', resourceKey: active.resourceKey,
      sourceKey: (active.state as StoryDirectoryBrowseState).management.resource.sourceKey } : undefined,
  });
  // Recovery resolves to a real World instance. It does not own a parallel editor or Ribbon.
  ctrl.workbench.registerDocument({ id: 'runtime-draft', open: request => ports.openRecoveryResource(request), project: () => undefined });
}
