import { isRecord } from "./map-run-facts";

function stableReceiptValue(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(stableReceiptValue);
  if (isRecord(value)) return Object.fromEntries(Object.keys(value).sort().map(key => [key, stableReceiptValue(value[key])]));
  return value;
}

export function sameReceiptValue(left: unknown, right: unknown): boolean {
  try { return JSON.stringify(stableReceiptValue(left)) === JSON.stringify(stableReceiptValue(right)); }
  catch { return false; }
}
