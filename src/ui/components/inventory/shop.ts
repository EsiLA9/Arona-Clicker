import type { Amount } from '../../../arona-clicker/contracts/economy/payment';
export function exactPrice(amount: Amount, quantity = 1): string {
  const units = (BigInt(amount.units) * BigInt(quantity)).toString();
  if (!amount.scale) return units;
  const padded = units.padStart(amount.scale + 1, '0');
  const whole = padded.slice(0, -amount.scale);
  const small = padded.slice(-amount.scale).replace(/0+$/, '');
  return small ? whole + '.' + small : whole;
}
