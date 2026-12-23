// @vitest-environment happy-dom
import {it,expect,vi} from 'vitest';
import {readFileSync} from 'node:fs';
import {css,literal} from '../../../src/engine/theme-next/color';
import {resolveScheme} from '../../../src/engine/theme-next/scheme';
import type {SurfaceOwnership} from '../../../src/ui/presentation/next-control-forest';
import {resolveSurface} from '../../../src/ui/presentation/next-surfaces';
import {applyPlan,clearPlan,bindRenderParts,compilePlan,compileScopePlan,compileContentPlan,compileOwnPlan,type RenderPlan} from '../../../src/ui/presentation/next-render-plan';
import {nextThemeSheetMetrics} from '../../../src/ui/presentation/next-theme-sheet';
import {NextPipeline} from '../../../src/ui/controller/next-pipeline';

const scheme=resolveScheme({});
const key=(instanceId:string,viewId='owner-proof')=>({viewId,hostId:'panel',instanceId});
const resources={urlOf:()=>undefined};
const all:SurfaceOwnership={mode:'follow',themeParts:['background','backgroundEffect','decoration','edge','body','muted','icon','protection'],controlParts:[],requestedRoles:[]};
const literalPaint=(hex:string)=>({kind:'solid' as const,color:{kind:'literal' as const,hex}});
const resolve=(instanceId:string,hex:string,opacity=1,viewId='owner-proof')=>resolveSurface(key(instanceId,viewId),undefined,{
  hostId:'panel',base:{layers:[{paint:literalPaint(hex)}],opacity}
},'default',resources,scheme,scheme,{ownership:all,controlKind:'surface'});
const contentOwner:SurfaceOwnership={mode:'follow',themeParts:['body','protection'],controlParts:[],requestedRoles:[]};
function fixture(){
  const root=document.body.appendChild(document.createElement('section'));
  const style=document.head.appendChild(document.createElement('style'));
  style.textContent=readFileSync('src/ui/css/next-surfaces.css','utf8');
  document.documentElement.setAttribute('data-theme-next','');
  return {root,dispose(){root.remove();style.remove();document.documentElement.removeAttribute('data-theme-next');}};
}
const computed=(node:HTMLElement,property:string)=>getComputedStyle(node).getPropertyValue(property).trim();
const color=(value:string)=>{const n=document.createElement('i');n.style.color=value;return n.style.color;};

it('scope and content negotiate only actual authority; neither touches geometry, business state or unrelated inline fields',()=>{
  const f=fixture(),host=f.root.appendChild(document.createElement('span'));
  host.style.cssText='background-color:rgb(30,40,50);position:sticky;top:2px;opacity:0.4;transform:translateX(7px);padding:7px;border-radius:5px;color:red !important';
  const scope=compileScopePlan(key('scope'),scheme);
  const ink=compileContentPlan(key('content'),scheme,{colors:[literal('#ffffff')],confidence:'known',causes:[]},contentOwner,'body')!;
  try{
    expect(scope.children).toEqual([]);expect(Object.keys(scope.styles)).toEqual([]);expect(scope.attrs).toEqual({});
    applyPlan(host,scope);
    expect(host.style.position).toBe('sticky');expect(host.style.backgroundColor).toBe('rgb(30, 40, 50)');
    applyPlan(host,ink);expect(ink.authority.kind).toBe('content');
    expect(ink.styles).not.toHaveProperty('background-color');expect(ink.children).toEqual([]);
    expect(ink.vars).not.toHaveProperty('--theme-node-primary');
    expect(host.style.padding).toBe('7px');expect(host.style.borderRadius).toBe('5px');expect(host.style.top).toBe('2px');
    expect(host.style.opacity).toBe('0.4');expect(host.style.transform).toBe('translateX(7px)');
    expect(host.style.position).toBe('sticky');expect(computed(host,'background-color')).toBe('rgb(30, 40, 50)');
    clearPlan(host);expect(host.style.color).toBe('red');expect(host.style.getPropertyPriority('color')).toBe('important');
    expect(host.hasAttribute('data-next-rule')).toBe(false);
  }finally{clearPlan(host);f.dispose();}
});

it('protection uses real unknown backing, and an explicit unowned nested part cannot be acquired by a surface',()=>{
  const f=fixture(),outer=f.root.appendChild(document.createElement('div'));
  outer.innerHTML='<span id="allowed" data-next-ink="body">allowed</span><div id="package"><div id="self" style="background:#123456;color:white"><span id="forbidden" data-next-ink="body">fixed</span></div></div>';
  const allowed=outer.querySelector<HTMLElement>('#allowed')!,self=outer.querySelector<HTMLElement>('#self')!,forbidden=outer.querySelector<HTMLElement>('#forbidden')!;
  const surface=resolveSurface(key('outer'),undefined,{hostId:'panel',base:{layers:[{paint:{kind:'image',picId:'img',fit:'cover',position:[.5,.5]}}]}},
    'default',{urlOf:()=>'/img.png'},scheme,scheme,{ownership:all,controlKind:'surface'});
  const plan=bindRenderParts(compilePlan(surface),[{kind:'body',target:allowed}]);
  try{
    const unknown=compileContentPlan(key('unknown'),scheme,{colors:[literal('#ffffff')],confidence:'unknown',causes:['product image']},contentOwner,'body')!;
    expect(unknown.contentInk?.plate).toBeTruthy();
    expect(unknown.styles['background-color']).toBeTruthy();expect(unknown.styles).not.toHaveProperty('padding');
    expect(compileContentPlan(key('own-text'),scheme,surface.samples,{...contentOwner,mode:'own',themeParts:[]},'body')).toBeUndefined();
    applyPlan(outer,plan);
    expect(allowed.dataset.nextDrawnPart).toBe('body');expect(allowed.dataset.nextPaint).toContain('background-color');
    // No writer plan at the self-owned content/structure boundary at all.
    expect(self.hasAttribute('data-next-rule')).toBe(false);expect(forbidden.hasAttribute('data-next-rule')).toBe(false);
    expect(forbidden.hasAttribute('data-next-drawn-part')).toBe(false);
    expect(self.style.backgroundColor).toBe(color('#123456'));
    clearPlan(outer);expect(allowed.hasAttribute('data-next-rule')).toBe(false);
  }finally{clearPlan(outer);f.dispose();}
});

it('rejects unauthorized plan fields, shorthand, derived paint variables and arbitrary attributes before leasing CSS',()=>{
  const f=fixture(),host=f.root.appendChild(document.createElement('div')),base=compilePlan(resolve('surface','#405060'));
  const scope=compileScopePlan(key('scope'),scheme),before=nextThemeSheetMetrics(document);
  const changes:RenderPlan[]=[
    {...base,styles:{...base.styles,position:'relative'}},
    {...base,styles:{...base.styles,isolation:'isolate'}},
    {...base,styles:{...base.styles,opacity:'1'}},
    {...base,styles:{...base.styles,background:'red'}},
    {...base,styles:{...base.styles,transform:'scale(3)'}},
    {...base,attrs:{...base.attrs,id:'wrong'}},
    {...base,localVars:{'--ac-next-paint-color':'red'}},
    {...scope,styles:{'background-color':'transparent'}},
    {...scope,localVars:{'--next-surface-body-plate':'initial'}},
    {...base,boundParts:[{kind:'body',target:host}]},
    {...base,boundParts:[{kind:'body',target:document.createElement('i')},{kind:'icon',target:host}]},
  ];
  try{
    for(const candidate of changes){
      expect(()=>applyPlan(host,candidate),JSON.stringify(candidate.styles)).toThrow();
      expect(nextThemeSheetMetrics(document)).toEqual(before);expect(host.getAttribute('data-next-rule')).toBeNull();
      expect(host.id).toBe('');
    }
  }finally{clearPlan(host);f.dispose();}
});

it('repeat surface exit/reentry with shared document references; layer opacity never changes sticky or host opacity',()=>{
  const f=fixture(),first=f.root.appendChild(document.createElement('div')),other=f.root.appendChild(document.createElement('div'));
  first.style.cssText='position:sticky;top:1px;isolation:auto;opacity:0.4;transform:rotate(2deg)';
  const plan=compilePlan(resolve('a','#112233',.4)),second=compilePlan(resolve('b','#112233',.4,'shared-view'));
  const before=nextThemeSheetMetrics(document);
  expect(plan.styles).not.toHaveProperty('position');expect(plan.styles).not.toHaveProperty('opacity');
  expect(plan.children[0].styles.opacity).toBe('0.4');
  applyPlan(other,second);
  const stable=nextThemeSheetMetrics(document);
  try{
    for(let i=0;i<12;i++){
      applyPlan(first,plan);expect(first.firstElementChild?.hasAttribute('data-next-decoration')).toBe(true);
      expect(first.style.position).toBe('sticky');expect(first.style.opacity).toBe('0.4');expect(first.style.transform).toBe('rotate(2deg)');
      clearPlan(first);
      expect(first.children.length).toBe(0);expect(first.hasAttribute('data-next-rule')).toBe(false);
      expect(other.firstElementChild?.hasAttribute('data-next-decoration')).toBe(true);
      expect(nextThemeSheetMetrics(document)).toEqual(stable);
    }
    applyPlan(first,compileOwnPlan(key('a')));
    expect(first.hasAttribute('data-next-control-own')).toBe(true);expect(first.hasAttribute('data-next-rule')).toBe(false);
    clearPlan(first);expect(first.hasAttribute('data-next-control-own')).toBe(false);
  }finally{clearPlan(first);clearPlan(other);f.dispose();}
  expect(nextThemeSheetMetrics(document)).toEqual(before);
});

it('failed partially installed host attributes roll back without residual role markers or rules',()=>{
  const f=fixture(),host=f.root.appendChild(document.createElement('div')),pipe=new NextPipeline();
  const prior=compileScopePlan(key('a'),scheme),candidate=compilePlan(resolve('a','#445566'));
  const baseline=nextThemeSheetMetrics(document);
  pipe.commit(pipe.prepare('one',[{host,plan:prior}]));
  const old=nextThemeSheetMetrics(document),set=host.setAttribute.bind(host);
  let fired=false;
  const fail=vi.spyOn(host,'setAttribute').mockImplementation((name,value)=>{
    if(name==='data-next-surface-state'&&!fired){fired=true;throw Error('partial marker write');}
    return set(name,value);
  });
  try{
    expect(()=>pipe.replace('two',[{host,plan:candidate}],new Set())).toThrow('partial marker write');
    expect(fired).toBe(true);expect(pipe.receipt(host)?.plan).toBe(prior);
    expect(host.hasAttribute('data-next-surface')).toBe(false);expect(host.hasAttribute('data-next-surface-state')).toBe(false);
    expect(nextThemeSheetMetrics(document)).toEqual(old);
    expect(pipe.replace('three',[{host,plan:candidate}],new Set())).toBe(true);
    expect(host.hasAttribute('data-next-surface')).toBe(true);
  }finally{fail.mockRestore();pipe.dispose();f.dispose();}
  expect(nextThemeSheetMetrics(document)).toEqual(baseline);
});

it('failed acquisition of moved text restores old binding even when old owner is written after new owner',()=>{
  const f=fixture(),a=f.root.appendChild(document.createElement('div')),b=f.root.appendChild(document.createElement('div')),ink=a.appendChild(document.createElement('span')),pipe=new NextPipeline();
  ink.style.setProperty('color','orange','important');
  const left=compilePlan(resolve('left','#ffffff')),right=compilePlan(resolve('right','#202020'));
  const oldLeft=bindRenderParts(left,[{kind:'body',target:ink}]);
  const newRight=bindRenderParts(right,[{kind:'body',target:ink}]);
  const baseline=nextThemeSheetMetrics(document);
  try{
    pipe.commit(pipe.prepare('one',[{host:a,plan:oldLeft},{host:b,plan:right}]));
    const before=computed(ink,'color'),oldMetrics=nextThemeSheetMetrics(document);
    b.append(ink);
    expect(()=>pipe.replace('two',[{host:b,plan:newRight},{host:a,plan:left}],new Set(),()=>{throw Error('reject publication');})).toThrow('reject publication');
    expect(pipe.receipt(a)?.plan).toBe(oldLeft);expect(computed(ink,'color')).toBe(before);
    expect(nextThemeSheetMetrics(document)).toEqual(oldMetrics);
    expect(pipe.replace('three',[{host:b,plan:newRight},{host:a,plan:left}],new Set())).toBe(true);
    expect(computed(ink,'color')).toBe(color(right.vars['--next-surface-body-ink']));
  }finally{pipe.dispose();f.dispose();}
  expect(ink.style.color).toBe('orange');expect(ink.style.getPropertyPriority('color')).toBe('important');expect(nextThemeSheetMetrics(document)).toEqual(baseline);
});


it('a stale paint marker cannot borrow a newly installed scope rule; writer-owned marker changes never survive release',()=>{
  const f=fixture(),host=f.root.appendChild(document.createElement('div')),baseline=nextThemeSheetMetrics(document);
  const scope=compileScopePlan(key('scope'),scheme);
  try{
    host.setAttribute('data-next-paint','background-color');
    expect(()=>applyPlan(host,scope)).toThrow('unowned marker data-next-paint');
    expect(nextThemeSheetMetrics(document)).toEqual(baseline);
    expect(host.hasAttribute('data-next-rule')).toBe(false);
    clearPlan(host);
    host.removeAttribute('data-next-paint');
    applyPlan(host,scope);
    expect(host.hasAttribute('data-next-rule')).toBe(true);
    // This namespace is the writer, not a business style field. A foreign
    // value in an existing owned marker must not become a restored baseline.
    host.setAttribute('data-next-rule','bogus-rule');
    clearPlan(host);expect(host.hasAttribute('data-next-rule')).toBe(false);
    expect(nextThemeSheetMetrics(document)).toEqual(baseline);
  }finally{clearPlan(host);f.dispose();}
});

it('staged portal uses declared physical provider; sparse local ink does not invent a full inherited scope',()=>{
  const f=fixture(),root=f.root.appendChild(document.createElement('div')),half=root.appendChild(document.createElement('span'));
  const staged=document.createElement('section'),local=compileContentPlan(key('half'),scheme,
    {colors:[literal('#ffffff')],confidence:'known',causes:[]},contentOwner,'body')!;
  const scope=compileScopePlan(key('root'),scheme),portal=bindRenderParts(compileScopePlan(key('portal'),scheme),[],root);
  const nested=half.appendChild(document.createElement('span')),nestedPlan=bindRenderParts(compileScopePlan(key('nested'),scheme),[],root);
  const map=new Map([[root,scope],[half,local],[nested,nestedPlan],[staged,portal]]);
  const baseline=nextThemeSheetMetrics(document);
  try{
    applyPlan(root,scope,map);applyPlan(half,local,map);applyPlan(nested,nestedPlan,map);
    applyPlan(staged,portal,map);
    expect(staged.hasAttribute('data-next-rule')).toBe(false);expect(nested.hasAttribute('data-next-rule')).toBe(false);
    root.append(staged);
    const leaf=staged.appendChild(document.createElement('span'));leaf.style.color='var(--theme-node-primary)';
    expect(computed(leaf,'color')).toBe(color(css(scheme.roles.primary.value)));
  }finally{for(const host of [nested,half,staged,root])clearPlan(host);f.dispose();}
  expect(nextThemeSheetMetrics(document)).toEqual(baseline);
});
