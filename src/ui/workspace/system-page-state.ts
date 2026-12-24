import type { PackCatalogEntry } from '../../arona-clicker/contracts';
import { createDatapackWorkspaceState, selectDatapackPack, type DatapackEnablementDraft, type DatapackWorkspaceSelection, type DatapackWorkspaceState } from './datapack-workspace-state';
import type { WorkspaceRoute } from './workspace-router';

/** Only the game settings pack browser owns this selection. The authoring tool has its own
 * selection. Neither is allowed to own, copy back, or reset the saved enablement draft. */
export class SettingsPackSelection {
  current?:DatapackWorkspaceSelection;
  select(id:string):void {
    if(this.current)selectDatapackPack(this.current,id);
  }
  project(entries:readonly PackCatalogEntry[],draft:DatapackEnablementDraft|undefined):DatapackWorkspaceState|undefined {
    if(!this.current){
      const {section,mode,selectedPackId}=createDatapackWorkspaceState(entries);
      this.current={section,mode,selectedPackId};
    }else if(this.current.selectedPackId&&!entries.some(row=>row.id===this.current!.selectedPackId)){
      this.current.selectedPackId=createDatapackWorkspaceState(entries).selectedPackId;
    }
    return draft&&{...draft,...this.current};
  }
}

/** Which system views actually read the catalog? No search or pack projection for an
 * unrelated game route, or just browsing a local detail. Legacy and Next share the rule. */
export function prepareServicePageFacts(route:WorkspaceRoute,localDetail:boolean,
  refreshCatalog:()=>void,inspectSaveCapability:()=>void):void {
  if(route.kind!=='service')return;
  if(route.page==='settings'){
    if(!localDetail)refreshCatalog();
    inspectSaveCapability();
  }else if(route.page==='datapack'&&!localDetail)refreshCatalog();
}
