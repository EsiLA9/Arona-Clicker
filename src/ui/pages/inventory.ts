import type { RuntimeUiReadModel } from '../../arona-clicker/contracts/runtime/ui-read-model';
import type { GameCommands } from '../../arona-clicker/contracts/runtime/runtime';
import type { ToastService } from '../components/shared/toast';
import type { UISurfaceToken } from '../update/ui-surface';
import type { PanelState } from '../workspace/panel-state';
import { createInventoryWorkspaceState } from '../utilities/inventory-view';
import { bindInventoryActions, bindNextInventoryPage, type InventoryActionPort } from './inventory-actions';

interface InventoryPagePort {
  root:HTMLElement;
  state():Pick<PanelState,'inventoryWorkspace'>;
  read():Pick<RuntimeUiReadModel,'registry'|'getView'|'state'|'conditionSystem'|'getWorldGeneration'>;
  useItem:GameCommands['useItem'];
  modal:InventoryActionPort['modal'];
  toast:ToastService['show'];
  surface():UISurfaceToken;
  current(token:UISurfaceToken):boolean;
  mounted():boolean;
  open():void;
  render():void;
  refreshLegacyColumn(button:HTMLElement):void;
}

/** The same browsing state and item command are used by both renderers.
 * The owner alone decides eligibility, initial local selection and interaction. */
export class InventoryPageOwner {
  constructor(private readonly port:InventoryPagePort){}
  private actions():InventoryActionPort {
    const p=this.port;
    return {
      root:p.root,
      workspace:()=>{const state=p.state();return state.inventoryWorkspace??=createInventoryWorkspaceState();},
      items:()=>p.read().registry.items,inventory:()=>p.read().getView().inventory,
      itemVisible:id=>p.read().getView().visibility.items[id]!==false,
      canUse:id=>{
        const game=p.read(),item=game.registry.items.get(id);
        return !!item&&item.type==='consumable'&&(game.state.inventory[id]??0)>0&&
          (!item.useCondition||game.conditionSystem.evaluateGroup(item.useCondition,game.state));
      },
      useItem:id=>p.useItem(id),modal:p.modal,surface:p.surface,isCurrent:p.current,
      worldGeneration:()=>p.read().getWorldGeneration(),mounted:p.mounted,
      openInventory:p.open,toast:p.toast,render:p.render,refreshItemColumn:p.refreshLegacyColumn,
    };
  }
  bindLegacy(root?:ParentNode):void{bindInventoryActions(this.actions(),root);}
  mount(root:HTMLElement,owner:string):()=>void{return bindNextInventoryPage(this.actions(),root,owner);}
}
