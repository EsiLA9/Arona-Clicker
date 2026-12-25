/** Reject retired Gameplay-B declarations, even if the document also has valid content. */
export const RETIRED_GAMEPLAY_TABLES = ['operationEvents','operationLocations','operationActions','studentOperationProfiles','operationStrategyProfiles','operationCardPools'] as const;
export function retiredGameplayField(value:object):string|undefined {
  return RETIRED_GAMEPLAY_TABLES.find(key=>Object.prototype.hasOwnProperty.call(value,key));
}
