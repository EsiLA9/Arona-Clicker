const quantity = new Intl.NumberFormat('zh-CN', { maximumFractionDigits: 6 });

/** Retain fractions and meaningful tiny non-zero amounts; never round a live price down to an integer. */
export function formatEconomyAmount(value: number): string {
  if (!Number.isFinite(value)) return '—';
  if (value !== 0 && Math.abs(value) < 0.0000005) return value.toExponential(3);
  return quantity.format(value);
}
