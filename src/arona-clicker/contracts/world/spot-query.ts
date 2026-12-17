import type { PaymentOptionView } from '../../services/economy/payment-service';

export type SpotPaymentAction = 'unlock' | 'upgrade';

export type GrowthEstimate =
  | Readonly<{ kind: 'ready' }>
  | Readonly<{ kind: 'ticks'; ticks: number; milliseconds: number }>
  | Readonly<{ kind: 'unknown'; reason: 'condition' | 'invalid-price' | 'variable-price' | 'item-shortage'
    | 'variable-rate' | 'zero-rate' | 'outside-estimate' }>;

export interface SpotGrowthPreview {
  readonly action: SpotPaymentAction;
  readonly level: number;
  readonly targetLevel: number;
  readonly blockedBy: 'cap' | 'condition' | 'no-route' | null;
  /** Facility layer and total amount reaching wallets are separate projections. */
  readonly yields: Readonly<Record<string, number>>;
  readonly worldRates: Readonly<Record<string, number>>;
  readonly nextYields?: readonly Readonly<{ resourceId: string; current: number; next: number; delta: number }>[];
  readonly options: readonly Readonly<{ quote: PaymentOptionView; estimate: GrowthEstimate }>[];
}

export interface SpotQueryPort {
  getGrowthPreview(spotId: string): SpotGrowthPreview | null;
  getEffectiveMaxLevel(spotId: string): number | undefined;
  getPaymentOptions(spotId: string, action: SpotPaymentAction): readonly PaymentOptionView[];
}
