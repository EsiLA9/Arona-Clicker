import type { StoryDraft, StoryEditorState, StoryEditorTarget } from './model';
import { renameStoryLocalFlag } from './model';
import { storyTransferContext, relationStory, relationEntry, storyRelationKey, sameStoryRelationTarget, type StoryCall, type StoryRelations } from './relations-model';
import { editProperty, propertyKey, readProperty } from './property-model';

export interface StoryFlagUse {
  name: string;
  kind: 'local' | 'global';
  scope: string;
  usage: 'read' | 'write' | 'remove' | 'return';
  source: StoryEditorTarget;
  nodeId?: string;
  path: string;
  available: boolean;
}
export interface StoryFlagBoundary { key: string; call: StoryCall; included?: boolean; missing: boolean }
export interface StoryFlagCatalog { uses: StoryFlagUse[]; boundaries: StoryFlagBoundary[]; missing: StoryEditorTarget[] }
const object = (value: unknown): value is Record<string, unknown> => value !== null && typeof value === 'object' && !Array.isArray(value);
const rows = (value: unknown): unknown[] => Array.isArray(value) ? value : [];
const targetKey = storyRelationKey;

/** Stable node/option/action row identities keep a decision attached to its call after reordering. */
export function flagImportKey(state: StoryEditorState, relations: StoryRelations, call: StoryCall): string {
  const index = call.path.match(/^\$\.nodes\[(\d+)\]/)?.[1];
  const node = index === undefined ? undefined : relationStory(relations, call.from)?.nodes[Number(index)];
  const draft = state.historical ? undefined : state.drafts.find(draft => draft.document.id === call.from.id
    && (!call.from.recordId || (draft.packSource?.packRecordId ?? draft.targetPackId) === call.from.recordId));
  const path = [...call.path.slice(call.path.indexOf(']') + 1).matchAll(/\.([^.[\]]+)|\[(\d+)\]/g)].map(match => match[1] ?? Number(match[2]));
  const location = node && draft ? propertyKey(draft, node.id, path) : node ? `${node.id}:${JSON.stringify(path)}` : call.path;
  return JSON.stringify([call.from.kind, call.from.id, location, call.to.id, call.from.recordId, call.to.recordId]);
}

/** Static author information: follow possible calls, never execute conditions or copy runtime flags. */
export function buildStoryFlagCatalog(state: StoryEditorState, relations: StoryRelations, start: StoryEditorTarget, related = false, previewBoundaries = false): StoryFlagCatalog {
  const result: StoryFlagCatalog = { uses: [], boundaries: [], missing: [] };
  const choices = (state.historical ? undefined : state.drafts.find(draft => draft.document.id === start.id && (!start.recordId || (draft.packSource?.packRecordId??draft.targetPackId)===start.recordId))?.flagImports) ?? {};
  const outgoing = new Map<string, StoryCall[]>();
  for (const call of relations.calls) { const key = targetKey(call.from); outgoing.set(key, [...(outgoing.get(key) ?? []), call]); }
  const visited = new Set<string>();
  const seenUses = new Set<string>();
  // An Entry owns its locals. A standalone Story borrows each possible incoming Entry
  // or independent upstream Story context, not every member of an undirected component.
  const roots: StoryEditorTarget[] = [];
  let relevantStories: ReadonlySet<string> | undefined;
  if (start.kind === 'story') {
    const { storyTargets, entryRows } = storyTransferContext(relations, start);
    const ancestors = new Set(storyTargets.map(targetKey));
    const downstream = new Set<string>([targetKey(start)]);
    for (const id of downstream) for (const call of outgoing.get(id) ?? []) {
      if (call.to.kind === 'story') downstream.add(targetKey(call.to));
    }
    relevantStories = new Set([...ancestors, ...downstream]);
    const covered = new Set<string>();
    const cover = (root: StoryEditorTarget) => {
      const pending = [root];
      roots.push(root);
      for (let i = 0; i < pending.length; i++) {
        const target = pending[i], id = targetKey(target);
        if (covered.has(id)) continue;
        covered.add(id);
        for (const call of outgoing.get(id) ?? []) if (call.to.kind === 'story'
          && (target.kind === 'story' || call.path === '$.storyId') && ancestors.has(targetKey(call.to))) pending.push(call.to);
      }
    };
    for (const [entry] of entryRows) cover(entry);
    const hasParent = new Set(relations.calls.filter(call => call.from.kind === 'story' && call.to.kind === 'story'
      && ancestors.has(targetKey(call.from)) && ancestors.has(targetKey(call.to))).map(call => targetKey(call.to)));
    for (const target of storyTargets) if (!covered.has(targetKey(target)) && !hasParent.has(targetKey(target))) cover(target);
    // Cyclic upstream components have no root; an uncovered member is a bounded fallback.
    for (const target of [...storyTargets].reverse()) if (!covered.has(targetKey(target))) cover(target);
  } else roots.push(start);
  const pending = roots.map(target => ({ target, scope: targetKey(target), available: true }));
  for (let i = 0; i < pending.length; i++) {
    const { target, scope, available } = pending[i];
    const visit = JSON.stringify([targetKey(target), scope]);
    if (visited.has(visit)) continue;
    visited.add(visit);
    const content = target.kind === 'story' ? relationStory(relations, target) : relationEntry(relations, target);
    if (!content) { if (!result.missing.some(item => targetKey(item) === targetKey(target))) result.missing.push(target); continue; }
    let nodeId: string | undefined;
    const add = (name: unknown, kind: StoryFlagUse['kind'], usage: StoryFlagUse['usage'], path: string) => {
      if (typeof name !== 'string' || !name.trim()) return;
      const key = JSON.stringify([kind, kind === 'global' ? 'global' : scope, targetKey(target), path, usage, name]);
      if (seenUses.has(key)) return;
      seenUses.add(key);
      result.uses.push({ name, kind, usage, scope: kind === 'global' ? 'global' : scope, source: target, nodeId, path, available: kind === 'global' || available });
    };
    const condition = (value: unknown, path: string): void => {
      if (!object(value)) return;
      if (value.target === 'flag') add(value.key, 'global', 'read', `${path}.key`);
      rows(value.conditions).forEach((item, index) => condition(item, `${path}.conditions[${index}]`));
    };
    const effects = (value: unknown, path: string): void => rows(value).forEach((item, index) => {
      if (object(item) && item.op === 'setFlag') add(item.flagId ?? item.target, 'global', 'write', `${path}[${index}].${item.flagId == null ? 'target' : 'flagId'}`);
    });
    const returns = (value: unknown, path: string): void => { if (object(value)) rows(value.returnFlags).forEach((name, index) => add(name, 'local', 'return', `${path}.returnFlags[${index}]`)); };
    const action = (value: unknown, path: string): void => {
      if (!object(value)) return;
      if (value.kind === 'localFlag' && (value.op === 'set' || value.op === 'remove')) add(value.name, 'local', value.op === 'set' ? 'write' : 'remove', `${path}.name`);
      if (value.kind === 'state') effects(value.effects, `${path}.effects`);
      if (value.kind === 'overlay' && object(value.command) && value.command.command === 'show' && object(value.command.content) && value.command.content.kind === 'entryCard' && object(value.command.content.card)) returns(value.command.content.card.continuation, `${path}.command.content.card.continuation`);
    };
    if (target.kind === 'story' && 'nodes' in content) {
      content.nodes.forEach((node, index) => {
        nodeId = node.id; const path = `$.nodes[${index}]`;
        add(node.requiresFlag, 'local', 'read', `${path}.requiresFlag`);
        if (node.type === 'operation') action(node.action, `${path}.action`);
        if (node.type !== 'click') return;
        const input = node.interaction;
        if (input?.kind === 'choice') {
          rows(input.options).forEach((option, index) => {
            if (!object(option)) return;
            const optionPath = `${path}.interaction.options[${index}]`;
            condition(option.showWhen, `${optionPath}.showWhen`);
            add(option.requiresFlag, 'local', 'read', `${optionPath}.requiresFlag`);
            rows(option.marks).forEach((name, markIndex) => add(name, 'local', 'write', `${optionPath}.marks[${markIndex}]`));
          });
        }
        if (input?.kind === 'entryCard') returns(input.card?.continuation, `${path}.interaction.card.continuation`);
      });
    } else if ('triggerCondition' in content) {
      condition(content.triggerCondition, '$.triggerCondition');
      if ('block' in content) condition(content.block, '$.block');
      effects(content.completionReward?.first, '$.completionReward.first'); effects(content.completionReward?.repeat, '$.completionReward.repeat');
      content.conditionalRewards?.forEach((reward, index) => { condition(reward.condition, `$.conditionalRewards[${index}].condition`); effects(reward.effects, `$.conditionalRewards[${index}].effects`); });
      content.reactions?.forEach((reaction, index) => { condition(reaction.condition, `$.reactions[${index}].condition`); effects(reaction.effects, `$.reactions[${index}].effects`); });
      content.revealTriggers?.forEach((reveal, index) => condition(reveal.condition, `$.revealTriggers[${index}].condition`));
      returns(content.kizuna, '$.kizuna');
    }
    nodeId = undefined;
    for (const call of outgoing.get(targetKey(target)) ?? []) {
      if (call.to.kind === 'entry') {
        const key = flagImportKey(state, relations, call);
        const boundary = { key, call, included: choices[key], missing: !relationEntry(relations, call.to) };
        if (!result.boundaries.some(item => item.key === key)) result.boundaries.push(boundary);
        // Child Entry starts an isolated run. Related view may inspect its locals,
        // but only the parent's declared returnFlags are available in the parent.
        if (start.kind === 'story' && !boundary.included && !previewBoundaries) continue;
        if (start.kind === 'story' && boundary.included === false) continue;
        pending.push({ target: call.to, scope: 'child:' + targetKey(call.to), available: false });
      } else if (!available || !relevantStories || relevantStories.has(targetKey(call.to))) {
        pending.push({ target: call.to, scope, available });
      }
    }
  }
  return result;
}

export function storyFlagNames(catalog: StoryFlagCatalog, kind: StoryFlagUse['kind']): string[] {
  return [...new Set(catalog.uses.filter(use => use.kind === kind && use.available).map(use => use.name))].sort();
}

export function storyFlagRenameUses(catalog: StoryFlagCatalog, storyId: string, kind: string, name: string, scope: string, recordId?: string) {
  const own = (use: StoryFlagUse) => use.source.kind === 'story' && use.source.id === storyId
    && (!recordId || !use.source.recordId || use.source.recordId === recordId);
  const matches = catalog.uses.filter(use => use.kind === kind && use.name === name);
  const current = matches.filter(own);
  const scopes = new Set(current.map(use => use.scope));
  const locations = [...new Map(current.map(use => [use.path, use])).values()];
  return {
    locations: scopes.has(scope) ? locations : [],
    external: matches.filter(use => !own(use) && scopes.has(use.scope)),
    scopes,
  };
}

/** A child's exported local name and its caller's whitelist are separate author addresses.
 * Renaming only one side would silently change the return contract. */
export function storyFlagHasReturnContract(relations:StoryRelations,target:StoryEditorTarget,name:string):boolean {
  if(target.kind!=='story')return false;
  const entries=storyTransferContext(relations,target).entryRows.map(([entry])=>entry);
  return relations.calls.some(call=>{
    if(call.to.kind!=='entry'||!entries.some(entry=>sameStoryRelationTarget(entry,call.to)))return false;
    if(call.from.kind==='entry')return Boolean(call.path.includes('kizuna')&&relationEntry(relations,call.from)?.kizuna?.returnFlags?.includes(name));
    const index=call.path.match(/^\$\.nodes\[(\d+)\]/)?.[1];
    const node=index===undefined?undefined:relationStory(relations,call.from)?.nodes[Number(index)];
    if(node?.type==='click'&&node.interaction.kind==='entryCard')return Boolean(node.interaction.card.continuation?.returnFlags?.includes(name));
    if(node?.type==='click'&&node.interaction.kind==='kizunaCard')return storyTransferContext(relations,call.from).entryRows.some(([,entry])=>entry.kizuna?.entryId===call.to.id&&entry.kizuna.returnFlags?.includes(name));
    return Boolean(node?.type==='operation'&&node.action?.kind==='overlay'&&node.action.command.command==='show'
      &&node.action.command.content.kind==='entryCard'&&node.action.command.content.card.continuation?.returnFlags?.includes(name));
  });
}
export function renameStoryCatalogFlag(draft: StoryDraft, catalog: StoryFlagCatalog, kind: string, name: string, scope: string, next: string) {
  const { locations, scopes } = storyFlagRenameUses(catalog, draft.document.id, kind, name, scope, draft.packSource?.packRecordId ?? draft.targetPackId);
  if (!locations.length) return '本篇已找不到此标记的引用。';
  if (!next) return '请输入新的 Flag ID。';
  if (next === name) return undefined;
  if (catalog.uses.some(use => use.name === next && use.kind === kind && scopes.has(use.scope))) return '该作用域内已有同名 Flag。';
  const fields = locations.map(use => ({
    nodeId: use.nodeId!,
    path: [...use.path.replace(/^\$\.nodes\[\d+\]/, '').matchAll(/\.([^.[\]]+)|\[(\d+)\]/g)].map(match => match[1] ?? Number(match[2])),
  }));
  if (fields.some(({ nodeId, path }) => readProperty(draft, nodeId, path) !== name)) return 'Flag 的引用已变化，请重新打开重命名。';
  if (kind === 'local') {
    const result = renameStoryLocalFlag(draft, name, next, false);
    if (!result.ok) return result.reason;
  }
  for (const { nodeId, path } of fields) editProperty(draft, nodeId, path, next);
  return undefined;
}
