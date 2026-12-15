/** 数值机制与数据声明共用的资源数量值对象。 */
export interface ResourceAmount {
  resourceId: string;
  amount: number;
}

/** A value read belongs to its supplied state, not to the currently active window. */
export interface ResourceBalanceView {
  readonly resources: Readonly<Record<string, number>>;
  readonly globalResources?: Readonly<Record<string, number>>;
}

export type ReadResourceAmount = (resourceId: string, state: ResourceBalanceView) => number;

/** Default for independent mechanics with a single account. */
export const readLocalResourceAmount: ReadResourceAmount = (resourceId, state) => state.resources[resourceId] ?? 0;
