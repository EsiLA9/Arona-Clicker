// @vitest-environment happy-dom
import {expect,it,vi} from 'vitest';
import {bindNodeCanvasTools} from '../../../src/ui/workspace/neo-map-canvas-tools';
import {escapeHtml} from '../../../src/ui/presentation/view-format';
import type {UIContext} from '../../../src/ui/runtime/context';
import type {NeoMapNodeEditor} from '../../../src/ui/workspace/neo-map-node-edit';
import {applyAreaMapCamera} from '../../../src/ui/workspace/area-map-dom';
import {renderAreaMapCanvas} from '../../../src/ui/components/map/area-map-workspace';

function setup(scale=2,elevation=-20){
 const svgHost=document.createElement('div');document.body.append(svgHost);
 const nodes=[{id:'a',position:{x:-10,y:25}},{id:'b',position:{x:130,y:20}}];
 const resources={escapeHtml,pics:{defOf:()=>undefined,urlOf:()=>undefined}};
 const camera={x:60,y:30,scale};
 svgHost.innerHTML=renderAreaMapCanvas(resources,{view:{name:'m',nodes:nodes.map(n=>({...n,name:n.id,appearance:{elevation,compensateScale:true,elevationDecoration:{style:'both'}},ready:true,current:false})),edges:[{fromNodeId:'a',toNodeId:'b',ground:true,directed:true}]},currentMapId:'m',selectedNodeId:null,revision:1,sessionId:'test'},camera);
 const svg=svgHost.querySelector('svg')!;
 Object.defineProperty(svg,'getScreenCTM',{value:()=>null});
 svg.getBoundingClientRect=()=>({left:0,top:0,width:1000,height:700,right:1000,bottom:700,x:0,y:0,toJSON:()=>null});
 let epoch=0,active=true,fail=false,selected:string|null='a';
 const create=vi.fn(),edit=vi.fn((id:string,patch:{position:{x:number;y:number}})=>{if(fail)throw Error('conflict');nodes.find(n=>n.id===id)!.position=patch.position;}),o={ctx:{escapeHtml} as UIContext,selected:()=>selected,camera:()=>camera,active:()=>active,suppress:vi.fn(),select:(id:string)=>{selected=id;},create,error:vi.fn()};
 const owner={map:{id:'m',nodes},generation:()=>epoch,writable:()=>active,edit} as unknown as NeoMapNodeEditor;
 const locks={all:false,one:null};const signal=new AbortController();
 const tools=bindNodeCanvasTools(svgHost,svg,owner,locks,o,signal.signal);
 const el=(s:string)=>svgHost.querySelector<HTMLElement>(s)!;
 const node=(id:string)=>el('[data-area-map-node="'+id+'"]');
 const fire=(target:Element,type:string,x:number,y:number)=>target.dispatchEvent(new PointerEvent(type,{bubbles:true,pointerId:7,clientX:x,clientY:y,button:0}));
 const press=(s:string)=>el('[data-map-tool="'+s+'"]').click();
 return {svg,camera,el,node,tools,edit,create,press,fire,failed:()=>{fail=true;},error:o.error,setOrigin:(p:{x:number;y:number})=>{nodes[0].position=p;},changed:()=>epoch++,lost:()=>{active=false;},select:(id:string)=>{selected=id;tools.update();},close:()=>{signal.abort();tools.dispose();svgHost.remove();}};
}
it.each([[2,-20],[.5,60]])('uses ground displacement, not elevation or grab point: %s / %s',(scale,h)=>{
 const t=setup(scale,h);try{
 expect(t.tools.handles(t.node('a'))).toBe(false);t.press('one');expect(t.tools.handles(t.node('a'))).toBe(true);expect(t.tools.handles(t.node('b'))).toBe(false);
 const edge=t.el('[data-area-map-edge]'),start=edge.getAttribute('x1'),transform=t.node('b').getAttribute('transform');
 t.fire(t.node('a'),'pointerdown',91,62);t.fire(t.svg,'pointermove',111,72);
 expect(t.edit).not.toHaveBeenCalled();expect(edge.getAttribute('x1')).not.toBe(start);expect(t.node('b').getAttribute('transform')).toBe(transform);
 t.fire(t.svg,'pointerup',111,72);expect(t.edit).toHaveBeenCalledTimes(1);expect(t.edit).toHaveBeenCalledWith('a',{position:{x:-10+20/scale,y:25+10/scale}});
 t.select('b');expect(t.tools.handles(t.node('a'))).toBe(false);t.press('all');expect(t.tools.handles(t.node('a'))).toBe(true);expect(t.tools.handles(t.node('b'))).toBe(true);
 t.press('create');expect(t.create.mock.calls[0][1]).toEqual({x:(500-60)/scale,y:(350-30)/scale});
 }finally{t.close();}
});
it.each(['cancel','capture','blur','revision','readonly','dispose','click'])('discards gesture on %s',reason=>{
 const t=setup();try{
 t.press('all');const original=t.node('a').getAttribute('transform');t.fire(t.node('a'),'pointerdown',40,65);if(reason!=='click')t.fire(t.svg,'pointermove',62,80);
 if(reason==='cancel')t.fire(t.svg,'pointercancel',62,80);
 if(reason==='capture')t.fire(t.svg,'lostpointercapture',62,80);
 if(reason==='blur')window.dispatchEvent(new Event('blur'));if(reason==='revision')t.changed();if(reason==='readonly')t.lost();if(reason==='dispose')t.tools.dispose();
 t.fire(t.svg,'pointerup',62,80);expect(t.edit).not.toHaveBeenCalled();expect(t.node('a').getAttribute('transform')).toBe(original);
 }finally{t.close();}
});
it('does not round untouched world coordinates on a drag that returns to its origin',()=>{
 const t=setup(2,20);try{
   t.setOrigin({x:-10.123456,y:25.123456});t.press('all');
   t.fire(t.node('a'),'pointerdown',60,40);t.fire(t.svg,'pointermove',85,60);t.fire(t.svg,'pointerup',60,40);
   expect(t.edit).not.toHaveBeenCalled();
 }finally{t.close();}
});
it('keeps the accepted endpoint visible through the camera refresh before async projection',()=>{
 const t=setup();try{
   t.press('one');const edge=t.el('[data-area-map-edge]');
   const initialAnchor=t.node('a').getAttribute('data-map-anchor');
   t.fire(t.node('a'),'pointerdown',60,40);t.fire(t.svg,'pointermove',80,60);
   const endpoint=t.node('a').getAttribute('transform'),x1=edge.getAttribute('x1');
   t.fire(t.svg,'pointerup',80,60);expect(t.node('a').getAttribute('transform')).toBe(endpoint);
   expect(t.node('a').getAttribute('data-map-anchor')).not.toBe(initialAnchor);
   applyAreaMapCamera(t.svg,{currentMapId:'m',viewports:new Map([['m',t.camera]])});
   expect(t.node('a').getAttribute('transform')).toBe(endpoint);expect(edge.getAttribute('x1')).toBe(x1);
 }finally{t.close();}
});
it('restores the original geometry if the shared draft rejects the edit',()=>{
 const t=setup();try{
   t.press('all');t.failed();
   const initial=t.node('a').getAttribute('transform'),edge=t.el('[data-area-map-edge]'),x1=edge.getAttribute('x1');
   t.fire(t.node('a'),'pointerdown',60,40);t.fire(t.svg,'pointermove',80,60);t.fire(t.svg,'pointerup',80,60);
   expect(t.edit).toHaveBeenCalledTimes(1);expect(t.error).toHaveBeenCalledTimes(1);
   expect(t.node('a').getAttribute('transform')).toBe(initial);expect(edge.getAttribute('x1')).toBe(x1);
 }finally{t.close();}
});
