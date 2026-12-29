import type { RuntimeUiReadModel } from '../../arona-clicker/contracts/runtime/ui-read-model';
import type { GameCommands } from '../../arona-clicker/contracts/runtime/runtime';
import type { PanelState } from '../workspace/panel-state';
import type { WorkspaceRoute } from '../workspace/workspace-router';
import type { NextReturnSource } from '../workspace/workspace-navigation';
import type { UISurfaceToken } from '../update/ui-surface';
import type { OwnPageResource } from '../workspace/game-page-contracts';
import type { GachaOfferPort } from './gacha-feedback';
import { bindNextGachaActions,type GachaActionPort } from './gacha-actions';
import { bindNextGachaPositions } from '../components/character/next-gacha-page';
import { createUIContext } from '../runtime/context';
import { getSpotReveal } from '../components/tooltip/tooltip';

interface GachaPagePort {
  root:HTMLElement;
  read():RuntimeUiReadModel;
  state():Pick<PanelState,'workspace'|'nextAreaSpotId'|'nextAreaEnhancementId'|'nextGacha'>;
  pull:GameCommands['pullGacha'];
  pushChat:GachaOfferPort['pushChat'];
  toast:GachaOfferPort['toast'];
  surface():UISurfaceToken;
  current(token:UISurfaceToken):boolean;
  mounted():boolean;
  modalOpen():boolean;
  route():WorkspaceRoute;
  captureReturn():NextReturnSource;
  enter(route:Extract<WorkspaceRoute,{kind:'gacha'}>):boolean;
  begin():void;
  afterMount(action:()=>void):void;
  owner():string;
  game():void;
  restore(source:NextReturnSource,render:boolean):void;
  render():void;
}

/** The temporary recruitment visit owns pool, recent receipts and its semantic
 * return address. A page remount does not re-issue a random draw. */
export class GachaPageOwner {
  private source?:NextReturnSource;
  constructor(private readonly port:GachaPagePort){}
  returnSource():NextReturnSource|undefined{return this.source;}
  restoreSource(source:NextReturnSource|undefined):void{this.source=source;}
  clearReturn():void{this.source=undefined;}
  clearVisit():void{this.port.state().nextGacha=undefined;}
  offerActions():GachaOfferPort {
    const p=this.port;
    return {pull:p.pull,variantName:id=>p.read().rosterSystem.getVariant(id)?.displayName,toast:p.toast,pushChat:p.pushChat};
  }
  private actions():GachaActionPort {
    const p=this.port;
    return {...this.offerActions(),root:p.root,currentVisit:()=>p.state().nextGacha,
      surface:p.surface,isCurrent:p.current,mounted:p.mounted,modalOpen:p.modalOpen,
      leave:()=>this.back(),render:p.render,
      labels:()=>({nameOf:createUIContext(p.read()).nameOf}),worldProgressId:()=>p.read().state.worldProgressId??null};
  }
  mount(root:HTMLElement,owner:string,own:OwnPageResource):()=>void {
    own(bindNextGachaPositions(root,this.port.state().nextGacha,owner));
    return bindNextGachaActions(this.actions(),root);
  }
  open(spotId?:string,opener?:HTMLElement):boolean {
    const p=this.port;
    const source=p.route();
    if(source.kind==='gacha')return true;
    if(source.kind!=='game'&&source.kind!=='area'&&source.kind!=='contacts'&&!(source.kind==='service'&&source.page==='records'))return false;
    if(p.modalOpen())return true;
    const game=p.read(),spot=spotId?game.world.spots.get(spotId):undefined;
    if(spotId&&(!opener?.isConnected||!p.root.contains(opener)||opener.dataset.openSpotGacha!==spotId||
      !spot||spot.areaId!==game.getView().currentAreaId||!getSpotReveal(createUIContext(game),spot).utilityKnown||
      !opener.dataset.spotFunction||game.spotFunctionalitySystem.actionsOf(spot,game.state,true).filter(row=>row.ready&&row.definition.kind==='gacha'&&row.definition.id===opener.dataset.spotFunction).length!==1)){
      p.toast('招募入口已失效，请从当前设施重新打开。','info');return true;
    }
    const returnSource=p.captureReturn(),id=crypto.randomUUID();
    if(!p.enter({kind:'gacha',sessionId:id}))return true;
    this.source=returnSource;
    const state=p.state();
    state.workspace=undefined;state.nextAreaSpotId=undefined;state.nextAreaEnhancementId=undefined;
    state.nextGacha={id,spotId,functionalityId:opener?.dataset.spotFunction,scope:spotId&&spot?.gachaPools?.length?'own':'global',poolId:null,recent:[],busy:false,uncertain:false};
    p.render();return true;
  }
  back(render=true):boolean {
    const p=this.port;
    if(p.route().kind!=='gacha'||!p.state().nextGacha)return false;
    p.begin();
    const saved=this.source;p.afterMount(()=>this.clearReturn());this.clearVisit();
    if(!saved||saved.owner!==p.owner()){p.game();if(render)p.render();return true;}
    p.restore(saved,render);return true;
  }
}
