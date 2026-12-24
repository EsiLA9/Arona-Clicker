import { RegistryError } from './registry-error';
import { isRecord } from './plain-record';
import type { MilestoneListenerDef } from '../contracts/datapack';
import { describeEffectOperation } from '../../engine/contracts/effect-runtime';

export function validateCommandEffects(effects: unknown, path: string, storyEntryIds: ReadonlySet<string>): void {
  if (effects === undefined) return;
  if (!Array.isArray(effects)) throw new RegistryError(`${path} must be an effect array`);
  for (const [index, effect] of effects.entries()) {
    const op = isRecord(effect) ? effect.op : undefined;
    const spec = describeEffectOperation(op);
    if (!spec || spec.dispatch === 'story-operation' || spec.dispatch === 'timed-grant'
      || spec.dispatch === 'affector-declaration' || spec.dispatch === 'unavailable') {
      throw new RegistryError(`${path}[${index}] op "${String(op)}" requires a different domain owner`);
    }
    if (spec.dispatch === 'story-request' && (typeof effect.target !== 'string' || !storyEntryIds.has(effect.target))) {
      throw new RegistryError(`${path}[${index}] unknown Story Entry "${String(effect.target)}"`);
    }
  }
}

export function validateMilestoneListenerEffects(listener: MilestoneListenerDef): void {
  const effects: unknown = listener.then;
  if (!Array.isArray(effects)) {
    throw new RegistryError(`MilestoneListener "${listener.id}" then 必须是效果数组`);
  }
  for (const [index, effect] of effects.entries()) {
    const op = isRecord(effect) ? effect.op : undefined;
    if (!describeEffectOperation(op)?.milestone) {
      throw new RegistryError(`MilestoneListener "${listener.id}" then[${index}] op "${String(op)}" is not executable in milestone listener context`);
    }
  }
}

/** Shape validation shared by Story authoring and the editor policy DSL; no Registry context. */
interface EffectListProblem {
  readonly code: 'invalid-field';
  readonly path: string;
  readonly message: string;
}

function invalidEffect(path: string, message: string): EffectListProblem {
  return { code: 'invalid-field', path, message };
}

export function validateEffectList(value: unknown, path: string): EffectListProblem | undefined {
  if (!Array.isArray(value)) return invalidEffect(path, '效果必须是数组');
  for (let index = 0; index < value.length; index += 1) {
    const item = value[index];
    const itemPath = `${path}[${index}]`;
    if (!isRecord(item)) return invalidEffect(itemPath, '效果必须是对象');
    if (!describeEffectOperation(item.op)?.editor) return invalidEffect(`${itemPath}.op`, `不支持的效果 op：${String(item.op)}`);
    if (typeof item.target !== 'string') return invalidEffect(`${itemPath}.target`, '效果 target 必须是字符串');
    if (item.value === undefined || item.value === null) return invalidEffect(`${itemPath}.value`, '效果 value 不能为空');
  }
  return undefined;
}
