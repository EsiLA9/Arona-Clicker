import {captureNextReturnSource,restoreNextReturnSource,type NextReturnSource} from '../workspace/workspace-navigation';
import {createWorkspaceNavigation,NextServiceTrail,type WorkspaceServicePage,type WorkspaceRoute} from '../workspace/workspace-router';
import {resolveStoryPresentationSession} from '../workspace/story-presentation-session';
import type {PanelState} from '../workspace/panel-state';
import type {GamePagePreference} from '../workspace/game-page-contracts';
import type {SelectorNodeKind} from '../navigation/selector-contracts';
import type {GameCommands} from '../../arona-clicker/contracts';
import type {RuntimeUiReadModel} from '../../arona-clicker/contracts/runtime/ui-read-model';
import type {ToastService} from '../components/shared/toast';
interface SystemNavigationPort{
  state():PanelState;read():RuntimeUiReadModel;owner():string;
  renderer():GamePagePreference;preference():GamePagePreference;selector():{currentKind:SelectorNodeKind;previewedInitId:string|null}|undefined;
  motionPending():boolean;packInteractionBlocked():boolean;mayLeave():boolean;
  committedWorkspaceRoute():WorkspaceRoute;stageNavigation():void;cancelNavigation():boolean;
  afterNavigationMount(action:()=>void):void;setTarget(route:WorkspaceRoute):void;setWorkspaceRouteMirror(route:WorkspaceRoute):void;
  clearGachaVisit():void;navigateToService(service:NonNullable<PanelState['service']>):boolean;
  render():void;renderInitSelect():void;renderGlobalEnhancementSelect():void;renderInitOverview(id:string):void;
  projectNextNavigation(show:()=>void):boolean;restoreNavigation():void;
  activateStorySpace:GameCommands['activateStorySpace'];toast:ToastService;
}
/** One owner-qualified temporary service trail; restoring a selector does not mount a second independent route. */
export class SystemNavigation{
  constructor(private readonly port:SystemNavigationPort){}
  abort(){this.nextServiceTrail.abort();}
  clear(){this.nextServiceTrail.clear();}
  commit(owner:string,mounted:Parameters<NextServiceTrail<NextReturnSource>['commit']>[1]){this.nextServiceTrail.commit(owner,mounted);}
captureNextReturn():NextReturnSource{
    const selector=this.port.selector();
    return captureNextReturnSource(this.port.state(),this.port.owner(),selector?{kind:selector.currentKind,preview:selector.previewedInitId}:undefined);
  }

openNextSystemService(page:WorkspaceServicePage):boolean {
    const owner=this.port.owner();
    this.nextServiceTrail.useOwner(owner);
    if(page==='inventory'&&this.port.renderer()!=='next'&&!this.nextServiceTrail.active)return false;
    if(this.port.preference()!=='next'&&!this.nextServiceTrail.active)return false;
    if(this.nextServiceTrail.transitioning||this.port.packInteractionBlocked()||this.port.motionPending())return true;
    const current=this.port.committedWorkspaceRoute();
    if(current.kind==='service'&&current.page===page)return true;
    // The shop/gacha/map dedicated bag action still follows its existing explicit-leave contract.
    if(page==='inventory'&&current.kind!=='game'&&current.kind!=='area'&&current.kind!=='contacts'&&current.kind!=='service')return false;
    if(!this.port.mayLeave())return true;
    this.port.stageNavigation();
    const previous=this.nextServiceTrail.stageOpen(page,this.captureNextReturn());
    if(previous){this.restoreNextReturn(previous);return true;}
    if(page==='settings'&&current.kind!=='service')this.port.state().nextSettingsSection='home';
    this.port.state().workspace=undefined;
    this.port.state().nextAreaSpotId=undefined;
    this.port.state().nextAreaEnhancementId=undefined;
    this.port.state().areaMapSession=undefined;
    this.port.clearGachaVisit();
    this.port.state().workspaceNavigation=createWorkspaceNavigation({kind:'service',page});
    this.port.setWorkspaceRouteMirror({kind:'service',page});
    this.port.setTarget({kind:'service',page});
    this.port.render();return true;
  }

nextSystemReturnService():WorkspaceServicePage|undefined{
    this.nextServiceTrail.useOwner(this.port.owner());
    return this.nextServiceTrail.returnService;
  }

returnFromNextSystemService():boolean{
    const owner=this.port.owner();
    this.nextServiceTrail.useOwner(owner);
    if(this.port.committedWorkspaceRoute().kind!=='service')return false;
    if(this.nextServiceTrail.transitioning||this.port.packInteractionBlocked()||this.port.motionPending())return true;
    const saved=this.nextServiceTrail.stageBack();
    if(!saved)return false;
    this.restoreNextReturn(saved);return true;
  }

restoreNextReturn(source:NextReturnSource,render=true):void{
    if(source.owner!==this.port.owner()){
      this.nextServiceTrail.clear();this.port.state().nextSettingsSection=undefined;
      this.port.navigateToService('game');if(render)this.port.render();return;
    }
    this.port.stageNavigation();
    const location=source.position;
    const {valid,isInvalid}=restoreNextReturnSource(this.port.state(),source,this.port.read().getView().currentAreaId);
    if(isInvalid)this.port.afterNavigationMount(()=>this.nextServiceTrail.clear());
    this.port.setWorkspaceRouteMirror(valid);
    this.port.setTarget(valid);
    if(source.selector&&!isInvalid){
      const show=()=>{
        try{
          source.selector!.kind==='global-enh'?this.port.renderGlobalEnhancementSelect():source.selector!.preview?this.port.renderInitOverview(source.selector!.preview):this.port.renderInitSelect();
        }catch(error){
          this.nextServiceTrail.abort();
          if(!this.port.cancelNavigation())this.port.restoreNavigation();
          this.port.toast.show(String(error),'error');
        }
      };
      if(render&&!this.port.projectNextNavigation(show))show();return;
    }
    if(valid.kind==='game'||valid.kind==='area'||valid.kind==='contacts'){
      const session=resolveStoryPresentationSession(this.port.read(),this.port.state(),location.conversationVariantId);
      if(session.kind!=='unavailable')this.port.afterNavigationMount(()=>this.port.activateStorySpace(location.conversationVariantId,session.replayId));
    }
    if(render)this.port.render();
  }

private readonly nextServiceTrail=new NextServiceTrail<NextReturnSource>();
}
