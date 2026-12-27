import type { StoryDef } from '../contracts/story';
import { validateStoryNodeStructure } from '../validation/story-node-structure';
import { isStoryCardGradient } from '../validation/story-card-gradient';
import { validStoryFlagName } from '../validation/story-run-flags';
import { parseEntityId } from '../../engine/core/entity-id';
import type { StoryDefinitionReferences, StoryDefinitionProjectionResult } from './story-projection-contract';
export type { StoryDefinitionReferences, StoryDefinitionProjectionResult } from './story-projection-contract';
import { createStoryProjectionReader, plain, hasOwn, setOwn, enums, type Obj } from './story-projection-reader';
import { createStoryExpressionProjection } from './story-projection-expression';
import { createStoryVisualProjection } from './story-projection-visual';
import { createStoryStateActionProjection } from './story-projection-state-action';
import { createStoryActionProjection } from './story-projection-action';

export function isValidOrdinaryClickButtonText(value: unknown): value is string {
  return typeof value === 'string' && Boolean(value.trim());
}

export function ordinaryClickButtonTextIssues(value: unknown): { path: string; message: string; nodeId?: string }[] {
  if (!plain(value) || !Array.isArray(value.nodes)) return [];
  return value.nodes.flatMap((node, index) => {
    if (!plain(node) || node.type !== 'click' || !plain(node.interaction) || node.interaction.kind !== 'button'
      || isValidOrdinaryClickButtonText(node.interaction.text)) return [];
    return [{ path: `nodes[${index}].interaction.text`, message: '必须是非空字符串',
      ...(typeof node.id === 'string' ? { nodeId: node.id } : {}) }];
  });
}

/** Remove retired Click-attached reply content from cloned legacy definitions and drafts. */
export function stripLegacyStoryReplies(value: unknown): boolean {
  if (!plain(value) || !Array.isArray(value.nodes)) return false;
  let changed = false;
  for (const node of value.nodes) {
    if (!plain(node) || node.type !== 'click' || !plain(node.interaction)) continue;
    const interaction = node.interaction;
    if (interaction.kind === 'button' && hasOwn(interaction, 'reply')) {
      delete interaction.reply;
      changed = true;
    } else if (interaction.kind === 'choice' && Array.isArray(interaction.options)) {
      for (const option of interaction.options) {
        if (plain(option) && hasOwn(option, 'reply')) {
          delete option.reply;
          changed = true;
        }
      }
    }
  }
  return changed;
}

/** Strictly rebuild the current StoryDef contract. No source object is modified or spread into output. */
export function projectStoryDefinition(value: unknown, refs?: StoryDefinitionReferences,
  view?: { readonly allowEmptyButtonText?: boolean }): StoryDefinitionProjectionResult {
  const issues: { path: string; message: string }[] = [];
  const fail = (path: string, message: string): void => { issues.push({ path, message }); };
  const reader = createStoryProjectionReader(value, refs, fail);
  const { object, dictionary, string, number, arr, ref, extraValue } = reader;
  const expressions = createStoryExpressionProjection(reader);
  const { conditionGroup } = expressions;
  const cast: Obj = {};
  const visual = createStoryVisualProjection(reader, refs, cast);
  const { performance, appearance, presentation, content, pacing, card, transfer } = visual;
  const stateAction = createStoryStateActionProjection(reader, expressions, refs);
  const action = createStoryActionProjection(value, refs, reader, visual, stateAction);
  const root = object(value, '$', ['id', 'name', 'publicDescription', 'cardGradient', 'initId', 'hierarchyString', 'directoryId', 'startContext', 'nodes', 'cast', 'extra']) ?? {};
  if (hasOwn(root, 'cast')) {
    for (const [key, raw] of Object.entries(dictionary(root.cast, 'cast') ?? {})) {
      const path = 'cast.' + key;
      if (!/^[a-z][a-z0-9_-]*$/.test(key)) fail(path, '本篇角色 ID 无效');
      const member = object(raw, path, ['name', 'avatar', 'source', 'concealed']) ?? {};
      const result: Obj = {};
      if (hasOwn(member, 'source')) {
        const source = string(member.source, path + '.source', true);
        const type = parseEntityId(source)?.type;
        if (type !== 'variant' && type !== 'npc') fail(path + '.source', '来源必须为完整变体或 NPC ID');
        else ref(type === 'npc' ? 'npcs' : 'characterVariants', source, path + '.source');
        result.source = source;
      }
      if (hasOwn(member, 'concealed')) result.concealed = reader.bool(member.concealed, path + '.concealed');
      if (!result.source || result.concealed || hasOwn(member, 'name')) result.name = string(member.name, path + '.name', true);
      if (hasOwn(member, 'avatar')) {
        result.avatar = string(member.avatar, path + '.avatar', true);
        presentation({ avatar: result.avatar }, path);
      }
      setOwn(cast, key, result);
    }
  }
  const id = string(root.id, 'id', true);
  if (parseEntityId(id)?.type !== 'story') fail('id', '需要有效的 Story ID');
  const name = string(root.name, 'name', true);
  const initId = hasOwn(root, 'initId') ? string(root.initId, 'initId', true) : undefined;
  if (initId !== undefined) {
    if (parseEntityId(initId)?.type !== 'init') fail('initId', '需要有效的 Init ID');
    else ref('inits', initId, 'initId');
  }
  let startContext: Obj = {};
  if (plain(root.startContext) && root.startContext.type === 'area') {
    const context = object(root.startContext, 'startContext', ['type', 'areaId']) ?? {};
    const areaId = string(context.areaId, 'startContext.areaId', true);
    ref('areas', areaId, 'startContext.areaId');
    startContext = { type: 'area', areaId };
  } else if (plain(root.startContext) && root.startContext.type === 'chara') {
    const context = object(root.startContext, 'startContext', ['type', 'characterId']) ?? {};
    const characterId = string(context.characterId, 'startContext.characterId', true);
    ref('characterVariants', characterId, 'startContext.characterId');
    startContext = { type: 'chara', characterId };
  } else fail('startContext', '需要明确的 Area 或 Chara 起始场景');
  const emptyPayloadNode = (node: Obj, type: 'operation' | 'transfer', payloadKey: 'action' | 'transfer'): boolean => {
    if (node.type !== type || typeof node.id !== 'string' || !/^[A-Za-z][A-Za-z0-9_-]{0,63}$/.test(node.id) || hasOwn(node, 'requiresFlag')) return false;
    const keys = Reflect.ownKeys(node);
    if (keys.some(key => typeof key !== 'string' || !Object.prototype.propertyIsEnumerable.call(node, key)
      || !['id', 'type', payloadKey].includes(key))) return false;
    if (!hasOwn(node, payloadKey) || node[payloadKey] === undefined) return true;
    const payload = node[payloadKey];
    return plain(payload) && Reflect.ownKeys(payload).length === 0;
  };
  const emptyStateOperation = (node: Obj): boolean => {
    if (node.type !== 'operation' || typeof node.id !== 'string' || !/^[A-Za-z][A-Za-z0-9_-]{0,63}$/.test(node.id) || hasOwn(node, 'requiresFlag')) return false;
    const nodeKeys = Reflect.ownKeys(node);
    if (nodeKeys.some(key => typeof key !== 'string' || !Object.prototype.propertyIsEnumerable.call(node, key)
      || !['id', 'type', 'action'].includes(key))) return false;
    const value = node.action;
    if (!plain(value) || value.kind !== 'state') return false;
    const actionKeys = Reflect.ownKeys(value);
    return !actionKeys.some(key => typeof key !== 'string' || !Object.prototype.propertyIsEnumerable.call(value, key)
      || !['kind', 'effects'].includes(key));
  };
  const nodes = arr(root.nodes, 'nodes').flatMap((nodeValue, index) => {
    const p = `nodes[${index}]`;
    if (!plain(nodeValue)) { fail(p, 'StoryNode 必须是对象'); return [{} as Obj]; }
    const type = nodeValue.type;
    const common = ['id', 'type', 'requiresFlag'];
    const base = { id: string(nodeValue.id, `${p}.id`, true), type } as Obj;
    if (hasOwn(nodeValue, 'requiresFlag')) {
      const flag = string(nodeValue.requiresFlag, `${p}.requiresFlag`, true);
      if (!validStoryFlagName(flag)) fail(`${p}.requiresFlag`, 'requiresFlag 必须是非空局部标记名');
      base.requiresFlag = flag;
    }
    if (type === 'moveToArea' || type === 'moveToCharaspace') {
      const key = type === 'moveToArea' ? 'areaId' : 'characterId';
      const x = object(nodeValue, p, [...common, key]) ?? {};
      base[key] = string(x[key], `${p}.${key}`, true);
      ref(type === 'moveToArea' ? 'areas' : 'characterVariants', base[key] as string, `${p}.${key}`);
      return [base];
    }
    if (type === 'talklet') {
      const x = object(nodeValue, p, [...common, 'content', 'presentation', 'pacing', 'appearance', 'performance']) ?? {};
      base.content = content(x.content, `${p}.content`);
      if (hasOwn(x,'performance')) base.performance=performance(x.performance,`${p}.performance`,false);
      if (hasOwn(x,'appearance')) base.appearance=appearance(x.appearance,`${p}.appearance`,false);
      if (hasOwn(x, 'presentation')) base.presentation = presentation(x.presentation, `${p}.presentation`);
      if (hasOwn(x, 'pacing')) base.pacing = pacing(x.pacing, `${p}.pacing`);
      return base;
    }
    if (type === 'click') {
      const x = object(nodeValue, p, [...common, 'interaction', 'appearance', 'performance']) ?? {};
      if (hasOwn(x,'performance')) base.performance=performance(x.performance,`${p}.performance`,true);
      if (hasOwn(x,'appearance')) base.appearance=appearance(x.appearance,`${p}.appearance`,true);
      base.interaction = interaction(x.interaction, `${p}.interaction`); return base;
    }
    if (type === 'operation') {
      if (emptyPayloadNode(nodeValue, 'operation', 'action')) return [];
      const x = object(nodeValue, p, [...common, 'action']) ?? {};
      const projected = action(x.action, `${p}.action`);
      if (projected === undefined) {
        if (emptyStateOperation(nodeValue)) return [];
        fail(`${p}.action`, 'Operation 必须配置非空动作'); return [base];
      }
      base.action = projected; return [base];
    }
    if (type === 'transfer') {
      if (emptyPayloadNode(nodeValue, 'transfer', 'transfer')) return [];
      const x = object(nodeValue, p, [...common, 'transfer']) ?? {};
      const projected = transfer(x.transfer, `${p}.transfer`);
      if (projected === undefined) { fail(`${p}.transfer`, 'Transfer 必须配置目标'); return [base]; }
      base.transfer = projected; return [base];
    }
    fail(`${p}.type`, '未知 StoryNode 类型'); return [base];
  });
  function interaction(v: unknown, path: string): Obj {
    if (!plain(v)) { fail(path, 'Click interaction 必须是对象'); return {}; }
    if (v.kind === 'button') {
      // `reply` is a retired author field. Accept old documents at the boundary, but never project it.
      const x = object(v, path, ['kind', 'text', 'press', 'reply', 'result']) ?? {};
      const text = string(x.text, `${path}.text`);
      if (!view?.allowEmptyButtonText && typeof x.text === 'string' && !isValidOrdinaryClickButtonText(text)) fail(`${path}.text`, '必须是非空字符串');
      const out: Obj = { kind: 'button', text };
      if (hasOwn(x, 'press') && !(plain(x.press) && Reflect.ownKeys(x.press).length === 0)) {
        const press = object(x.press, `${path}.press`, ['base', 'rand']) ?? {};
        const base = number(press.base, `${path}.press.base`); if (!Number.isSafeInteger(base) || base < 1) fail(`${path}.press.base`, '必须是正安全整数');
        const pressOut: Obj = { base };
        if (hasOwn(press, 'rand')) { const rand = number(press.rand, `${path}.press.rand`); if (!Number.isSafeInteger(rand) || rand < 0) fail(`${path}.press.rand`, '必须是非负安全整数'); else if (Number.isSafeInteger(base) && !Number.isSafeInteger(base + Math.max(rand - 1, 0))) fail(`${path}.press`, '总按击数超出安全整数范围'); pressOut.rand = rand; }
        out.press = pressOut;
      }
      if (hasOwn(x, 'result')) fail(`${path}.result`, '按钮不再支持 result；请改用后续 Operation、Transfer 或移动节点');
      return out;
    }
    if (v.kind === 'choice') {
      const x = object(v, path, ['kind', 'options', 'sharedActions']) ?? {};
      if (hasOwn(x, 'sharedActions')) fail(`${path}.sharedActions`, 'Choice 不再支持 sharedActions');
      const out: Obj = { kind: 'choice', options: arr(x.options, `${path}.options`).map((optionValue, i) => {
        const p = `${path}.options[${i}]`;
        const option = object(optionValue, p, ['id', 'text', 'showWhen', 'requiresFlag', 'marks', 'reply', 'condition', 'result']) ?? {};
        if (hasOwn(option, 'condition')) fail(`${p}.condition`, 'Choice option 不再支持 condition，请使用 showWhen');
        if (hasOwn(option, 'result')) fail(`${p}.result`, 'Choice option 不再支持 result；请使用 marks 与独立后续节点');
        const o: Obj = { id: string(option.id, `${p}.id`, true), text: string(option.text, `${p}.text`) };
        if (hasOwn(option, 'showWhen')) o.showWhen = conditionGroup(option.showWhen, `${p}.showWhen`);
        if (hasOwn(option, 'requiresFlag')) {
          const flag = string(option.requiresFlag, `${p}.requiresFlag`, true);
          if (!validStoryFlagName(flag)) fail(`${p}.requiresFlag`, 'requiresFlag 必须是非空局部标记名');
          o.requiresFlag = flag;
        }
        if (hasOwn(option, 'marks')) o.marks = arr(option.marks, `${p}.marks`).map((mark, j) => {
          const flag = string(mark, `${p}.marks[${j}]`, true);
          if (!validStoryFlagName(flag)) fail(`${p}.marks[${j}]`, '选择标记必须是非空局部标记名');
          return flag;
        });
        return o;
      }) };
      return out;
    }
    if (v.kind === 'entryCard') {
      const x = object(v, path, ['kind', 'card']) ?? {}; return { kind: 'entryCard', card: card(x.card, `${path}.card`) };
    }
    if (v.kind === 'kizunaCard') {
      const x = object(v, path, ['kind', 'buttonText']) ?? {};
      return { kind: 'kizunaCard', ...(hasOwn(x, 'buttonText') ? { buttonText: string(x.buttonText, `${path}.buttonText`, true) } : {}) };
    }
    if (v.kind === 'areaContinue') {
      const x = object(v, path, ['kind', 'areaId', 'buttonText']) ?? {};
      const areaId = string(x.areaId, `${path}.areaId`, true);
      ref('areas', areaId, `${path}.areaId`);
      return { kind: 'areaContinue', areaId, ...(hasOwn(x, 'buttonText') ? { buttonText: string(x.buttonText, `${path}.buttonText`, true) } : {}) };
    }
    fail(`${path}.kind`, '未知 Click interaction 类型'); return {};
  }
  const out: Obj = { id, name, startContext, nodes, ...(hasOwn(root, 'cast') ? {cast} : {}) };
  if (initId !== undefined) out.initId = initId;
  if (hasOwn(root, 'publicDescription')) {
    const description = string(root.publicDescription, 'publicDescription');
    if (description.trim()) out.publicDescription = description;
  }
  if (hasOwn(root, 'cardGradient')) {
    if (isStoryCardGradient(root.cardGradient)) out.cardGradient = root.cardGradient;
    else fail('cardGradient', '渐变起色和止色必须为 #RRGGBB');
  }
  if (hasOwn(root, 'directoryId')) out.directoryId = string(root.directoryId, 'directoryId', true);
  if (hasOwn(root, 'hierarchyString')) out.hierarchyString = string(root.hierarchyString, 'hierarchyString', true);
  if (hasOwn(root, 'extra')) {
    const e = extraValue(root.extra, 'extra');
    if (plain(e) && e.t !== 'dict') fail('extra', 'Story extra 必须是 dict');
    out.extra = e;
  }
  // Node identity and click-specific rules are checked against the reconstructed document.
  if (issues.length === 0) {
    const structure = validateStoryNodeStructure(out as unknown as StoryDef);
    for (const issue of structure.issues) fail(issue.path, issue.message);
  }
  if (issues.length) return { ok: false, issues };
  return { ok: true, story: out as unknown as StoryDef };
}
