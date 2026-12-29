import {hasEnteredDiscoveryMap,hasPermanentInformation} from '../../state/information-progress';
import {queryInformationReveal} from './information-reveal-domain';
import {ready} from '../../runtime/command-commit';
import {rejected,type CommandPreparation} from '../../contracts/runtime/command-outcome';
import type {AffectorQueryPort} from '../../contracts/runtime/affector-query';
import {areaMapOwner} from '../../../data-services/registry/area-map-ownership';
import { areaOnly,collectedAreaIds } from '../../../data-services/contracts/area-map';
import type { Registry } from '../../../data-services/registry/registry';
import type { AreaMapOpenResult, AreaMapQueryPort } from '../../contracts/world/area-map-query';
import type { PlayerState } from '../../types/state';
import type { StateMutationService } from '../../state/state-mutation-service';
import type { ConditionSystem } from '../../../engine/expression/condition-system';
import type { InformationRevealAdapter } from './information-reveal-adapter';

interface Context {
  readonly registry: Registry;
  readonly getState: () => PlayerState;
  readonly conditions: ConditionSystem;
  readonly query: AreaMapQueryPort & Pick<import('./area-map-query').AreaMapQuery,'resolveInvestigation'>;
  readonly mutations: StateMutationService;
  readonly informationReveal: InformationRevealAdapter;
  readonly affector?:Pick<AffectorQueryPort,'getActiveGraphCapabilitySources'|'getActiveInformationCapabilitySources'>;
  readonly setObservedMapIds: (mapIds: readonly string[]) => void;
}

/** Commands for opening authored navigation maps and collecting them after a successful open. */
export class AreaMapCommandService {
  private readonly authorizedCollections = new Set<string>();
  private observedMapIds: string[] = [];
  private current?:{mapId:string;progressId:string;runId?:string;landing?:string};
  private history=new Set<string>();
  private identity(mapId:string){
    const state=this.context.getState(),map=this.context.registry.areaMaps.get(mapId);
    return {mapId,progressId:state.progressId, ...(map?.type==='atlas'?{}:{runId:state.worldProgressId})};
  }
  isCurrentMap(mapId:string):boolean{
    const owner=this.identity(mapId),current=this.current;
    if(!current||current.mapId!==mapId||current.progressId!==owner.progressId||current.runId!==owner.runId)return false;
    const {registry,getState,affector}=this.context,state=getState(),map=registry.areaMaps.get(mapId);
    if(map?.type==='atlas')return this.atlasAuthorized(mapId,current.landing)&&(current.landing===undefined||this.atlasKnown(mapId,current.landing));
    return this.canBrowse(mapId,state)&&queryInformationReveal(registry,state,{entityKind:'areaMap',entityId:mapId,target:'existence'},
      state.activeInit,{},new Set(this.observedMapIds),affector?.getActiveInformationCapabilitySources?.()).status.startsWith('known-');
  }
  private canResume(mapId:string):boolean{
    const owner=this.identity(mapId);
    return this.history.has(mapId)&&this.current?.progressId===owner.progressId&&this.current?.runId===owner.runId;
  }
  private enteredSession(mapId:string,landing?:string):void{
    const owner=this.identity(mapId),current=this.current;
    if(!current||current.progressId!==owner.progressId||current.runId!==owner.runId)this.history.clear();
    this.current={...owner,...(landing===undefined?{}:{landing})};this.history.add(mapId);
  }
  currentLanding(mapId:string):string|undefined{return this.isCurrentMap(mapId)?this.current?.landing:undefined;}
  private firstEntry(mapId:string,context:CommandPreparation):boolean{
    const map=this.context.registry.areaMaps.get(mapId);
    if(!map?.firstEntryDiscovery||hasEnteredDiscoveryMap(this.context.registry,this.context.getState(),mapId))return true;
    const planned=this.context.informationReveal.discoverMapNodes(mapId,map.firstEntryDiscovery,context);
    return planned!==undefined&&this.context.mutations.markDiscoveryMapEntered(context,mapId);
  }
  investigate(mapId:string,nodeId:string,functionId:string):import('../../contracts/world/area-map-query').MapInvestigationResult{
    const {mutations,query,informationReveal}=this.context;
    const result=mutations.commandCommit.execute('map.investigate',context=>{
      const row=query.resolveInvestigation(mapId,nodeId,functionId);
      if(!row||!row.view.ready)return rejected('denied',row?.view.reason??'Unavailable');
      const count=informationReveal.discoverMapNodes(mapId,row.discovery,context);
      return count?ready(true):rejected('denied',count===0?'AlreadyDiscovered':'Unavailable');
    });
    return result.status==='committed'?{success:true}:{success:false,error:result.status==='rejected'&&result.reason==='AlreadyDiscovered'?'AlreadyDiscovered':'Unavailable'};
  }
  private atlasKnown(mapId:string,nodeId?:string):boolean{
    const {registry,getState,affector}=this.context,state=getState();
    return queryInformationReveal(registry,state,nodeId===undefined?{entityKind:'areaMap',entityId:mapId,target:'existence'}:
      {entityKind:'areaMapNode',mapId,nodeId,target:'existence'},state.activeInit,{},new Set(),affector?.getActiveInformationCapabilitySources?.()).status.startsWith('known-');
  }
  private atlasAuthorized(mapId:string,landing?:string):boolean{
    const {registry,getState,affector,conditions}=this.context,map=registry.areaMaps.get(mapId),state=getState();
    if(map?.type!=='atlas'||!this.atlasKnown(mapId)||map.openCondition&&!conditions.evaluateExpr(map.openCondition,state))return false;
    if(map.atlasRoot)return landing===undefined;
    return !!landing&&map.nodes.some(n=>n.id===landing)&&!!affector?.getActiveGraphCapabilitySources?.().get(mapId)?.some(g=>g.nodeId===landing);
  }
  /** Root/child enter only after a real navigation, never for constellations or previews. */
  openAtlasMap(mapId:string,landing?:string,resume=false):boolean{
    if(!this.atlasAuthorized(mapId,landing))return false;
    if(resume){
      if(landing!==undefined&&!this.canResume(mapId))return false;
      if(landing!==undefined&&!this.atlasKnown(mapId,landing))return false;
      this.enteredSession(mapId,landing);return true;
    }
    const map=this.context.registry.areaMaps.get(mapId)!;
    if(!map.firstEntryDiscovery||hasEnteredDiscoveryMap(this.context.registry,this.context.getState(),mapId)){
      if(landing!==undefined&&!this.atlasKnown(mapId,landing))return false;
      this.enteredSession(mapId,landing);return true;
    }
    const {mutations}=this.context;
    const result=mutations.commandCommit.execute('map.enterAtlas',context=>{
      if(!this.atlasAuthorized(mapId,landing)||!this.firstEntry(mapId,context)||landing!==undefined&&!this.atlasKnown(mapId,landing))return rejected('denied','Unavailable');
      return ready(true);
    });
    if(result.status!=='committed')return false;
    this.enteredSession(mapId,landing);return true;
  }
  resumeAreaMap(mapId:string):boolean{
    if(!this.canResume(mapId)||!this.canBrowse(mapId,this.context.getState())||!this.context.query.getView(mapId))return false;
    this.enteredSession(mapId);return true;
  }

  constructor(private readonly context: Context) {
    context.mutations.setAreaMapCollectionValidator((_state, mapId) =>
      this.authorizedCollections.has(mapId) && !!_state.activeInit && areaMapOwner(context.registry.areaMaps,context.registry.areas,mapId)===_state.activeInit);
    context.mutations.setAreaMapAcquisitionHandler(mapId => this.grantAreaMap(mapId));
  }

  grantAreaMap(mapId: string): boolean {
    const {registry,getState}=this.context;
    if(!getState().activeInit||areaMapOwner(registry.areaMaps,registry.areas,mapId)!==getState().activeInit)return false;
    this.authorizedCollections.add(mapId);
    try { return this.context.mutations.collectAreaMap(mapId); }
    finally { this.authorizedCollections.delete(mapId); }
  }

  openFromArea(areaId: string,resume=false): AreaMapOpenResult {
    const state = this.context.getState();
    if (state.currentAreaId !== areaId) return { success: false, error: 'Unavailable' };
    const mapId = this.context.registry.areas.get(areaId)?.navigationMapId;
    if (!mapId) return { success: false, error: 'NoEntry' };
    if (!this.canBrowse(mapId, state)) return { success: false, error: 'Locked' };
    return this.openOrdinary(mapId,[mapId],true,resume,()=>this.context.query.getEntryView(areaId).ready);
  }

  openCollectedMap(index: number): AreaMapOpenResult {
    const state = this.context.getState();
    const mapId = Number.isInteger(index) && index >= 0 ? collectedAreaIds(state.collectedAreaMapIds,this.context.registry.areaMaps)[index] : undefined;
    if (!mapId || !state.collectedAreaMapIds?.includes(mapId)) return { success: false, error: 'Unavailable' };
    if (!this.canBrowse(mapId, state)) return { success: false, error: 'Locked' };
    return this.openOrdinary(mapId,[mapId],false,false);
  }

  openFromNode(sourceMapId: string, nodeId: string, functionId:string, expectedMapId:string): AreaMapOpenResult {
    const state = this.context.getState();
    const sourceAllowed = state.collectedAreaMapIds?.includes(sourceMapId)
      || this.context.registry.areas.get(state.currentAreaId ?? '')?.navigationMapId === sourceMapId;
    const sourceNode = this.context.query.getNodeView(sourceMapId, nodeId);
    const matches=sourceNode?.functionalities.filter(f=>f.id===functionId)??[];
    const f=matches.length===1?matches[0]:undefined;
    if (!sourceAllowed || !f?.ready || f.action.kind !== 'openMap'||f.action.mapId!==expectedMapId) return { success: false, error: 'Unavailable' };
    const mapId = f.action.mapId;
    if (!this.canBrowse(mapId, state)) return { success: false, error: 'Locked' };
    return this.openOrdinary(mapId,[sourceMapId,mapId],true,false);
  }

  private openOrdinary(mapId:string,scope:readonly string[],collect:boolean,resume:boolean,admitted=()=>true):AreaMapOpenResult{
    const previous=[...this.observedMapIds],opening=[...new Set([...previous,...scope])];
    const {mutations,informationReveal,query,getState}=this.context;
    const map=this.context.registry.areaMaps.get(mapId)!;
    const setOpeningScope=()=>{
      this.observedMapIds=opening;
      this.context.setObservedMapIds(opening);
      this.preserveOpeningScope(opening);
    };
    const preservePrevious=()=>{this.observedMapIds=previous;this.context.setObservedMapIds(previous);};
    const hasEntryWrite=!resume&&!!map.firstEntryDiscovery&&!hasEnteredDiscoveryMap(this.context.registry,getState(),mapId);
    const collectionWrite=collect&&map.collection!=='explicit'&&!getState().collectedAreaMapIds?.includes(mapId);
    const observationWrite=map.reveal?.existence?.mode==='condition'&&!hasPermanentInformation(this.context.registry,getState(),{entityKind:'areaMap',entityId:mapId,target:'existence'});
    if(!hasEntryWrite&&!collectionWrite&&!observationWrite){
      setOpeningScope();
      if(!informationReveal.observeAreaMapOnOpen(mapId)||!admitted()||!query.getView(mapId)){
        preservePrevious();return {success:false,error:'Unavailable'};
      }
      this.enteredSession(mapId);return {success:true,mapId,collected:false};
    }
    const result=mutations.commandCommit.execute('map.enterArea',context=>{
      if(!this.canBrowse(mapId,getState()))return rejected('denied','Locked');
      setOpeningScope();
      if(!informationReveal.observeAreaMapOnOpen(mapId)||!admitted()||!query.getView(mapId))return rejected('denied','Unavailable');
      if(!resume&&!this.firstEntry(mapId,context))return rejected('denied','Unavailable');
      const collected=collect&&this.collectOnOpen(mapId);
      return ready({mapId,collected});
    });
    if(result.status!=='committed'){
      preservePrevious();
      return {success:false,error:result.status==='rejected'&&result.reason==='Locked'?'Locked':'Unavailable'};
    }
    this.enteredSession(mapId);
    return {success:true,...result.result};
  }

  observeSessionMaps(mapIds: readonly string[]): void {
    this.observedMapIds = [...new Set(mapIds.filter(id => Boolean(areaOnly(this.context.registry.areaMaps.get(id)))))];
    this.context.setObservedMapIds(this.observedMapIds);
  }

  closeSession(): void {
    this.current=undefined;this.history.clear();
    this.observedMapIds = [];
    this.context.setObservedMapIds([]);
  }

  private canBrowse(mapId: string, state: PlayerState): boolean {
    const map = areaOnly(this.context.registry.areaMaps.get(mapId));
    return !!map && !!state.activeInit && areaMapOwner(this.context.registry.areaMaps,this.context.registry.areas,mapId)===state.activeInit && (!map.openCondition || this.context.conditions.evaluateExpr(map.openCondition, state));
  }

  private collectOnOpen(mapId: string): boolean {
    const map = areaOnly(this.context.registry.areaMaps.get(mapId));
    if (!map || map.collection === 'explicit' || this.context.getState().collectedAreaMapIds?.includes(mapId)) return false;
    this.authorizedCollections.add(mapId);
    try { return this.context.mutations.collectAreaMap(mapId); }
    finally { this.authorizedCollections.delete(mapId); }
  }

  private preserveOpeningScope(openingScope: readonly string[]): void {
    this.observedMapIds = [...new Set([...this.observedMapIds, ...openingScope])];
    this.context.setObservedMapIds(this.observedMapIds);
  }
}
