// @vitest-environment happy-dom
import {it,expect,vi} from 'vitest';
import {readFileSync} from 'node:fs';
import {resolveScheme} from '../../../src/engine/theme-next/scheme';
import {resolveSurface} from '../../../src/ui/presentation/next-surfaces';
import {compileSelectorNodePlan,selectorPaintFields} from '../../../src/ui/presentation/next-selector-plan';
import {applyPlan,clearPlan} from '../../../src/ui/presentation/next-render-plan';
import {collectNextConsumerPlans,makeConsumerTheme} from '../../../src/ui/presentation/next-consumer-bindings';
import {nextThemeSheetMetrics} from '../../../src/ui/presentation/next-theme-sheet';
import {renderSelectorGraphNode,type SelectorGraphNodeView,type SelectorGraphView} from '../../../src/ui/components/navigation/selector-graph';
import {cloneSelectorVisual,SelectorGraphTransition} from '../../../src/ui/navigation/selector-graph-transition';
import type {UIContext} from '../../../src/ui/runtime/context';

const NS='http://www.w3.org/2000/svg';
const ui={escapeHtml:(s:string)=>s,game:{registry:{colorGroups:new Map()},pics:{urlOf:()=>undefined}}} as unknown as UIContext;
ui.next=makeConsumerTheme(ui,{display:{viewId:'snapshot-test',sessionRevision:0,contentRevision:'1'},groups:new Map()});
const point={x:100,y:100};
const node=(id:string,position=point):SelectorGraphNodeView=>({nodeId:'init:'+id,entityId:id,kind:'init',index:0,title:id,state:'owned',
  stateLabel:'owned',kindLabel:'init',themeStyle:'',position,planeCoordinate:position,planePosition:position,elevation:0,
  iconPath:'M0 0 L1 2',fog:false,ariaLabel:id,graphTargets:[]});
function add(parent:Element,n:SelectorGraphNodeView,interactive=true){
  parent.insertAdjacentHTML('beforeend',renderSelectorGraphNode(ui,n,null,interactive));
  const el=parent.lastElementChild as SVGGElement;
  const scheme=resolveScheme({local:{id:n.nodeId,revision:'test',palette:[],
    roles:{primary:{kind:'literal',hex:n.nodeId.endsWith('first')?'#a94460':'#367fa1'}},surfaces:[],omitCanvasBase:false}});
  const surface=resolveSurface({hostId:'selector.node',instanceId:(interactive?'node:':'backdrop:')+n.nodeId,viewId:'snapshot-test'},undefined,
    {hostId:'selector.node',base:{}},'default',{urlOf:()=>undefined},scheme);
  const plan=compileSelectorNodePlan(surface,el);
  applyPlan(el as unknown as HTMLElement,plan);
  return {el,plan};
}
function fixture(){
  document.documentElement.setAttribute('data-theme-next','');
  const style=document.head.appendChild(document.createElement('style'));
  style.textContent=readFileSync('src/ui/css/selectors.css','utf8');
  const root=document.body.appendChild(document.createElement('section'));
  const viewport=root.appendChild(document.createElementNS(NS,'svg'));
  return {root,viewport,dispose(){root.remove();style.remove();document.documentElement.removeAttribute('data-theme-next');}};
}
const clear=(node:SVGElement)=>clearPlan(node as unknown as HTMLElement);
const hasIdentity=(el:Element)=>[el,...el.querySelectorAll('*')].some(x=>x.hasAttribute('data-ui-host-intent')||x.hasAttribute('data-next-rule')
  ||x.hasAttribute('data-next-control-renderer')||x.hasAttribute('data-next-instance')||x.hasAttribute('data-node-id')||x.hasAttribute('data-selector-node'));

it('an SVG snapshot freezes only the renderer output, has no identities, and remains visible after original lease is returned',()=>{
  const f=fixture(),baseline=nextThemeSheetMetrics(document),original=add(f.viewport,node('first'));
  const before=nextThemeSheetMetrics(document);
  try{
    const copy=cloneSelectorVisual(original.el);
    f.viewport.append(copy);
    expect(hasIdentity(copy)).toBe(false);expect(copy.hasAttribute('role')).toBe(false);expect(copy.hasAttribute('tabindex')).toBe(false);
    expect(copy.getAttribute('aria-hidden')).toBe('true');
    expect(copy.classList.contains('selector-node-paint-snapshot')).toBe(true);
    expect(copy.style.getPropertyValue('--ac-next-graph-fill')).toBe(original.plan.vars['--ac-next-graph-fill']);
    expect(Array.from({length:copy.style.length},(_,i)=>copy.style.item(i)).filter(k=>k.startsWith('--ac-next-graph-')).every(k=>selectorPaintFields.includes(k))).toBe(true);
    expect(nextThemeSheetMetrics(document)).toEqual(before);
    clear(original.el);
    expect(nextThemeSheetMetrics(document)).toEqual(baseline);
    expect(copy.style.getPropertyValue('--ac-next-graph-fill')).toBe(original.plan.vars['--ac-next-graph-fill']);
    copy.remove();
  }finally{clear(original.el);f.dispose();}
});

it('click-driven constellation and travel preview do not register a proxy or retain rules after navigation',async()=>{
  const f=fixture(),baseline=nextThemeSheetMetrics(document);
  const outgoing=f.viewport.appendChild(document.createElementNS(NS,'g')),incoming=document.createElementNS(NS,'g');
  const oldNodes=outgoing.appendChild(document.createElementNS(NS,'g'));oldNodes.classList.add('selector-graph-nodes');
  const newNodes=incoming.appendChild(document.createElementNS(NS,'g'));newNodes.classList.add('selector-graph-nodes');
  const starGroup=incoming.appendChild(document.createElementNS(NS,'g'));starGroup.classList.add('selector-graph-backdrop');
  // Attach the incoming world momentarily to apply its published theme, then
  // hand both worlds to the actual transition API (production stages on append).
  f.viewport.append(incoming);
  const start=node('first'),destination=node('next',{x:220,y:160});
  const first=add(oldNodes,start),next=add(newNodes,destination),backdrop=add(starGroup,start,false);
  incoming.remove();
  const view:SelectorGraphView={graphId:'next',graphTitle:'next',nodes:[destination],edges:[],summaryText:''};
  const times=new Map<number,FrameRequestCallback>();let serial=0,clock=0,arrived=0,finished=0,sawConstellation=false,sawPreview=false;
  const request=vi.spyOn(window,'requestAnimationFrame').mockImplementation(callback=>{const id=++serial;times.set(id,callback);return id;});
  const cancel=vi.spyOn(window,'cancelAnimationFrame').mockImplementation(id=>{times.delete(id);});
  const transition=new SelectorGraphTransition({viewport:f.viewport,outgoing,incoming,view,
    motion:{direction:'enter',from:{graphId:'old',nodeId:start.nodeId,position:start.position},
      to:{graphId:'next',nodeId:destination.nodeId,position:destination.position},constellation:[start],drawLink:false},
    oldCamera:{x:0,y:0,scale:1},newCamera:{x:0,y:0,scale:1},reducedMotion:false,
    arrive(){arrived++;return true;},finish(){finished++;clear(first.el);}});
  const button=f.root.appendChild(document.createElement('button'));button.addEventListener('click',()=>transition.start());
  const before=nextThemeSheetMetrics(document);
  try{
    button.click();
    for(let step=0;step<20&&finished===0;step++){
      // Let the real async transition move from collapse to travel/expand.
      await Promise.resolve();await Promise.resolve();
      const constellation=f.viewport.querySelector('[data-selector-navigation-constellation]');
      if(constellation){sawConstellation=true;expect(hasIdentity(constellation)).toBe(false);}
      const travel=f.viewport.querySelector('[data-selector-navigation-target]');
      if(travel){sawPreview=true;expect(hasIdentity(travel)).toBe(false);}
      if(!finished){
        const rows=collectNextConsumerPlans(f.root,ui,undefined,{selectorPlan:compileSelectorNodePlan});
        expect(rows).toHaveLength(3);
        expect(new Set(rows.map(r=>r.node.key.instanceId)).size).toBe(3);
        expect(nextThemeSheetMetrics(document)).toEqual(before);
      }
      clock+=1000;
      const frame=[...times.values()];times.clear();for(const callback of frame)callback(clock);
    }
    expect(sawConstellation).toBe(true);expect(sawPreview).toBe(true);expect(arrived).toBe(1);expect(finished).toBe(1);
    expect(f.viewport.querySelector('[data-selector-navigation-overlay]')).toBeNull();expect(outgoing.isConnected).toBe(false);
    expect(incoming.isConnected).toBe(true);
    expect(collectNextConsumerPlans(f.root,ui,undefined,{selectorPlan:compileSelectorNodePlan})).toHaveLength(2);
    expect(nextThemeSheetMetrics(document).refs).toBeLessThan(before.refs);
  }finally{transition.cancel();request.mockRestore();cancel.mockRestore();for(const entry of [first,next,backdrop])clear(entry.el);f.dispose();}
  expect(nextThemeSheetMetrics(document)).toEqual(baseline);
});
