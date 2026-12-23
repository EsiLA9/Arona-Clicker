// @vitest-environment happy-dom
import {expect,it} from 'vitest';
import {readFileSync} from 'node:fs';
import {resolveScheme} from '../../../src/engine/theme-next/scheme';
import {literal,css} from '../../../src/engine/theme-next/color';
import type {SurfaceSpec} from '../../../src/engine/theme-next/surface-contract';
import type {ControlKind,SurfaceOwnership} from '../../../src/ui/presentation/next-control-forest';
import {resolveSurface,type SurfaceBindingContext} from '../../../src/ui/presentation/next-surfaces';
import {applyPlan,clearPlan,compilePlan,type RenderPlan} from '../../../src/ui/presentation/next-render-plan';
import {nextThemeSheetMetrics} from '../../../src/ui/presentation/next-theme-sheet';

const scheme=resolveScheme({});
const key={viewId:'shape-edge',hostId:'header.button',instanceId:'sample'};
const resources={urlOf:()=>'/fixture.png'};
const ownership:SurfaceOwnership={mode:'follow',themeParts:['background','backgroundEffect','decoration','edge','body','muted','icon','protection'],controlParts:[],requestedRoles:[]};
const color=(hex:string)=>({kind:'literal' as const,hex});
const plain:SurfaceSpec={hostId:key.hostId,base:{layers:[{paint:{kind:'solid' as const,color:color('#607080')}}]}};
const skewed:SurfaceSpec={...plain,geometry:{shape:'rounded-parallelogram',cornerRadius:11}};
const resolve=(spec=skewed,controlKind:ControlKind='button',owner=ownership,extra:Partial<SurfaceBindingContext>={})=>
  resolveSurface(key,undefined,spec,'default',resources,scheme,scheme,{ownership:owner,controlKind,...extra});
const withPlate=(surface:ReturnType<typeof resolve>)=>({...surface,ink:{...surface.ink,edge:{...surface.ink.edge,plate:literal('#ffffff')}}});
const child=(plan:RenderPlan,id:string)=>plan.children.find(d=>d.layerId===id)!;
const strokes=(plan:RenderPlan)=>plan.children.filter(d=>d.kind==='stroke');
const protectedEdge='inset 0 0 0 2px var(--next-surface-edge-plate)';
function checkOutline(plan:RenderPlan){
  expect(plan.styles['border-color']).toBe('transparent');expect(plan.styles['box-shadow']).toBeUndefined();
  expect(strokes(plan)).toHaveLength(1);
  const stroke=child(plan,'@stroke');
  expect(stroke.styles.transform).toBe(child(plan,'@stack').styles.transform);
  expect(stroke.styles.transform).toBe('skewX(-6deg)');
  expect(stroke.styles['border-radius']).toBe('inherit');
  expect(stroke.styles['pointer-events']).toBe('none');
  return stroke;
}

it('actual skewed button moves its functional edge and protection to one contour, preserving a transparent layout border',()=>{
  const plan=compilePlan(withPlate(resolve()));
  expect(plan.attrs['data-next-functional-edge']).toBe('');
  expect(plan.styles['border-radius']).toBe('11px');
  const stroke=checkOutline(plan);
  expect(stroke.reason).toBe('functional-shape-edge');
  expect(stroke.styles['border-width']).toBe('inherit');expect(stroke.styles['border-style']).toBe('inherit');
  expect(stroke.styles['border-color']).toBe('var(--next-surface-edge-ink)');
  expect(stroke.styles['box-shadow']).toBe(protectedEdge);
});

it('author outline wins; its opacity does not dim the independently solved protective plate',()=>{
  const spec:SurfaceSpec={...skewed,decoration:{width:3,inset:2,style:'dashed',opacity:.4,color:color('#c05018')}};
  const plan=compilePlan(withPlate(resolve(spec)));
  const stroke=checkOutline(plan);
  expect(stroke.reason).toBe('independent-stroke');
  expect(stroke.styles.border).toBe('3px dashed '+css({...literal('#c05018'),a:.4}));
  expect(stroke.styles.inset).toBe('2px');expect(stroke.styles.opacity).toBe('1');
  expect(stroke.styles['box-shadow']).toBe(protectedEdge);
  expect(stroke.styles['border-width']).toBeUndefined();
  const noPlate=resolve(spec);
  const noPlatePlan=compilePlan({...noPlate,ink:{...noPlate.ink,edge:{...noPlate.ink.edge,plate:undefined}}});
  const ordinary=checkOutline(noPlatePlan);
  expect(ordinary.styles.border).toBe('3px dashed '+css(literal('#c05018')));
  expect(ordinary.styles.opacity).toBe('0.4');expect(ordinary.styles['box-shadow']).toBeUndefined();
});

it('non-button templates inherit their own asymmetric or absent geometry; edge permission does not authorize an arbitrary authored stroke',()=>{
  const onlyEdgeMove:SurfaceOwnership={...ownership,themeParts:['background','backgroundEffect','edge','body','protection']};
  const plan=compilePlan(withPlate(resolve(skewed,'surface',onlyEdgeMove)));
  expect(plan.attrs['data-next-functional-edge']).toBeUndefined();
  const fallback=checkOutline(plan);
  expect(fallback.styles['border-style']).toBe('inherit');expect(fallback.styles['border-width']).toBe('inherit');
  const root=document.createElement('section');
  const custom={...fallback,styles:{...fallback.styles,'border-width':'99px'}};
  const wrong={...plan,children:plan.children.map(d=>d===fallback?custom:d)};
  expect(()=>applyPlan(root,wrong)).toThrow(/Unauthorized/);
  expect(root.children).toHaveLength(0);
  const wrongGeometry={...fallback,styles:{...fallback.styles,inset:'99px'}};
  expect(()=>applyPlan(root,{...plan,children:plan.children.map(d=>d===fallback?wrongGeometry:d)})).toThrow(/Unauthorized/);
  const stack=child(plan,'@stack');
  const badStack={...stack,styles:{...stack.styles,transform:'skewX(0deg)'}};
  expect(()=>applyPlan(root,{...plan,children:plan.children.map(d=>d===stack?badStack:d)})).toThrow(/Unauthorized/);
  const duplicate={...stack,children:[...stack.children,fallback]};
  expect(()=>applyPlan(root,{...plan,children:plan.children.map(d=>d===stack?duplicate:d)})).toThrow(/Unauthorized/);
  const edgeOnly:SurfaceOwnership={...ownership,themeParts:['edge','protection']};
  const plainEdge=compilePlan(withPlate(resolve(skewed,'button',edgeOnly)));
  expect(plainEdge.styles['border-color']).toBe('var(--next-surface-edge-ink)');
  expect(strokes(plainEdge)).toHaveLength(0);
});

it('ordinary shape, a merely transformed picture, a business-owned edge and the bottom-only tabs divider retain their distinct paint paths',()=>{
  const rect=compilePlan(withPlate(resolve(plain)));
  expect(rect.styles['border-color']).toBe('var(--next-surface-edge-ink)');expect(rect.styles['box-shadow']).toBe(protectedEdge);
  expect(strokes(rect)).toHaveLength(0);
  const image:SurfaceSpec={...plain,base:{layers:[{paint:{kind:'image',picId:'img',fit:'cover',position:[.5,.5]},rotation:8}]}};
  const imagePlan=compilePlan(withPlate(resolve(image)));
  expect(child(imagePlan,'@stack')).toBeTruthy();expect(imagePlan.styles['border-color']).toBe('var(--next-surface-edge-ink)');
  expect(strokes(imagePlan)).toHaveLength(0);
  const businessOwner={...ownership,themeParts:ownership.themeParts.filter(p=>p!=='edge'),controlParts:['edge'] as const};
  const authored:SurfaceSpec={...skewed,decoration:{width:2,color:color('#063456')}};
  const business=compilePlan(resolve(authored,'button',businessOwner));
  expect(business.styles['border-color']).toBeUndefined();expect(business.attrs['data-next-functional-edge']).toBeUndefined();
  expect(strokes(business)).toHaveLength(1);expect(child(business,'@stroke').reason).toBe('independent-stroke');
  const divider=compilePlan(resolve(authored,'surface',ownership,{decorationEdge:'bottom'}));
  expect(divider.styles['border-color']).toBe('var(--next-surface-edge-ink)');
  expect(strokes(divider)).toHaveLength(1);expect(child(divider,'@stroke').styles['border-bottom']).toBeTruthy();
  expect(child(divider,'@stroke').styles.border).toBeUndefined();
  const own=compilePlan(resolve(skewed,'button',{...ownership,mode:'own',themeParts:[],controlParts:ownership.themeParts}));
  expect(own.styles).toEqual({});expect(own.children).toEqual([]);expect(own.attrs['data-next-control-own']).toBe('');
});

it('role roundtrip removes the contour, restores existing border and business shadow, and preserves the live control',()=>{
  const cssNode=document.head.appendChild(document.createElement('style'));cssNode.textContent=readFileSync('src/ui/css/next-surfaces.css','utf8');
  document.documentElement.setAttribute('data-theme-next','');
  const host=document.body.appendChild(document.createElement('button'));
  host.style.cssText='position:sticky;top:2px;transform:translateX(4px);border-width:2px 3px 4px 5px;border-style:solid dashed solid dotted;border-color:red !important;box-shadow:0 1px 2px orange';
  const baseline=nextThemeSheetMetrics(document);
  const text=host.appendChild(document.createElement('span'));text.textContent='正常交互';
  let clicks=0;host.addEventListener('click',()=>clicks++);host.focus();
  const shaped=compilePlan(withPlate(resolve(skewed,'surface')));
  try{
    applyPlan(host,shaped);
    const stroke=host.querySelector<HTMLElement>('[data-next-decoration=\'["@stroke","stroke"]\']')!;
    expect(stroke.style.getPropertyValue('border-width')).toBe('inherit');
    expect(stroke.style.getPropertyValue('border-style')).toBe('inherit');
    expect(stroke.style.transform).toBe('skewX(-6deg)');
    expect(host.style.position).toBe('sticky');expect(host.style.transform).toBe('translateX(4px)');
    expect(host.style.boxShadow).toBe('0 1px 2px orange');
    // Existing template widths and click/focus stay on the real host.
    expect(host.style.borderTopWidth).toBe('2px');expect(host.style.borderRightWidth).toBe('3px');
    expect(host.style.borderBottomWidth).toBe('4px');expect(host.style.borderLeftWidth).toBe('5px');
    expect(document.activeElement).toBe(host);host.click();expect(clicks).toBe(1);
    const flat=compilePlan(withPlate(resolve(plain,'surface')));
    applyPlan(host,flat);
    expect(stroke.isConnected).toBe(false);
    expect(host.lastElementChild).toBe(text);expect(document.activeElement).toBe(host);
    clearPlan(host);
    expect(host.style.borderTopColor).toBe('red');expect(host.style.getPropertyPriority('border-color')).toBe('important');
    expect(host.style.boxShadow).toBe('0 1px 2px orange');
    expect(nextThemeSheetMetrics(document)).toEqual(baseline);
    applyPlan(host,shaped);expect(host.querySelectorAll('[data-next-decoration=\'["@stroke","stroke"]\']')).toHaveLength(1);
  }finally{clearPlan(host);host.remove();cssNode.remove();document.documentElement.removeAttribute('data-theme-next');}
  expect(nextThemeSheetMetrics(document)).toEqual(baseline);
});
