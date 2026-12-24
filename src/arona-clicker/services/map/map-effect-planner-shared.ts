import type { MapEffectActorIdentity, MapEffectHpState, MapEffectPlannerOptions, MapEncounterStatusInstance } from '../../contracts/map/map-effects';

export class MapEffectPlanError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'MapEffectPlanError';
  }
}

export const identityKey = (identity: MapEffectActorIdentity) => `${identity.kind}:${identity.id}`;
const statusSourceKey = (source: NonNullable<MapEffectPlannerOptions['input']['sourceIdentity']>, actionId: string): string => {
  switch (source.kind) {
    case 'partyCharacter':
    case 'enemy': return JSON.stringify([source.kind, source.id, actionId]);
    case 'ability': return JSON.stringify([source.kind, source.actionId, actionId]);
    case 'item': return JSON.stringify([source.kind, source.actionId, source.itemId, actionId]);
  }
};
export const statusInstanceKey = (status: MapEncounterStatusInstance): string => JSON.stringify([
  status.holder.kind,
  status.holder.id,
  status.statusId,
  statusSourceKey(status.source, status.actionId),
]);
export function validLocalId(value: unknown): value is string {
  return typeof value === 'string' && value.trim().length > 0;
}

export function validHp(hp: MapEffectHpState | undefined, identity: MapEffectActorIdentity, actionId: string): MapEffectHpState {
  if (!hp || !Number.isSafeInteger(hp.current) || !Number.isSafeInteger(hp.cap)
    || hp.current < 0 || hp.cap <= 0 || hp.current > hp.cap) {
    throw new MapEffectPlanError(`Action "${actionId}" has no valid HP/cap for ${identity.kind} "${identity.id}"`);
  }
  return hp;
}
