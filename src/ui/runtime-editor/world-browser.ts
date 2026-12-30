import type { PackCatalogReadModel } from '../../arona-clicker/contracts/runtime/runtime';
import type { RuntimeWorkbenchPort,RuntimeWorkingCopyPort } from '../../arona-clicker/runtime/runtime-ui-host';
import { contentIdForDeclaration } from '../../data-services/authoring/content-id';
import type { UIContext } from '../runtime/context';
import type { WorldNeoDefaultsPort } from './neo-world-defaults';
import type { AuthorFileVersionTarget,AuthorFileView } from '../workspace/author-file-versions';
import { AuthorViewSave } from '../workspace/author-view-save';
import type { AuthorWorkbenchClosePlan } from '../workspace/author-workbench-close';
import { editorExplorerKindFilter,type EditorExplorerDescription } from '../workspace/editor-explorer-column';
import { chooseEditorExplorerPosition,indexEditorExplorer } from '../workspace/editor-explorer-nodes';
import type { EditorExplorerStateSnapshot } from '../workspace/editor-explorer-service';
import type { EditorWorkbenchBusinessProjection } from '../workspace/editor-workbench';
import { authorPackAvailable,runtimeWorldPack } from '../workspace/runtime-pack-source';
import type { WorkspaceColumnSpec } from '../workspace/workspace-frame-contracts';
import type { WorldAuthoringSource } from './world-authoring-source';
import { createNeoWorldDocument } from './neo-world-document';
import { worldEntityKey,worldExplorerNodes,type WorldBrowseInstance,type WorldEntityRef } from './world-browser-provider';
import { acceptedWorldViewEdits,worldWorkingFields } from './world-edit-model';
import type { OpenDeviceQuery,OpenWorldAction,OpenWorldCondition,OpenWorldList } from './world-edit-ports';
export { resolveWorldResourceRequest,worldEntityKey,type WorldBrowseInstance,type WorldBrowseInstanceState,type WorldEntityRef,type WorldProviderState } from './world-browser-provider';
export type WorldBrowserSession = WorldBrowseInstance;

export function worldSourceKey(ctx: UIContext, ref: WorldEntityRef, packRecordId?: string): string | undefined {
  if (packRecordId) return `pack:${packRecordId}`;
  const packId = runtimeWorldPack(ctx, ref);
  return packId ? `pack:${packId}` : undefined;
}

export function describeWorldExplorer(ctx: UIContext, state: EditorExplorerStateSnapshot, active?: { resourceKey: string; sourceKey?: string },
  authoringSources: readonly WorldAuthoringSource[] = []): EditorExplorerDescription {
  const positions = worldExplorerNodes(ctx.game.registry, ref => worldSourceKey(ctx, ref), authoringSources);
  const reveal = state.reveal;
  const revealPlacementKey = reveal && chooseEditorExplorerPosition(indexEditorExplorer(positions).candidates(reveal.resourceKey, reveal.sourceKey),
    reveal.placementKey ?? state.selectedPlacementKey)?.placementKey;
  return { title: '世界目录', leaveAction: 'data-world-editor-leave', panes: [{
      key: 'world-directory', title: '世界目录', scrollKey: 'world-tree', listKey: 'world-tree-list',
      search: { channel: 'default', label: '搜索世界内容', className: 'editor-explorer-search',
        attributes: 'data-editor-key="world-search"' },
      filters: { id: 'world-explorer-filters', defaultOpen: true, facets: [editorExplorerKindFilter(['init', 'area', 'spot'])] },
      tools: `<button type="button" class="mini-action" data-editor-workspace-action="locate-world"${active ? '' : ' disabled'}>定位当前世界资源</button>`,
      navigationAttribute: 'data-world-tree',
      tree: { positions, options: {
        expandedOverrides: state.expandedOverrides, searchExpandedOverrides: state.searchExpandedOverrides,
        selectedPlacementKey: state.selectedPlacementKey, activeResourceKey: active?.resourceKey, activeSourceKey: active?.sourceKey, revealPlacementKey,
      }, emptyMessage: '当前没有世界内容。', noMatchMessage: '没有匹配的世界内容。' },
  }] };
}

/** Reopening the same document may refresh its provider state, but it must not discard an accepted save receipt. */
export function reuseWorldBrowseState(previous:WorldBrowserSession['state'],requested:WorldBrowserSession['state']):WorldBrowserSession['state']{
  const old=previous.provider,next=requested.provider;
  if(old.packRecordId!==next.packRecordId||old.sourceKey!==next.sourceKey||
    !old.target||!next.target||worldEntityKey(old.target)!==worldEntityKey(next.target))return requested;
  const state={...requested,neoFunction:previous.neoFunction,neoPage:previous.neoPage,localInput:previous.localInput};
  const accepted=acceptedWorldViewEdits.get(previous);
  if(accepted&&accepted.recordId===next.packRecordId)acceptedWorldViewEdits.set(state,accepted);
  return state;
}

export function worldWorkingClosePlan(session: WorldBrowserSession, copies?: RuntimeWorkingCopyPort): AuthorWorkbenchClosePlan | undefined {
  const localInput=!!session.state.localInput?.pending;
  if(localInput)return {localInput:true,async save(){throw new Error('请先确认或放弃未完成的局部编辑。');}};
  const working = worldWorkingFields(session, copies);
  if (!copies || !working || !copies.isDirty(working.copy.recordId)) return;
  const copy = acceptedWorldViewEdits.get(session.state);
  if (!copy || copy.recordId !== working.copy.recordId || (copies.savedRevision(copy.recordId) ?? -1) >= copy.revision) return;
  const saves = new AuthorViewSave(copies);
  return { localInput:false, cancelWait: () => saves.dispose(), save(observer) {
    const kind = saves.state(copy).kind;
    const scope = { ...observer, current: () => observer.current() && copies.get(copy.recordId) === copy };
    return kind === 'failed' || kind === 'checking' ? saves.retry(copy, scope) : saves.save(copy, scope);
  } };
}

export function worldFileVersionTarget(ctx: UIContext, session: WorldBrowserSession,
  runtime?: RuntimeWorkbenchPort): AuthorFileVersionTarget | undefined {
  if (!runtime) return;
  const working = worldWorkingFields(session, runtime.workingCopies);
  if (!working) return;
  const owner = session.state.provider;
  const query = ctx.game as Partial<PackCatalogReadModel>;
  const revision = query.getRunningPackRevision?.();
  const same = () => session.state.provider === owner && authorPackAvailable(query, working.copy.recordId);
  const mod = query.getRunningPackSources?.().find(pack => pack.packRecordId === working.copy.recordId)?.modName
    ?? query.getPackRecord?.(working.copy.recordId)?.manifest.modName ?? working.copy.entityFileMod;
  const contentId = contentIdForDeclaration(mod, { table: working.table, key: owner.target?.id, value: working.value });
  if (!contentId) return;
  return { runtime, copy: working.copy, path: working.path, isCurrent: same, contentId, contentValue: working.value,
    historyBlocked:()=>session.state.localInput?.composing?'请先完成当前输入法组字。':undefined,
    declarationRestoreBlocked:()=>session.state.localInput?.pending?'请先确认或放弃未完成的局部编辑。':undefined,
    onChanged: next => { if (same()) acceptedWorldViewEdits.set(session.state, next); } };
}

export function createWorldEditorBusinessColumns(ctx: UIContext, session: WorldBrowserSession, copies?: RuntimeWorkingCopyPort,
  onSaveError?: (message: string) => void, authoringSource?: WorldAuthoringSource, openCondition?: OpenWorldCondition,
  openList?: OpenWorldList, openAction?: OpenWorldAction, onCreated?: (id: string, recordId: string, kind: WorldEntityRef['kind']) => void, openDeviceQuery?: OpenDeviceQuery, view?: AuthorFileView,neoDefaults?:WorldNeoDefaultsPort): WorkspaceColumnSpec[] {
  return createNeoWorldDocument(ctx,session,copies,view,neoDefaults,{onSaveError,openCondition,openList,openAction,onCreated,openDeviceQuery});
}

export function createWorldEditorBusinessProjection(ctx: UIContext, session: WorldBrowserSession, copies?: RuntimeWorkingCopyPort,
  onSaveError?: (message: string) => void, authoringSource?: WorldAuthoringSource, openCondition?: OpenWorldCondition,
  openList?: OpenWorldList, openAction?: OpenWorldAction, onCreated?: (id: string, recordId: string, kind: WorldEntityRef['kind']) => void, openDeviceQuery?: OpenDeviceQuery, view?: AuthorFileView,neoDefaults?:WorldNeoDefaultsPort): EditorWorkbenchBusinessProjection {
  const mode = view?.declaration?.mode;
  const status = mode === 'baseline' ? '上一大版本 · 只读' : mode === 'lastRunnable' ? '上次可运行 · 只读'
    : mode === 'current' ? '当前编辑' : '当前运行内容';
  return { columns: createWorldEditorBusinessColumns(ctx, session, copies, onSaveError, authoringSource, openCondition, openList, openAction,
    onCreated, openDeviceQuery, view,neoDefaults), canDuplicate: true, status };
}
