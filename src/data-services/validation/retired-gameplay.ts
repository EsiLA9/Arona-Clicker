import type { Datapack } from '../contracts/datapack';

/** Reject retired Gameplay-B declarations, even if the document also has valid content. */
export const RETIRED_GAMEPLAY_TABLES = ['operationEvents','operationLocations','operationActions','studentOperationProfiles','operationStrategyProfiles','operationCardPools'] as const;
export function retiredGameplayField(value:object):string|undefined {
  return RETIRED_GAMEPLAY_TABLES.find(key=>Object.prototype.hasOwnProperty.call(value,key));
}

/** Known retired declarations, shared by strict content validation and sealed startup recovery. */
export function retiredGameplayIssue(dp: Datapack): string | undefined {
  const retired = retiredGameplayField(dp);
  if (retired) return '已退役的 Gameplay B 声明：' + retired + '，请使用 maps.fieldTrip。';
  for (const spot of dp.spots ?? []) for (const [index, fn] of (spot.functionalities ?? []).entries()) {
    if (['operationEntry', 'variantTrainingEntry'].includes(fn.kind)) {
      return `Spot "${spot.id}" functionalities[${index}].kind 已退役：${fn.kind}`;
    }
  }
  // Older base@1.0.3 snapshots allowed implicit purchase everywhere or an Init host.
  for (const enhancement of dp.enhancements ?? []) {
    const host: { kind?: string } | undefined = enhancement.attachment;
    if (host === undefined || host?.kind === 'init') {
      return `Enhancement "${enhancement.id}" attachment 已退役：${host ? 'Init 归属' : '未指定归属'}，请指定星图、Area 或 Spot`;
    }
  }
  return undefined;
}
