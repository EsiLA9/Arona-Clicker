import type { MapRun, MapRunEncounterCommitPreview, MapRunEncounterDraftToken } from '../../../contracts/map/map-run';
import type {
  MapRunEncounterWorkspaceView,
  MapRunQuery,
  MapRunWorkspaceView,
  MapWorkspaceEdgeView,
} from '../../../contracts/runtime/runtime';
import { isGameplayMapEdgeConditionSatisfied } from '../map-edge-conditions';
import { projectMapRelations } from '../map-relation-projector';
import type { MapRunCardInstance, MapRunCardRef } from '../../../contracts/map/map-cards';
import type { GameplayBActionPreview } from '../gameplay-b-action-preview-resolver';
import type { MapContentResolver } from '../../../contracts/map/map-content-resolver';
import type { MapEntryView } from '../../../contracts/map/map-entry';
import { projectCurrentMapEncounter, projectEncounterWorkspace } from './encounter-view';
import { projectEncounterSources, type SourceItemView } from './source-view';
import { projectActivities, projectShop } from './activity-view';
import { projectFailure } from './result-view';
import { projectMapNode } from './view-helpers';

interface MapProjectionContext {
  owner: Pick<MapRunQuery, 'getFieldTrip' | 'getCards' | 'resolveCardReference' | 'getResult' | 'getFailureResult'> & {
    getSnapshot(expectedRunId?: string): MapRun | null;
    previewActions(runId: string): GameplayBActionPreview | null;
    previewEncounterCommit(runId: string): MapRunEncounterCommitPreview | null;
    previewActionReplacement(runId: string, charId: string, actionId: string, draft: MapRunEncounterDraftToken): GameplayBActionPreview;
  };
  resolve: MapContentResolver['resolve'];
  readItem(id: string): SourceItemView | undefined;
  itemName(id: string): string | undefined;
}

// One context and one definition per synchronous read. Replacing the owner
// affects the next query, including after Init and Load.
export function createMapWorkspaceQuery(
  read: () => MapProjectionContext,
  getEntryView: (mapId: string) => MapEntryView,
  getFieldTripParty:MapRunQuery['getFieldTripParty']=()=>[],
): MapRunQuery {
  return Object.freeze({
    getEntryView,
    getFieldTrip:(runId?:string)=>read().owner.getFieldTrip(runId),
    getFieldTripParty,
    getCards: (runId: string) => read().owner.getCards(runId),
    resolveCardReference: (ref: MapRunCardRef) => read().owner.resolveCardReference(ref),
    getSnapshot: () => read().owner.getSnapshot(),
    getResult: (runId: string) => read().owner.getResult(runId),
    getFailureResult: (runId: string) => read().owner.getFailureResult(runId),
    getFailureWorkspaceView: (runId: string) => {
      const { owner, resolve } = read();
      const result = owner.getFailureResult(runId);
      return result ? projectFailure(result, resolve(result.mapId)) : null;
    },
    getCurrentEncounter: () => {
      const { owner, resolve } = read();
      const run = owner.getSnapshot();
      return run ? projectCurrentMapEncounter(run, resolve(run.mapId)) : null;
    },
    getWorkspaceView: (runId: string) => readWorkspace(read(), runId),
    previewSources: (runId: string) => {
      const { owner, resolve, readItem } = read();
      const run = owner.getSnapshot(runId);
      return run ? projectEncounterSources(run, resolve(run.mapId), readItem) : null;
    },
    previewReplacement: (runId: string, characterId: string, actionId: string, draft: MapRunEncounterDraftToken) => {
      const context = read();
      const { owner, resolve } = context;
      const preview = owner.previewActionReplacement(runId, characterId, actionId, draft);
      const run = owner.getSnapshot(runId)!;
      const definition = resolve(run.mapId)!;
      const actionPreview = encounterWorkspace(context, run, definition, owner.getCards(runId), preview);
      return Object.freeze(projectMapRelations({ run, actionPreview, currentEncounter: null, sourcePreview: null }, definition)
        .filter(row => row.source.kind === 'preparedAction' && row.source.id === characterId)
        .map(row => Object.freeze({ ...row, phase: 'replacementPreview' as const })));
    },
  });
}

function encounterWorkspace(
  { owner, itemName }: MapProjectionContext, run: MapRun,
  definition: NonNullable<ReturnType<MapContentResolver['resolve']>>,
  cards: readonly MapRunCardInstance[], replacement?: GameplayBActionPreview,
): MapRunEncounterWorkspaceView | null {
  if (!run.activeEncounter) return null;
  return projectEncounterWorkspace(run, definition, cards, replacement ?? owner.previewActions(run.runId),
    owner.previewEncounterCommit(run.runId), itemName);
}

function readWorkspace(context: MapProjectionContext, runId: string): MapRunWorkspaceView | null {
  const { owner, resolve, readItem } = context;
  const run = owner.getSnapshot(runId);
  if (!run) {
    const result = owner.getResult(runId);
    if (result) return Object.freeze({ kind: 'success' as const, result });
    const failure = owner.getFailureResult(runId);
    return failure ? projectFailure(failure, resolve(failure.mapId)) : null;
  }
  const definition = resolve(run.mapId);
  if (!definition || definition.id !== run.mapId) return null;

  const map = Object.freeze({
    id: definition.id,
    name: definition.name,
    startNodeId: definition.startNodeId,
    exitNodeIds: Object.freeze([...definition.exitNodeIds]),
    nodes: Object.freeze(definition.nodes.map(projectMapNode)),
    edges: Object.freeze(definition.edges.map((edge): MapWorkspaceEdgeView => Object.freeze({
      fromNodeId: edge.fromNodeId,
      toNodeId: edge.toNodeId,
      ...(edge.condition === undefined ? {} : {
        condition: Object.freeze({
          ...edge.condition,
          satisfied: isGameplayMapEdgeConditionSatisfied(edge.condition, run),
        }),
      }),
    }))),
  });
  const cards = owner.getCards(runId);
  const actionPreview = encounterWorkspace(context, run, definition, cards);

  const workspace = {
    kind: 'active' as const,
    cards,
    run,
    map,
    currentEncounter: projectCurrentMapEncounter(run, definition),
    activities: projectActivities(run, definition),
    shop: projectShop(run, definition),
    actionPreview,
    sourcePreview: projectEncounterSources(run, definition, readItem),
  };
  return Object.freeze({ ...workspace, relations: projectMapRelations(workspace, definition) });
}
