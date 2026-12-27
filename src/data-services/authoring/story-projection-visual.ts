import { parseEntityId } from '../../engine/core/entity-id';
import { storyEntryType } from '../contracts/story-entry';
import { storyPerformanceIssues } from '../validation/story-performance';
import { parsePicId } from '../contracts/pic';
import { plain, hasOwn, enums, setOwn, type Obj, type StoryProjectionReader } from './story-projection-reader';
import type { StoryDefinitionReferences } from './story-projection-contract';

/** Text, presentation, pacing, entry cards and visual styles use the same field readers. */
export function createStoryVisualProjection(reader: Pick<StoryProjectionReader,'fail'|'object'|'dictionary'|'string'|'number'|'bool'|'arr'|'ref'>, refs?: StoryDefinitionReferences, cast: Obj = {}) {
  const { fail, object, dictionary, string, number, bool, arr, ref } = reader;
  const style = (v: unknown, path: string): Obj => {
    const x = object(v, path, ['font', 'fontSize', 'color', 'background', 'backgroundColor']) ?? {};
    const out: Obj = {};
    if (hasOwn(x, 'font')) { if (!enums(x.font, ['default', 'serif', 'sans', 'mono', 'handwritten'])) fail(`${path}.font`, '字体无效'); else out.font = x.font; }
    for (const k of ['fontSize', 'color', 'backgroundColor']) if (hasOwn(x, k)) out[k] = string(x[k], `${path}.${k}`);
    if (hasOwn(x, 'background')) out.background = bool(x.background, `${path}.background`);
    return out;
  };
  const presentation = (v: unknown, path: string): Obj => {
    const x = object(v, path, ['side', 'align', 'avatar', 'avatarMode']) ?? {};
    const out: Obj = {};
    if (hasOwn(x, 'side')) { if (!enums(x.side, ['left', 'right'])) fail(`${path}.side`, 'side 无效'); else out.side = x.side; }
    if (hasOwn(x, 'align')) { if (!enums(x.align, ['left', 'right', 'center'])) fail(`${path}.align`, 'align 无效'); else out.align = x.align; }
    if (hasOwn(x, 'avatar')) {
      const avatar=string(x.avatar,`${path}.avatar`);
      if(parsePicId(avatar)&&refs?.pics&&!refs.pics.has(avatar)) fail(`${path}.avatar`,`图片引用不存在：${avatar}`);
      out.avatar=avatar;
    }
    if (hasOwn(x, 'avatarMode')) { if (!enums(x.avatarMode, ['auto', 'hide', 'show'])) fail(`${path}.avatarMode`, 'avatarMode 无效'); else out.avatarMode = x.avatarMode; }
    return out;
  };
  const pacing = (v: unknown, path: string): Obj => {
    const x = object(v, path, ['typing', 'thinking']) ?? {};
    const out: Obj = {};
    for (const key of ['typing', 'thinking']) if (hasOwn(x, key)) {
      const value = number(x[key], `${path}.${key}`);
      if (value < 0) fail(`${path}.${key}`, '节奏值不能为负数');
      out[key] = value;
    }
    return out;
  };
  const appearance = (v: unknown, path: string, click: boolean): Obj => {
    const x = object(v, path, click ? ['style'] : ['template', 'style', 'presentation']) ?? {};
    const { presentation: dialogue, ...visual } = x;
    return { ...performance(visual, path, click),
      ...(hasOwn(x, 'presentation') ? { presentation: presentation(dialogue, `${path}.presentation`) } : {}) };
  };
  const performance = (v: unknown, path: string, click: boolean): Obj => {
    const x=object(v,path,click?['style','layout']:['template','style','layout','pacing'])??{};
    const { pacing: timing, ...visual } = x;
    const out:Obj={...visual};
    if (hasOwn(x,'style')) out.style=style(x.style,`${path}.style`);
    if (plain(x.layout)) {
      out.layout={...x.layout};
      if (x.layout.mode==='positioned') for (const k of ['x','y']) (out.layout as Obj)[k]=number(x.layout[k],`${path}.layout.${k}`);
    }
    for (const issue of storyPerformanceIssues(out,click)) fail(`${path}${issue.path}`,issue.message);
    if (hasOwn(x, "pacing")) out.pacing = pacing(timing, `${path}.pacing`);
    return out;
  };
  const content = (v: unknown, path: string): Obj => {
    const x = object(v, path, ['kind', 'text', 'speaker', 'displayName', 'image']) ?? {};
    if (!enums(x.kind, ['talk', 'narration'])) fail(`${path}.kind`, '正文类型无效');
    const out: Obj = { kind: x.kind, text: string(x.text, `${path}.text`) };
    if (x.kind === 'talk') {
      if (hasOwn(x, 'speaker')) {
        const speaker = string(x.speaker, `${path}.speaker`, true);
        const type = parseEntityId(speaker)?.type;
        if (type === 'variant' || type === 'npc') ref(type === 'npc' ? 'npcs' : 'characterVariants', speaker, `${path}.speaker`);
        else if (!hasOwn(cast, speaker)) fail(`${path}.speaker`, '需要变体、NPC 或本篇已声明的角色');
        out.speaker = speaker;
      }
      if (hasOwn(x, 'displayName')) out.displayName = string(x.displayName, `${path}.displayName`);
      if (hasOwn(x, 'image')) {
        const image = string(x.image, `${path}.image`);
        if (parsePicId(image) && refs?.pics && !refs.pics.has(image)) fail(`${path}.image`, `图片引用不存在：${image}`);
        out.image = image;
      }
    } else if (hasOwn(x, 'speaker') || hasOwn(x, 'displayName') || hasOwn(x, 'image')) fail(path, '旁白不允许 speaker、displayName 或 image');
    return out;
  };
  const request = (v: unknown, path: string, card = false): Obj => {
    const x = object(v, path, ['entryId', 'entryType', 'owner', 'intent']) ?? {};
    const id = string(x.entryId, `${path}.entryId`, true);
    if (!enums(x.entryType, ['active', 'passive'])) fail(`${path}.entryType`, 'Entry 类型无效');
    if (x.owner !== null && typeof x.owner !== 'string') fail(`${path}.owner`, 'owner 必须为字符串或全局 null');
    if (!enums(x.intent, ['ordinary', 'system', 'card'])) fail(`${path}.intent`, '请求意图无效');
    if (card && (x.entryType !== 'active' || x.intent !== 'card')) fail(path, '入口卡必须请求 active/card');
    if (x.entryType === 'passive' && x.intent === 'card') fail(path, 'passive Entry 不支持 card 意图');
    if (refs?.storyEntries) {
      const actual = refs.storyEntries.get(id);
      if (!actual || storyEntryType(actual) !== x.entryType) fail(`${path}.entryId`, '目标剧情入口不存在或类型不匹配');
    }
    return { entryId: id, entryType: x.entryType, owner: x.owner, intent: x.intent };
  };
  const card = (v: unknown, path: string): Obj => {
    const x = object(v, path, ['request', 'continuation', 'title', 'buttonText', 'align']) ?? {};
    const out: Obj = { request: request(x.request, `${path}.request`, true) };
    if (hasOwn(x, 'continuation')) {
      const c = { ...object(x.continuation, `${path}.continuation`, ['areaId', 'returnFlags']) };
      if (hasOwn(c, 'areaId')) { c.areaId = string(c.areaId, `${path}.continuation.areaId`, true); ref('areas', c.areaId as string, `${path}.continuation.areaId`); }
      if (hasOwn(c, 'returnFlags')) {
        if (!Array.isArray(c.returnFlags) || c.returnFlags.some(flag => typeof flag !== 'string' || !flag.trim()) || new Set(c.returnFlags).size !== c.returnFlags.length) fail(`${path}.continuation.returnFlags`, '回传标记必须是唯一的非空字符串');
      }
      out.continuation = c;
    }
    for (const k of ['title', 'buttonText']) if (hasOwn(x, k)) out[k] = string(x[k], `${path}.${k}`);
    if (hasOwn(x, 'align')) { if (!enums(x.align, ['left', 'right'])) fail(`${path}.align`, '对齐方式无效'); else out.align = x.align; }
    return out;
  };
  const transfer = (v: unknown, path: string): Obj | undefined => {
    if (plain(v) && Reflect.ownKeys(v).length === 0) return undefined;
    const x = object(v, path, ['mode', 'storyId']) ?? {};
    if (!enums(x.mode, ['goto', 'insert'])) fail(`${path}.mode`, 'Transfer 模式无效');
    const id = string(x.storyId, `${path}.storyId`, true); ref('stories', id, `${path}.storyId`, true);
    return { mode: x.mode, storyId: id };
  };
  const background = (v: unknown, path: string): Obj => {
    const keys = ['id', 'kind', 'value', 'opacity', 'position', 'size', 'repeat', 'blendMode', 'attachment', 'scale', 'rotation', 'enabled'];
    const x = object(v, path, keys) ?? {};
    if (!enums(x.kind, ['empty', 'solid', 'gradient', 'image'])) fail(`${path}.kind`, '背景类型无效');
    const out: Obj = { kind: x.kind, value: string(x.value, `${path}.value`) };
    if (hasOwn(x, 'id')) out.id = string(x.id, `${path}.id`);
    for (const k of ['opacity', 'scale', 'rotation']) if (hasOwn(x, k)) out[k] = number(x[k], `${path}.${k}`);
    for (const k of ['position', 'size', 'repeat', 'blendMode']) if (hasOwn(x, k)) out[k] = string(x[k], `${path}.${k}`);
    if (hasOwn(x, 'attachment')) { if (!enums(x.attachment, ['scroll', 'fixed', 'local'])) fail(`${path}.attachment`, 'attachment 无效'); else out.attachment = x.attachment; }
    if (hasOwn(x, 'enabled')) out.enabled = bool(x.enabled, `${path}.enabled`);
    if (x.kind === 'image' && typeof x.value === 'string' && parsePicId(x.value) && refs?.pics && !refs.pics.has(x.value)) fail(`${path}.value`, `图片引用不存在：${x.value}`);
    return out;
  };
  const theme = (v: unknown, path: string): Obj => {
    const x = object(v, path, ['colorGroupId', 'palette', 'tokens', 'nodes', 'background', 'scope', 'entityKey']) ?? {};
    const out: Obj = {};
    if (hasOwn(x, 'colorGroupId')) { const id = string(x.colorGroupId, `${path}.colorGroupId`, true); ref('colorGroups', id, `${path}.colorGroupId`); out.colorGroupId = id; }
    if (hasOwn(x, 'palette')) {
      const p = arr(x.palette, `${path}.palette`); if (p.length > 6) fail(`${path}.palette`, 'palette 最多六项');
      out.palette = p.map((a, i) => string(a, `${path}.palette[${i}]`));
    }
    for (const dictKey of ['tokens', 'nodes'] as const) if (hasOwn(x, dictKey)) {
      if (!dictionary(x[dictKey], `${path}.${dictKey}`)) out[dictKey] = {};
      else {
        const d: Obj = {};
        const themeNodes = ['primary', 'primaryStrong', 'bg', 'bgAlt', 'panel', 'panelLight', 'text', 'muted', 'line', 'active', 'highlight', 'success', 'warning', 'danger', 'accent', 'playerBubble', 'npcBubble'];
        for (const [k, a] of Object.entries(x[dictKey] as Obj)) {
          if (dictKey === 'nodes' && !themeNodes.includes(k)) fail(`${path}.nodes.${k}`, '未知主题语义节点');
          setOwn(d, k, string(a, `${path}.${dictKey}.${k}`));
        }
        out[dictKey] = d;
      }
    }
    if (hasOwn(x, 'background')) out.background = arr(x.background, `${path}.background`).map((a, i) => background(a, `${path}.background[${i}]`));
    if (hasOwn(x, 'scope')) { if (!enums(x.scope, ['ephemeral', 'area', 'student'])) fail(`${path}.scope`, '主题范围无效'); else out.scope = x.scope; }
    if (hasOwn(x, 'entityKey')) out.entityKey = string(x.entityKey, `${path}.entityKey`, true);
    const scope = x.scope ?? 'ephemeral';
    if (scope === 'ephemeral' && hasOwn(x, 'entityKey')) fail(`${path}.entityKey`, 'ephemeral 主题不能包含 entityKey');
    if (scope === 'area' || scope === 'student') {
      const expected = scope === 'area' ? /^area:(.+)$/ : /^variant:(.+)$/;
      const match = typeof x.entityKey === 'string' ? expected.exec(x.entityKey) : null;
      if (!match) fail(`${path}.entityKey`, `${scope} 主题必须引用匹配的实体`);
      else ref(scope === 'area' ? 'areas' : 'characterVariants', match[1], `${path}.entityKey`);
    }
    return out;
  };
  return { style, presentation, pacing, appearance, performance, content, request, card, transfer, theme };
}
export type StoryVisualProjection = ReturnType<typeof createStoryVisualProjection>;
