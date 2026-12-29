// @vitest-environment happy-dom
import { expect,it } from 'vitest';
import { resolveScheme } from '../../../src/engine/theme-next/scheme';
import { resolveSurface } from '../../../src/ui/presentation/next-surfaces';
import { compileSelectorNodePlan,resolveGraphPaint,selectorPaintFields } from '../../../src/ui/presentation/next-selector-plan';
import { applyPlan,clearPlan,compilePlan } from '../../../src/ui/presentation/next-render-plan';
import { renderSelectorGraphNode,type SelectorGraphNodeView } from '../../../src/ui/components/navigation/selector-graph';
import type { UIContext } from '../../../src/ui/runtime/context';
import {literal,contrast} from '../../../src/engine/theme-next/color';
import {checked} from '../../../src/engine/theme-next/types';

const point={x:100,y:100};
const ctx={escapeHtml:(s:string)=>s,game:{pics:{urlOf:()=>undefined,defOf:()=>undefined}}} as unknown as UIContext;
const makeNode=(id:string,state:SelectorGraphNodeView['state'],kind:SelectorGraphNodeView['kind']='init'):SelectorGraphNodeView=>({
  nodeId:`${kind}:${id}`,entityId:id,kind,index:0,title:id,state,stateLabel:state,kindLabel:kind,
  position:point,planePosition:point,elevation:1,
  fog:state==='fog',ariaLabel:id,graphTargets:[],functions:[]});
const scheme=(hex:string)=>resolveScheme({local:{id:hex,revision:'test',palette:[],roles:{primary:{kind:'literal',hex}},surfaces:[],omitCanvasBase:false}});
const surface=(hex:string,id:string)=>{
  const root=scheme(hex);
  return resolveSurface({hostId:'selector.node',instanceId:id,viewId:'test'},undefined,
    {hostId:'selector.node',base:{}},'default',{urlOf:()=>undefined,revision:'r0'},root);
};
const attach=(svg:Element,node:SelectorGraphNodeView)=>{
  svg.insertAdjacentHTML('beforeend',renderSelectorGraphNode(ctx,node,null));
  return svg.lastElementChild as unknown as HTMLElement;
};

it('writes only the real SVG node painter keys across two Init nodes and an enhancement; release preserves geometry and identity',()=>{
  const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');document.body.append(svg);
  const a=attach(svg,makeNode('a','active')),b=attach(svg,makeNode('b','buyable')),c=attach(svg,makeNode('c','fog','global-enh'));
  try{
    const plans=[compileSelectorNodePlan(surface('#a94460','a'),a),compileSelectorNodePlan(surface('#367fa1','b'),b),compileSelectorNodePlan(surface('#357747','c'),c)];
    for(const p of plans){
      expect(Object.keys(p.vars).every(k=>selectorPaintFields.includes(k))).toBe(true);
      expect(p.styles).toEqual({});expect(p.children).toEqual([]);
      expect(p.vars['--ac-primary']).toBeUndefined();
    }
    expect(new Set(plans.map(p=>p.vars['--ac-next-graph-fill'])).size).toBe(3);
    expect(plans[0].vars['--ac-next-graph-check']).toBeDefined();expect(plans[2].vars['--ac-next-graph-check']).toBeUndefined();
    const ordinary=compilePlan(surface('#a94460','other'));
    expect(Object.keys(ordinary.vars).some(k=>selectorPaintFields.includes(k))).toBe(false);
    const visual=a.querySelector('[data-selector-feedback]');const transform=a.getAttribute('transform');
    const all=new Map([[a,plans[0]],[b,plans[1]],[c,plans[2]]]);
    for(const [host,plan] of all)applyPlan(host,plan,all);
    expect(a.hasAttribute('data-next-selector-node')).toBe(true);
    expect(a.querySelector('[data-selector-feedback]')).toBe(visual);
    for(const host of all.keys())clearPlan(host);
    expect(a.hasAttribute('data-next-selector-node')).toBe(false);
    expect(a.getAttribute('transform')).toBe(transform);
    expect(a.getAttribute('role')).toBe('button');expect(a.querySelector('[data-selector-feedback]')).toBe(visual);
  }finally{svg.remove();}
});
it('label follows actual backing and optional protection is removed; invalid templates fail before any SVG writes',()=>{
  const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');document.body.append(svg);
  const node=attach(svg,makeNode('a','owned'));
  try{
    const s=surface('#103454','a');
    const unknown={...s,samples:{confidence:'unknown' as const,colors:[],causes:['image']}};
    const first=compileSelectorNodePlan(unknown,node);
    expect(first.vars['--ac-next-graph-label-plate']).toBeDefined();
    applyPlan(node,first);
    const known={...s,samples:{confidence:'known' as const,colors:[literal('#ffffff')],causes:[]}};
    const second=compileSelectorNodePlan(known,node);
    expect(second.vars['--ac-next-graph-label-plate']).toBeUndefined();
    const paint=resolveGraphPaint(known,'owned');
    expect(checked(contrast(paint.label!,literal('#ffffff')))).toBeGreaterThanOrEqual(s.scheme.recipe.textMin);
    applyPlan(node,second);
    expect(node.style.getPropertyValue('--ac-next-graph-label-plate')).toBe('');
    const identity=node.getAttribute('transform');node.querySelector('[data-selector-feedback]')!.remove();
    expect(()=>compileSelectorNodePlan(known,node)).toThrow(/绘制目标/);
    expect(node.getAttribute('transform')).toBe(identity);expect(node.hasAttribute('data-next-selector-node')).toBe(true);
    clearPlan(node);
  }finally{svg.remove();}
});

it('paints a valid atlas node when its author disables the optional icon plate',()=>{
 const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');document.body.append(svg);
 try{const node=attach(svg,{...makeNode('paperless','owned'),appearance:{}});
 expect(node.querySelector('[data-map-author-plate]')).toBeNull();expect(()=>compileSelectorNodePlan(surface('#336699','paperless'),node)).not.toThrow();}finally{svg.remove();}
});
