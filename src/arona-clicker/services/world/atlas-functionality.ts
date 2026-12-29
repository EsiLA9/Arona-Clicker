import type { AreaMapNodeFunction } from '../../../data-services/contracts/area-map';
import type { Registry } from '../../../data-services/registry/registry';
import type { FunctionalityIdentity, SourcedFunctionality } from '../../../engine/contracts/functionality-identity';
import { ownFunctionalities, functionalityActionId } from '../../../engine/contracts/functionality-identity';
import type { AffectorQueryPort } from '../../contracts/runtime/affector-query';
import type { Condition, ConditionGroup } from '../../../engine/types/expression';
import { interactionAvailability } from '../../../engine/visibility/interaction-availability';
import { existenceMet, unlockMet } from '../../../engine/visibility/reveal';
import type { PlayerState } from '../../types/state';
import { queryInformationReveal } from './information-reveal-domain';

type GrantReader = Pick<AffectorQueryPort,'getActiveGraphCapabilitySources'|'getActiveProvidedFunctions'|'getActiveInformationCapabilitySources'>;
export type AtlasSelectionKind = 'init' | 'global-enh';

/** The same local action can occur on several nodes. A supplied address is
 * exact; target-only requests still need a live entrance when atlas content
 * exists. In a standalone world without an atlas the ordinary target gate
 * remains valid. This checks admission, not prices or ownership. */
export function atlasSelectionAllowed(registry: Registry, state: PlayerState, grants: GrantReader,
  evaluate: (expr: Condition | ConditionGroup) => boolean, kind: AtlasSelectionKind, entityId: string,
  selection?: FunctionalityIdentity): boolean {
  const init = kind === 'init' ? registry.inits.get(entityId) : undefined;
  const enhancement = kind === 'global-enh' ? registry.enhancements.get(entityId) : undefined;
  const entity = init ?? enhancement;
  if (!entity || enhancement && enhancement.attachment?.kind !== 'global') return false;
  const owned = kind === 'init' ? state.unlockedInits.includes(entityId) : state.unlockedEnhancements.includes(entityId);
  if (!owned && (!existenceMet(entity.revealTriggers,evaluate) || !unlockMet(entity.revealTriggers,evaluate))) return false;
  const root = [...registry.areaMaps.values()].find(map => map.type === 'atlas' && map.atlasRoot);
  if (!root) return selection === undefined;
  const subject = selection?.host;
  if (selection && subject?.kind !== 'mapNode') return false;
  const temporary = grants.getActiveInformationCapabilitySources?.();
  const known = (key: Parameters<typeof queryInformationReveal>[2]) =>
    queryInformationReveal(registry,state,key,state.activeInit,{},new Set(),temporary).status.startsWith('known-');
  const authorized = grants.getActiveGraphCapabilitySources?.();
  const targetMatches=(definition:AreaMapNodeFunction) => kind === 'init'
    ? definition.kind === 'selectInit' && definition.initId === entityId
    : definition.kind === 'selectEnhancement' && definition.enhancementId === entityId;
  for (const map of registry.areaMaps.values()) {
    if (map.type !== 'atlas' || subject?.kind === 'mapNode' && subject.mapId !== map.id) continue;
    const access = map.id === root.id || (authorized?.get(map.id) ?? []).some(grant => map.nodes.some(node => node.id === grant.nodeId &&
      known({entityKind:'areaMapNode',mapId:map.id,nodeId:node.id,target:'existence'})));
    if (!access || !known({entityKind:'areaMap',entityId:map.id,target:'existence'}) || map.openCondition&&!evaluate(map.openCondition)) continue;
    for (const node of map.nodes) {
      if (subject?.kind === 'mapNode' && subject.nodeId !== node.id) continue;
      const host={kind:'mapNode' as const,mapId:map.id,nodeId:node.id};
      const rows: SourcedFunctionality<AreaMapNodeFunction>[] = ownFunctionalities(host,node.functionalities);
      for(const row of grants.getActiveProvidedFunctions?.(host)??[]) if(row.host.kind==='mapNode') rows.push({identity:row.identity,definition:row.definition as AreaMapNodeFunction});
      if (rows.some(row => targetMatches(row.definition) &&
        (!selection || row.identity.source.kind===selection.source.kind && functionalityActionId(row.identity)===functionalityActionId(selection)) &&
        interactionAvailability({exists:true,disclosed:['existence','name','utility'].every(target => known({entityKind:'areaMapNode',mapId:map.id,nodeId:node.id,target:target as 'existence'|'name'|'utility'})),
          conditionMet:!row.definition.condition||evaluate(row.definition.condition)}).state==='available')) return true;
    }
    // Root-only derived entrance: the root projection adds it only where no
    // native declaration already claims the target. No caller can invent a
    // derived entrance in a child atlas or for a hidden authored root node.
    if (map.id===root.id && !map.nodes.some(n => (n.functionalities??[]).some(targetMatches))) {
      let nodeId='derived:'+kind+':'+entityId;
      while(map.nodes.some(n=>n.id===nodeId))nodeId='derived:'+nodeId;
      if (!selection || subject?.kind==='mapNode' && subject.nodeId===nodeId && selection.source.kind==='native' && selection.localId==='main') return true;
    }
  }
  return false;
}
