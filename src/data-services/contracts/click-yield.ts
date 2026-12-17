/** A single bounded deterministic grant, not a rate, timer, script or client-provided amount. */
export function isClickYieldAmount(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value) && value > 0 && value <= Number.MAX_SAFE_INTEGER;
}

const allowed = new Set(['id', 'kind', 'requiresOwned', 'condition', 'resource', 'amount']);

export function clickYieldIssue(row: Readonly<Record<string, unknown>>, duplicate: boolean) {
  if (typeof row.id !== 'string' || !row.id || row.id.trim() !== row.id || duplicate) {
    return { field: 'id', message: '点击功能需要唯一且非空的 ID。' };
  }
  if (typeof row.resource !== 'string' || !row.resource || row.resource.trim() !== row.resource) {
    return { field: 'resource', message: '请选择已声明的采集资源。' };
  }
  if (!isClickYieldAmount(row.amount)) {
    return { field: 'amount', message: '每次采集必须是有上限的正数常量。' };
  }
  const extra = Object.keys(row).find(key => !allowed.has(key));
  return extra ? { field: extra, message: '点击采集不接受持续产出、场景或其他功能的参数。' } : undefined;
}

export function findClickYieldIssue(rows: unknown, placement: 'spot' | 'enhancement') {
  if (!Array.isArray(rows)) return;
  for (const [index, row] of rows.entries()) {
    if (!row || typeof row !== 'object' || row.kind !== 'clickYield') continue;
    if (placement === 'enhancement') return { index, field: 'kind', message: '点击采集应直接声明在所在设施，不由强化附加。' };
    const issue = clickYieldIssue(row, rows.some((other, j) => j !== index && other?.id === row.id));
    if (issue) return { index, ...issue };
  }
}
