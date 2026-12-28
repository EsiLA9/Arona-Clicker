import type { UIContext } from '../runtime/context';
import type { StoryTransfer } from '../../data-services/contracts/story-node-actions';
import type { StoryEditorState } from './model';
import { renderStoryEditorTarget } from './target-view';
import { isWorkingReferenceNamespace } from './property-options';
import { resolveNeoStoryReference } from './neo-reference';
import type { StoryDef } from '../../data-services/contracts/story';

/** Editor navigation only; opening a target never executes its transfer. */
export function renderStoryTransferTarget(ctx: UIContext, state: StoryEditorState, id: string): string {
  if (state.authorRelations || state.historical) {
    const owner=state.target?.recordId ?? state.sourceSelection?.replace(/^pack:/,'');
    const result=resolveNeoStoryReference(ctx,state,{kind:'story',id},owner);
    return renderStoryEditorTarget(ctx,'story',id,result.identity?.title??'',!!result.identity,{
      sourceKey:result.identity && result.target.recordId ? 'pack:'+result.target.recordId : undefined,
      gradient:result.identity?.gradient,unavailableLabel:id?result.issue:undefined,
    });
  }
  const rows = ctx.authoringProjectIndex?.candidates('stories', id) ?? [];
  if (rows.length === 1) {
    const row = rows[0];
    return renderStoryEditorTarget(ctx, 'story', id, row.declaration.name, true, {
      sourceKey: `pack:${row.recordId}`, gradient: (row.declaration.record.value as StoryDef).cardGradient,
    });
  }
  if (rows.length || isWorkingReferenceNamespace(ctx, id)) return renderStoryEditorTarget(ctx, 'story', id, '', false);
  const target = state.drafts.find(draft => !draft.entryOnly && draft.document.id === id)?.document
    ?? ctx.game.registry.stories.get(id)
    ?? state.drafts.find(draft => draft.document.id === id)?.document;
  return renderStoryEditorTarget(ctx, 'story', id, target?.name ?? '', Boolean(target), { gradient: target?.cardGradient });
}

export function renderStoryTransfer(ctx: UIContext, state: StoryEditorState, transfer?: Partial<StoryTransfer>): string {
  const mode = transfer?.mode === 'goto' || transfer?.mode === 'insert' ? transfer.mode : undefined;
  const label = mode ? `<span class="story-editor-transfer-keyword">${mode}</span>（${mode === 'goto' ? '跳转到' : '插入并返回'}）` : '尚未配置转移方式';
  return `<div class="story-editor-transfer has-target-card"><div class="story-editor-action-node story-editor-transfer-action"${mode ? ` data-transfer-mode="${mode}"` : ''}><span>${label}</span></div>${renderStoryTransferTarget(ctx, state, transfer?.storyId ?? '')}</div>`;
}
