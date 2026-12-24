import type { Value, ValueExpression } from '../contracts/expression';
import { ANY_RESOURCE_INPUT, type ResourceInput } from '../contracts/resource-input';

// ---- 内部：表达式输入资源提取 ----

/** Resource IDs are canonical account inputs. Unknown Funclet dependencies remain conservative. */
function valueResourceDeps(val: Value, out: Set<ResourceInput>): void {
  // shortcut: funclets invalidate on any resource change until their dependencies are indexed.
  if (val.source === 'funclet') out.add(ANY_RESOURCE_INPUT);
  if (val.source !== 'res') return;
  const id = String(val.params.resource ?? '');
  if (id) out.add(id);
}

/** ValueExpression 的资源依赖（类型化遍历，funclet 参数为字面量不展开其 calc）。 */
function exprResourceDeps(expr: ValueExpression, out: Set<ResourceInput>): void {
  switch (expr.type) {
    case 'const':
      return;
    case 'value':
      valueResourceDeps(expr.value, out);
      return;
    case 'floor':
    case 'ceil':
    case 'round':
      exprResourceDeps(expr.expr, out);
      return;
    case 'clamp':
      exprResourceDeps(expr.expr, out);
      exprResourceDeps(expr.min, out);
      exprResourceDeps(expr.max, out);
      return;
    default:
      exprResourceDeps(expr.left, out);
      exprResourceDeps(expr.right, out);
  }
}

/** ValueExpression 的资源依赖集合（区记录 / flows 动态值登记定向失效用）。 */
export function exprResourceDepsOf(expr: ValueExpression): Set<ResourceInput> {
  const out = new Set<ResourceInput>();
  exprResourceDeps(expr, out);
  return out;
}
