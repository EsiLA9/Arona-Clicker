import { bindNextRecordsActions } from '../components/shared/next-records-page';
import { refreshRecordAchievementGroups,renderAchievementGroups } from '../components/shared/service-workspace';
import { createUIContext,type UIContext } from '../runtime/context';
import type { RuntimeUiReadModel } from '../../arona-clicker/contracts/runtime/ui-read-model';
import type { NextPagePart,NextPageRefresh } from '../workspace/game-page-contracts';
import type { UIUpdateExecutor } from '../update/ui-update-executor';
import type { UIUpdateRequest } from '../update/ui-update-types';
interface RecordsPagePort {
  root():HTMLElement;game():RuntimeUiReadModel;started():boolean;active():boolean;next():boolean;
  refresh(parts?:readonly NextPagePart[],reason?:NextPageRefresh['reason']):boolean;
  context():UIContext;dismiss(node:HTMLElement):void;request(update:UIUpdateRequest):void;flush():void;
}
export class RecordsPageOwner {
  constructor(private readonly port:RecordsPagePort){}
  mount(root:HTMLElement){return bindNextRecordsActions(root,this.port.context,(parts,reason)=>{this.port.refresh(parts,reason);});}
  registerRegions(executor:UIUpdateExecutor):void{executor.region(update=>update.hostId==='workspace.observations.achievement-records',()=>this.refreshAchievementRows()?{outcome:'applied'}:{outcome:'not-found',record:false});}
  requestAchievementRefresh(immediate=false):void{
    if(!this.port.started()||!this.port.active())return;
    this.port.request({type:'region',destination:{kind:'host'},hostId:'workspace.observations.achievement-records',reason:'records-facts'});
    if(immediate)this.port.flush();
  }
  refreshAchievementRows():boolean{
    const p=this.port;
    if(!p.started()||!p.active())return false;
    if(p.next())return p.refresh();
    return refreshRecordAchievementGroups(p.root().querySelector<HTMLElement>('[data-workspace-frame="service-records"] [data-achievement-groups]'),
      createUIContext(p.game()),renderAchievementGroups,p.dismiss);
  }
}
