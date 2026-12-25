import type { UIContext } from '../runtime/context';
import type { NextPagePart, NextPageRefresh } from '../workspace/game-page-contracts';
import type { PageMountRegistry } from './mount-registry';
import type { InventoryPageOwner } from './inventory';
import type { ShopPageOwner } from './shop';
import type { AreaPageOwner } from './area';
import type { GachaPageOwner } from './gacha';
import { bindNextSettingsPage,type NextSettingsMountPort } from '../components/settings/next-settings-page';
import type {RecordsPageOwner} from './records';
import type {DatapackPageOwner} from './datapack';
import type {SavesPageOwner} from './saves';
import type { StoryPageOwner } from './story';

interface NextPageAssemblyPort {
  inventory:InventoryPageOwner;
  shop:ShopPageOwner;
  area:AreaPageOwner;
  scrollOwner():string;
  gacha:GachaPageOwner;
  settings():NextSettingsMountPort;
  records:RecordsPageOwner;
  datapack:DatapackPageOwner;
  saves:SavesPageOwner;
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
    'service:records':(_scope,root)=>p.records.mount(root),
    'service:datapack':(_scope,root)=>p.datapack.mount(root),
    'service:saves':(_scope,root)=>p.saves.mount(root),
    story:(_scope,root)=>p.story.mount(root,p.scrollOwner()),
  };
}
