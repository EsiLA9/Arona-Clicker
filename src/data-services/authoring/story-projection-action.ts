import { isStoryLocalFlagAction } from '../validation/story-run-flags';
import { plain, hasOwn, enums, type Obj, type StoryProjectionReader } from './story-projection-reader';
import type { StoryDefinitionReferences } from './story-projection-contract';
import type { StoryVisualProjection } from './story-projection-visual';

/** Operation kind dispatch and Presentation/Overlay commands, without handling state opcode families. */
export function createStoryActionProjection(value: unknown, refs: StoryDefinitionReferences | undefined,
  reader: Pick<StoryProjectionReader,'fail'|'object'|'string'|'number'|'bool'|'arr'|'ref'|'copyJson'>,
  visual: Pick<StoryVisualProjection,'request'|'card'|'style'|'presentation'|'content'|'theme'>,
  stateAction: (value: unknown, path: string) => Obj | undefined) {
  const { fail, object, string, number, bool, arr, ref, copyJson } = reader;
  const { request, card, style, presentation, content, theme } = visual;
  const action = (v: unknown, path: string): Obj | undefined => {
    if (!plain(v)) { fail(path, 'StoryAction 必须是对象'); return {}; }
    if (Reflect.ownKeys(v).length === 0) return undefined;
    if (v.kind === 'clearNode') {
      const x=object(v,path,['kind','storyId','nodeId'])??{};
      const storyId=string(x.storyId,`${path}.storyId`,true), nodeId=string(x.nodeId,`${path}.nodeId`,true);
      ref('stories',storyId,`${path}.storyId`,true);
      const target=storyId===(value as Obj)?.id ? (value as Obj) : refs?.stories?.get(storyId);
      if (plain(target) && (!Array.isArray(target.nodes)||!target.nodes.some(node=>plain(node)&&node.id===nodeId&&['talklet','click'].includes(String(node.type))))) fail(`${path}.nodeId`,'目标必须是现有 Talklet / Click 节点');
      return {kind:'clearNode',storyId,nodeId};
    }
    if (v.kind === 'localFlag') {
      if (!isStoryLocalFlagAction(v)) fail(path, '本次播放局部标记配置无效');
      object(v, path, v.op === 'remove' ? ['kind', 'op', 'name'] : ['kind', 'op', 'name', 'value']);
      const out: Obj = { kind: 'localFlag', op: v.op, name: string(v.name, `${path}.name`, true) };
      if (v.op === 'set') out.value = copyJson(v.value, `${path}.value`);
      return out;
    }
    if (v.kind === 'state') {
      const x = object(v, path, ['kind', 'effects']) ?? {};
      const effects = x.effects === undefined ? [] : arr(x.effects, `${path}.effects`).flatMap((item, i) => {
        const projected = stateAction(item, `${path}.effects[${i}]`);
        return projected === undefined ? [] : [projected];
      });
      if (effects.length === 0) return undefined;
      return { kind: 'state', effects };
    }
    if (v.kind === 'travel') {
      const x = object(v, path, ['kind', 'areaId', 'notice']) ?? {};
      const areaId = string(x.areaId, `${path}.areaId`, true); ref('areas', areaId, `${path}.areaId`);
      const out: Obj = { kind: 'travel', areaId };
      if (hasOwn(x, 'notice')) out.notice = bool(x.notice, `${path}.notice`);
      return out;
    }
    if (v.kind === 'entryRequest') {
      const x = object(v, path, ['kind', 'request']) ?? {};
      return { kind: 'entryRequest', request: request(x.request, `${path}.request`) };
    }
    if (v.kind === 'overlay') {
      const x = object(v, path, ['kind', 'command']) ?? {};
      return { kind: 'overlay', command: overlay(x.command, `${path}.command`) };
    }
    if (v.kind === 'presentation') {
      const x = object(v, path, ['kind', 'command']) ?? {};
      return { kind: 'presentation', command: presentationCommand(x.command, `${path}.command`) };
    }
    fail(`${path}.kind`, '未知 StoryAction 类型'); return {};
  };
  const overlay = (v: unknown, path: string): Obj => {
    if (!plain(v)) { fail(path, 'Overlay 命令必须是对象'); return {}; }
    if (v.command === 'clearAllTexts' || v.command === 'clearFlow') {
      object(v, path, ['command']); return { command: v.command };
    }
    if (v.command === 'clearId') {
      const x = object(v, path, ['command', 'id']) ?? {}; return { command: 'clearId', id: string(x.id, `${path}.id`, true) };
    }
    if (v.command !== 'show') { fail(`${path}.command`, '未知 Overlay 命令'); return {}; }
    const x = object(v, path, ['command', 'id', 'x', 'y', 'align', 'content']) ?? {};
    const out: Obj = { command: 'show', id: string(x.id, `${path}.id`, true), content: overlayContent(x.content, `${path}.content`) };
    for (const k of ['x', 'y']) if (hasOwn(x, k)) { const n = number(x[k], `${path}.${k}`); if (n < 0 || n > 1) fail(`${path}.${k}`, '坐标必须在 0 到 1 之间'); out[k] = n; }
    if (hasOwn(x, 'align')) { if (!enums(x.align, ['left', 'center', 'right'])) fail(`${path}.align`, '对齐方式无效'); else out.align = x.align; }
    return out;
  };
  const overlayContent = (v: unknown, path: string): Obj => {
    if (!plain(v)) { fail(path, 'Overlay 内容必须是对象'); return {}; }
    if (v.kind === 'text') {
      const x = object(v, path, ['kind', 'text', 'template', 'style']) ?? {};
      const out: Obj = { kind: 'text', text: string(x.text, `${path}.text`) };
      if (hasOwn(x, 'template')) { if (!enums(x.template, ['default', 'title', 'badge', 'note'])) fail(`${path}.template`, '文本模板无效'); else out.template = x.template; }
      if (hasOwn(x, 'style')) out.style = style(x.style, `${path}.style`);
      return out;
    }
    if (v.kind === 'message') {
      const x = object(v, path, ['kind', 'content', 'presentation', 'style']) ?? {};
      const out: Obj = { kind: 'message', content: content(x.content, `${path}.content`) };
      if (hasOwn(x, 'presentation')) out.presentation = presentation(x.presentation, `${path}.presentation`);
      if (hasOwn(x, 'style')) out.style = style(x.style, `${path}.style`);
      return out;
    }
    if (v.kind === 'entryCard') {
      const x = object(v, path, ['kind', 'card']) ?? {}; return { kind: 'entryCard', card: card(x.card, `${path}.card`) };
    }
    fail(`${path}.kind`, '未知 Overlay 内容类型'); return {};
  };
  const presentationCommand = (v: unknown, path: string): Obj => {
    if (!plain(v)) { fail(path, 'Presentation 命令必须是对象'); return {}; }
    if (v.command === 'openingTitle') {
      const x = object(v, path, ['command', 'title']) ?? {}; return { command: 'openingTitle', ...(hasOwn(x, 'title') ? { title: string(x.title, `${path}.title`) } : {}) };
    }
    if (v.command === 'theme') {
      const x = object(v, path, ['command', 'value']) ?? {}; return { command: 'theme', value: theme(x.value, `${path}.value`) };
    }
    if (v.command === 'setEntityPresentation' || v.command === 'clearEntityPresentation') {
      const set = v.command === 'setEntityPresentation';
      const x = object(v, path, set ? ['command', 'target', 'optionId', 'owner', 'lifetime'] : ['command', 'target', 'owner']) ?? {};
      const target = string(x.target, `${path}.target`, true); const match = /^(init|area|spot|enhancement|variant):(.+)$/.exec(target);
      if (!match) fail(`${path}.target`, '实体目标必须是已知的 type:id');
      else {
        const [, type, id] = match;
        ref(type === 'variant' ? 'characterVariants' : type === 'area' ? 'areas' : type === 'spot' ? 'spots' : type === 'enhancement' ? 'enhancements' : 'inits', id, `${path}.target`);
      }
    const out: Obj = { command: v.command, target, owner: string(x.owner, `${path}.owner`) };
      if (set) {
        const optionId = string(x.optionId, `${path}.optionId`, true); out.optionId = optionId;
        if (refs?.entityPresentationOptions) {
          const options = refs.entityPresentationOptions.get(target);
          if (!options || !options.has(optionId)) fail(`${path}.optionId`, `目标实体未定义表现选项：${optionId}`);
        }
        if (hasOwn(x, 'lifetime')) { if (!enums(x.lifetime, ['story', 'area', 'init', 'manual'])) fail(`${path}.lifetime`, '覆盖期限无效'); else out.lifetime = x.lifetime; }
      }
      return out;
    }
    fail(`${path}.command`, '未知 Presentation 命令'); return {};
  };
  return action;
}
