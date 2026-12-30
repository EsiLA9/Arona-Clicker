import type { WorkingDefinition,WorkingDefinitionChange } from '../../data-services/datapack/working-definitions';
import { valueAt } from './structured-value';

export function nextDuplicateStoryNodeId(used: ReadonlySet<string>, originalId: string): string {
  const base = originalId.replace(/(?:-copy-\d+)+$/, '');
  let id: string, index = 1;
  do { const suffix = `-copy-${index++}`; id = `${base.slice(0,64-suffix.length)}${suffix}`; } while (used.has(id) || id === originalId);
  return id;
}

export type WorkingNodeOrderAction='up'|'down'|'delete-node'|{nodeId:string;before:string|null};
/** Plan node changes together; caller commits once against the source revision. */
export function planWorkingNodeOrder(working:{path:string;row:{table:WorkingDefinitionChange['table'];id:string;pointer?:string;value:WorkingDefinition}},
  selectedNodeId:string|null|undefined, action:WorkingNodeOrderAction) {
  const {path,row}=working;
    const stored = row.value.nodes;
    if (!Array.isArray(stored)) return undefined;
    const nodes: unknown[] = [...stored];
    const nodeId = typeof action === 'object' ? action.nodeId : selectedNodeId;
    const index = nodeId ? nodes.findIndex(node => valueAt(node, ['id']) === nodeId) : -1;
    if (index < 0 || nodes.filter(node => valueAt(node, ['id']) === nodeId).length !== 1) return undefined;
    const address = { kind: 'field', table: row.table, path, id: row.id, pointer: row.pointer } as const;
    const changes: WorkingDefinitionChange[] = [];
    if (action === 'delete-node') {
      nodes.splice(index, 1);
    } else if (typeof action === 'object') {
      if (action.before === nodeId) return undefined;
      const [moving] = nodes.splice(index, 1);
      const destination = action.before === null ? nodes.length : nodes.findIndex(node => valueAt(node, ['id']) === action.before);
      if (destination < 0 || destination === index || action.before !== null && nodes.filter(node => valueAt(node, ['id']) === action.before).length !== 1) return undefined;
      nodes.splice(destination, 0, moving);
    } else {
      const destination = index + (action === 'up' ? -1 : 1);
      if (destination < 0 || destination >= nodes.length) return undefined;
      [nodes[index], nodes[destination]] = [nodes[destination], nodes[index]];
    }
    changes.push({ ...address, field: 'nodes', raw: JSON.stringify(nodes) });
  const following=valueAt(nodes[index],['id']);
  return {changes,nodeId,following:typeof following==='string'?following:null};
}

import type { StoryDraft,StoryEditorState,StoryDraftNode } from './model';

/** Insertion and duplication share the exact authored row address and a single write batch. */
export function planWorkingNodeInsert(
  working: { path: string; row: { table: WorkingDefinitionChange['table']; id: string; pointer?: string; value: WorkingDefinition }; hasPending(field: string): boolean | undefined },
  before: string | null,
  insertion: { node: StoryDraftNode } | { copyId: string },
) {
  const { path, row } = working;
  const stored = row.value.nodes;
  if (!Array.isArray(stored) || working.hasPending('nodes')) return undefined;
  const ids = stored.map(node => valueAt(node, ['id']));
  const at = before === null ? stored.length : ids.indexOf(before);
  if (at < 0 || before !== null && ids.filter(id => id === before).length !== 1) return undefined;
  let node: StoryDraftNode;
  if ('copyId' in insertion) {
    const matches = stored.filter(item => valueAt(item, ['id']) === insertion.copyId);
    if (matches.length !== 1) return undefined;
    node = { ...structuredClone(matches[0]), id: nextDuplicateStoryNodeId(new Set(ids.filter((id): id is string => typeof id === 'string')), insertion.copyId) } as StoryDraftNode;
  } else node = insertion.node;
  if (!node.id || ids.includes(node.id)) return undefined;
  const address = { kind: 'field', table: row.table, path, id: row.id, pointer: row.pointer } as const;
  const changes: WorkingDefinitionChange[] = [{ ...address, field: 'nodes', raw: JSON.stringify([...stored.slice(0, at), node, ...stored.slice(at)]) }];
  return { changes, node };
}


/** Mutate a detached authored node snapshot; only its resulting batch may be written. */
export function planWorkingNodeMutation(working:{path:string;row:{id:string;pointer?:string;value:WorkingDefinition};hasPending(field:string):boolean|undefined},
 base:StoryDraft,state:StoryEditorState,nodeId:string,fileOnly:boolean,mutate:(draft:StoryDraft,node:StoryDraftNode,state:StoryEditorState)=>boolean) {
    const draft = structuredClone(base);
    draft.document = structuredClone(working.row.value) as StoryDraft['document'];
    if (fileOnly) draft.editorState = undefined;
    const proxy = { ...state, drafts: state.drafts.map(item => item.draftId === base.draftId ? draft : item),
      prototypeDocument: state.prototypeDocument?.draftId === base.draftId ? draft : state.prototypeDocument };
    const node = draft.document.nodes.find(item => item.id === nodeId)!;
    mutate(draft, node, proxy);
      const edits: WorkingDefinitionChange[] = [];
      const field = 'nodes';
      if (JSON.stringify(working.row.value[field]) !== JSON.stringify(draft.document[field])) {
        if (working.hasPending(field)) throw new Error('节点有待修正的文件输入，请先处理该输入。');
        edits.push({ kind: 'field', table: 'stories', path: working.path, id: working.row.id, pointer: working.row.pointer,
          field, raw: JSON.stringify(draft.document[field]) });
      }
    return {draft,edits};
}
