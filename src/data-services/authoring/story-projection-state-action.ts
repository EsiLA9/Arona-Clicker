import { parseExtraPath } from '../../engine/extra/extra-path';
import type { WorldInformationTarget, WorldInformationTargetRef } from '../../engine/contracts/world-information';
import type { WorldInformationDef } from '../contracts/world-reveal';
import { plain, enums, type Obj, type StoryProjectionReader } from './story-projection-reader';
import type { StoryDefinitionReferences } from './story-projection-contract';
import type { StoryExpressionProjection } from './story-projection-expression';

/** Project only formal State actions, preserving each op's exact field set and diagnostics. */
export function createStoryStateActionProjection(reader: Pick<StoryProjectionReader,'fail'|'object'|'string'|'number'|'ref'|'extraValue'>,
  expressions: Pick<StoryExpressionProjection,'expression'|'numeric'>, refs?: StoryDefinitionReferences) {
  const { fail, object, string, number, ref, extraValue } = reader;
  const { expression, numeric } = expressions;
  const stateAction = (v: unknown, path: string): Obj | undefined => {
    if (!plain(v)) { fail(path, '状态动作必须是对象'); return {}; }
    if (Reflect.ownKeys(v).length === 0) return undefined;
    const op = v.op;
    const fields: Record<string, string[]> = {
      setResource: ['op', 'resourceId', 'amount'], addResource: ['op', 'resourceId', 'amount'],
      setSpotLevel: ['op', 'spotId', 'amount'], addSpotLevel: ['op', 'spotId', 'amount'],
      addEnhancement: ['op', 'enhancementId'], addItem: ['op', 'itemId', 'amount'],
      unlockInit: ['op', 'initId'], acquireAreaMap: ['op', 'mapId'], revealInformation: ['op', 'target'],
      setFlag: ['op', 'flagId', 'value'], setExtra: ['op', 'path', 'value'],
      addExtra: ['op', 'path', 'amount'], removeExtra: ['op', 'path'], grantCharacter: ['op', 'variantId'], addAffectionExp: ['op', 'variantId', 'amount'],
    };
    if (typeof op !== 'string' || !op.trim()) { fail(`${path}.op`, '请选择状态动作'); return {}; }
    if (!fields[op]) { fail(`${path}.op`, `未知 Story 状态动作：${op}`); return {}; }
    const x = object(v, path, fields[op]) ?? {};
    const out: Obj = { op };
    const stringField = (key: string, table?: keyof StoryDefinitionReferences) => {
      const id = string(x[key], `${path}.${key}`, true); if (table) ref(table, id, `${path}.${key}`); out[key] = id;
    };
    switch (op) {
      case 'setResource': case 'addResource': stringField('resourceId', 'resources'); out.amount = numeric(x.amount, `${path}.amount`); break;
      case 'setSpotLevel': case 'addSpotLevel': stringField('spotId', 'spots'); out.amount = numeric(x.amount, `${path}.amount`); break;
      case 'addEnhancement': stringField('enhancementId', 'enhancements'); break;
      case 'addItem': stringField('itemId', 'items'); out.amount = numeric(x.amount, `${path}.amount`); break;
      case 'unlockInit': stringField('initId', 'inits'); break;
      case 'acquireAreaMap': stringField('mapId', 'areaMaps'); break;
      case 'revealInformation': out.target = worldInformationTarget(x.target, `${path}.target`); break;
      case 'setFlag': stringField('flagId'); out.value = flagValue(x.value, `${path}.value`); break;
      case 'setExtra': case 'addExtra': case 'removeExtra': {
        const p = string(x.path, `${path}.path`, true); out.path = p;
        try { parseExtraPath(p); } catch (e) { fail(`${path}.path`, (e as Error).message); }
        if (op === 'setExtra') out.value = extraOrLiteral(x.value, `${path}.value`);
        if (op === 'addExtra') out.amount = numeric(x.amount, `${path}.amount`);
        break;
      }
      case 'grantCharacter': case 'addAffectionExp': stringField('variantId', 'characterVariants'); if (op === 'addAffectionExp') out.amount = numeric(x.amount, `${path}.amount`); break;
    }
    return out;
  };
  const worldInformationTarget = (v: unknown, path: string): WorldInformationTargetRef => {
    if (!plain(v)) { fail(path, '世界信息目标必须是对象'); return { entityKind: 'area', entityId: '', target: 'existence' }; }
    const allowed = v.entityKind === 'area' ? ['entityKind', 'entityId', 'target']
      : v.entityKind === 'areaMap' ? ['entityKind', 'entityId', 'target']
        : v.entityKind === 'areaMapNode' ? ['entityKind', 'mapId', 'nodeId', 'target'] : ['entityKind'];
    const x = object(v, path, allowed) ?? {};
    if (!enums(x.target, ['existence', 'name', 'utility', 'condition'])) fail(`${path}.target`, '信息面无效');
    const target = (enums(x.target, ['existence', 'name', 'utility', 'condition']) ? x.target : 'existence') as WorldInformationTarget;
    if (x.entityKind === 'area') {
      const entityId = string(x.entityId, `${path}.entityId`, true);
      ref('areas', entityId, `${path}.entityId`);
      const definition = refs?.areas?.get(entityId) as { reveal?: WorldInformationDef } | undefined;
      if (definition && definition.reveal?.[target]?.mode !== 'explicit') fail(`${path}.target`, '剧情只能授予声明为 explicit 的信息面');
      return { entityKind: 'area', entityId, target };
    }
    if (x.entityKind === 'areaMap') {
      const entityId = string(x.entityId, `${path}.entityId`, true);
      ref('areaMaps', entityId, `${path}.entityId`);
      const definition = refs?.areaMaps?.get(entityId) as { reveal?: WorldInformationDef } | undefined;
      if (definition && definition.reveal?.[target]?.mode !== 'explicit') fail(`${path}.target`, '剧情只能授予声明为 explicit 的信息面');
      return { entityKind: 'areaMap', entityId, target };
    }
    if (x.entityKind === 'areaMapNode') {
      const mapId = string(x.mapId, `${path}.mapId`, true);
      const nodeId = string(x.nodeId, `${path}.nodeId`, true);
      ref('areaMaps', mapId, `${path}.mapId`);
      const map = refs?.areaMaps?.get(mapId) as { nodes?: readonly { id: string; reveal?: WorldInformationDef }[] } | undefined;
      const node = map?.nodes?.find(item => item.id === nodeId);
      if (map && !node) fail(`${path}.nodeId`, `地图节点不存在：${nodeId}`);
      if (node && node.reveal?.[target]?.mode !== 'explicit') fail(`${path}.target`, '剧情只能授予声明为 explicit 的信息面');
      return { entityKind: 'areaMapNode', mapId, nodeId, target };
    }
    fail(`${path}.entityKind`, '世界信息目标类型无效');
    return { entityKind: 'area', entityId: '', target };
  };
  const flagValue = (v: unknown, path: string): unknown => {
    if (plain(v) && typeof v.type === 'string') return expression(v, path);
    if (typeof v === 'string' || typeof v === 'boolean') return v;
    if (typeof v === 'number') return number(v, path);
    fail(path, 'flag 值必须是字符串、数字、布尔值或数值表达式'); return null;
  };
  const extraOrLiteral = (v: unknown, path: string): unknown => {
    if (plain(v) && typeof v.t === 'string') return extraValue(v, path);
    if (plain(v) && typeof v.type === 'string') return expression(v, path);
    if (typeof v === 'string' || typeof v === 'boolean') return v;
    if (typeof v === 'number') return number(v, path);
    fail(path, 'setExtra 值必须是 ExtraValue、字面量或数值表达式'); return null;
  };
  return stateAction;
}
