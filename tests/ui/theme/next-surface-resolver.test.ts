// @vitest-environment happy-dom
import { describe, expect, it, beforeEach, afterEach } from 'vitest';
import { readFileSync } from 'node:fs';
import { literal, css } from '../../../src/engine/theme-next/color';
import { resolveScheme } from '../../../src/engine/theme-next/scheme';
import type { Layer, SurfaceKey, SurfaceSpec } from '../../../src/engine/theme-next/surface-contract';
import { resolveSurface, resolveSurfaceTree, surfaceKeyId, SurfaceResolver, surfaceState } from '../../../src/ui/presentation/next-surfaces';
import { compilePlan, applyPlan, clearPlan , bindRenderParts} from '../../../src/ui/presentation/next-render-plan';

let fixture:HTMLStyleElement;
beforeEach(()=>{
  document.documentElement.setAttribute('data-theme-next','');
  fixture=document.createElement('style');fixture.textContent=readFileSync('src/ui/css/next-surfaces.css','utf8');document.head.append(fixture);
});
afterEach(()=>{fixture.remove();document.documentElement.removeAttribute('data-theme-next');});
const key=(hostId:string,instanceId=hostId,viewId='view'):SurfaceKey=>({viewId,hostId,instanceId});
const resources={urlOf:(id:string)=>id==='photo'?'/photo.png':id==='unsafe'?'javascript:alert(1)':undefined,revision:'1'};
const paint=(hex:string)=>({kind:'literal',hex} as const);
const role=(v:'bg'|'panel'|'primary')=>({kind:'role',role:v} as const);
const solid=(id:string|undefined,hex:string,opacity=1):Layer=>({id,paint:{kind:'solid',color:paint(hex)},opacity});
const theme=()=>resolveScheme({local:{id:'root',revision:'test',palette:[],omitCanvasBase:false,roles:{primary:paint('#238bc7'),bg:paint('#ffffff')},surfaces:[]}});
const spec=(hostId:string,layers:readonly Layer[],other:Partial<SurfaceSpec>={}):SurfaceSpec=>({hostId,base:{layers},...other});

describe('0725 independent Next surface resolution',()=>{
  it('samples parent exactly once, inherits local role and never copies the parent layers',()=>{
    const root=theme();
    const panel=resolveSurface(key('panel'),undefined,spec('panel',[],{base:{roles:{panel:paint('#001166')},layers:[{id:'panel-color',paint:{kind:'solid',color:role('panel')}}]}}),'default',resources,root);
    const button=resolveSurface(key('button'),panel,spec('button',[solid('veil','#ffffff',.5)]),'default',resources,root);
    expect(panel.samples.colors).toEqual([literal('#001166')]);
    expect(button.samples.colors[0]).toEqual({r:.5,g:(17/255+1)/2,b:.7,a:1});
    expect(button.scheme.roles.panel.value).toEqual(literal('#001166'));
    expect(button.stack.map(l=>l.id)).toEqual(['veil']);
    expect(button.ink.body.minimum).toBeGreaterThanOrEqual(root.recipe.textMin);
    expect(Object.isFrozen(button.stack)).toBe(true);
    expect(JSON.stringify(button)).not.toMatch(/BackgroundView|HTMLElement|ThemeTree/);
  });
  it('applies group opacity after compositing, not independently per authored layer',()=>{
    const root=theme(),r=resolveSurface(key('group'),undefined,spec('group',[],{base:{
      layers:[solid('red','#ff0000'),solid('blue','#0000ff',.5)],opacity:.5
    }}),'default',resources,root);
    expect(r.samples.colors).toEqual([{r:.75,g:.5,b:.75,a:1}]);
    expect(r.stack.map(l=>l.opacity)).toEqual([1,.5]);
    expect(compilePlan(r).children[0].styles.opacity).toBe('0.5');
  });
  it('handles order, state replacement, unknown references, clear, transparent and restore',()=>{
    const root=theme();
    const base=[solid('a','#ff0000'),solid('b','#00ff00'),solid(undefined,'#0000ff')];
    const s=spec('button',base,{states:{
      hover:{layers:[solid('a','#ffff00'),solid('c','#00000000')],order:['b','b','missing','a']},
      active:{clearBase:true,layers:[solid('transparent','#00000000')]},
    }});
    const hover=resolveSurface(key('button'),undefined,s,'hover',resources,root);
    expect(hover.stack.map(l=>l.id)).toEqual(['b','a','@base.layers/2','c']);
    expect(hover.stack[1].paint).toEqual({kind:'solid',color:literal('#ffff00')});
    expect(hover.issues.map(i=>i.code)).toEqual(expect.arrayContaining(['duplicate-order','missing-order-layer']));
    expect(resolveSurface(key('button'),undefined,s,'active',resources,root).samples.colors).toEqual([literal('#ffffff')]);
    expect(resolveSurface(key('button'),undefined,s,'default',resources,root).stack[0].paint).toEqual({kind:'solid',color:literal('#ff0000')});
    expect(surfaceState({hover:true,active:true,disabled:true})).toBe('disabled');
  });
  it('does not confuse missing, disabled or duplicate layer with explicit transparency',()=>{
    const r=resolveSurface(key('host'),undefined,spec('host',[solid('dup','#ff0000'),solid('dup','#0000ff'),
      {id:'broken',paint:{kind:'image',picId:'missing',fit:'cover',position:[.5,.5]}},
      {id:'injection',paint:{kind:'image',picId:'unsafe',fit:'cover',position:[.5,.5]}},
      {id:'rotation',paint:{kind:'solid',color:paint('#000000')},rotation:NaN},
      {id:'off',paint:{kind:'solid',color:paint('#000000')},enabled:false},
      solid('clear','#00000000')
    ]),'default',resources,theme());
    expect(r.stack.map(l=>l.id)).toEqual(['clear']);
    expect(r.issues.map(i=>i.code)).toEqual(expect.arrayContaining(['duplicate-layer','pic-missing','invalid-image-url','invalid-layer-geometry']));
    expect(r.samples.colors).toEqual([literal('#ffffff')]);
  });
  it('reports unknown image and rotation coverage, and opaque full coverage alone removes uncertainty',()=>{
    const img:Layer={id:'image',paint:{kind:'image',picId:'photo',fit:'cover',position:[.5,.5]},rotation:7};
    const plain=resolveSurface(key('host'),undefined,spec('host',[img]),'default',resources,theme());
    expect(plain.samples.confidence).toBe('unknown');
    expect(plain.ink.body.plate).toBeDefined();
    const cover=resolveSurface(key('host'),undefined,spec('host',[img,solid('cover','#001122')]),'default',resources,theme());
    expect(cover.samples).toEqual({colors:[literal('#001122')],confidence:'known',causes:[]});
    const partial=resolveSurface(key('host'),undefined,spec('host',[img,{...solid('cover','#001122'),rotation:10}]),'default',resources,theme());
    expect(partial.samples.confidence).toBe('unknown');
  });
  it('cuts every member of a parent cycle with a diagnostic and isolates siblings and views',()=>{
    const a=key('card','a'),b=key('card','b'),missing=key('card','missing'),c=key('card','c'),other=key('card','other','another');
    const tree=resolveSurfaceTree([
      {key:a,parent:b,spec:spec('card',[solid('a','#001122')]),state:'default'},
      {key:b,parent:a,spec:spec('card',[solid('b','#112233')]),state:'default'},
      {key:c,parent:missing,spec:spec('card',[solid('c','#223344')]),state:'default'},
      {key:other,parent:a,spec:spec('card',[]),state:'default'},
    ],resources,theme());
    expect(tree.size).toBe(4);
    for(const k of [a,b]){
      expect(tree.get(surfaceKeyId(k))!.parent).toBeUndefined();
      expect(tree.get(surfaceKeyId(k))!.issues.some(i=>i.code==='surface-parent-cycle')).toBe(true);
    }
    expect(tree.get(surfaceKeyId(c))!.issues.some(i=>i.code==='surface-parent-missing')).toBe(true);
    expect(tree.get(surfaceKeyId(other))!.issues.some(i=>i.code==='surface-parent-view-mismatch')).toBe(true);
    expect(tree.get(surfaceKeyId(a))!.samples.colors).not.toEqual(tree.get(surfaceKeyId(b))!.samples.colors);
  });
  it('resolves only invalidated subtree when a local background changes',()=>{
    const cache=new SurfaceResolver(),root=theme(),a=key('panel','a'),b=key('panel','b'),c=key('button','a1');
    const req=(hex:string)=>[
      {key:a,spec:spec('panel',[solid('a',hex)]),state:'default' as const},
      {key:b,spec:spec('panel',[solid('b','#00ff00')]),state:'default' as const},
      {key:c,parent:a,spec:spec('button',[solid('translucent','#ffffff80')]),state:'default' as const},
    ];
    const first=cache.resolve(req('#0000ff'),resources,root),second=cache.resolve(req('#ff0000'),resources,root);
    expect(second.get(surfaceKeyId(a))).not.toBe(first.get(surfaceKeyId(a)));
    expect(second.get(surfaceKeyId(c))).not.toBe(first.get(surfaceKeyId(c)));
    expect(second.get(surfaceKeyId(b))).toBe(first.get(surfaceKeyId(b)));
  });
});

describe('0726 Next change-only rendering plans',()=>{
  it('pure color and gradients require no decorative DOM; CSS ordering reverses the solved order',()=>{
    const root=theme();
    const gradient:Layer={id:'gradient',paint:{kind:'gradient',geometry:{kind:'linear',angle:90},
      stops:[{at:0,color:paint('#ffffff00')},{at:1,color:paint('#00000080')}] }};
    const base=solid('bottom','#ff0000');
    const flat=compilePlan(resolveSurface(key('host'),undefined,spec('host',[base]),'default',resources,root));
    expect(flat.children).toEqual([]);
    expect(flat.styles['background-color']).toBe(css(literal('#ff0000')));
    const both=compilePlan(resolveSurface(key('host'),undefined,spec('host',[base,gradient]),'default',resources,root));
    expect(both.children).toEqual([]);
    expect(both.styles['background-image']).toMatch(/^linear-gradient\(90deg in srgb.*linear-gradient\(rgba\(255, 0, 0, 1\)/);
  });
  it('preserves owned node identity, sibling and events; repeated plan writes no attributes or children',()=>{
    const root=theme(),host=document.createElement('div'),business=document.createElement('button');
    business.textContent='purchase';host.append(business);document.body.append(host);
    let clicks=0;business.addEventListener('click',()=>clicks++);
    host.style.setProperty('--non-theme','keep');host.style.setProperty('--ac-primary','old-primary','important');
    const image:Layer={id:'pic',paint:{kind:'image',picId:'photo',fit:'contain',position:[.5,.5]},opacity:.7,rotation:8};
    const next=(state:'default'|'hover')=>compilePlan(resolveSurface(key('host'),undefined,spec('host',[image],{states:{hover:{layers:[{...image,opacity:.4}]}}}),'default'===state?'default':'hover',resources,root));
    const plan=next('default');
    applyPlan(host,plan);const decoration=host.firstElementChild,layer=decoration!.firstElementChild;
    const observer=new MutationObserver(()=>{});observer.observe(host,{attributes:true,childList:true,subtree:true});
    applyPlan(host,next('default'));
    expect(observer.takeRecords()).toEqual([]);
    applyPlan(host,next('hover'));
    expect(host.firstElementChild).toBe(decoration);expect(decoration!.firstElementChild).toBe(layer);
    expect(host.lastElementChild).toBe(business);
    expect(layer?.getAttribute('style')).toContain('opacity: 0.4');
    business.click();expect(clicks).toBe(1);
    clearPlan(host);
    expect(host.children.length).toBe(1);expect(host.firstChild).toBe(business);
    expect(host.style.getPropertyValue('--non-theme')).toBe('keep');
    expect(host.style.getPropertyValue('--ac-primary')).toBe('old-primary');
    expect(host.style.getPropertyPriority('--ac-primary')).toBe('important');
    expect(host.hasAttribute('data-next-surface')).toBe(false);
    observer.disconnect();host.remove();
  });
  it('removes conflicting Legacy styles once, updates CSSOM and restores only owned properties',()=>{
    const host=document.createElement('div'),root=theme(),painted=key('card');
    host.style.cssText='--outside:one;--ac-primary:legacy !important;padding: 2px';document.body.append(host);
    const plan=(color:string)=>compilePlan(resolveSurface(painted,undefined,spec('card',[solid('fill',color)],{
      base:{layers:[solid('fill',color)],roles:{primary:paint(color),panel:paint(color),line:paint(color)}}
    }),'default',resources,root));
    const observer=new MutationObserver(()=>{});
    observer.observe(host,{attributes:true,attributeFilter:['style']});
    applyPlan(host,plan('#112233'));
    const first=observer.takeRecords();
    // Happy DOM and Chromium both emit one style attribute record for cssText publication.
    expect(first.length).toBe(1);
    expect(host.style.getPropertyValue('--outside')).toBe('one');
    expect(host.style.getPropertyPriority('--ac-primary')).toBe('');
    applyPlan(host,plan('#334455'));
    expect(observer.takeRecords().length).toBe(0);
    expect(getComputedStyle(host).getPropertyValue('--ac-primary').trim()).toBe(css(literal('#334455')));
    host.style.setProperty('--outside','two');
    // A later non-Next write to an owned key is not silently overwritten on cleanup.
    host.style.setProperty('--theme-node-primary','external');
    observer.takeRecords();
    clearPlan(host);
    expect(observer.takeRecords().length).toBe(1);
    expect(host.style.getPropertyValue('--ac-primary')).toBe('legacy');
    expect(host.style.getPropertyPriority('--ac-primary')).toBe('important');
    expect(host.style.getPropertyValue('--outside')).toBe('two');
    expect(host.style.getPropertyValue('--theme-node-primary')).toBe('external');
    expect(host.style.padding).toBe('2px');
    observer.disconnect();host.remove();
  });
  it('puts protection behind the named ink only, never whole surface or business children',()=>{
    const host=document.createElement('div'),ink=document.createElement('span'),business=document.createElement('button');
    ink.dataset.nextInk='body';host.append(ink,business);document.body.append(host);
    const surface=resolveSurface(key('host'),undefined,spec('host',[{id:'photo',paint:{kind:'image',picId:'photo',fit:'cover',position:[.5,.5]}}]),'default',resources,theme());
    const plan=compilePlan(surface);applyPlan(host,bindRenderParts(plan,[{kind:'body',target:ink}]));
    expect(plan.vars['--next-surface-body-plate']).toBeTruthy();
    expect(getComputedStyle(ink).backgroundColor).not.toBe('');
    expect(ink.style.length).toBe(0);
    expect(business.style.backgroundColor).toBe('');
    expect(plan.children.some(d=>d.kind==='plate')).toBe(false);
    clearPlan(host);expect(ink.style.backgroundColor).toBe('');host.remove();
  });
});

it('validates pixel geometry and serializes both direct and transformed backgrounds',()=>{
  const photo:Layer={id:'mixed',paint:{kind:'image',picId:'photo',fit:'contain',position:[.5,'12px']},size:'100px 60px'};
  const direct=resolveSurface(key('mixed'),undefined,spec('mixed',[photo]),'default',resources,theme());
  expect(compilePlan(direct).styles['background-position']).toBe('50% 12px');
  const transformed=resolveSurface(key('mixed'),undefined,spec('mixed',[{...photo,position:['-2.5px',.75],scale:1.2}]),'default',resources,theme());
  expect(compilePlan(transformed).children[0].children[0].styles).toMatchObject({'background-position':'-2.5px 75%',transform:'scale(1.2) rotate(0deg)'});
  const bad=resolveSurface(key('mixed'),undefined,spec('mixed',[{...photo,position:['Infinitypx' as `${number}px`,.5]}]),'default',resources,theme());
  expect(bad.issues.map(i=>i.code)).toContain('invalid-layer-geometry');
});
