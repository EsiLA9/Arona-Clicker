import type {UIContext} from '../runtime/context';
import type { SelectorNodeKind } from './selector-contracts';
import {buildNextPagePaint,applyNextPagePaint} from '../workspace/game-page-theme';
import {layerStyles} from '../presentation/next-render-plan';
import {compileSelectorNodePlan,selectorPaintFields} from '../presentation/next-selector-plan';

import {NextImageReadiness,type NextVisualSource} from '../components/world/next-visual-image';

/** The actual SVG graph is retained; only semantic paint is committed here. */
export class NextSelectorPaint {
  private signature='';
  private images=new NextImageReadiness(()=>this.commitImages());
  private pending=new Map<string,{element:HTMLElement;layer:import('../presentation/next-surfaces').ResolvedLayer}>();
  constructor(private readonly host:HTMLElement){}
  dispose():void{this.images.dispose();this.pending.clear();}
  private commitImages():void{
    if(!this.host.isConnected)return;
    for(const [part,{element,layer}] of this.pending){
      const ready=this.images.snapshot().get(part)?.ready;
      if(!ready||layer.paint.kind!=='image'){element.removeAttribute('style');delete element.dataset.nextSelectorLayerReady;continue;}
      for(const [key,value] of Object.entries(layerStyles({...layer,paint:{...layer.paint,url:ready.url}})))element.style.setProperty(key,value);
      element.dataset.nextSelectorLayerReady='';
    }
    this.paintBanner();
  }
  private paintBanner():void{
    const banner=this.host.querySelector<HTMLElement>('[data-next-selector-banner]');
    if(!banner)return;
    const layers=[...this.host.querySelectorAll<HTMLElement>('[data-next-selector-layer-ready]')];
    const image=layers.reverse().find(layer=>layer.style.backgroundImage&&layer.style.backgroundImage!=='none'&&layer.style.backgroundImage.startsWith('url('));
    banner.style.backgroundImage=image?.style.backgroundImage??'';
  }
  paint(ctx:UIContext,id:string|undefined,kind:SelectorNodeKind,nodeContext:(kind:SelectorNodeKind,id:string)=>UIContext):void {
  const host=this.host;
  const next=ctx.next!;
  applyNextPagePaint(host,buildNextPagePaint(ctx));
  const background=host.querySelector<HTMLElement>('[data-next-selector-background]');
  if(!background)return;
  const canvas=next.resolveHost({viewId:next.input.display.viewId,hostId:'global',instanceId:'atlas-canvas'},undefined);
  const signature=JSON.stringify([host.dataset.nextSelectorMode,id,canvas.opacity,canvas.stack]);
  if(this.signature!==signature){
    this.signature=signature;this.pending.clear();const requests:NextVisualSource[]=[];
    background.dataset.nextSelectorTarget=id??'';
    background.replaceChildren();
    background.style.opacity=String(canvas.opacity);
    for(const layer of canvas.stack){
      if(layer.paint.kind==='empty')continue;
      const node=background.ownerDocument.createElement('div');
      node.dataset.nextSelectorLayer=layer.id;
      const apply=()=>{
        if(!background.isConnected||this.signature!==signature)return;
        for(const [key,value] of Object.entries(layerStyles(layer)))node.style.setProperty(key,value);
        node.dataset.nextSelectorLayerReady='';
      };
      background.append(node);
      if(layer.paint.kind==='image'){
        const part=JSON.stringify([host.dataset.nextSelectorMode,id,layer.id]);
        this.pending.set(part,{element:node,layer});
        requests.push({part,entity:{kind:kind==='global-enh'?'enhancement':'init',id:id??''},candidates:[{picId:layer.paint.picId,opacity:1}]});
      }else apply();
    }
    this.images.sync(requests,ctx.game.pics);this.commitImages();
  }
  // Graph paint adapter receives exactly the original node and real resolved local
  // scheme. Nothing changes node geometry, selection flags or hit targets.
  this.paintBanner();
  if(host.dataset.nextSelectorMode==='overview')return;
  for(const node of host.querySelectorAll<SVGElement>('[data-next-host-id="selector.node"]')){
    const kind=node.dataset.selectorNodeKind as SelectorNodeKind;
    const entity=kind==='info'?undefined:node.getAttribute('data-init-select')??node.getAttribute('data-global-enh-select');
    if(kind!=='info'&&!entity)continue;
    const local=entity?nodeContext(kind,entity).next!:next;
    const localCanvas=local.resolveHost({viewId:local.input.display.viewId,hostId:'global',instanceId:'atlas-node:'+(entity??node.dataset.nodeId)},undefined);
    const surface={...localCanvas,key:{...localCanvas.key,hostId:'selector.node',instanceId:node.dataset.nextInstance??entity??node.dataset.nodeId??'node'},samples:canvas.samples};
    const plan=compileSelectorNodePlan(surface,node);
    for(const key of selectorPaintFields){const value=plan.vars[key];if(value)node.style.setProperty(key,value);else node.style.removeProperty(key);}
    for(const [key,value] of Object.entries(plan.attrs))node.setAttribute(key,value);
  }
}
}
