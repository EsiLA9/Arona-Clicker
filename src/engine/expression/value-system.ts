// ============================================================
// engine/value-system.ts — ValueExpression 求值系统
//
// 算子表驱动（BINARY_OPS / UNARY_OPS）+ source → 求值器注册表
// （模块级常量，Record 键穷尽 ValueSource 全集）：新增 source =
// ValueSource 联合加成员 + SOURCE_EVALUATORS 加一条。数据包 JSON
// 可能携带未知 source：查找失败回落 0（保持原 default 语义）。
// ============================================================

import type { WitnessWriter } from '../contracts/witness';
import { witnessNumber } from '../core/engine-witness';
import { ValueExpression, Value, ValueSource, FuncletDef, ExtraPath, ExtraValue } from '../types';
import type { ValueState } from '../contracts/state-query';
import { readLocalResourceAmount, type ReadResourceAmount } from '../contracts/resource';
import type { ValueEvaluationContext } from '../contracts/evaluation-context';
import { toNumber } from '../extra/index';

/** 二元算子表（div 有除零保护，clamp 三操作数，均走显式分支）。 */
const BINARY_OPS = {
  add: (a: number, b: number) => a + b,
  sub: (a: number, b: number) => a - b,
  mul: (a: number, b: number) => a * b,
  min: (a: number, b: number) => Math.min(a, b),
  max: (a: number, b: number) => Math.max(a, b),
  pow: (a: number, b: number) => Math.pow(a, b),
} as const;

/** 一元取整算子表。 */
const UNARY_OPS = {
  floor: (x: number) => Math.floor(x),
  ceil: (x: number) => Math.ceil(x),
  round: (x: number) => Math.round(x),
} as const;

/** 单个 source 的求值器：从状态与注入依赖读取数值。 */
type SourceEvaluator = (sys: ValueSystem, val: Value, state: ValueState, writer?: WitnessWriter) => number;

const SOURCE_EVALUATORS: Record<ValueSource, SourceEvaluator> = {
  const: (_sys, val) => Number(val.params.value ?? 0),

  res: (sys, val, state) => sys.readResourceAmount(String(val.params.resource), state),

  spotLevel: (_sys, val, state) => state.spotLevels[String(val.params.spot ?? '')] ?? 0,

  areaSpotCount: (_sys, val, state) => {
    // 计算某 Area 下已解锁的 Spot 数量
    const areaId = String(val.params.area ?? '');
    let count = 0;
    for (const [spotId, level] of Object.entries(state.spotLevels)) {
      if (spotId.startsWith(areaId) && level > 0) count++;
    }
    return count;
  },

  managerCount: (_sys, val, state) => {
    // 计算某 Init 下所有 Spot 中已被分配的 Manager 数量
    const initId = String(val.params.init ?? '');
    const managerSet = new Set<string>();
    for (const [spotId, char] of Object.entries(state.spotManagers)) {
      if (spotId.startsWith(initId) && char !== 'none') {
        managerSet.add(char);
      }
    }
    return managerSet.size;
  },

  data: (sys, val) => {
    // 读 Extra 三层合并视图并转数值（缺失 → 0）
    return toNumber(sys.extraReader(String(val.params.path ?? '')));
  },

  funclet: (sys, val, state, writer) => {
    const funcletId = String(val.params.funclet ?? '');
    const def = sys.funcletDefs.get(funcletId);
    if (!def) return 0;
    // 从 params 中提取参数 (排除 funclet key 本身)
    const args: Record<string, number | string> = {};
    for (const param of def.params) {
      const raw = val.params[param.name];
      if (raw !== undefined) {
        args[param.name] = param.type === 'number' ? Number(raw) : String(raw);
      }
    }
    return sys.evaluate({ type: 'value', value: def.calc as unknown as Value }, {
      ...state,
      flags: { ...state.flags, ...Object.fromEntries(
        Object.entries(args).map(([k, v]) => [k, String(v)])
      )},
    }, writer);
  },
};

export class ValueSystem implements ValueEvaluationContext {
  /** @internal funclet 定义表（供 SOURCE_EVALUATORS 读取；setFuncletDefs 注入）。 */
  funcletDefs: Map<string, FuncletDef>;
  /** @internal Extra 三层合并视图读取器（由 GameInstance.getExtra 提供）。 */
  extraReader: (path: ExtraPath) => ExtraValue | undefined = () => undefined;

  constructor(
    funcletDefs: Map<string, FuncletDef> = new Map(),
    readonly readResourceAmount: ReadResourceAmount = readLocalResourceAmount,
    private readonly resourceScope: (key: string) => 'account' | 'current-init' = () => 'current-init',
  ) {
    this.funcletDefs = funcletDefs;
  }

  setFuncletDefs(defs: Map<string, FuncletDef>): void {
    this.funcletDefs = defs;
  }

  /** 读取 funclet 定义（供静态分析，如产出表达式资源依赖扫描）。 */
  getFunclet(id: string): FuncletDef | undefined {
    return this.funcletDefs.get(id);
  }

  setExtraReader(reader: (path: ExtraPath) => ExtraValue | undefined): void {
    this.extraReader = reader;
  }

  /** The witness receives intermediate values from this path, never a second evaluation. */
  evaluate(expr: ValueExpression, state: ValueState, writer?: WitnessWriter): number {
    switch (expr.type) {
      case 'const':
        if (writer) writer.step({ kind: 'input', source: 'constant', value: witnessNumber(expr.value) });
        return expr.value;
      case 'value':
        return this.evaluateValue(expr.value, state, writer);
      case 'add': case 'sub': case 'mul': case 'min': case 'max': case 'pow': {
        const left = this.evaluate(expr.left, state, writer);
        const right = this.evaluate(expr.right, state, writer);
        const result = BINARY_OPS[expr.type](left, right);
        if (writer) writer.step({ kind: 'formula', op: expr.type, operands: [witnessNumber(left), witnessNumber(right)], value: witnessNumber(result) });
        return result;
      }
      case 'div': {
        const denominator = this.evaluate(expr.right, state, writer);
        if (denominator === 0) {
          if (writer) {
            writer.step({ kind: 'not-run', reason: 'zero-denominator-left' });
            writer.step({ kind: 'formula', op: 'div', operands: [witnessNumber(denominator)], value: 0 });
          }
          return 0;
        }
        const numerator = this.evaluate(expr.left, state, writer);
        const result = numerator / denominator;
        if (writer) writer.step({ kind: 'formula', op: 'div', operands: [witnessNumber(numerator), witnessNumber(denominator)], value: witnessNumber(result) });
        return result;
      }
      case 'floor': case 'ceil': case 'round': {
        const value = this.evaluate(expr.expr, state, writer);
        const result = UNARY_OPS[expr.type](value);
        if (writer) writer.step({ kind: 'formula', op: expr.type, operands: [witnessNumber(value)], value: witnessNumber(result) });
        return result;
      }
      case 'clamp': {
        const value = this.evaluate(expr.expr, state, writer);
        const lo = this.evaluate(expr.min, state, writer);
        const hi = this.evaluate(expr.max, state, writer);
        const result = Math.min(Math.max(value, lo), hi);
        if (writer) writer.step({ kind: 'formula', op: 'clamp', operands: [witnessNumber(value), witnessNumber(lo), witnessNumber(hi)], value: witnessNumber(result) });
        return result;
      }
    }
  }

  evaluateValue(val: Value, state: ValueState, writer?: WitnessWriter): number {
    const evaluator = Object.prototype.hasOwnProperty.call(SOURCE_EVALUATORS, val.source) ? SOURCE_EVALUATORS[val.source] : undefined;
    const result = evaluator ? evaluator(this, val, state, writer) : 0;
    if (writer) {
      const key = val.params.resource ?? val.params.spot ?? val.params.area ?? val.params.init ?? val.params.path ?? val.params.funclet;
      writer.step({ kind: 'input', source: val.source, ...(typeof key === 'string' ? { key } : {}),
        ...(val.source === 'res' && typeof key === 'string' ? { scope: this.resourceScope(key) } : {}), value: witnessNumber(result) });
    }
    return result;
  }
}
