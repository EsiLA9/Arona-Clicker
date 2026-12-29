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
  {id:'a',position:{x:0,y:0},action:{kind:'attemptAreaTravel',areaId:'area',travelMode:'mapDirect'},appearance:{iconPicId:'pic'}},
  {id:'b',position:{x:250,y:0},action:{kind:'openMap',mapId:'unknown'}},
  {id:'c',position:{x:NaN,y:10}},
],edges:[{fromNodeId:'a',toNodeId:'b'},{fromNodeId:'b',toNodeId:'absent'}]};

it('keeps declaration order, missing targets and diagnostics without inventing directions',async()=>{
  const p=await projectAuthorMap(map,async()=>undefined);
  expect(p.view.nodes.map(n=>n.name)).toEqual(['area','unknown']);
  expect(p.view.edges).toEqual([map.edges[0]]);
  expect(p.relations.map(r=>r.related)).toEqual([['b'],['a'],[]]);
  expect(p.index.get('a')?.action).toEqual(map.nodes[0].action);
  expect(p.index.get('b')?.target).toMatchObject({available:false,id:'unknown'});
  expect(p.index.get('c')?.action.kind).toBe('inspect');
  expect(p.issues).toHaveLength(5);
  expect((await projectAuthorMap({...map,nodes:[],edges:[]},async()=>undefined)).view.nodes).toEqual([]);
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
    const doc={...map,nodes:[{...map.nodes[0],position:{x,y:0}}],edges:[]};
    const lookup=authorMapLookup(ctrl,{record:'r',source:'test',table:'areaMaps',key:'m',label:'map',value:doc},
      {key:{type:'areaMaps',id:'m',mod:'test'},mode,source});
    const p=await projectAuthorMap(doc,lookup);
    expect(p.view.nodes[0]).toMatchObject({name:mode,position:{x}});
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
  Object.defineProperty(svg,'getScreenCTM',{value:()=>null});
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

it('counts original declarations, keeps action defaults and disables missing references',async()=>{
  const {mapInspectorPages}=await import('../../../src/ui/workspace/neo-area-map-inspector');
  const ctx={escapeHtml} as import('../../../src/ui/runtime/context').UIContext;
  const p=await projectAuthorMap({...map,collection:'explicit',reveal:{name:{mode:'explicit'}},
    nodes:[...map.nodes,{id:'solo',position:{x:0,y:90},name:'<solo>'}]},
    async(table,id)=>table==='areaMaps'?{label:'Other'}:undefined);
  const pages=mapInspectorPages(ctx,p);
  const host=document.createElement('div');
  host.innerHTML=pages.overview;
  expect([...host.querySelectorAll('dd')].map(item=>item.textContent)).toEqual(['4','2','2','1','1']);
  expect(host.textContent).toContain('断边');
  expect(host.textContent).toContain('名称采用显式揭示');
  expect(host.textContent).toContain('显式授予');
  host.innerHTML=pages.relations;
  expect(host.querySelectorAll('[data-map-target]')).toHaveLength(1);
  expect(host.querySelector('[data-map-target="1"]')?.textContent).toBe('Other');
  expect(host.querySelector('details')?.textContent).toContain('导览直达');
  expect(host.querySelector('details')?.textContent).toContain('目标不可用');
  expect(host.querySelectorAll('details')[3].textContent).toContain('关联节点无');
  expect(host.querySelector('solo')).toBeNull();
  const historical=mapInspectorPages(ctx,p,{generation:2,canWrite:()=>false,
    semanticReference:{resolve:()=>({kind:'one',owner:'r',content:{type:'areaMaps',mod:'m',id:'unknown'},label:'New name'})}});
  host.innerHTML=historical.relations;
  expect(host.querySelector('[data-author-semantic-reference]')?.textContent).toBe('Other');
  const empty=mapInspectorPages(ctx,await projectAuthorMap({...map,nodes:[],edges:[]},async()=>undefined));
  expect(empty.relations).toContain('尚未声明节点');
  expect(empty.overview).toContain('<dd>0</dd>');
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
    await vi.waitFor(()=>expect(root.querySelector('[data-area-map-viewport]')).toBeTruthy());
    const svg=root.querySelector<SVGSVGElement>('[data-area-map-viewport]')!;
    Object.defineProperty(svg,'getScreenCTM',{value:()=>null});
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
    expect(a.root.querySelector('details')?.open).toBe(true);
    expect(a.root.querySelector('[data-map-select]')?.getAttribute('aria-pressed')).toBe('true');
    a.svg.dispatchEvent(new WheelEvent('wheel',{deltaY:100}));
    const transform=a.svg.querySelector('[data-area-map-world]')!.getAttribute('transform');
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
    expect(b.root.querySelector('details')?.open).toBe(false);
    b.dispose();
    const back=await mount(first,'a');
    expect(back.svg.querySelector('[data-area-map-world]')!.getAttribute('transform')).toBe(transform);
    expect(back.root.querySelector('details')?.open).toBe(true);
    expect(back.root.querySelector('[data-area-map-node]')?.getAttribute('aria-pressed')).toBe('true');
    back.click('[data-area-map-viewport]');
    expect(first.selected).toBeNull();
    back.click('[data-area-map-node]');
    back.dispose();
    const changed=await mount(first,'a',true);
    expect(first.selected).toBeNull();
    expect(first.expanded.size).toBe(0);
    changed.dispose();
  }finally{editorLayout.setViewChoice(key,original);}
});

it('only moves an offscreen point and keeps the current zoom',async()=>{
  const {revealAreaMapPoint}=await import('../../../src/ui/workspace/area-map-camera');
  const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
  Object.defineProperty(svg,'getScreenCTM',{value:()=>null});
  svg.getBoundingClientRect=()=>new DOMRect(10,20,500,350);
  const camera={x:200,y:300,scale:2};
  expect(revealAreaMapPoint(svg,camera,{x:40,y:30})).toBe(camera);
  expect(revealAreaMapPoint(svg,camera,{x:600,y:30})).toEqual({x:-700,y:290,scale:2});
});
