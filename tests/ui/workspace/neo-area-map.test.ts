// @vitest-environment happy-dom
import { expect,it,vi } from 'vitest';
import { escapeHtml } from '../../../src/ui/presentation/view-format';
import { projectAuthorMap,authorMapLookup } from '../../../src/ui/workspace/area-map-projection';
import { renderAreaMapCanvas } from '../../../src/ui/components/map/area-map-workspace';
import { reconcileAreaMapCanvas } from '../../../src/ui/workspace/area-map-dom';
import { bindAreaMapCamera } from '../../../src/ui/workspace/area-map-camera';
import type { AreaMapDef } from '../../../src/data-services/contracts/area-map';
import type { EntitySources } from '../../../src/ui/workspace/entity-sources';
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
  const {neoAreaMapColumn}=await import('../../../src/ui/workspace/neo-area-map');
  const source={recordId:'r',recordEpoch:'epoch',path:'a',documentPointer:'',label:'history'};
  let finish!:(value:unknown)=>void;
  const delayed=new Promise(resolve=>{finish=resolve;});
  const ctrl={packs:{},index:()=>undefined,runtime:{getAuthorContentSession:()=>({probe:()=>delayed})}} as unknown as EntitySources;
  const ctx={escapeHtml} as import('../../../src/ui/runtime/context').UIContext;
  const row={record:'r',key:'m',label:'Map',source:'source',table:'areaMaps' as const,value:{...map,nodes:[map.nodes[0]],edges:[]}};
  const old=neoAreaMapColumn(ctx,ctrl,row,{key:{mod:'m',id:'m',type:'areaMaps'},mode:'baseline',source},()=>{});
  const root=document.createElement('div');
  root.innerHTML=old.content;
  const lifetime=new AbortController();
  old.bind!(root,lifetime.signal);
  lifetime.abort();
  const next=neoAreaMapColumn(ctx,ctrl,{...row,value:{...row.value,nodes:[{...map.nodes[1],name:'current'}]}},undefined,()=>{});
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
