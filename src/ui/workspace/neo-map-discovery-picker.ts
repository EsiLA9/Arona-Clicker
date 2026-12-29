import type {UIContext} from '../runtime/context';
import type {ModalManager} from '../interaction/modal';
import type {EntityWorkbenchActions} from './entity-sources';
import {bindNaviChooser,naviMatches,renderNaviChooser,type NaviItem,type NaviChooserState} from '../components/shared/navi';
import {expandMapDiscovery,type AreaMapDef,type MapNodeDiscovery,type MapDiscoverySelector} from '../../data-services/contracts/area-map';

const address=(s:MapDiscoverySelector)=>JSON.stringify(s.kind==='node'?['node',s.nodeId]:s.kind==='group'?['group',s.groupId]:['all']);
export function discoverySummary(map:AreaMapDef|undefined,discovery:MapNodeDiscovery|undefined):string{
  if(!discovery?.selectors.length)return '未配置';
  return discovery.selectors.map(s=>s.kind==='all'?'全部节点':s.kind==='group'
    ?'节点组 · '+(map?.nodeGroups?.find(g=>g.id===s.groupId)?.name||s.groupId)
    :map?.nodes.find(n=>n.id===s.nodeId)?.name||s.nodeId).join('、');
}

type ReadMap=()=>{map:AreaMapDef;identity:string}|undefined;

/** A local map list, not global entity IDs. The same Navi chooser supplies
 * search, review, multi-select and explicit commit for both author surfaces. */
export function openMapDiscoveryPicker(ctx:UIContext,modal:Pick<ModalManager,'open'|'close'>,trigger:HTMLElement,scope:string,read:ReadMap,
  current:MapNodeDiscovery|undefined,commit:(value:MapNodeDiscovery)=>void,live:()=>boolean=()=>trigger.isConnected,options:{membersOnly?:boolean}={}):boolean{
  const snapshot=read();if(!snapshot)return false;
  const {map}=snapshot;
  const rows:NaviItem[]= [
    ...(options.membersOnly?[]:[{value:address({kind:'all'}),label:'全部节点',branch:'范围',description:'提交时展开当前图的所有已声明节点。'}]),
    ...map.nodes.map(n=>({value:address({kind:'node',nodeId:n.id}),label:n.name??n.id,branch:'节点',note:n.id,
      disabled:map.nodes.filter(other=>other.id===n.id).length!==1})),
    ...(options.membersOnly?[]:map.nodeGroups??[]).map(g=>({value:address({kind:'group',groupId:g.id}),label:g.name??g.id,branch:'节点组',note:g.id,
      disabled:map.nodeGroups!.filter(other=>other.id===g.id).length!==1})),
  ];
  const selectors=new Map<string,MapDiscoverySelector>([
    [address({kind:'all'}),{kind:'all'}],
    ...map.nodes.map(n=>[{kind:'node',nodeId:n.id} as const]).map(([s])=>[address(s),s] as const),
    ...(map.nodeGroups??[]).map(g=>[{kind:'group',groupId:g.id} as const]).map(([s])=>[address(s),s] as const),
  ]);
  const decode=(values:string[]):MapNodeDiscovery|undefined=>{
    const picked=values.flatMap(id=>selectors.has(id)?[selectors.get(id)!]:[]);
    if(picked.length!==values.length||values.some(id=>rows.filter(r=>r.value===id&&!r.disabled).length!==1))return;
    const next={selectors:picked,...(current?.targets?{targets:[...current.targets]}:{})};
    return expandMapDiscovery(map,next)!==undefined?next:undefined;
  };
  const state:NaviChooserState<NaviItem>={
    f:{key:'map-discovery',kind:'areaMapNode',label:'发现名单',scope,owner:map.id,values:(current?.selectors??[]).map(address),multiple:true,required:true,recent:false},
    p:{escape:ctx.escapeHtml,context:ctx,rows:()=>rows,save:()=>false},
    rows,matches:query=>naviMatches(rows,query),
    selectionError:values=>values.length&& !decode(values)?'名单引用无效，请调整。':'',
    commit(values){
      const fresh=read(),next=decode(values);
      if(!live()||fresh?.identity!==snapshot.identity)return '地图或编辑位置已变化，请重新选择。';
      if(!next)return '请选择有效的本图名单。';
      try{commit(next);modal.close();return '';}catch(error){return error instanceof Error?error.message:String(error);}
    }
  };
  let binding:ReturnType<typeof bindNaviChooser<NaviItem>>|undefined;
  const panel=modal.open({title:'选择发现名单',appearance:'editor',panelClass:'nv-picker',overlayScrollbar:true,
    returnFocus:()=>trigger.isConnected?trigger:null,onClose:()=>binding?.release(),body:renderNaviChooser(state),
    onAction:action=>{if(action==='apply')binding?.confirm();}});
  binding=bindNaviChooser(panel,state);
  return true;
}
export function pickMapDiscovery(ctx:UIContext,ctrl:EntityWorkbenchActions,scope:string,trigger:HTMLElement,map:AreaMapDef,
  current:MapNodeDiscovery|undefined,commit:(value:MapNodeDiscovery)=>void,options:{membersOnly?:boolean}={}):void{
  const active=ctrl.captureView();
  const read=()=>{
    const result=ctrl.index()?.resolveReference(scope,['areaMaps'],map.id);
    if(result?.kind!=='unique')return;
    const value=result.row.declaration.record.value as unknown as AreaMapDef;
    return {map:value,identity:JSON.stringify([result.row.recordId,result.row.revision,result.row.declaration.record.occurrenceId,value])};
  };
  const actual=read();
  if(!actual||JSON.stringify(actual.map.nodeGroups??[])!==JSON.stringify(map.nodeGroups??[])
    ||JSON.stringify(actual.map.nodes.map(n=>n.id))!==JSON.stringify(map.nodes.map(n=>n.id))){
    ctrl.files.toast('当前地图名单已变化，请重新打开。','error');return;
  }
  openMapDiscoveryPicker(ctx,ctrl.files.modal,trigger,scope,read,current,commit,()=>active()&&trigger.isConnected,options);
}
