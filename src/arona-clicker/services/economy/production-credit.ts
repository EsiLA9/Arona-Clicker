/** Both the live producer and a compressed estimate use this wallet arithmetic.
 * Undefined capacity is the ordinary resource policy; a full wallet never becomes a debit. */
export function projectProductionCredit(id: string, before: number, planned: number, capacity?: number) {
  if (!Number.isFinite(before) || !Number.isFinite(planned) || planned < 0
      || (capacity !== undefined && (!Number.isFinite(capacity) || capacity < 0))) {
    throw new Error('InvalidProductionCredit:' + id);
  }
  const raw = before + planned;
  const after = capacity === undefined ? raw : Math.max(before, Math.min(capacity, raw));
  const actual = after - before;
  if (!Number.isFinite(after) || !Number.isFinite(actual) || actual < 0) throw new Error('ProductionAccountOverflow:' + id);
  return { before, after, actual, planned };
}
