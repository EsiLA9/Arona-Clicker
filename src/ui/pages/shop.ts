import type { UIUpdateExecutor } from '../update/ui-update-executor';
import type { GameReadModel, GameCommands } from '../../arona-clicker/contracts/runtime/runtime';
import type { ToastService } from '../components/shared/toast';
import type { NextPagePart, OwnPageResource } from '../workspace/game-page-contracts';
import type { ShopWorkspaceState } from '../workspace/workspace-state';
import { bindNextShopPositions } from '../components/inventory/next-shop-page';
import { bindNextShopActions,type ShopActionPort, SHOP_REGION_HOST_IDS } from './shop-actions';
import { getSpotReveal } from '../components/tooltip/tooltip';
import { ShopSession } from './shop-session';
import type { WorkspaceLocation,WorkspaceRoute } from '../workspace/workspace-router';

export interface ShopOpenHost {
  readonly game:Pick<GameReadModel,'world'|'state'|'spotFunctionalitySystem'|'shopService'|'conditionSystem'|'getView'|'spot'>;
  readonly commands:Pick<GameCommands,'pushEphemeralTheme'|'popEphemeralTheme'>;
  undoOnFailure(action:()=>void):void;
  isShopActive():boolean;
  disposeShopWorkspace():void;
  workspaceLocation():WorkspaceLocation;
  enterWorkspaceRoute(route:Extract<WorkspaceRoute,{kind:'shop'}>):boolean;
  installWorkspace(workspace:ShopWorkspaceState):void;
  render():void;
}

interface ShopPagePort {
  root:HTMLElement;
  read():Pick<GameReadModel,'shopService'>;
  currentShop():ShopWorkspaceState|undefined;
  checkout:GameCommands['checkoutShop'];
  labels:ShopActionPort['labels'];
  toast:ToastService['show'];reportProblem?(error:unknown):void;
  flush():void;
  leave():void;
  mounted():boolean;
  refreshNext(parts:readonly NextPagePart[]):void;
  openHost():ShopOpenHost;
}
const partsFor=(host:string):NextPagePart=>host.startsWith('left')?'left':host.startsWith('center')?'center':'right';
const isShopRegion=(id:string)=>SHOP_REGION_HOST_IDS.includes(id as typeof SHOP_REGION_HOST_IDS[number]);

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
      availability:(shop,spot,entry,functionId)=>p.read().shopService.availability(shop,spot,entry,functionId),
      toast:p.toast,reportProblem:p.reportProblem,requestRefresh:(ids,reason)=>this.request(ids,reason),flush:p.flush,leave:p.leave};
  }
  get active():boolean{return !!this.port.currentShop();}
  open(spotId:string,functionId?:string):void{openSpotShop(this.port.openHost(),spotId,functionId);}
  mount(root:HTMLElement,owner:string,own:OwnPageResource):()=>void {
    own(bindNextShopPositions(root,this.port.currentShop(),owner));
    return bindNextShopActions(this.actions(),root);
  }
  registerRegions(executor:UIUpdateExecutor):void{
    executor.region(update=>this.handlesRegion(update.hostId),update=>{
      const applied=this.port.mounted();
      if(applied)this.port.refreshNext([partsFor(update.hostId)]);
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
  }
}

/** A new typed visit is opened only after the navigation owner accepts it. */
export function openSpotShop(ctrl: ShopOpenHost, spotId: string,functionId?:string): void {
  const spot = ctrl.game.world.spots.get(spotId);
  const matches = spot ? ctrl.game.spotFunctionalitySystem.actionsOf(spot,ctrl.game.state,getSpotReveal({game:ctrl.game,view:ctrl.game.getView()},spot).utilityKnown)
    .filter(row=>row.ready).map(row=>row.definition)
    .filter(fn => fn.kind === 'shop' && fn.shopId && (functionId===undefined||fn.id===functionId)) : [];
  const functionality=matches.length===1?matches[0]:undefined;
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
  }
  const workspace: ShopWorkspaceState = {
    type: 'shop', spotId, shopId: functionality.shopId!, functionalityId:functionality.id, session: new ShopSession(),
    feed: [{ kind: 'enter', text: `进入 ${shop?.name ?? '商店'}。` }],
    returnContext,
    themeId,
  };
  ctrl.installWorkspace(workspace);
  ctrl.render();
}
