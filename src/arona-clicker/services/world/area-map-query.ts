import {pendingMapNodeDiscovery} from './map-node-discovery';
import type {MapInvestigationView} from '../../contracts/world/area-map-query';
import { existenceMet } from '../../../engine/visibility/reveal';
import { interactionAvailability } from '../../../engine/visibility/interaction-availability';
import {ownFunctionalities,projectFunctionality,type SourcedFunctionality} from '../../../engine/contracts/functionality-identity';
import {areaMapOwner} from '../../../data-services/registry/area-map-ownership';
import { areaOnly,collectedAreaIds } from '../../../data-services/contracts/area-map';

import type { AreaMapNodeFunction, AreaMapNodeDef } from '../../../data-services/contracts/area-map';
import type { Registry } from '../../../data-services/registry/registry';
import type { PlayerState } from '../../types/state';
import type { Condition, ConditionGroup } from '../../../engine/types/expression';
import type { ConditionQueryPort } from '../../contracts/runtime/condition-query';
import type { AreaMapCollectionEntry, AreaMapEntryView, AreaMapFunctionView, AreaMapNodeView, AreaMapQueryPort, AreaMapRevealView, AreaMapView } from '../../contracts/world/area-map-query';
import type { TravelResult } from '../../contracts/runtime/results';
import { progressHas } from './area-travel-routes';
import { queryInformationReveal } from './information-reveal-domain';
import { worldInformationRule } from './information-reveal-domain';

interface Context {
  registry: () => Registry;
  state: () => PlayerState;
  currentMap?:(mapId:string)=>boolean;
  observedMapIds?: () => readonly string[];
  temporaryInformation?:()=>ReadonlyMap<string,readonly string[]>;
  providedFunctions?:(mapId:string,nodeId:string)=>readonly import('../../../engine/contracts/provided-functionality').ActiveProvidedFunctionality[];
  conditions: () => ConditionQueryPort;
  travelStatus: (areaId: string) => TravelResult;
  travelQuery?: () => (areaId: string) => TravelResult;
  connections?: () => { hasConnection(from: string, to: string): boolean };
}

/** Current-map projection only: references are checked directly, never recursively expanded. */
export class AreaMapQuery implements AreaMapQueryPort {
  constructor(private readonly context: Context) {}

  private evaluate = (condition: Condition | ConditionGroup): boolean =>
    this.context.conditions().evaluateExpr(condition, this.context.state());

  private known(key: Parameters<typeof queryInformationReveal>[2]): boolean {
    const state = this.context.state(), registry = this.context.registry();
    const status = queryInformationReveal(registry, state, key, state.activeInit, {}, new Set(this.context.observedMapIds?.() ?? []),this.context.temporaryInformation?.()).status;
    if ((key.entityKind==='areaMap'||key.entityKind==='areaMapNode')&&status==='unresolved'&&!worldInformationRule(registry,key)){
      const id='mapId' in key?key.mapId:key.entityId,map=registry.areaMaps.get(id);
      return !!map&&areaMapOwner(registry.areaMaps,registry.areas,id)===state.activeInit&&('mapId' in key?map.nodes.filter(n=>n.id===key.nodeId).length===1:true);
    }
    return status === 'known-no-gate' || status === 'known-progress' || status==='known-temporary';
  }

  private mapInfo(mapId: string): AreaMapRevealView {
    return {
      existenceKnown: this.known({ entityKind: 'areaMap', entityId: mapId, target: 'existence' }),
      nameKnown: this.known({ entityKind: 'areaMap', entityId: mapId, target: 'name' }),
      utilityKnown: this.known({ entityKind: 'areaMap', entityId: mapId, target: 'utility' }),
      conditionKnown: this.known({ entityKind: 'areaMap', entityId: mapId, target: 'condition' }),
    };
  }

  getAreaInfo(areaId: string): AreaMapRevealView {
    return {
      existenceKnown: this.known({ entityKind: 'area', entityId: areaId, target: 'existence' }),
      nameKnown: this.known({ entityKind: 'area', entityId: areaId, target: 'name' }),
      utilityKnown: this.known({ entityKind: 'area', entityId: areaId, target: 'utility' }),
      conditionKnown: this.known({ entityKind: 'area', entityId: areaId, target: 'condition' }),
    };
  }

  private nodeInfo(mapId: string, nodeId: string): AreaMapRevealView {
    return {
      existenceKnown: this.known({ entityKind: 'areaMapNode', mapId, nodeId, target: 'existence' }),
      nameKnown: this.known({ entityKind: 'areaMapNode', mapId, nodeId, target: 'name' }),
      utilityKnown: this.known({ entityKind: 'areaMapNode', mapId, nodeId, target: 'utility' }),
      conditionKnown: this.known({ entityKind: 'areaMapNode', mapId, nodeId, target: 'condition' }),
    };
  }

  private canOpenMap(mapId: string): boolean {
    const map = areaOnly(this.context.registry().areaMaps.get(mapId));
    return !!map && !!this.context.state().activeInit && areaMapOwner(this.context.registry().areaMaps,this.context.registry().areas,mapId)===this.context.state().activeInit && (!map.openCondition || this.evaluate(map.openCondition));
  }

  getCollectedMapEntries(): readonly AreaMapCollectionEntry[] {
    const state = this.context.state(), registry = this.context.registry();
    return collectedAreaIds(state.collectedAreaMapIds,registry.areaMaps).map(mapId => {
      const map = areaOnly(registry.areaMaps.get(mapId));
      if (!map) return { name: '不可用地图', available: false };
      const info = this.mapInfo(mapId);
      return {
        name: info.nameKnown ? map.name : '未知地图',
        available: info.existenceKnown && this.canOpenMap(mapId),
      };
    });
  }

  getEntryView(areaId: string): AreaMapEntryView {
    const mapId = this.context.registry().areas.get(areaId)?.navigationMapId;
    if (!mapId) return { ready: false, reason: 'NoEntry' };
    const map = areaOnly(this.context.registry().areaMaps.get(mapId));
    if (!map || !this.mapInfo(mapId).existenceKnown) return { ready: false, reason: 'Unavailable' };
    if (!this.canOpenMap(mapId)) return { ready: false, reason: 'Locked' };
    return { ready: true, mapId, name: this.mapInfo(mapId).nameKnown ? map.name : '未知地图' };
  }

  getView(mapId: string): AreaMapView | null {
    const map = areaOnly(this.context.registry().areaMaps.get(mapId));
    if (!map) return null;
    const info = this.mapInfo(mapId);
    if (!info.existenceKnown || !this.canOpenMap(mapId)) return null;
    const travelStatus = this.context.travelQuery?.() ?? this.context.travelStatus;
    const nodes = map.nodes.flatMap(node => {
      if (!this.nodeInfo(mapId, node.id).existenceKnown) return [];
      return [this.projectNode(mapId, node, travelStatus)];
    });
    const visible = new Map(nodes.map(node => [node.id, node]));
    const graph = this.context.connections?.();
    const edges = map.edges.flatMap(edge => {
      const source=map.nodes.find(n=>n.id===edge.fromNodeId),target=map.nodes.find(n=>n.id===edge.toNodeId);
      if(!visible.has(edge.fromNodeId)||!visible.has(edge.toNodeId))return [];
      const moves=(n:AreaMapNodeDef|undefined)=>(n?.functionalities??[]).filter(f=>f.kind==='attemptAreaTravel');
      const a=moves(source),b=moves(target);
      if(a.length!==1||b.length!==1)return [{...edge}];
      const from=a[0],to=b[0];
      if(!visible.get(edge.fromNodeId)!.functionalities.some(f=>f.id===from.id)||!visible.get(edge.toNodeId)!.functionalities.some(f=>f.id===to.id))return [];
      const forward = graph?.hasConnection(from.areaId, to.areaId) ?? false;
      const reverse = graph?.hasConnection(to.areaId, from.areaId) ?? false;
      if (forward && reverse) return [{ ...edge }];
      if (forward) return [{ ...edge, directed: true }];
      if (reverse) return [{ ...edge, fromNodeId: edge.toNodeId, toNodeId: edge.fromNodeId, directed: true }];
      return [];
    });
    const projected = {
      id: map.id, ...info, name: info.nameKnown ? map.name : '未知地图',
      ...(info.nameKnown && info.utilityKnown && map.description ? { description: map.description } : {}),
      ...(info.nameKnown && info.utilityKnown && map.background ? {background:{...map.background}} : {}),
      nodes, edges,
    };
    return { ...projected, revision: JSON.stringify(projected) };
  }

  getNodeView(mapId: string, nodeId: string): AreaMapNodeView | null {
    return this.getView(mapId)?.nodes.find(node => node.id === nodeId) ?? null;
  }

  private sources(mapId:string,node:AreaMapNodeDef){
    const declared=ownFunctionalities({kind:'mapNode',mapId,nodeId:node.id},node.functionalities);
    for(const row of this.context.providedFunctions?.(mapId,node.id)??[])if(row.host.kind==='mapNode')declared.push({definition:row.definition as AreaMapNodeFunction,identity:row.identity});
    return declared;
  }
  private investigation(mapId:string,action:Extract<AreaMapNodeFunction,{kind:'investigate'}>,info:AreaMapRevealView):MapInvestigationView|undefined{
    const mapInfo=this.mapInfo(mapId);
    if(!mapInfo.existenceKnown||!mapInfo.utilityKnown||!info.existenceKnown||!info.utilityKnown)return;
    const missing=pendingMapNodeDiscovery(this.context.registry(),this.context.state(),mapId,action.discovery);
    const reason=missing===undefined||action.condition&&!this.evaluate(action.condition)?'Unavailable':missing.length===0?'AlreadyDiscovered':undefined;
    return {id:action.id,name:action.label??'调查',ready:reason===undefined,...(reason?{reason}:{})};
  }
  /** Execution-only: retain the private list behind the read facade. */
  resolveInvestigation(mapId:string,nodeId:string,functionId:string){
    if(!this.context.currentMap?.(mapId))return;
    const node=this.context.registry().areaMaps.get(mapId)?.nodes.find(n=>n.id===nodeId);if(!node)return;
    for(const row of this.sources(mapId,node)){
      const action=projectFunctionality(row);
      if(action.kind!=='investigate'||action.id!==functionId)continue;
      const view=this.investigation(mapId,action,this.nodeInfo(mapId,nodeId));
      if(view)return {view,discovery:action.discovery};
    }
  }
  getInvestigations(mapId:string,nodeId:string):readonly MapInvestigationView[]{
    if(!this.context.currentMap?.(mapId))return [];
    const node=this.context.registry().areaMaps.get(mapId)?.nodes.find(n=>n.id===nodeId);if(!node)return [];
    const info=this.nodeInfo(mapId,nodeId);
    return this.sources(mapId,node).flatMap(row=>{
      const action=projectFunctionality(row);if(action.kind!=='investigate')return [];
      const view=this.investigation(mapId,action,info);return view?[view]:[];
    });
  }
  private projectNode(mapId: string, node: AreaMapNodeDef, travelStatus: (areaId: string) => TravelResult): AreaMapNodeView {
    const info = this.nodeInfo(mapId, node.id);
    // Older published base maps have no appearance. Never replace explicit author choices.
    const art=node.appearance;
    const declared=this.sources(mapId,node);
    const entries=declared.flatMap(row=>{
      const entry=this.projectFunction(row,info,travelStatus);
      return entry?[entry]:[];
    });
    const sole=node.functionalities?.length===1&&node.functionalities[0].kind!=='investigate'?entries.find(f=>f.identity?.source.kind==='native'):undefined;
    return {id:node.id,...info,name:info.nameKnown?node.name??sole?.name??'未命名节点':'未知节点',
      ...(info.nameKnown&&info.utilityKnown&&(node.description??sole?.description)?{description:node.description??sole?.description}:{}),
      position:{...node.position},appearance:info.nameKnown?structuredClone(art??{}):{},
      functionCount:entries.length,functionalities:entries,ready:!entries.length||entries.some(f=>f.ready),current:entries.some(f=>f.current)};
  }
  // Only publish a condition tree if EVERY referenced subject can be named.
  // Redacting individual leaves would still reveal their count and grouping.
  private conditionSubjectsKnown(condition: Condition | ConditionGroup): boolean {
    if ('conditions' in condition) return condition.conditions.every(row=>this.conditionSubjectsKnown(row));
    const registry=this.context.registry(),entityId=condition.key;
    switch(condition.target){
      case 'alwaysTrue': return true;
      case 'resource': return registry.resourceDefinitions.has(entityId);
      case 'area': case 'hasAreaMap': {
        const info=condition.target==='area'?this.getAreaInfo(entityId):this.mapInfo(entityId);
        return info.existenceKnown && info.nameKnown;
      }
      case 'spotLevel': case 'hasEnh': {
        const isSpot=condition.target==='spotLevel';
        const def=isSpot?registry.spots.get(entityId):registry.enhancements.get(entityId);
        return !!def&&existenceMet(def.revealTriggers,this.evaluate)&&this.known({entityKind:isSpot?'spot':'enhancement',entityId,target:'name'});
      }
      // Stats, internal flags and story keys have no general player-facing name gate.
      default: return false;
    }
  }

  private projectFunction(row:SourcedFunctionality<AreaMapNodeFunction>,info:AreaMapRevealView,travelStatus:(areaId:string)=>TravelResult):AreaMapFunctionView|undefined {
    const action=projectFunctionality(row);
    if(action.kind==='investigate'&&row.identity.host.kind==='mapNode'){
      const v=this.investigation(row.identity.host.mapId,action,info);
      return v?{...v,identity:row.identity,action:{kind:'investigate',id:v.id}}:undefined;
    }
    if(action.kind==='investigate')return;
    const registry=this.context.registry();
    const target = action.kind === 'openMap' ? areaOnly(registry.areaMaps.get(action.mapId))
      : action.kind === 'attemptAreaTravel' ? registry.areas.get(action.areaId) : undefined;
    const requiresTarget = true;
    const targetInfo = action.kind === 'openMap' ? this.mapInfo(action.mapId)
      : action.kind === 'attemptAreaTravel' ? this.getAreaInfo(action.areaId) : null;
    const targetExists = !requiresTarget || !!target;
    const mapExistenceRule = action.kind === 'openMap' ? worldInformationRule(registry, { entityKind: 'areaMap', entityId: action.mapId, target: 'existence' }) : undefined;
    const targetExistenceKnown = !requiresTarget || (action.kind === 'openMap'
      ? targetExists && (targetInfo?.existenceKnown || !mapExistenceRule
        || mapExistenceRule.mode === 'condition' && this.evaluate(mapExistenceRule.condition))
      : targetExists && !!targetInfo?.existenceKnown);
    const targetVisible = targetExists && targetExistenceKnown;
    if(!info.utilityKnown||!targetVisible)return;
    const actionAllowed = !action.condition || this.evaluate(action.condition);
    const travel = action.kind === 'attemptAreaTravel' && targetVisible ? travelStatus(action.areaId) : null;
    const targetAllowed = action.kind === 'openMap' ? this.canOpenMap(action.mapId) : !travel || travel.success;
    const targetCondition = action.kind === 'openMap' ? areaOnly(registry.areaMaps.get(action.mapId))?.openCondition
      : action.kind === 'attemptAreaTravel' ? registry.areas.get(action.areaId)?.enterCondition : undefined;
    const candidates = [action.condition,targetCondition].filter((c): c is NonNullable<typeof c> => !!c);
    const explain=info.conditionKnown && !!targetInfo?.conditionKnown && !!targetInfo.nameKnown
      && candidates.every(c=>this.conditionSubjectsKnown(c));
    const availability = interactionAvailability({
      exists: targetExists, disclosed: info.utilityKnown && targetExistenceKnown,
      conditionMet: actionAllowed, conditionFailure: 'Locked' as const,
      domainFailure: !targetAllowed ? travel && !travel.success ? travel.error : 'Locked' as const : undefined,
      reasonDisclosed: explain,
    });
    if (availability.state === 'hidden') return;
    const ready = availability.state === 'available';
    const reason = availability.state === 'disabled' ? availability.reason : undefined;
    const conditions = explain ? candidates.map(c=>structuredClone(c)) : [];
    return {
      id:action.id,identity:row.identity,name: targetInfo?.nameKnown?target?.name??'未知目标':'未知目标',
      ...(targetInfo?.utilityKnown&&target?.description?{description:target.description}:{}),
      action:(({condition,identity,...rest})=>rest)(action),ready,
      ...(action.kind === 'attemptAreaTravel' && targetVisible ? {
        current: this.context.state().currentAreaId === action.areaId,
        visited: progressHas(this.context.state().visitedAreas, action.areaId),
        ...(travel?.success && travel.method ? { travelMethod: travel.method } : {}),
      } : {}),
      ...(reason ? { reason } : {}), ...(conditions.length ? { conditions } : {}),
    };
  }
}
