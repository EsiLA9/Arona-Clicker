import type { GameCommands } from '../../arona-clicker/contracts/runtime/runtime';
import type { GameReadModel } from '../../arona-clicker/contracts/runtime/game-read-model';
import type { SpotDef } from '../../data-services/contracts/world';
import type { OperationView } from '../../arona-clicker/contracts/operation/operation-view';
import type { PanelState, MapEntrySourceBinding } from '../workspace/panel-state';
import type { WorkspaceRoute } from '../workspace/workspace-router';
import type { UISurfaceToken } from '../update/ui-surface';
import type { ModalManager } from '../interaction/modal';
import type { ToastService } from '../components/shared/toast';
import type { SurfaceStyleLoader } from '../utilities/surface-styles';

export type OperationFocusTarget =
  | { readonly type: 'action'; readonly actorId: string; readonly actionId: string }
  | { readonly type: 'clear'; readonly actorId: string }
  | { readonly type: 'commit' };
export type GameplayBCommands=Pick<GameCommands,
 'operation'|'abandonMap'|'clearMapActionOverride'|'commitMapEncounterRound'|'completeMapEncounter'|'issueMapPlayerCommand'|'leaveMapShop'|'purchaseMapShopOffer'|'restartMap'|'setMapAbilityAdditionalTarget'|'setMapAbilityDraft'|'setMapItemAdditionalTarget'|'setMapItemDraft'|'setMapPreparedAdditionalTarget'|'setMapPreparedEnemyTarget'|'setMapPreparedTarget'|'startMap'|'swapMapPreparedAction'>;
export type GameplayBRead=Pick<GameReadModel,'state'|'mapRun'|'operationEntry'|'spotFunctionalitySystem'|'conditionSystem'|'story'|'getView'> & { readonly world:Pick<GameReadModel['world'],'spots'> };
export interface GameplayBActionHost {
 readonly root:HTMLElement;
 readonly game:GameplayBRead;
 readonly commands:GameplayBCommands;
 readonly panelState:Pick<PanelState,'mapEntrySource'|'mapEntrySubmitting'|'openingBanner'|'sendGate'|'service'|'storyGate'|'workspace'|'workspaceNavigation'>;
 readonly modal:Pick<ModalManager,'open'|'close'|'isOpen'>;
 readonly toast:Pick<ToastService,'show'>;
 readonly loadSurfaceStyles?:SurfaceStyleLoader;
 spotUtilityKnown(spot:SpotDef):boolean;
 resourceName(id:string):string;
 getCurrentSurfaceToken():UISurfaceToken;
 isSurfaceCurrent(token:UISurfaceToken):boolean;
 render():void;
 disposeWorkspace():void;
 enterMapEntry(source:MapEntrySourceBinding):void;
 returnFromMapEntry():boolean;
 returnFromMapWorkspace(runId:string):boolean;
 returnMapToEntry(runId:string,mapId:string):boolean;
 replaceWorkspaceRoute(route:WorkspaceRoute):void;
 openOperationWorkspace(runId:string|(()=>string)):unknown;
 toggleMapOverview(runId:string):boolean;
 requestMapWorkspaceRefresh(runId:string,force?:boolean):void;
 requestOperationWorkspaceRefresh(view:OperationView|null,focus:OperationFocusTarget|null,notice?:string|null):void;
}
