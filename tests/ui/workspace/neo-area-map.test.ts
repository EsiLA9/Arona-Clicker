// @vitest-environment happy-dom
import { expect,it,vi } from 'vitest';
import { escapeHtml } from '../../../src/ui/presentation/view-format';
import { projectAuthorMap,authorMapLookup } from '../../../src/ui/workspace/area-map-projection';
import { renderAreaMapCanvas } from '../../../src/ui/components/map/area-map-workspace';
import { reconcileAreaMapCanvas } from '../../../src/ui/workspace/area-map-dom';
import { bindAreaMapCamera } from '../../../src/ui/workspace/area-map-camera';
import type { AreaMapDef } from '../../../src/data-services/contracts/area-map';
import type { EntityWorkbenchActions,EntitySources } from '../../../src/ui/workspace/entity-sources';
import type { AuthorContentMode } from '../../../src/data-services/authoring/author-content-sources';

const map:AreaMapDef={id:'m',name:'Map',nodes:[
  {id:'a',position:{x:0,y:0},functionalities:[{id:'main',kind:'attemptAreaTravel',areaId:'area',travelMode:'mapDirect'}],appearance:{art:{kind:'picture',picId:'pic'}}},
  {id:'b',position:{x:250,y:0},functionalities:[{id:'main',kind:'openMap',mapId:'unknown'}]},
  {id:'c',position:{x:NaN,y:10}},
],edges:[{fromNodeId:'a',toNodeId:'b'},{fromNodeId:'b',toNodeId:'absent'}]};

it('keeps declaration order, missing targets and diagnostics without inventing directions',async()=>{
  const p=await projectAuthorMap(map,async()=>undefined);
  expect(p.view.nodes.map(n=>n.name)).toEqual(['area','unknown']);
  expect(p.view.edges).toEqual([map.edges[0]]);
  expect(p.relations.map(r=>r.related)).toEqual([['b'],['a'],[]]);
  expect(p.index.get('a')?.functions[0].action).toEqual(map.nodes[0].functionalities![0]);
  expect(p.index.get('b')?.target).toMatchObject({available:false,id:'unknown'});
  expect(p.index.get('c')?.functions).toEqual([]);
  expect(p.issues).toHaveLength(5);
  expect((await projectAuthorMap({...map,nodes:[],edges:[]},async()=>undefined)).view.nodes).toEqual([]);
});

it('1145 simulates the first local discovery and successive reachable investigation effects without mutating the map',async()=>{
  const {projectKnowledgePreview}=await import('../../../src/ui/workspace/area-map-projection');
  const discoveryMap:AreaMapDef={id:'m',name:'map',edges:[],nodeGroups:[{id:'gate',nodeIds:['lobby']}],
    firstEntryDiscovery:{selectors:[{kind:'group',groupId:'gate'}]},nodes:[
      {id:'lobby',name:'接待',position:{x:0,y:0},reveal:{existence:{mode:'explicit'}},functionalities:[{id:'a',kind:'investigate',discovery:{selectors:[{kind:'node',nodeId:'lab'}]}}]},
      {id:'lab',name:'研究室',position:{x:100,y:0},reveal:{existence:{mode:'explicit'}},functionalities:[{id:'b',kind:'investigate',discovery:{selectors:[{kind:'all'}]}}]},
      {id:'lift',name:'电梯',position:{x:200,y:0},reveal:{existence:{mode:'explicit'}}},
    ]};
  const before=structuredClone(discoveryMap),p=await projectAuthorMap(discoveryMap,async()=>undefined);
  const ids=(steps:import('../../../src/ui/workspace/area-map-projection').DiscoveryPreviewStep[])=>projectKnowledgePreview(p,'entry',steps).view.nodes.map(n=>n.id);
  expect(ids([])).toEqual(['lobby']);
  expect(ids([{nodeId:'lab',functionId:'b'}])).toEqual(['lobby']);
  expect(ids([{nodeId:'lobby',functionId:'a'}])).toEqual(['lobby','lab']);
  expect(ids([{nodeId:'lobby',functionId:'a'},{nodeId:'lab',functionId:'b'}])).toEqual(['lobby','lab','lift']);
  expect(discoveryMap).toEqual(before);
});

it('reads names, coordinates and images from the selected author version',async()=>{
  const source={recordId:'r',recordEpoch:'epoch',path:'a',documentPointer:'',label:'source'};
  const url=(mode:string)=>'data:image/png;base64,'+btoa(mode);
  const ctrl={packs:{getRunningPackSources:()=>[{packRecordId:'r',name:'test'}],
    getPackRecord:()=>({datapack:{areas:[{id:'area',name:'current'}],pics:[{id:'pic',src:url('current')}]}})},
    index:()=>undefined,runtime:{getAuthorContentSession:()=>({probe:async({id}:{id:string},mode:string)=>
      ({kind:'ready',source:{...source,pictureUrl:url(mode)},value:{id,name:mode,src:url(mode)}})})}} as unknown as EntitySources;
  const modes:AuthorContentMode[]=['baseline','lastRunnable','current'];
  for(const [x,mode] of modes.entries()){
    const doc={...map,background:{picId:'pic'},nodes:[{...map.nodes[0],position:{x,y:0}}],edges:[]};
    const lookup=authorMapLookup(ctrl,{record:'r',source:'test',table:'areaMaps',key:'m',label:'map',value:doc},
      {key:{type:'areaMaps',id:'m',mod:'test'},mode,source});
    const p=await projectAuthorMap(doc,lookup);
    expect(p.view.nodes[0]).toMatchObject({name:mode,position:{x}});
    expect(p.view.background?.picId).toBe('pic');
    expect(p.pics.urlOf('pic')).toBe(url(mode));
  }
});

it('updates standalone SVG layers, isolates markers and releases wheel handlers',async()=>{
  const {view,pics}=await projectAuthorMap(map,async()=>undefined);
  const resources={escapeHtml,pics};
  const camera={x:0,y:0,scale:1};
  const state={sessionId:'one',currentMapId:'m',view:{...view,edges:[{...view.edges[0],directed:true}]},revision:1,selectedNodeId:null};
  const root=document.createElement('div');
  root.innerHTML=renderAreaMapCanvas(resources,state,camera)+renderAreaMapCanvas(resources,{...state,sessionId:'two'},camera);
  const [svg,second]=root.querySelectorAll<SVGSVGElement>('[data-area-map-viewport]');
  expect(svg.querySelector('line')!.getAttribute('marker-end')).not.toBe(second.querySelector('line')!.getAttribute('marker-end'));
  const node=svg.querySelector('[data-area-map-node]');
  reconcileAreaMapCanvas(svg,resources,{...state,view:{...view,nodes:[view.nodes[0]],edges:[]}});
  expect(svg.querySelector('[data-area-map-node]')).toBe(node);
  expect(svg.querySelector('line')).toBeNull();
  expect(second.querySelector('line')).toBeTruthy();
  const controls={currentMapId:'m',viewports:new Map([['m',camera]]),submitting:false};
  Object.defineProperty(svg,'getScreenCTM',{value:()=>null,configurable:true});
  bindAreaMapCamera(svg,controls,()=>{})();
  const release=bindAreaMapCamera(svg,controls,()=>{});
  svg.dispatchEvent(new WheelEvent('wheel',{deltaY:100}));
  expect(controls.viewports.get('m')!.scale).toBeCloseTo(Math.exp(-.15));
  release();
});

it('drops a late historical reference after the column changes source',async()=>{
  const {neoAreaMapColumns}=await import('../../../src/ui/workspace/neo-area-map');
  const source={recordId:'r',recordEpoch:'epoch',path:'a',documentPointer:'',label:'history'};
  let finish!:(value:unknown)=>void;
  const delayed=new Promise(resolve=>{finish=resolve;});
  const ctrl={packs:{},index:()=>undefined,runtime:{getAuthorContentSession:()=>({probe:()=>delayed})}} as unknown as EntityWorkbenchActions;
  const ctx={escapeHtml,next:true,textColorModeForHost:()=> 'auto',hoverTextColorModeForHost:()=> 'auto'} as unknown as import('../../../src/ui/runtime/context').UIContext;
  const row={record:'r',key:'m',label:'Map',source:'source',table:'areaMaps' as const,value:{...map,nodes:[map.nodes[0]],edges:[]}};
  const [old]=neoAreaMapColumns(ctx,ctrl,row,{generation:1,canWrite:()=>false,declaration:{key:{mod:'m',id:'m',type:'areaMaps'},mode:'baseline',source}},()=>{});
  const root=document.createElement('div');
  root.innerHTML=old.content;
  const lifetime=new AbortController();
  old.bind!(root,lifetime.signal);
  lifetime.abort();
  const [next]=neoAreaMapColumns(ctx,ctrl,{...row,value:{...row.value,nodes:[{...map.nodes[1],name:'current'}]}},undefined,()=>{});
  const active=new AbortController();
  const binding=next.bind!(root,active.signal);
  await vi.waitFor(()=>expect(root.textContent).toContain('current'));
  finish({kind:'ready',source,value:{name:'old'}});
  await new Promise(resolve=>setTimeout(resolve,0));
  expect(root.textContent).toContain('current');
  expect(root.textContent).not.toContain('old');
  active.abort();
  if(typeof binding==='object')binding.dispose();
});

it('uses shared fields and relation cards without counts or nested accordions, including invalid declarations',async()=>{
  const {mapInspectorPages}=await import('../../../src/ui/workspace/neo-area-map-inspector');
  const ctx={escapeHtml} as import('../../../src/ui/runtime/context').UIContext;
  const p=await projectAuthorMap({...map,collection:'explicit',reveal:{name:{mode:'explicit'}},
    nodes:[...map.nodes,{id:'solo',position:{x:0,y:90},name:'<solo>'}]},
    async(table,id)=>table==='areaMaps'?{label:'Other'}:undefined);
  const pages=mapInspectorPages(ctx,p);
  const host=document.createElement('div');
  host.innerHTML=pages.overview;
  expect(host.querySelector('.map-counts')).toBeNull();
  expect(host.textContent).toContain('断边');
  const collection=host.querySelector<HTMLSelectElement>('[data-editor-key="field:collection"] select');
  expect(collection).not.toBeNull();
  expect(collection!.disabled).toBe(true);
  expect(collection!.value).toBe('explicit');
  host.innerHTML=pages.relations;
  expect(host.querySelectorAll('.neo-relation-target')).toHaveLength(4);
  expect(host.querySelector('details')).toBeNull();
  expect(host.textContent).toContain('Other');
  expect(host.querySelector('[data-map-node-target="c"]')).toBeTruthy();
  expect(host.querySelector('solo')).toBeNull();
  const invalid=await projectAuthorMap({...map,nodes:[...map.nodes,{id:'a',name:'Duplicate',position:{x:10,y:10}}]},async()=>undefined);
  host.innerHTML=mapInspectorPages(ctx,invalid).relations;
  expect(host.querySelectorAll('[data-map-row]')).toHaveLength(2);
  expect(invalid.index.has('a')).toBe(false);
  expect(invalid.view.nodes.some(n=>n.id==='a')).toBe(false);
  expect(host.textContent).toContain('Duplicate');
  const empty=mapInspectorPages(ctx,await projectAuthorMap({...map,nodes:[],edges:[]},async()=>undefined));
  expect(empty.relations).toContain('尚未声明节点');
});
it('keeps selection and camera per instance, prunes deleted IDs and only shares manual tab choices',async()=>{
  const {createMapView,neoAreaMapColumns}=await import('../../../src/ui/workspace/neo-area-map');
  const {editorLayout}=await import('../../../src/ui/workspace/editor-workspace');
  const key='areaMaps.right.inspector';
  const original=editorLayout.viewChoice(key);
  const ctrl={packs:{},index:()=>undefined} as unknown as EntityWorkbenchActions;
  const ctx={escapeHtml,next:true,hoverTextColorModeForHost:()=> 'auto'} as unknown as import('../../../src/ui/runtime/context').UIContext;
  const mount=async(memory:ReturnType<typeof createMapView>,id:string,empty=false)=>{
    const row={record:'r',key:id,label:id,source:'source',table:'areaMaps' as const,
      value:{id,name:id,nodes:empty?[]:[{id:'shared',name:'Shared',position:{x:0,y:0}}],edges:[]}};
    const columns=neoAreaMapColumns(ctx,ctrl,row,undefined,()=>{},memory);
    const root=document.createElement('div');
    const lifetime=new AbortController();
    const bindings=columns.map(column=>{
      const section=root.appendChild(document.createElement('section'));
      section.innerHTML=(column.header??'')+column.content;
      return column.bind!(section,lifetime.signal);
    });
    await vi.waitFor(()=>{expect(root.querySelector('[data-area-map-viewport]')).toBeTruthy();expect(root.querySelector('[data-map-list-header]')).toBeTruthy();expect(root.querySelector('.map-inspector-scroll [data-overlay-scrollbar-content]')?.textContent).not.toContain('正在加载');});
    const svg=root.querySelector<SVGSVGElement>('[data-area-map-viewport]')!;
    Object.defineProperty(svg,'getScreenCTM',{value:()=>null,configurable:true});
    const click=(selector:string)=>root.querySelector(selector)!.dispatchEvent(new MouseEvent('click',{bubbles:true}));
    const tab=(page:string)=>click('[data-column-action="map-inspector:'+page+'"]');
    const dispose=()=>{
      lifetime.abort();
      for(const binding of bindings)if(typeof binding==='object')binding.dispose();
    };
    return {root,svg,click,tab,dispose};
  };
  try{
    editorLayout.setViewChoice(key,'overview');
    const first=createMapView();
    const a=await mount(first,'a');
    a.tab('relations');
    expect(createMapView().page).toBe('relations');
    a.tab('overview');
    a.click('[data-area-map-node]');
    expect(first.page).toBe('relations');
    expect(a.root.querySelector('[data-map-detail-header]')?.hasAttribute('hidden')).toBe(false);
    expect(a.root.querySelector('[data-area-map-node]')?.getAttribute('aria-pressed')).toBe('true');
    a.svg.dispatchEvent(new WheelEvent('wheel',{deltaY:100}));
    const transform=a.svg.querySelector('[data-area-map-world]')!.getAttribute('transform');
    a.click('[data-column-back]');
    a.tab('overview');
    a.tab('relations');
    expect(a.root.querySelector('[data-area-map-viewport]')).toBe(a.svg);
    expect(a.svg.querySelector('[data-area-map-world]')!.getAttribute('transform')).toBe(transform);
    a.tab('overview');
    a.click('[data-area-map-node]');
    a.dispose();
    const second=createMapView();
    expect(second.page).toBe('overview');
    const b=await mount(second,'b');
    expect(b.root.querySelector('[data-area-map-node]')?.getAttribute('aria-pressed')).toBe('false');
    expect(b.root.querySelector('[data-map-detail-header]')?.hasAttribute('hidden')).toBe(true);
    b.dispose();
    const back=await mount(first,'a');
    expect(back.svg.querySelector('[data-area-map-world]')!.getAttribute('transform')).toBe(transform);
    expect(back.root.querySelector('[data-map-detail-header]')?.hasAttribute('hidden')).toBe(false);
    expect(back.root.querySelector('[data-area-map-node]')?.getAttribute('aria-pressed')).toBe('true');
    back.click('[data-area-map-viewport]');
    expect(first.selected).toBeNull();
    back.click('[data-area-map-node]');
    back.dispose();
    const changed=await mount(first,'a',true);
    expect(first.selected).toBeNull();
    expect(changed.root.querySelector('[data-map-detail-header]')?.hasAttribute('hidden')).toBe(true);
    changed.dispose();
  }finally{editorLayout.setViewChoice(key,original);}
});

it('only moves an offscreen point and keeps the current zoom',async()=>{
  const {revealAreaMapPoint}=await import('../../../src/ui/workspace/area-map-camera');
  const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
  Object.defineProperty(svg,'getScreenCTM',{value:()=>null,configurable:true});
  svg.getBoundingClientRect=()=>new DOMRect(10,20,500,350);
  const camera={x:200,y:300,scale:2};
  expect(revealAreaMapPoint(svg,camera,{x:40,y:30})).toBe(camera);
  expect(revealAreaMapPoint(svg,camera,{x:600,y:30})).toEqual({x:-700,y:290,scale:2});
});

it('anchors one-level previews to the body and removes them without moving ground or replacing controls',async()=>{
  const {view,pics}=await projectAuthorMap({...map,background:{grid:'diamond'},nodes:[
    {id:'a',position:{x:100,y:118},appearance:{elevation:38,elevationDecoration:{style:'both'}}},
    {id:'b',position:{x:500,y:118}},
  ],edges:[{fromNodeId:'a',toNodeId:'b',ground:true}]},async()=>undefined);
  const preview={graphId:'target',targetId:'a',offset:{x:60,y:20},scale:.5,renderLink:true,
    nodes:[{id:'a',position:{x:-10,y:10}},{id:'b',position:{x:30,y:-10}}],edges:view.edges};
  const state={currentMapId:'m',sessionId:'test',revision:1,selectedNodeId:null,view};
  const ctx={escapeHtml,pics};
  const root=document.createElement('div');
  root.innerHTML=renderAreaMapCanvas(ctx,{...state,view:{...view,nodes:view.nodes.map(n=>({...n,constellation:preview}))}},{scale:1,x:0,y:0});
  const svg=root.querySelector('svg')!;
  const node=svg.querySelector('[data-area-map-node]')!;
  expect(node.getAttribute('transform')).toBe('translate(100 80)');
  const previews=svg.querySelectorAll('[data-preview]');
  expect(previews).toHaveLength(2);
  expect([...previews[0].querySelectorAll('[data-star-key]')].map(el=>el.getAttribute('transform'))).toEqual(['translate(160 100)','translate(180 90)']);
  expect(previews[0].querySelectorAll('.atlas-star-core')).toHaveLength(2);
  expect(previews[0].querySelector('[tabindex],text,[role]')).toBeNull();
  expect(previews[0].parentElement?.getAttribute('pointer-events')).toBe('none');
  const ground=svg.querySelector('[data-map-layer="ground"] line')!;
  expect(ground.getAttribute('y1')).toBe('118');
  const changed={...view.nodes[0],appearance:{kind:'point' as const,elevation:-38,footprint:false,pillar:true,shadow:{offsetY:12}},
    constellation:{...preview,targetId:'missing'}};
  reconcileAreaMapCanvas(svg,ctx,{...state,view:{...view,nodes:[changed,view.nodes[1]],background:{grid:'none'}}});
  expect(svg.querySelector('[data-area-map-node]')).toBe(node);
  expect(node.getAttribute('transform')).toBe('translate(100 156)');
  expect(svg.querySelector('[data-map-layer="ground"] line')).toBe(ground);
  expect(svg.querySelector('[data-map-grid],[data-preview],[data-map-layer="heights"] ellipse')).toBeNull();
  expect(node.querySelector('ellipse')?.getAttribute('cy')).toBe('12');
});

it('accounts for letterboxing without CTM, preserves zoom anchors and bounds visual size',async()=>{
  const {viewportPoint,nodeVisualScale,zoomAt,mapBody}=await import('../../../src/ui/components/map/area-map-geometry');
  const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
  svg.setAttribute('viewBox','0 0 1000 700');
  Object.defineProperty(svg,'getScreenCTM',{value:()=>null,configurable:true});
  vi.spyOn(svg,'getBoundingClientRect').mockReturnValue({width:1400,height:700,left:10,top:20} as DOMRect);
  expect(viewportPoint(svg,10,20)).toEqual({x:-200,y:0});
  expect(zoomAt({x:10,y:20,scale:1},{x:110,y:120},2)).toEqual({x:-90,y:-80,scale:2});
  expect([.4,1,2.2].map(nodeVisualScale)).toEqual([.55,1,1.5]);
  expect([0,38,-38].map(elevation=>mapBody({position:{x:120,y:100},appearance:{elevation}}).y)).toEqual([100,62,138]);
});
it('ends drag on pointer cancellation or map replacement, and rebinds wheel exactly once',async()=>{
 const {bindMapCameraInput}=await import('../../../src/ui/components/map/map-camera-input');
 const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');document.body.append(svg);
 let key='A',moves=0;const opts={key:()=>key,blocked:()=>false,read:()=>({x:0,y:0,scale:1}),write:()=>{moves++},zoom:()=>({x:0,y:0,scale:1})};
 const pointer=(name:string,x:number)=>svg.dispatchEvent(new PointerEvent(name,{button:0,pointerId:1,clientX:x,clientY:0}));
 let binding=bindMapCameraInput(svg,opts);
 try{pointer('pointerdown',0);pointer('pointermove',20);expect(moves).toBe(1);
 pointer('pointercancel',20);pointer('pointermove',30);expect(moves).toBe(1);expect(svg.hasAttribute('data-dragging')).toBe(false);
 pointer('pointerdown',0);key='B';pointer('pointermove',40);expect(moves).toBe(1);
 binding.dispose();binding=bindMapCameraInput(svg,opts);svg.dispatchEvent(new WheelEvent('wheel',{deltaY:40}));expect(moves).toBe(2);
 }finally{binding.dispose();svg.remove();}
});

it('keeps the star identity and live transform when a sibling preview is reordered or removed; SVG empty is explicit',async()=>{
 const {view,pics}=await projectAuthorMap({...map,nodes:[{id:'a',position:{x:50,y:50}},{id:'b',position:{x:100,y:50}}],edges:[]},async()=>undefined);
 const preview={graphId:'target',targetId:'x',offset:{x:15,y:20},scale:1,renderLink:true,nodes:[{id:'x',position:{x:0,y:0}},{id:'y',position:{x:30,y:40}}],edges:[]};
 const nodes=view.nodes.map(n=>({...n,constellation:preview}));
 const state={currentMapId:'m',sessionId:'test',revision:1,selectedNodeId:null,view:{...view,nodes}};
 const ctx={escapeHtml,pics},root=document.createElement('div');
 root.innerHTML=renderAreaMapCanvas(ctx,state,{x:0,y:0,scale:1});const svg=root.querySelector('svg')!;
 const b=svg.querySelectorAll('[data-preview]')[1],star=b.querySelector('.atlas-star-core'),body=b.querySelector('[data-constellation-body]')!;
 body.setAttribute('transform','translate(1 2)');
 reconcileAreaMapCanvas(svg,ctx,{...state,view:{...state.view,nodes:[nodes[1],nodes[0]]}});
 expect(svg.querySelector('[data-preview]')).toBe(b);
 expect(b.querySelector('.atlas-star-core')).toBe(star);expect(body.getAttribute('transform')).toBe('translate(1 2)');
 const empty=svg.querySelector('[data-area-map-empty]')!;expect(empty.getAttribute('display')).toBe('none');
 reconcileAreaMapCanvas(svg,ctx,{...state,view:{...view,nodes:[]}});expect(empty.hasAttribute('display')).toBe(false);
 reconcileAreaMapCanvas(svg,ctx,state);expect(empty.getAttribute('display')).toBe('none');
});

it('1128 author knowledge preview is a reversible pure projection, not a saved discovery',async()=>{
  const {projectKnowledgePreview}=await import('../../../src/ui/workspace/area-map-projection');
  const {mapInspectorPages}=await import('../../../src/ui/workspace/neo-area-map-inspector');
  const authored:any={...map,type:'atlas',reveal:{name:{mode:'explicit'}},nodes:[
    {id:'a',name:'Gate',description:'Secret description',position:{x:0,y:0},appearance:{art:{kind:'shape',shape:'star',color:'#ff0000'}},reveal:{name:{mode:'explicit'},utility:{mode:'explicit'}}},
    {id:'b',name:'Hidden',position:{x:90,y:0},reveal:{existence:{mode:'explicit'}}},
  ],edges:[{fromNodeId:'a',toNodeId:'b'}]};
  const p=await projectAuthorMap(authored,async()=>undefined);
  const owner=await projectAuthorMap({...map,initId:'init'},async(table,id)=>table==='inits'&&id==='init'?{label:'World'}:undefined);
  expect(owner.references.get('inits:init')).toEqual({label:'World'});
  const source=JSON.stringify(p.map);
  const unknown=projectKnowledgePreview(p,'unknown');
  expect(unknown.nameKnown).toBe(false);
  expect(unknown.view.nodes).toMatchObject([{id:'a',name:'未知节点',description:undefined,appearance:{}}]);
  expect(unknown.view.edges).toEqual([]);
  const known=projectKnowledgePreview(p,'name');
  expect(known.view.nodes.find(n=>n.id==='a')).toMatchObject({name:'Gate',description:undefined,appearance:{art:{kind:'shape',shape:'star'}}});
  expect(projectKnowledgePreview(p,'author').view).toBe(p.view);
  expect(JSON.stringify(p.map)).toBe(source);
  const ctx={escapeHtml} as import('../../../src/ui/runtime/context').UIContext;
  const host=document.createElement('div');
  host.innerHTML=mapInspectorPages(ctx,p,undefined,true).overview;
  expect(host.querySelector('[data-map-field="map:reveal:existence"]')).toBeTruthy();
  expect(host.querySelector('[data-map-field="map:reveal:name"]')).toBeNull();
  host.innerHTML=mapInspectorPages(ctx,p,undefined,true,true).overview;
  expect(host.querySelector('[data-map-field="map:reveal:name"]')).toBeTruthy();
});
