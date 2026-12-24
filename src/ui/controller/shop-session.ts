import type { ShopCartLine } from '../../arona-clicker/contracts/economy/shop-query';

/** Unsaved selection, scoped to the currently mounted Shop workspace. */
export class ShopSession {
  private readonly quantities = new Map<string, number>();
  private version = 0;
  get revision(): number { return this.version; }

  setQuantity(entryId: string, quantity: number): boolean {
    if (!Number.isSafeInteger(quantity) || quantity < 1 || quantity > 999) return false;
    if (this.quantities.get(entryId) !== quantity) {
      this.quantities.set(entryId, quantity);
      this.version++;
    }
    return true;
  }

  remove(entryId: string): boolean {
    if (!this.quantities.delete(entryId)) return false;
    this.version++;
    return true;
  }

  lines(): ShopCartLine[] { return [...this.quantities].map(([entryId, quantity]) => ({ entryId, quantity })); }

  clear(): void {
    if (!this.quantities.size) return;
    this.quantities.clear();
    this.version++;
  }
}
