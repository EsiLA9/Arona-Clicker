import type { UIContext } from '../runtime/context';
import type { NextPagePart, NextPageRefresh } from '../workspace/game-page-contracts';
import type { PageMountRegistry } from './mount-registry';
import type { InventoryPageOwner } from './inventory';
import type { ShopPageOwner } from './shop';
import type { AreaPageOwner } from './area';
import type { GachaPageOwner } from './gacha';
import { bindNextSettingsPage,type NextSettingsMountPort } from '../components/settings/next-settings-page';
import { bindNextRecordsActions } from '../components/shared/next-records-page';
import { bindNextDatapackPage,type NextDatapackPorts } from '../components/shared/next-datapack-page';
import { bindNextSavesPage,type NextSavesPorts } from '../controller/next-saves-actions';
import type { StoryPageOwner } from './story';

interface NextPageAssemblyPort {
  inventory:InventoryPageOwner;
  shop:ShopPageOwner;
  area:AreaPageOwner;
  scrollOwner():string;
  gacha:GachaPageOwner;
  settings():NextSettingsMountPort;
  recordsContext():UIContext;
  refreshRecords(parts?:readonly NextPagePart[],reason?:NextPageRefresh['reason']):void;
  datapack():NextDatapackPorts;
  saves():NextSavesPorts;
  story:StoryPageOwner;
}

/** Static composition. The mounted owner never receives this table or can
 * request facilities from another page. */
export function createNextPageMounts(p:NextPageAssemblyPort):PageMountRegistry {
  return {
    area:(scope,root)=>p.area.mount(scope,root),
    'area-map':(_scope,root,own)=>p.area.mountMap(root,p.scrollOwner(),own),
    gacha:(_scope,root,own)=>p.gacha.mount(root,p.scrollOwner(),own),
    shop:(_scope,root,own)=>p.shop.mount(root,p.scrollOwner(),own),
    'service:inventory':(scope,root)=>p.inventory.mount(root,scope.ownerKey),
    'service:settings':(_scope,root)=>bindNextSettingsPage(root,p.settings()),
    'service:records':(_scope,root)=>bindNextRecordsActions(root,p.recordsContext,p.refreshRecords),
    'service:datapack':(_scope,root)=>bindNextDatapackPage(root,p.datapack()),
    'service:saves':(_scope,root)=>bindNextSavesPage(p.saves(),root),
    story:(_scope,root)=>p.story.mount(root,p.scrollOwner()),
  };
}
