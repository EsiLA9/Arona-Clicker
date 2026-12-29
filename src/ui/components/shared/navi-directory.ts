import { EditorExplorerService } from '../../workspace/editor-explorer-service';
import { indexEditorExplorer, type EditorExplorerNode } from '../../workspace/editor-explorer-nodes';
import { createEditorExplorerColumn, refreshEditorExplorerColumn, type EditorExplorerTreeDescription } from '../../workspace/editor-explorer-column';
import type { UIContext } from '../../runtime/context';
import type { NaviField, NaviItem, NaviProvider } from './navi';

export interface NaviDirectory<T> {
  positions: readonly EditorExplorerNode[];
  item(node: EditorExplorerNode): T | undefined;
  options?: EditorExplorerTreeDescription['options'];
  mountPreviews?(root:HTMLElement,signal:AbortSignal):void;
}

/** The workbench tree owns layout, projection, expansion, mounting, scroll and focus.
 * A chooser only supplies eligible positions and what it means to activate one. */
export function mountNaviDirectory<T extends NaviItem>(root: HTMLElement, p: Pick<NaviProvider<T>,'context'|'escape'|'directory'>, f: NaviField,
  rows: T[], preview: (item: T) => void, filter: (items?: Set<T>, label?: string) => void) {
  const source = p.directory?.(f,rows);
  const service = new EditorExplorerService(), type = 'navi';
  const positions = [...(source?.positions ?? [])];
  const candidates = new Map<string,T>(), placement = new Map<T,string>(),pictures=new Map<T,NonNullable<EditorExplorerNode['presentation']>['picturePreview']>();
  const remember = (node: EditorExplorerNode, row: T) => {
    candidates.set(node.placementKey,row);
    if(node.presentation?.picturePreview)pictures.set(row,node.presentation.picturePreview);
    if(!placement.has(row)) placement.set(row,node.placementKey);
  };
  for(const node of positions) {
    if(source?.options?.domainVisible?.(node) === false) continue;
    const row=source?.item(node);
    if(row) remember(node,row);
  }
  // Only declarations without a position in the real directory need an explicit
  // unplaced section. Non-entity types such as flags also have no workbench tree.
  const folders=new Set<string>();
  rows.forEach((row,i)=>{
    if(placement.has(row))return;
    const label=source?'无目录位置':row.branch||row.sourceLabel||row.source||f.label;
    const key='navi:folder:'+label;
    if(!folders.has(key)) {
      folders.add(key);
      positions.push({placementKey:key,label,folder:{},searchableText:[label]});
    }
    const node:EditorExplorerNode={placementKey:'navi:item:'+i,parentKey:key,label:row.label,
      searchableText:[row.label,row.value],presentation:{kind:f.kind,tooltip:row.value,auxiliaryLabel:row.disabled?'仅供查阅':undefined},
      resource:{providerKey:type,resourceKey:'navi:item:'+i,id:row.value,kind:f.kind}};
    positions.push(node); remember(node,row);
  });
  const index=indexEditorExplorer(positions);
  const members=new Map<string,Set<T>>();
  for(const [key,row] of candidates) {
    for(let parent=index.byKey.get(key)?.parentKey;parent!==undefined;parent=index.byKey.get(parent)?.parentKey) {
      let set=members.get(parent);
      if(!set)members.set(parent,set=new Set());
      set.add(row);
    }
  }
  const visible=(node:EditorExplorerNode)=>candidates.has(node.placementKey);
  const describe=()=>{
    const state=service.snapshot(type);
    return { title:f.label,treeOnly:true,directoryIntent:'preview' as const,panes:[{
      key:'navi',title:f.label,scrollKey:'navi-tree',listKey:'navi-tree',
      tree:{positions,emptyMessage:'暂无目录项',noMatchMessage:'没有可选项',options:{
        domainVisible:visible,
        defaultExpanded:(node:EditorExplorerNode)=>folders.has(node.placementKey) || !!source?.options?.defaultExpanded?.(node),
        expandedOverrides:state.expandedOverrides, selectedPlacementKey:state.selectedPlacementKey,
        revealPlacementKey:state.reveal?.placementKey,
      }}
    }]};
  };
  let selectedFolder:string|undefined;
  const column=createEditorExplorerColumn(p.context ?? {escapeHtml:p.escape} as UIContext,type,service,{
    describe,
    selectPlacement(key){
      const row=candidates.get(key);
      if(row)preview(row);
      if(!members.has(key))return;
      selectedFolder=key===selectedFolder?undefined:key;
      const group=selectedFolder?new Set(members.get(selectedFolder)):undefined;
      if(group&&row)group.add(row);
      filter(group,selectedFolder?index.byKey.get(key)?.label:undefined);
    },
    openResource(request){
      const row=request.placementKey&&candidates.get(request.placementKey);
      if(!row)return false;
      preview(row);return true;
    }
  });
  root.innerHTML='<div class="workspace-column__body">'+column.content+'</div>';
  const signal=new AbortController();
  const unbind=column.bind(root,signal.signal);
  return {
    picture:(row:T)=>pictures.get(row),mountPreviews:source?.mountPreviews,
    release(){signal.abort();unbind();},
    initialFilter(key:string){
      const exact=positions.filter(node=>members.has(node.placementKey)&&node.placementKey===key);
      const hits=exact.length?exact:positions.filter(node=>members.has(node.placementKey)&&(node.resource?.id===key||node.label===key));
      if(hits.length!==1)return false;
      const node=hits[0];selectedFolder=node.placementKey;
      const group=new Set(members.get(selectedFolder));
      const row=candidates.get(selectedFolder);if(row)group.add(row);
      filter(group,node.label);return true;
    },
    clear(){selectedFolder=undefined;service.clearReveal(type);service.selectPlacementInColumn(root,type);refreshEditorExplorerColumn(root);},
    reveal(row:T){
      const key=placement.get(row);
      if(!key)return;
      const node=index.byKey.get(key);
      service.selectPlacement(type,key);
      service.reveal(type,node?.resource?.resourceKey ?? key,key,node?.sourceKey);
      refreshEditorExplorerColumn(root);
      service.revealPlacement(root,type,key);
    }
  };
}
