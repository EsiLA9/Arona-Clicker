import type { UIController } from './controller';
import type { NextPageBindings } from '../workspace/game-page-contracts';
import type { NextGamePageScope } from '../workspace/next-page-host';
import { nextScrollOwner } from '../workspace/next-scroll';
import { bindNextAreaActions } from './controller-actions-next-area';
import { bindNextShopActions } from './controller-actions-shop';
import { bindNextGachaActions } from './controller-actions-gacha';
import { bindNextInventoryPage } from './controller-actions-inventory';
import { bindNextStoryWorkspace } from '../components/story/next-story-workspace';
import { bindNextSettingsPage } from '../components/settings/next-settings-page';
import { bindNextDatapackPage } from '../components/shared/next-datapack-page';
import { bindNextSavesPage } from './next-saves-actions';
import { bindNextRecordsActions } from '../components/shared/next-records-page';
import { bindNextAreaMapPositions } from '../components/map/next-area-map-page';
import { bindNextShopPositions } from '../components/inventory/next-shop-page';
import { createGachaActions, createInventoryActions, createShopActions } from './action-ports';
import { nextDatapackPorts, nextSavesPorts } from './controller-service-ports';
import { bindTopBarActions } from './controller-actions-topbar';
import { bindNextGachaPositions } from '../components/character/next-gacha-page';

/** Actual mounted capabilities compose at the boundary and nowhere in page policy. */
export function createNextPageBindings(ctrl:UIController,scope:NextGamePageScope):NextPageBindings {
  return {
    area:root=>bindNextAreaActions(ctrl,root,scope),
    areaMap:(root,own)=>{own(bindNextAreaMapPositions(root,ctrl.panelState.areaMapSession,nextScrollOwner(ctrl.game)));return ctrl.areaMaps.bindMountedNextPage(root);},
    gacha:(root,own)=>{own(bindNextGachaPositions(root,ctrl.panelState.nextGacha,nextScrollOwner(ctrl.game)));return bindNextGachaActions(createGachaActions(ctrl),root);},
    shop:(root,own)=>{own(bindNextShopPositions(root,ctrl.panelState.workspace?.type==='shop'?ctrl.panelState.workspace:undefined,nextScrollOwner(ctrl.game)));return bindNextShopActions(createShopActions(ctrl),root);},
    inventory:root=>bindNextInventoryPage(createInventoryActions(ctrl),root,scope.ownerKey),
    settings:root=>bindNextSettingsPage(root,{
      state:ctrl.panelState,owner:nextScrollOwner(ctrl.game),
      changeRenderer:next=>ctrl.requestThemePipeline(next),
      report:error=>{ctrl.toast.show(String(error),'error');},
      refresh:(parts,reason)=>{ctrl.refreshMountedNextGamePage(undefined,parts,false,undefined,reason);},
    }),
    records:root=>bindNextRecordsActions(root,()=>ctrl.createNextGamePageContext(),(parts,reason)=>ctrl.refreshMountedNextGamePage(undefined,parts,false,undefined,reason)),
    datapack:root=>bindNextDatapackPage(root,nextDatapackPorts(ctrl)),
    saves:root=>bindNextSavesPage(nextSavesPorts(ctrl,target=>bindTopBarActions(ctrl.topbarActionHost(),target)),root),
    story:root=>bindNextStoryWorkspace(root,ctrl.panelState.workspace?.type==='story'?ctrl.panelState.workspace.returnContext:undefined,nextScrollOwner(ctrl.game)),
  };
}
