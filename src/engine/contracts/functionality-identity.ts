/** An authored local ID belongs to one host and one source. Runtime action IDs
 * preserve native commands while making additions unambiguous across providers. */
export type FunctionalityHost = {kind:'spot';id:string}|{kind:'mapNode';mapId:string;nodeId:string};
export type FunctionalitySource={kind:'native'}|{kind:'enhancement'|'affector';id:string};
export interface FunctionalityIdentity {host:FunctionalityHost;source:FunctionalitySource;localId:string}
const PROVIDED='@provided:';
export function functionalityActionId(identity:FunctionalityIdentity):string {
  if(identity.source.kind==='native')return identity.localId;
  const host=identity.host.kind==='spot'?['spot',identity.host.id]:['mapNode',identity.host.mapId,identity.host.nodeId];
  return PROVIDED+JSON.stringify([host,identity.source.kind,identity.source.id,identity.localId]);
}
export function functionalityIdIssue(rows:readonly {id:string}[]|undefined){
  const seen=new Set<string>();
  for(const [index,row] of (rows??[]).entries()){
    if(typeof row?.id!=='string'||!row.id.trim()||row.id.startsWith(PROVIDED)||seen.has(row.id))return {index,id:row?.id};
    seen.add(row.id);
  }
}
