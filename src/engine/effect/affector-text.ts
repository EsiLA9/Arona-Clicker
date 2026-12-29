// ============================================================
// engine/affector-text.ts — Affector 通用展示文本转换
//
// 把 AffectorBundle / entry / Effect 全量转成人类可读文本：
// - describeEffect 对 EffectOp 做 exhaustive switch（新增 op 未处理时编译报错）；
// - describeValue 覆盖 ValueExpression 全部 source 与 ExtraValue 全部变体；
// - 纯函数、不依赖 DOM：UI（tooltip / 效果追踪面板）与测试共用同一实现。
//
// 名称解析通过 nameOf 回调注入（即 UIContext.nameOf / displayName），
// 引擎层不耦合具体显示名服务。
// ============================================================

import type { Effect, ValueExpression, Value, ExtraValue } from '../types';
import type { ZoneModifierDecl } from '../expression/tag-effect';
import type { AffectorBundle, AffectorEffect, AffectorCapability } from '../contracts/affector';
import type { ChatTextEffectValue } from '../contracts/chat-presentation';

export type NameResolver = (type: string, id: string) => string;

const VALUE_PRECEDENCE: Readonly<Record<ValueExpression['type'], number>> = {
  add: 1, sub: 1, mul: 2, div: 2, min: 4, max: 4, pow: 3,
  const: 4, value: 4, floor: 4, ceil: 4, round: 4, clamp: 4,
};

function valueExpressionText(
  expr: ValueExpression,
  nameOf: NameResolver,
  parentType?: ValueExpression['type'],
  side?: 'left' | 'right',
): string {
  const wrap = (child: ValueExpression, childSide: 'left' | 'right') => valueExpressionText(child, nameOf, expr.type, childSide);
  let text: string;
  switch (expr.type) {
    case 'const': text = String(expr.value); break;
    case 'value': text = describeValue(expr.value, nameOf); break;
    case 'mul': text = `${wrap(expr.left, 'left')}×${wrap(expr.right, 'right')}`; break;
    case 'div': text = `${wrap(expr.left, 'left')}÷${wrap(expr.right, 'right')}`; break;
    case 'add': text = `${wrap(expr.left, 'left')}+${wrap(expr.right, 'right')}`; break;
    case 'sub': text = `${wrap(expr.left, 'left')}-${wrap(expr.right, 'right')}`; break;
    case 'min': text = `min(${valueExpressionText(expr.left, nameOf)}, ${valueExpressionText(expr.right, nameOf)})`; break;
    case 'max': text = `max(${valueExpressionText(expr.left, nameOf)}, ${valueExpressionText(expr.right, nameOf)})`; break;
    case 'pow': text = `${wrap(expr.left, 'left')}^${wrap(expr.right, 'right')}`; break;
    case 'floor': text = `⌊${valueExpressionText(expr.expr, nameOf)}⌋`; break;
    case 'ceil': text = `⌈${valueExpressionText(expr.expr, nameOf)}⌉`; break;
    case 'round': text = `round(${valueExpressionText(expr.expr, nameOf)})`; break;
    case 'clamp': text = `clamp(${valueExpressionText(expr.expr, nameOf)}, ${valueExpressionText(expr.min, nameOf)}, ${valueExpressionText(expr.max, nameOf)})`; break;
  }
  if (!parentType || VALUE_PRECEDENCE[expr.type] >= VALUE_PRECEDENCE[parentType]) {
    if (!parentType) return text;
    const samePrecedence = VALUE_PRECEDENCE[expr.type] === VALUE_PRECEDENCE[parentType];
    const needsRightGrouping = side === 'right' && ['sub', 'div', 'pow'].includes(parentType);
    const needsLeftGrouping = side === 'left' && parentType === 'pow';
    return samePrecedence && (needsRightGrouping || needsLeftGrouping) ? `(${text})` : text;
  }
  return `(${text})`;
}

/** ValueExpression → 保留运算结构的紧凑展示文本。 */
export function describeValueExpression(expr: ValueExpression, nameOf: NameResolver): string {
  return valueExpressionText(expr, nameOf);
}

/** 单个 Value → 展示文本（覆盖全部 ValueSource）。 */
export function describeValue(val: Value, nameOf: NameResolver): string {
  const p = val.params ?? {};
  switch (val.source) {
    case 'const': return String(p.value ?? 0);
    case 'res': return nameOf('resource', String(p.resource ?? ''));
    case 'spotLevel': return `${nameOf('spot', String(p.spot ?? ''))}等级`;
    case 'areaSpotCount': return `${nameOf('area', String(p.area ?? ''))}设施数`;
    case 'funclet': return `函数 ${String(p.funclet ?? '')}(...)`;
    case 'data': return `数据 ${String(p.path ?? '')}`;
    default: return '?';
  }
}

/** ExtraValue → 紧凑展示文本（覆盖全部变体）。 */
export function describeExtraValue(value: ExtraValue): string {
  switch (value.t) {
    case 'int':
    case 'float':
    case 'str':
    case 'bool': return String(value.v);
    case 'list': return `[${value.v.map(describeExtraValue).join(', ')}]`;
    case 'dict': return `{${Object.entries(value.v).map(([k, v]) => `${k}: ${describeExtraValue(v)}`).join(', ')}}`;
    default: return '?';
  }
}

/** 效果值 → 文本（数字/字面量直出；表达式/结构化值走专用渲染）。 */
function describeEffectValue(effect: Effect, nameOf: NameResolver): string {
  const value = effect.value;
  if (typeof value === 'number' || typeof value === 'boolean') return String(value);
  if (typeof value === 'string') return value;
  if (typeof value === 'object' && 't' in value) return describeExtraValue(value as ExtraValue);
  if (typeof value === 'object' && value !== null && 'text' in value) return String((value as ChatTextEffectValue).text);
  return describeValueExpression(value as ValueExpression, nameOf);
}

/**
 * 单条效果 → 展示文本。
 * exhaustive：EffectOp 新增成员时此处编译报错，强制补全文案。
 */
export function describeEffect(effect: Effect, nameOf: NameResolver): string {
  const target = effect.target;
  const valueText = describeEffectValue(effect, nameOf);
  switch (effect.op) {
    case 'setResource': return `${nameOf('resource', target)} 设为 ${valueText}`;
    case 'addResource': return `获得 ${nameOf('resource', target)} +${valueText}`;
    case 'setSpotLevel': return `${nameOf('spot', target)} 等级设为 ${valueText}`;
    case 'addSpotLevel': return `${nameOf('spot', target)} 等级 +${valueText}`;
    case 'addEnhancement': return `获得强化「${nameOf('enh', valueText)}」`;
    case 'addItem': return `获得物品 ${nameOf('item', target)} ×${valueText}`;
    case 'loot': return `掉落表 ${target}（当前未接入执行）`;
    case 'unlockInit': return `解锁世界线 ${nameOf('init', valueText)}`;
    case 'setFlag': return `标记 ${target} = ${valueText}`;
    case 'applyAffector': return `下一帧起生效：${target}`;
    case 'triggerStory': return `触发剧情 ${nameOf('story', target)}`;
    case 'travelToArea': return `移动至区域 ${nameOf('area', target)}`;
    case 'setSpotMaxLevel': return `${nameOf('spot', target)} 等级上限 → ${valueText}`;
    case 'removeSpotMaxLevel': return `解除 ${nameOf('spot', target)} 等级上限`;
    case 'setExtra': return `设置数据 ${target} = ${valueText}`;
    case 'addExtra': return `数据 ${target} +${valueText}`;
    case 'removeExtra': return `移除数据 ${target}`;
    case 'grantCharacter': return `获得学生「${nameOf('character', target)}」`;
    case 'addAffectionExp': return `${nameOf('character', target)} 好感 +${valueText}`;
    case 'setTheme': {
      const theme = effect.value;
      if (typeof theme === 'object' && theme !== null && !Array.isArray(theme)) {
        const group = 'colorGroupId' in theme && typeof theme.colorGroupId === 'string' ? `色彩组 ${theme.colorGroupId}` : '自定义覆盖';
        return `临时主题：${group}`;
      }
      return '临时主题';
    }
    case 'setEntityPresentation': {
      const value = effect.value;
      const optionId = typeof value === 'object' && value !== null && !Array.isArray(value) && 'optionId' in value && typeof value.optionId === 'string'
        ? value.optionId
        : '未指定选项';
      return `切换实体表现：${target} → ${optionId}`;
    }
    case 'clearEntityPresentation': return `清理实体表现覆盖：${target}`;
    case 'clearAllChatFlow': return `清理聊天流`;
    case 'showChatText': {
      const value = effect.value;
      if (typeof value === 'object' && value !== null && !Array.isArray(value) && 'talklet' in value && value.talklet && typeof value.talklet === 'object') {
        const talklet = value.talklet as { characterId?: unknown; speaker?: unknown; displayName?: unknown; text?: unknown };
        return `演出对话「${String(talklet.displayName ?? talklet.speaker ?? talklet.characterId ?? '')}：${String(talklet.text ?? '')}」@${target}`;
      }
      return `演出文本「${valueText}」@${target}`;
    }
    case 'clearIdChatFlow': return `擦除演出文本 ${target}`;
    case 'clearAllChatText': return `清空全部演出文本`;
    case 'showOpeningTitle': return `呼出开幕标题「${valueText}」`;
    case 'acquireAreaMap': return `获得区域地图 ${target}`;
    case 'revealInformation': return '获知一项区域地图信息';
    default: {
      // 穷尽性守卫：EffectOp 新增成员而未补文案时编译报错
      const never: never = effect.op;
      void never;
      return effect.op;
    }
  }
}

/** 条件 → 文本（由调用方注入，引擎层不复制条件文案逻辑）。 */
export interface DescribeOptions {
  /** 条件描述器（如 tooltip 的 describeCondition）。缺省 = 不展示条件前缀。 */
  tagName?: (tag:import('../core/tag').TagPath)=>string;
  /** Author views may inspect target IDs; player views must not expose hidden destination identity. */
  revealGrantTarget?: boolean;
  describeCondition?: (condition: import('../types').ConditionGroup) => string;
}

/** A Zone declaration is a real installed modifier, not an immediate Effect.
 * Keep its scope, resource restriction and kind rather than pretending an empty
 * effects array means no behavior. */
export function describeZoneModifier(mod:ZoneModifierDecl,nameOf:NameResolver,opts:DescribeOptions={}):string{
  const kinds={spot:'设施',area:'区域',init:'世界线',enhancement:'强化',global:'全局'} as const;
  const target=mod.target.kind==='tag'?(opts.tagName?.(mod.target.tag)??mod.target.tag.join(' / '))+' 标签'
    :mod.target.ref.kind==='global'?'全局':mod.target.ref.id==='*'?'全部'+kinds[mod.target.ref.kind]:nameOf(mod.target.ref.kind,mod.target.ref.id);
  const scope=target+(mod.resource?' · '+nameOf('resource',mod.resource):'')+' 产出';
  const value=typeof mod.value==='number'?String(mod.value):describeValueExpression(mod.value,nameOf);
  switch(mod.category){
    case 'flat':return scope+' 固定加成 '+value;
    case 'mul':return scope+' ×'+value;
    case 'custom':return scope+' 独立倍率 ×'+value;
    case 'bound':return scope+' 限制 '+(mod.min!==undefined?'下限 '+mod.min:'')+(mod.min!==undefined&&mod.max!==undefined?' · ':'')+(mod.max!==undefined?'上限 '+mod.max:'');
  }
}
function describeCapability(grant: AffectorCapability, opts: DescribeOptions): string {
  if (grant.kind === 'service') return grant.id === 'user-theme.editor' ? '开放主题编辑权限' : '开放服务：' + grant.id;
  if(grant.kind==='functionality')return '临时提供操作：'+grant.definition.kind;
  if(grant.kind==='information')return '临时提供信息：'+({existence:'存在',name:'名称',utility:'用途',condition:'条件'}[grant.target.target]);
  return '开放星图访问权限' + (opts.revealGrantTarget ? '：' + grant.graphId + ' / ' + grant.nodeId : '');
}
/** Affector entry → 「【条件】效果1；效果2；每 Tick 资源 +v」。 */
export function describeAffectorEntry(
  entry: Pick<AffectorEffect,'condition'|'effects'|'flows'|'zoneModifiers'|'perTickEffects'|'capabilities'|'areaConnections'|'areaTransitNetworks'>,
  nameOf: NameResolver,
  opts: DescribeOptions = {},
): string {
  const body = [
    ...entry.effects.map(effect => describeEffect(effect, nameOf)),
    ...(entry.perTickEffects??[]).map(effect=>'每 Tick '+describeEffect(effect,nameOf)),
    ...(entry.zoneModifiers??[]).map(mod=>describeZoneModifier(mod,nameOf,opts)),
    ...(entry.areaConnections??[]).map(edge=>'开放区域通行：'+nameOf('area',edge.fromAreaId)+(edge.direction==='twoWay'?' ↔ ':' → ')+nameOf('area',edge.toAreaId)),
    ...(entry.areaTransitNetworks??[]).map(network=>'开放交通网络：'+network.name),
    ...(entry.capabilities??[]).map(grant=>describeCapability(grant,opts)),
    ...(entry.flows ?? []).map(flow =>
      `每 Tick ${nameOf('resource', flow.resource)} +${typeof flow.value === 'number' ? String(flow.value) : describeValueExpression(flow.value, nameOf)}`,
    ),
  ].join('；') || '(无效果)';
  const gate = entry.condition ? opts.describeCondition?.(entry.condition) ?? '条件满足时' : undefined;
  return gate ? `【${gate}】${body}` : body;
}

/** 一组内联规则，每条写成一行。 */
export function describeAffectorBundle(
  pack: Pick<AffectorBundle,'capabilities'> & { entries: Pick<AffectorEffect,'label'|'condition'|'effects'|'flows'|'zoneModifiers'|'perTickEffects'|'capabilities'|'areaConnections'|'areaTransitNetworks'>[] },
  nameOf: NameResolver,
  opts: DescribeOptions = {},
): string[] {
  const lines = pack.entries.map(entry => describeAffectorEntry(entry, nameOf, opts)).filter(line=>line!=='(无效果)');
  if (pack.capabilities?.length) {
    const gate=pack.entries.every(entry=>entry.condition) ? '【任一组内条件满足时】' : '';
    lines.push(...pack.capabilities.map(grant=>gate+describeCapability(grant,opts)));
  }
  return lines;
}
