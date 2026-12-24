import { type MapCardActionChoice, resolveMapCardEffects } from './map-card-effects';
import type { MapRunEncounterProgramScope, MapRunEncounterProgramVisit, MapRunEncounterSettlementResourceChange } from '../../contracts/map/map-run';
import type { MapEffectTraceEntry, MapEffectResourceLedgerEntry, MapEffectProgramSourceIdentity, MapEffectActorIdentity } from '../../contracts/map/map-effects';
import type { MapRunCardRef } from '../../contracts/map/map-cards';

import { MapRunError, type MapRunSlot } from './map-run-model';

import { freezeProgramTraceEntry, freezeProgramSource } from './map-run-snapshot';

type Encounter = NonNullable<MapRunSlot['run']['activeEncounter']>;
type CardPlan = ReturnType<typeof resolveMapCardEffects>;
export function createGroupedTrace(slot: MapRunSlot, encounter: Encounter, activeCardChoices: readonly MapCardActionChoice[], cardPlan: CardPlan) {
  const effectScope: MapRunEncounterProgramScope = Object.freeze({
    runId: slot.run.runId,
    mapId: slot.run.mapId,
    nodeId: encounter.nodeId,
    activityId: encounter.activityId ?? null,
    round: encounter.round,
  });
  const programVisits: MapRunEncounterProgramVisit[] = [];
  const programTrace: MapEffectTraceEntry[] = [];
  const programResourceEntries = new WeakMap<MapRunEncounterSettlementResourceChange, MapEffectResourceLedgerEntry>();
  const attachProgramResourceEntry = (change: MapRunEncounterSettlementResourceChange, entry: MapEffectResourceLedgerEntry) => {
    programResourceEntries.set(change, entry);
  };
  const recordProgramResourceSettlement = (
    change: MapRunEncounterSettlementResourceChange,
    before: number,
    after: number,
  ) => {
    if (change.kind !== 'effect') return;
    const entry = programResourceEntries.get(change);
    if (!entry) return;
    const visit = [...programVisits].reverse().find(candidate => candidate.sourceKey === entry.sourceKey
      && candidate.actionId === entry.actionId && candidate.path === entry.path);
    if (!visit) throw new MapRunError(['Program resource has no matching source visit']);
    programTrace.push(freezeProgramTraceEntry({
      sourceKey: entry.sourceKey,
      source: visit.source,
      actionId: entry.actionId,
      path: entry.path,
      op: 'resourceSettlement',
      mode: 'program',
      identity: entry.identity,
      account: entry.account,
      resourceId: entry.resourceId,
      intentDelta: entry.delta,
      before,
      after,
      delta: after - before,
    }));
  };
  const recordProgramVisit = (
    source: MapEffectProgramSourceIdentity,
    sourceKey: string,
    actionId: string,
    path: string,
    kind: 'prepare' | 'statement' | 'condition',
  ) => {
    if (programVisits.length >= 4096) throw new MapRunError(['the Encounter program visit budget exceeds 4096']);
    programVisits.push(Object.freeze({ sourceKey, source: freezeProgramSource(source), actionId, path, kind, mode: 'program' }));
  };
  const cardReceiverFor = (targetCard: MapRunCardRef): MapEffectActorIdentity | null => {
    let rawIdentity: unknown;
    try { rawIdentity = JSON.parse(targetCard.id); } catch { return null; }
    if (!Array.isArray(rawIdentity) || rawIdentity.length !== 4) return null;
    const [zone, rawKind, id, actionId] = rawIdentity;
    if ((zone !== 'hand' && zone !== 'playerCommand') || typeof id !== 'string' || typeof actionId !== 'string'
      || (rawKind !== 'partyCharacter' && rawKind !== 'enemy')) return null;
    const choice = activeCardChoices.find(candidate => {
      const ownerMatches = rawKind === 'partyCharacter'
        ? 'characterId' in candidate && candidate.characterId === id
        : 'enemyId' in candidate && candidate.enemyId === id;
      const zoneMatches = zone === 'playerCommand'
        ? candidate.overrideKind === 'playerCommand'
        : candidate.overrideKind !== 'playerCommand';
      return ownerMatches && candidate.actionId === actionId && zoneMatches;
    });
    return choice ? { kind: rawKind, id } : null;
  };
  const appendPrepareMetadata = (
    metadata: ReturnType<typeof resolveMapCardEffects>['prepareMetadata'][number],
    cardPlan: ReturnType<typeof resolveMapCardEffects>,
  ) => {
    const targetCard = cardPlan.targets.get(metadata.sourceKey);
    if (!targetCard) throw new MapRunError([`Action "${metadata.actionId}" has no resolved prepare CardRef`]);
    const source: MapEffectProgramSourceIdentity = metadata.source;
    recordProgramVisit(source, metadata.sourceKey, metadata.actionId, metadata.effectPath, 'prepare');
    programTrace.push(freezeProgramTraceEntry({
      sourceKey: metadata.sourceKey,
      source,
      actionId: metadata.actionId,
      path: metadata.effectPath,
      op: 'discountSCost',
      mode: 'program',
      amount: metadata.leaf.amount,
      targetCard,
      receiver: cardReceiverFor(targetCard),
    }));
  };
  for (const metadata of cardPlan.prepareMetadata) appendPrepareMetadata(metadata, cardPlan);

  return { effectScope, programVisits, programTrace, recordProgramVisit, attachProgramResourceEntry, recordProgramResourceSettlement, appendPrepareMetadata };
}
export type GroupedTrace = ReturnType<typeof createGroupedTrace>;
