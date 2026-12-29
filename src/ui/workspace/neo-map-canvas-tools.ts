import type {UIContext} from '../runtime/context';
import {neoAction} from '../components/shared/neo-controls';
import {viewportPoint,type MapPoint} from '../components/map/area-map-geometry';
import {mapEdgeEndpoints,type MapEdgeAnchor} from '../components/map/map-node-art';
import {areaMapHit} from './area-map-camera';
import type {AreaMapCamera} from './area-map-session';
import type {NeoMapNodeEditor} from './neo-map-node-edit';

export type CanvasLocks={all:boolean;one:string|null};
type Options={ctx:UIContext;selected():string|null;camera():AreaMapCamera;active():boolean;
  select(id:string):void;suppress():void;create(button:HTMLElement,point:MapPoint):void;error(reason:unknown):void};

function ground(svg:SVGSVGElement,camera:AreaMapCamera,x:number,y:number):MapPoint{
  const p=viewportPoint(svg,x,y);
  return {x:(p.x-camera.x)/camera.scale,y:(p.y-camera.y)/camera.scale};
}
const rounded=(n:number)=>Math.round(n*1000)/1000;

// Only move the held node and its attached ink. The document and the other SVG nodes are untouched.
function previewStroke(svg:SVGSVGElement,el:SVGElement,id:string,scale:number){
  const move=[el,...[...svg.querySelectorAll<SVGElement>('[data-node-owner],[data-preview]')].filter(
    e=>e.dataset.nodeOwner===id || (e.dataset.preview && JSON.parse(e.dataset.preview)[0]===id))];
  const originals=move.map(e=>e.getAttribute('transform'));
  const anchor=el.dataset.mapAnchor;
  const edges=[...svg.querySelectorAll<SVGElement>('[data-area-map-edge]')].flatMap(line=>{
    const [from,to]=line.dataset.areaMapEdge!.split(':').map(decodeURIComponent);
    if(from!==id && to!==id)return [];
    const [a,b]=JSON.parse(line.dataset.mapEdgeAnchors!) as [MapEdgeAnchor,MapEdgeAnchor];
    return [(dx:number,dy:number,settled:boolean)=>{
      const left:MapEdgeAnchor=[...a],right:MapEdgeAnchor=[...b];
      if(from===id){left[0]+=dx;left[1]+=dy;} if(to===id){right[0]+=dx;right[1]+=dy;}
      if(settled)line.dataset.mapEdgeAnchors=JSON.stringify([left,right]);
      const {hidden,...coords}=mapEdgeEndpoints(left,right,scale);
      for(const [k,v] of Object.entries(coords))line.setAttribute(k,String(v));
      if(hidden)line.setAttribute('display','none');else line.removeAttribute('display');
    }];
  });
  const grounds=[...svg.querySelectorAll<SVGElement>('[data-ground-edge]')].flatMap(line=>{
    const pair=JSON.parse(line.dataset.groundEdge!) as string[];
    return pair.flatMap((v,i)=>v!==id?[]:[(['x','y'] as const).map(k=>({key:k+(i+1),v:Number(line.getAttribute(k+(i+1)))}))])
      .map(([x,y])=>(dx:number,dy:number)=>{line.setAttribute(x.key,String(x.v+dx));line.setAttribute(y.key,String(y.v+dy));});
  });
  return (dx:number,dy:number,settled=false)=>{
    move.forEach((e,i)=>{const initial=originals[i];
      if(dx||dy)e.setAttribute('transform','translate('+dx+' '+dy+') '+(initial??''));
      else if(initial===null)e.removeAttribute('transform');else e.setAttribute('transform',initial);
    });
    if(settled&&anchor)el.dataset.mapAnchor='translate('+dx+' '+dy+') '+anchor;
    for(const change of edges)change(dx,dy,settled);for(const change of grounds)change(dx,dy);
  };
}

export function bindNodeCanvasTools(host:HTMLElement,svg:SVGSVGElement,owner:NeoMapNodeEditor,locks:CanvasLocks,o:Options,signal:AbortSignal){
  const bar=document.createElement('div');bar.className='neo-map-tools';bar.setAttribute('aria-label','地图编辑工具');bar.setAttribute('role','group');
  const button=(key:string,title:string)=>neoAction(o.ctx,title,'data-map-tool="'+key+'"');
  bar.innerHTML=button('create','新建节点')+button('all','整图拖动')+button('one','所选拖动');host.append(bar);
  const [create,all,one]=[...bar.querySelectorAll<HTMLButtonElement>('button')];
  const writable=()=>!signal.aborted && o.active() && owner.writable();
  const handles=(target:EventTarget|null)=>{
    const id=areaMapHit(target,svg)?.dataset.areaMapNode;
    return !!id && writable() && (locks.all || id===locks.one);
  };
  const update=()=>{
    const selected=o.selected();
    if(locks.one!==selected)locks.one=null;
    bar.hidden=!writable();
    all.setAttribute('aria-pressed',String(locks.all));all.title=locks.all?'锁定整图拖动':'允许拖动本图的所有节点';
    one.hidden=selected===null||locks.all;one.setAttribute('aria-pressed',String(!!selected&&locks.one===selected));
    one.title=locks.one?'重新锁定所选节点':'只允许拖动所选节点';
    create.title='在当前视野中心创建节点';
    for(const e of svg.querySelectorAll<SVGElement>('[data-area-map-node]'))e.dataset.dragEnabled=String(locks.all||locks.one===e.dataset.areaMapNode);
  };
  type Drag={id:string;pid:number;epoch:number;start:MapPoint;camera:AreaMapCamera;client:MapPoint;origin:MapPoint;
    moved:boolean;show:(dx:number,dy:number,settled?:boolean)=>void};
  let drag:Drag|undefined;
  function finish(write=false,e?:PointerEvent){
    if(!drag || (e && drag.pid!==e.pointerId))return;
    const d=drag;drag=undefined;delete svg.dataset.nodeDragging;
    if(d.moved){
      o.suppress();let accepted=false;
      if(write && e && writable() && d.epoch===owner.generation()){
        const current=owner.map.nodes.filter(n=>n.id===d.id);
        if(current.length===1 && current[0].position.x===d.origin.x && current[0].position.y===d.origin.y){
          const end=ground(svg,d.camera,e.clientX,e.clientY);
          const delta={x:end.x-d.start.x,y:end.y-d.start.y};
          const position={x:delta.x?rounded(d.origin.x+delta.x):d.origin.x,y:delta.y?rounded(d.origin.y+delta.y):d.origin.y};
          if(position.x!==d.origin.x||position.y!==d.origin.y){
            try{
              o.select(d.id);owner.edit(d.id,{position});
              // The operation stages the shared draft synchronously; projection and
              // resource loading follow asynchronously. Keep the painted endpoint
              // (including camera anchors) until the new draft takes over.
              const next=owner.map.nodes.find(n=>n.id===d.id)?.position;
              if(next?.x===position.x&&next.y===position.y){
                d.show(position.x-d.origin.x,position.y-d.origin.y,true);accepted=true;
              }
            }catch(reason){o.error(reason);}
          }
        }
      }
      if(!accepted)d.show(0,0);
    }
    try{if(svg.hasPointerCapture?.(d.pid))svg.releasePointerCapture(d.pid);}catch{/* detached */}
  }
  function down(e:PointerEvent){
    if(drag || e.button!==0 || !handles(e.target))return;
    const el=areaMapHit(e.target,svg)!, id=el.dataset.areaMapNode!;
    const candidates=owner.map.nodes.filter(n=>n.id===id);
    if(candidates.length!==1)return;
    const camera={...o.camera()};
    drag={id,pid:e.pointerId,epoch:owner.generation(),start:ground(svg,camera,e.clientX,e.clientY),camera,
      origin:{...candidates[0].position},client:{x:e.clientX,y:e.clientY},moved:false,show:previewStroke(svg,el,id,camera.scale)};
  }
  function move(e:PointerEvent){
    const d=drag;if(!d||e.pointerId!==d.pid)return;
    if(!writable()||owner.generation()!==d.epoch){finish();return;}
    if(!d.moved){if(Math.hypot(e.clientX-d.client.x,e.clientY-d.client.y)<=4)return;
      d.moved=true;svg.dataset.nodeDragging=d.id;
      try{svg.setPointerCapture?.(d.pid);}catch{/* non-capturing test surface */}
    }
    const p=ground(svg,d.camera,e.clientX,e.clientY);d.show(p.x-d.start.x,p.y-d.start.y);e.preventDefault();
  }
  svg.addEventListener('pointerdown',down,{signal});
  svg.addEventListener('pointermove',move,{signal});
  svg.addEventListener('pointerup',e=>finish(true,e),{signal});
  svg.addEventListener('pointercancel',e=>finish(false,e),{signal});
  svg.addEventListener('lostpointercapture',e=>finish(false,e),{signal});
  svg.addEventListener('pointerleave',()=>{if(drag&&!drag.moved)finish();},{signal});
  svg.addEventListener('wheel',()=>finish(),{signal});
  window.addEventListener('blur',()=>finish(),{signal});
  window.addEventListener('keydown',e=>{if(e.key==='Escape')finish();},{signal});
  bar.addEventListener('click',e=>{
    if(!writable())return;
    const target=(e.target as Element)?.closest('button');if(!target)return;
    finish();
    if(target===create){
      const r=svg.getBoundingClientRect(),p=ground(svg,o.camera(),r.left+r.width/2,r.top+r.height/2);
      o.create(create,{x:rounded(p.x),y:rounded(p.y)});
    }else if(target===all){locks.all=!locks.all;locks.one=null;}
    else if(target===one){locks.one=locks.one?null:o.selected();}
    update();
  },{signal});
  update();
  const dispose=()=>{finish();bar.remove();};
  signal.addEventListener('abort',dispose,{once:true});
  return {handles,update,dispose};
}
