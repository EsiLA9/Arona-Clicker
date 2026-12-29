// @vitest-environment happy-dom
import {expect,it,vi} from 'vitest';
import {migrateMapNodeArt} from '../../../src/data-services/contracts/map-node-art-migration';
import {validateAreaMapShapes,validateAreaMapReferences} from '../../../src/data-services/registry/area-map-validation';
import {renderAreaMapCanvas,renderAreaMapNode} from '../../../src/ui/components/map/area-map-workspace';
import {renderSelectorGraphNode,type SelectorGraphNodeView} from '../../../src/ui/components/navigation/selector-graph';
import type {AreaMapDef,MapNodeAppearance} from '../../../src/data-services/contracts/area-map';
import type {UIContext} from '../../../src/ui/runtime/context';
import {mapNodeRadius} from '../../../src/ui/components/map/map-node-art';
import {escapeHtml} from '../../../src/ui/presentation/view-format';
const fail=(m:string):never=>{throw Error(m)};
const map=(appearance?:MapNodeAppearance):AreaMapDef=>({id:'base:area-map:test',name:'Test',nodes:[{id:'n',position:{x:80,y:100},appearance}],edges:[]});
it('migrates explicit legacy parts only, retains identity, and never restores invisible defaults',()=>{
  const old={...map(),nodes:[{id:'n',position:{x:80,y:100},appearance:{symbol:'school',footprint:true,pillar:false,plate:true,ring:{style:'none'},shadow:{width:10}}}]};
  const normalized=migrateMapNodeArt(old) as unknown as AreaMapDef;
  const a=normalized.nodes[0].appearance!;
  expect(a).toEqual({art:{kind:'picture',picId:'base:map-node(pic):school'},plate:{shape:'circle',expand:5},elevation:0,elevationDecoration:{style:'projection'},shadow:{width:10}});
  expect(migrateMapNodeArt(normalized)).toBe(normalized);
  const bare=map({size:32});expect(migrateMapNodeArt(bare)).toBe(bare);
  expect(()=>validateAreaMapShapes([normalized],fail)).not.toThrow();
});
it('rejects mixed sources, stray height decorations, and invalid IDs but permits a legal missing main Pic',()=>{
  const issue=(appearance:unknown)=>()=>validateAreaMapShapes([map(appearance as MapNodeAppearance)],fail);
  expect(issue({art:{kind:'shape',shape:'circle',picId:'base:icon(pic):x'}})).toThrow();
  expect(issue({art:{kind:'picture',picId:'garbage'}})).toThrow();
  expect(issue({elevationDecoration:{style:'both'}})).toThrow();
  expect(issue({elevation:Infinity})).toThrow();
  expect(issue({elevation:0,elevationDecoration:{style:'both'}})).not.toThrow();
  const fallback=map({art:{kind:'picture',picId:'base:icon(pic):missing'}});
  expect(()=>validateAreaMapReferences(new Map([[fallback.id,fallback]]),new Map(),new Map(),new Map(),new Map(),fail)).not.toThrow();
});
it('shares main geometry, no implicit decorations, independent feedback and zero height semantics',()=>{
  const picId='base:icon(pic):demo',src='data:image/png;base64,iVBORw0K';
  const pics={urlOf:(id:string)=>id===picId?src:undefined,defOf:(id:string)=>id===picId?{id,src}:undefined};
  const ctx={escapeHtml,pics};
  const appearance:MapNodeAppearance={size:42,art:{kind:'picture',picId}};
  const node={id:'n',name:'Node',position:{x:80,y:100},appearance,ready:true};
  const session={currentMapId:'map',sessionId:'test',revision:1,selectedNodeId:'n',view:{name:'Map',nodes:[node],edges:[]}};
  const selector:SelectorGraphNodeView={nodeId:'n',entityId:'init',kind:'init',index:0,title:'Node',state:'active',stateLabel:'active',kindLabel:'init',position:node.position,planePosition:node.position,elevation:0,appearance,fog:false,ariaLabel:'Node',graphTargets:[],functions:[]};
  const host=document.createElement('div');
  host.innerHTML='<svg>'+renderAreaMapNode(ctx,session,node,2)+renderSelectorGraphNode({escapeHtml,game:{pics}} as unknown as UIContext,selector,null,true,false,'atlas',2)+'</svg>';
  const nodes=[...host.querySelectorAll('[data-area-map-node]')];
  expect(nodes).toHaveLength(2);
  for(const root of nodes){
    expect(root.querySelector('image')?.getAttribute('width')).toBe('42');
    expect(root.querySelector('[data-map-author-plate],[data-map-author-ring],.area-map-node__shadow')).toBeNull();
    expect(root.querySelector('.map-node-feedback')).toBeTruthy();
    expect(root.querySelector('[data-map-main-host]')).toBeTruthy();
  }
  for(const elevation of [undefined,0,15,-15]){
    const a={...appearance,elevation,elevationDecoration:{style:'both' as const},shadow:{color:'#fff'}};
    host.innerHTML=renderAreaMapCanvas(ctx,{...session,view:{...session.view,nodes:[{...node,appearance:a}]}},{x:0,y:0,scale:1});
    expect(!!host.querySelector('[data-map-ground-projection]')).toBe(elevation!==undefined);
    expect(!!host.querySelector('[data-map-elevation-support]')).toBe(elevation!==undefined&&elevation!==0);
    expect(host.querySelector('.area-map-node__shadow')).toBeTruthy();
    expect(host.querySelector('[data-area-map-node]')?.getAttribute('transform')).toBe('translate(80 '+(100-(elevation??0))+')');
  }
  const warn=vi.spyOn(console,'warn').mockImplementation(()=>{});
  try{const missing={...node,appearance:{art:{kind:'picture' as const,picId:'base:icon(pic):missing'}}};
    expect(renderAreaMapNode(ctx,session,missing)).toContain('data-map-art-missing');
    expect(renderAreaMapNode(ctx,session,missing)).toContain('data-map-art-missing');
    expect(warn).toHaveBeenCalledTimes(1);
  }finally{warn.mockRestore();}
});

it('suppresses both rings without discarding the authored ring or the independent hit target',()=>{
  const appearance:MapNodeAppearance={size:42,ring:{style:'dashed',gap:8,width:2},hideRings:true};
  const node={id:'n',name:'Node',position:{x:80,y:100},appearance,ready:true};
  const pics={urlOf:()=>undefined,defOf:()=>undefined};
  const session={currentMapId:'map',sessionId:'test',revision:1,selectedNodeId:'n',view:{name:'Map',nodes:[node],edges:[]}};
  const selector:SelectorGraphNodeView={nodeId:'n',entityId:'init',kind:'init',index:0,title:'Node',state:'active',stateLabel:'active',kindLabel:'init',position:node.position,planePosition:node.position,elevation:0,appearance,fog:false,ariaLabel:'Node',graphTargets:[],functions:[]};
  const host=document.createElement('div');
  host.innerHTML='<svg>'+renderAreaMapNode({escapeHtml,pics},session,node)+renderSelectorGraphNode({escapeHtml,game:{pics}} as unknown as UIContext,selector,null,true,false,'atlas')+'</svg>';
  expect(host.querySelectorAll('[data-map-hide-rings=true]')).toHaveLength(2);
  expect(host.querySelectorAll('[data-map-author-ring],.map-node-feedback')).toHaveLength(0);
  expect(host.querySelectorAll('.area-map-node__hit,.selector-node-hit')).toHaveLength(2);
  expect(mapNodeRadius(appearance)).toBe(21);
  expect(mapNodeRadius({...appearance,hideRings:false})).toBe(31);
  expect(appearance.ring).toEqual({style:'dashed',gap:8,width:2});
  expect(()=>validateAreaMapShapes([map({...appearance,hideRings:'false' as unknown as boolean})],fail)).toThrow('hideRings');
});