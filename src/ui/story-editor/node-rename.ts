import { workingDefinitionFiles, type WorkingDefinitionChange } from '../../data-services/datapack/working-definitions';
import type { StoryDocumentSession } from './document-session';
import { renameStoryNodeId, type StoryDraft, type StoryEditorState } from './model';

type Working = NonNullable<ReturnType<StoryDocumentSession['readWorkingTarget']>>;

export function planNodeRename(working: Working, base: StoryDraft, state: StoryEditorState, oldId: string, newId: string) {
  const draft = structuredClone(base);
  draft.document = structuredClone(working.row.value) as StoryDraft['document'];
  if (working.hasPending('nodes') || draft.document.nodes.filter(n => n.id === oldId).length !== 1)
    throw new Error('节点已变化或有待修正的输入，请核对工作文件。');
  const proxy = { ...state, drafts: [draft], prototypeDocument: draft, performanceEditing: undefined };
  if (oldId !== newId && !renameStoryNodeId(proxy, oldId, newId)) throw new Error('该 ID 已被节点或暂存输入占用。');
  const edits: WorkingDefinitionChange[] = [];
  let count = 0;
  for (const file of workingDefinitionFiles(working.copy, ['stories'])) {
    for (const row of file.rows) {
      const own = row.id === working.row.id && file.path === working.path && row.pointer === working.row.pointer;
      const nodes = row.value.nodes;
      if (!Array.isArray(nodes)) continue;
      let changed = own;
      for (const node of nodes) {
        const action = node?.type === 'operation' && node.action;
        if (action?.kind !== 'clearNode' || action.storyId !== working.row.id || action.nodeId !== oldId) continue;
        count++;
        action.nodeId = newId;
        changed = true;
      }
      if (!changed) continue;
      if (working.copy.fieldInputs?.some(input => input.path === file.path && input.table === 'stories' && input.id === row.id && input.field === 'nodes'))
        throw new Error(row.id + ' 有待修正的节点输入，请先处理。');
      edits.push({ kind: 'field', table: 'stories', path: file.path, id: row.id, pointer: row.pointer,
        field: 'nodes', raw: JSON.stringify(own ? draft.document.nodes : nodes) });
    }
  }
  if (!edits.some(edit => edit.id === working.row.id)) throw new Error('找不到当前剧情，请重新打开。');
  return { draft, edits, count };
}
