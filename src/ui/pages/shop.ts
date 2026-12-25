import type { UIUpdateExecutor } from '../update/ui-update-executor';
import type { GameReadModel, GameCommands } from '../../arona-clicker/contracts/runtime/runtime';
import type { ToastService } from '../components/shared/toast';
import type { UISurfaceToken } from '../update/ui-surface';
import type { ModalManager } from '../interaction/modal';
import type { UIContext } from '../runtime/context';
import type { UIUpdateRequest } from '../update/ui-update-types';
import type { NextPagePart, OwnPageResource } from '../workspace/game-page-contracts';
import type { ShopWorkspaceState } from '../workspace/workspace-state';
import { bindNextShopPositions } from '../components/inventory/next-shop-page';
import { bindLegacyShopActions,bindNextShopActions,type ShopActionPort, SHOP_REGION_HOST_IDS } from './shop-actions';
import { renderShopWorkspace } from '../components/inventory/shop';
import { captureFocusWithin,restoreFocusWithin } from '../interaction/focus';
import { workspaceColumnScrollTargets } from '../interaction/workspace-scroll';
import { ShopSession } from './shop-session';
import type { WorkspaceLocation,WorkspaceRoute } from '../workspace/workspace-router';

export interface ShopOpenHost {
  readonly game:Pick<GameReadModel,'world'|'state'|'spotFunctionalitySystem'|'shopService'|'conditionSystem'|'getView'>;
  readonly commands:Pick<GameCommands,'pushEphemeralTheme'|'popEphemeralTheme'>;
  undoOnFailure(action:()=>void):void;
  readonly gamePageRenderer:'next'|'legacy';
  isShopActive():boolean;
  disposeShopWorkspace():void;
  workspaceLocation():WorkspaceLocation;
  enterWorkspaceRoute(route:Extract<WorkspaceRoute,{kind:'shop'}>):boolean;
  installWorkspace(workspace:ShopWorkspaceState):void;
  refreshTheme():void;
  render():void;
}

interface ShopPagePort {
  root:HTMLElement;
  read():Pick<GameReadModel,'shopService'>;
  currentShop():ShopWorkspaceState|undefined;
  checkout:GameCommands['checkoutShop'];
  labels:ShopActionPort['labels'];
  toast:ToastService['show'];
  flush():void;
  leave():void;
  surface():UISurfaceToken;
  current(token:UISurfaceToken):boolean;
  modal:Pick<ModalManager,'open'|'close'>;
  mounted():boolean;
  refreshNext(parts:readonly NextPagePart[]):void;
  enqueue(update:UIUpdateRequest):void;
  context():UIContext;
  collectColumns(ctx:UIContext):void;
  beforeRemove(node:HTMLElement):void;
  bindShared(root:HTMLElement):void;
  adopted(ctx:UIContext):void;
  openHost():ShopOpenHost;
}
const partsFor=(host:string):NextPagePart=>host.startsWith('left')?'left':host.startsWith('center')?'center':'right';
const isShopRegion=(id:string)=>SHOP_REGION_HOST_IDS.includes(id as typeof SHOP_REGION_HOST_IDS[number]);
const findHost=(root:ParentNode,id:string)=>[...root.querySelectorAll<HTMLElement>('[data-theme-host-id]')].find(node=>node.dataset.themeHostId===id);

/** Owns the UI side of a commerce visit; ShopSession still owns the cart and
 * the formal payment command remains the only settlement authority. */
export class ShopPageOwner {
  constructor(private readonly port:ShopPagePort){}
  stageClose(workspace:NonNullable<ReturnType<ShopPagePort['currentShop']>>,after:(action:()=>void)=>void):void {
    const commands=this.port.openHost().commands;
    after(()=>{workspace.session.clear();commands.popEphemeralTheme(workspace.themeId);});
  }
  private actions():ShopActionPort {
    const p=this.port;
    return {root:p.root,currentShop:p.currentShop,labels:p.labels,checkout:p.checkout,
      getShop:id=>p.read().shopService.getShop(id),
      availability:(shop,spot,entry)=>p.read().shopService.availability(shop,spot,entry),
      toast:p.toast,requestRefresh:(ids,reason)=>this.request(ids,reason),flush:p.flush,leave:p.leave};
  }
  get active():boolean{return !!this.port.currentShop();}
  open(spotId:string):void{openSpotShopModal(this.port.openHost(),spotId);}
  bindLegacy(root:ParentNode):void{
    bindLegacyShopActions({...this.actions(),surface:this.port.surface,isCurrent:this.port.current,modal:this.port.modal},root);
  }
  mount(root:HTMLElement,owner:string,own:OwnPageResource):()=>void {
    own(bindNextShopPositions(root,this.port.currentShop(),owner));
    return bindNextShopActions(this.actions(),root);
  }
  registerRegions(executor:UIUpdateExecutor):void{
    executor.region(update=>this.handlesRegion(update.hostId),update=>{
      const applied=this.refreshLegacyRegions([update.hostId]);
      return {outcome:applied?'applied':'not-found',reason:applied?undefined:'region-host-missing'};
    });
  }
  refreshPanels(parts:readonly NextPagePart[]):boolean{
    if(!this.active)return false;
    this.refreshParts(parts,'refresh-panels');this.port.flush();return true;
  }
  handlesRegion(id:string):boolean{return this.active&&isShopRegion(id);}
  refreshFacts(reason:string):void{this.request(SHOP_REGION_HOST_IDS.slice(1),reason);}
  refreshParts(parts:readonly NextPagePart[],reason:string):void {
    this.request(SHOP_REGION_HOST_IDS.filter(id=>parts.includes(partsFor(id))),reason);
  }
  private request(hostIds:readonly string[],reason:string):void {
    if(!this.active)return;
    const hosts=[...new Set(hostIds)].filter(isShopRegion);
    if(this.port.mounted()){
      if(hosts.length)this.port.refreshNext(hosts.map(partsFor));
      return;
    }
    for(const hostId of hosts)this.port.enqueue({type:'region',destination:{kind:'host'},hostId,reason});
  }
  refreshLegacyRegions(hostIds:readonly string[]):boolean {
    const p=this.port,workspace=p.currentShop();
    if(!workspace)return false;
    const ids=[...new Set(hostIds)].filter(isShopRegion);
    if(!ids.length)return false;
    const context=p.context();
    p.collectColumns(context);
    const template=p.root.ownerDocument.createElement('template');
    template.innerHTML=renderShopWorkspace(context,workspace).trim();
    let replaced=0;
    for(const id of ids){
      const current=findHost(p.root,id), next=findHost(template.content,id);
      if(!current||!next)continue;
      const scrolls=new Map([...workspaceColumnScrollTargets(current)].map(([key,element])=>[key,element.scrollTop]));
      const focus=captureFocusWithin(current);
      p.beforeRemove(current);
      current.outerHTML=next.outerHTML;
      const replacement=findHost(p.root,id);
      if(replacement){
        p.bindShared(replacement);
        for(const [key,node] of workspaceColumnScrollTargets(replacement)){
          const top=scrolls.get(key);if(top!==undefined)node.scrollTop=top;
        }
        restoreFocusWithin(replacement,focus);
      }
      replaced++;
    }
    if(!replaced)return false;
    p.adopted(context);
    return replaced===ids.length;
  }
}

/** A new typed visit is opened only after the navigation owner accepts it. */
export function openSpotShopModal(ctrl: ShopOpenHost, spotId: string): void {
  const spot = ctrl.game.world.spots.get(spotId);
  const functionality = spot && ctrl.game.spotFunctionalitySystem.functionalitiesOf(spot, ctrl.game.state)
    .find(fn => fn.kind === 'shop' && fn.shopId);
  if (!spot || spot.areaId!==ctrl.game.getView().currentAreaId || !functionality?.shopId) return;
  const shop = ctrl.game.shopService.getShop(functionality.shopId);
  if(!shop||shop.condition&&!ctrl.game.conditionSystem.evaluateGroup(shop.condition,ctrl.game.state))return;
  if (ctrl.isShopActive()) ctrl.disposeShopWorkspace();
  const returnContext = ctrl.workspaceLocation();
  const sessionId = `${spotId}:${functionality.shopId}`;
  if(!ctrl.enterWorkspaceRoute({ kind: 'shop', sessionId }))return;
  const themeId = `shop-workspace:${spotId}:${functionality.shopId}`;
  if (shop?.theme) {
    ctrl.commands.pushEphemeralTheme({
      id: themeId,
      owner: `workspace:shop:${spotId}:${functionality.shopId}`,
      scope: 'ephemeral',
      groupId: shop.theme.colorGroupId,
      palette: shop.theme.palette,
      tokens: shop.theme.tokens,
      nodeOverrides: shop.theme.nodes,
      background: shop.theme.background,
      presentation: shop.theme.presentation,
    });
    ctrl.undoOnFailure(()=>ctrl.commands.popEphemeralTheme(themeId));
    // A native page transition captures the existing picture before painting the shop.
    if(ctrl.gamePageRenderer!=='next')ctrl.refreshTheme();
  }
  const workspace: ShopWorkspaceState = {
    type: 'shop', spotId, shopId: functionality.shopId!, session: new ShopSession(),
    feed: [{ kind: 'enter', text: `进入 ${shop?.name ?? '商店'}。` }],
    returnContext,
    themeId,
  };
  ctrl.installWorkspace(workspace);
  ctrl.render();
}
