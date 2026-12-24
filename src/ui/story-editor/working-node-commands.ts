import type { WorkingDefinition,WorkingDefinitionChange } from '../../data-services/datapack/working-definitions';
import { valueAt } from './structured-value';

export type WorkingNodeOrderAction='up'|'down'|'delete-node'|{nodeId:string;before:string|null};
/** Plan nodes and any released stage together; caller commits once against the source revision. */
export function planWorkingNodeOrder(working:{path:string;row:{table:WorkingDefinitionChange['table'];id:string;value:WorkingDefinition}},
  selectedNodeId:string|null|undefined, action:WorkingNodeOrderAction) {
  const {path,row}=working;
    const stored = row.value.nodes;
    if (!Array.isArray(stored)) return undefined;
    const nodes: unknown[] = [...stored];
    const nodeId = typeof action === 'object' ? action.nodeId : selectedNodeId;
    const index = nodeId ? nodes.findIndex(node => valueAt(node, ['id']) === nodeId) : -1;
    if (index < 0 || nodes.filter(node => valueAt(node, ['id']) === nodeId).length !== 1) return undefined;
    const address = { kind: 'field', table: row.table, path, id: row.id } as const;
    const changes: WorkingDefinitionChange[] = [];
    if (action === 'delete-node') {
      const [removed] = nodes.splice(index, 1);
      const stage = valueAt(removed, ['stageId']);
      const stages = row.value.stages;
      if (typeof stage === 'string' && stages && typeof stages === 'object' && !Array.isArray(stages)
        && Object.prototype.hasOwnProperty.call(stages, stage) && !nodes.some(node => valueAt(node, ['stageId']) === stage)) {
        const nextStages = { ...stages } as Record<string, unknown>;
        delete nextStages[stage];
        changes.push({ ...address, field: 'stages', raw: JSON.stringify(nextStages) });
      }
    } else if (typeof action === 'object') {
      if (action.before === nodeId) return undefined;
      const [moving] = nodes.splice(index, 1);
      const destination = action.before === null ? nodes.length : nodes.findIndex(node => valueAt(node, ['id']) === action.before);
      if (destination < 0) return undefined;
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
      for (const field of ['nodes', 'stages'] as const) if (JSON.stringify(working.row.value[field]) !== JSON.stringify(draft.document[field])) {
        if (working.hasPending(field)) throw new Error('节点或阶段有待修正的文件输入，请先处理该输入。');
        edits.push({ kind: 'field', table: 'stories', path: working.path, id: working.row.id, pointer: working.row.pointer,
          field, raw: JSON.stringify(draft.document[field]) });
      }
    return {draft,edits};
}
