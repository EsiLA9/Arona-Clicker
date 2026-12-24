import { regionReceipt, type RegionReceipt } from './ui-update-executor';
import type { WorkspaceRoute } from '../workspace/workspace-router';

/** Map update recovery owns route checks and the precise differences between a
 * missing local patch, a rendered recovery, and a failed destination. */
export function updateMapEntry(port:{
  route():WorkspaceRoute|null;
  isAvailable(mapId:string):boolean;
  back():void;
  refresh(mapId:string):boolean;
  render():void;
}):RegionReceipt {
  const route=port.route();
  if(route?.kind!=='map-entry'){
    port.render();
    return regionReceipt(true,'map-entry-route-ended-full-render');
  }
  if(!port.isAvailable(route.mapId)){
    port.back();port.render();
    return regionReceipt(true,'map-entry-source-invalid-restored-game');
  }
  const refreshed=port.refresh(route.mapId);
  if(!refreshed)port.render();
  return regionReceipt(true,refreshed?undefined:'map-entry-region-missing-full-render');
}
export function updateMapRegion(port:{
  route():WorkspaceRoute|null;
  pendingRun():string|null;
  clearPending():void;
  refresh():boolean;
  encounter():string|null;
  render():void;
}, encounter:boolean):RegionReceipt {
  const route=port.route();
  if(route?.kind!=='map'){
    port.clearPending();port.render();
    return regionReceipt(true,'map-route-ended-full-render');
  }
  const fallback=encounter?port.encounter():undefined;
  if(fallback===null)return regionReceipt(true);
  const refreshed=route.runId===port.pendingRun()&&port.refresh();
  if(!refreshed){port.clearPending();port.render();}
  return regionReceipt(true,encounter?`map-encounter-${fallback}-workspace-recovery`:refreshed?undefined:'map-workspace-region-missing-full-render');
}
