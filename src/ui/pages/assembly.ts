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

import type {WorkspaceState} from '../workspace/workspace-state';
import type {GameplayBPageOwner} from './gameplay-b';
/** Only pages with an actual departure operation participate. No hooks for a
 * plain page or an independent rendering implementation. */
export function createWorkspaceDeparture(p:{story:StoryPageOwner;gameplay:GameplayBPageOwner;shop:ShopPageOwner}) {
  return {
    mayClose(workspace:WorkspaceState):boolean{return workspace.type!=='story'||p.story.mayCloseWorkspace();},
    stageClose(workspace:WorkspaceState,after:(action:()=>void)=>void):void{
      if(workspace.type==='story')p.story.stageCompletedReplay();
      else if(workspace.type==='operation')after(()=>p.gameplay.leavingOperation(workspace.runId));
      else if(workspace.type==='shop')p.shop.stageClose(workspace,after);
    },
  };
}
