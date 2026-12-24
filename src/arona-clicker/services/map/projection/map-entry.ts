import type { MapEntryPartyMemberView, MapEntryView, MapRunEntrySnapshot } from '../../../contracts/map/map-entry';
import type { MapRun } from '../../../contracts/map/map-run';
import type { MapContentResolver } from '../../../contracts/map/map-content-resolver';
import type { MapRunSlot } from '../map-run-model';
import { getMapDefinitionAtNode, nodeActivities } from '../map-run-node';
import { partyHpCaps } from '../map-run-resources';
import { snapshotOf } from '../map-run-snapshot';

export function projectActiveMapEntry(slot: MapRunSlot | null, expectedRunId: string): MapRunEntrySnapshot | null {
  if (!slot || slot.run.runId !== expectedRunId || slot.run.status !== 'inProgress') return null;
  const node = slot.definition.nodes.find(candidate => candidate.id === slot.run.currentNodeId);
  if (!node) return null;
  const run = snapshotOf(slot.run);
  const caps = partyHpCaps(getMapDefinitionAtNode(slot.definition, run.currentNodeId), run.party);
  if (caps.size !== run.party.length) return null;
  const partyHp = Object.freeze(run.party.map(member => {
    const current = run.partyHp.find(row => row.characterId === member.characterId);
    const maxHp = caps.get(member.characterId);
    if (!current || maxHp === undefined) return null;
    return Object.freeze({ characterId: member.characterId, currentHp: current.currentHp, maxHp });
  }));
  if (partyHp.some(row => row === null)) return null;
  const activities = nodeActivities(node);
  const activeActivity = run.activeActivity;
  const activity = activeActivity
    ? Object.freeze({
        kind: activeActivity.kind,
        position: activeActivity.index + 1,
        total: activities.length,
      })
    : undefined;
  const entryInfo = slot.definition.entryInfo
    ? Object.freeze({
        ...(slot.definition.entryInfo.description === undefined ? {} : { description: slot.definition.entryInfo.description }),
        ...(slot.definition.entryInfo.tips === undefined ? {} : { tips: Object.freeze([...slot.definition.entryInfo.tips]) }),
      })
    : undefined;
  return Object.freeze({
    run,
    mapName: slot.definition.name,
    ...(entryInfo ? { entryInfo } : {}),
    currentNodeTitle: node.title,
    partyHp: partyHp as readonly { readonly characterId: string; readonly currentHp: number; readonly maxHp: number }[],
    ...(activity ? { activity } : {}),
    ...(run.activeEncounter ? { round: run.activeEncounter.round } : {}),
  });
}

interface EntrySources {
  resolve: MapContentResolver['resolve'];
  partyAdmission(ids: readonly string[]): MapEntryPartyMemberView[];
  activeRun(): MapRun | null;
  entry(runId: string): MapRunEntrySnapshot | null;
  admittedMember(characterId: string, variantId: string): MapEntryPartyMemberView;
}

/** A detached read model: looking at a map never admits a party or opens a run. */
export function createMapEntryQuery(sources: EntrySources): (mapId: string) => MapEntryView {
  return mapId => projectMapEntry(mapId, sources);
}

function projectMapEntry(mapId: string, sources: EntrySources): MapEntryView {
  const definition = sources.resolve(mapId);
  if (!definition || definition.id !== mapId) {
    return Object.freeze({
      mapId,
      name: null,
      mode: 'unavailable',
      reason: 'map-not-found',
      partyMode: 'fixed',
      party: Object.freeze([]),
      playerCost: null,
      actorResources: Object.freeze([]),
      teamResources: Object.freeze([]),
    });
  }

  const entryInfo = definition.entryInfo
    ? Object.freeze({
        ...(definition.entryInfo.description === undefined ? {} : { description: definition.entryInfo.description }),
        ...(definition.entryInfo.tips === undefined ? {} : { tips: Object.freeze([...definition.entryInfo.tips]) }),
      })
    : undefined;
  const initialHpByCharacter = new Map(definition.initialPartyHp.map(row => [row.characterId, row]));
  const freshParty = sources.partyAdmission(definition.partyCharacterIds).map(member => {
    const hp = initialHpByCharacter.get(member.characterId);
    return Object.freeze({
      ...member,
      ...(hp ? { initialHp: hp.initialHp, maxHp: hp.maxHp } : {}),
    });
  });
  const actorResources = Object.freeze((definition.initialActorResources ?? []).map(row => Object.freeze({
    characterId: row.characterId,
    resourceId: row.resourceId,
    value: row.value,
  })));
  const teamResources = Object.freeze((definition.initialTeamResources ?? []).map(row => Object.freeze({
    resourceId: row.resourceId,
    value: row.value,
  })));
  const activeRun = sources.activeRun();

  if (activeRun?.mapId === mapId) {
    const snapshot = sources.entry(activeRun.runId);
    if (!snapshot || snapshot.run.mapId !== mapId) {
      return Object.freeze({
        mapId,
        name: definition.name,
        ...(entryInfo ? { entryInfo } : {}),
        mode: 'unavailable',
        reason: 'run-content-unavailable',
        partyMode: 'fixed',
        party: Object.freeze([]),
        playerCost: null,
        actorResources: Object.freeze([]),
        teamResources: Object.freeze([]),
      });
    }
    const hpByCharacter = new Map(snapshot.partyHp.map(row => [row.characterId, row]));
    const party = Object.freeze(snapshot.run.party.map(member => Object.freeze({
      ...sources.admittedMember(member.characterId, member.variantId),
      ...(hpByCharacter.has(member.characterId) ? {
        currentHp: hpByCharacter.get(member.characterId)!.currentHp,
        maxHp: hpByCharacter.get(member.characterId)!.maxHp,
      } : {}),
    })));
    return Object.freeze({
      mapId,
      name: snapshot.mapName,
      ...(snapshot.entryInfo ? { entryInfo: snapshot.entryInfo } : {}),
      mode: 'resume',
      partyMode: 'fixed',
      party,
      playerCost: snapshot.run.playerCost,
      actorResources: Object.freeze(snapshot.run.actorResources.map(row => Object.freeze({ ...row }))),
      teamResources: Object.freeze(snapshot.run.teamResources.map(row => Object.freeze({ ...row }))),
      progress: Object.freeze({
        runId: snapshot.run.runId,
        currentNodeId: snapshot.run.currentNodeId,
        currentNodeTitle: snapshot.currentNodeTitle,
        ...(snapshot.activity ? { activity: snapshot.activity } : {}),
        ...(snapshot.round === undefined ? {} : { round: snapshot.round }),
      }),
    });
  }

  if (activeRun) {
    const blockingSnapshot = sources.entry(activeRun.runId);
    return Object.freeze({
      mapId,
      name: definition.name,
      ...(entryInfo ? { entryInfo } : {}),
      mode: 'blocked',
      reason: 'other-map-active',
      ...(blockingSnapshot ? { blockedByMapName: blockingSnapshot.mapName } : { blockedByMapName: activeRun.mapId }),
      partyMode: 'fixed',
      party: Object.freeze(freshParty),
      playerCost: definition.initialPlayerCost,
      actorResources,
      teamResources,
    });
  }

  const partyEligible = freshParty.every(member => member.admission === 'admitted');
  return Object.freeze({
    mapId,
    name: definition.name,
    ...(entryInfo ? { entryInfo } : {}),
    mode: partyEligible ? 'fresh' : 'blocked',
    ...(partyEligible ? {} : { reason: 'party-ineligible' as const }),
    partyMode: 'fixed',
    party: Object.freeze(freshParty),
    playerCost: definition.initialPlayerCost,
    actorResources,
    teamResources,
  });
}
