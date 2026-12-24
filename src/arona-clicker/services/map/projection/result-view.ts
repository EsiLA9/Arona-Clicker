import type { MapRunFailureWorkspaceView, MapWorkspaceEdgeView } from '../../../contracts/runtime/runtime';
import { getMapDefinitionAtNode } from '../map-run-node';
import { MapRunError } from '../map-run-model';
import type { MapRunFailureResult } from '../../../contracts/map/map-run';
import type { MapContentResolver } from '../../../contracts/map/map-content-resolver';
import { projectMapNode } from './view-helpers';

export function projectFailure(result: MapRunFailureResult, rawDefinition: ReturnType<MapContentResolver['resolve']>): MapRunFailureWorkspaceView {
  const definition = rawDefinition ? getMapDefinitionAtNode(rawDefinition, result.failedNodeId) : null;
  if (!definition || definition.id !== result.mapId) {
    throw new MapRunError([`Map "${result.mapId}" is unavailable to the failure Workspace projection`]);
  }
  const failedNode = definition.nodes.find(node => node.id === result.failedNodeId);
  if (!failedNode) throw new MapRunError([`Failed Node "${result.failedNodeId}" is unavailable to the failure Workspace projection`]);
  const map = Object.freeze({
    id: definition.id,
    name: definition.name,
    startNodeId: definition.startNodeId,
    exitNodeIds: Object.freeze([...definition.exitNodeIds]),
    nodes: Object.freeze(definition.nodes.map(projectMapNode)),
    edges: Object.freeze(definition.edges.map((edge): MapWorkspaceEdgeView => Object.freeze({
      fromNodeId: edge.fromNodeId,
      toNodeId: edge.toNodeId,
    }))),
  });
  const partyHp = Object.freeze(definition.initialPartyHp.map(hp => Object.freeze({
    characterId: hp.characterId,
    currentHp: 0 as const,
    maxHp: hp.maxHp,
  })));
  return Object.freeze({ kind: 'failure' as const, result, map, failedNodeTitle: failedNode.title, partyHp });
}
