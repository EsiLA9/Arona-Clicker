// @vitest-environment happy-dom
import {describe,it,expect} from 'vitest';
import {resolveScheme} from '../../../src/engine/theme-next/scheme';
import type {SurfaceState,SurfaceSpec} from '../../../src/engine/theme-next/surface-contract';
import {resolveSurface} from '../../../src/ui/presentation/next-surfaces';
import {applyPlan,bindRenderParts,clearPlan,compilePlan,type RenderPlan} from '../../../src/ui/presentation/next-render-plan';
import {nextThemeSheetMetrics} from '../../../src/ui/presentation/next-theme-sheet';
import {canPrecomputeFollow,compileNativeFollow,finiteStates} from '../../../src/ui/presentation/next-native-follow';
import type {SurfaceOwnership} from '../../../src/ui/presentation/next-control-forest';
import type {UIContext} from '../../../src/ui/runtime/context';
import {collectNextConsumerPlans,ConsumerThemeCache,makeConsumerTheme} from '../../../src/ui/presentation/next-consumer-bindings';
import {evaluateControlPatch,nativeStateOnly} from '../../../src/ui/presentation/next-control-refresh';

const scheme=resolveScheme({});
const ownership:SurfaceOwnership={mode:'follow',themeParts:['background','backgroundEffect','decoration','edge','body','muted','icon','protection'],controlParts:[],requestedRoles:[]};
const spec:SurfaceSpec={hostId:'header.button',base:{layers:[{id:'@semantic-base',paint:{kind:'solid',color:{kind:'role',role:'active'}}}]}};
const resolve=(id:string,state:SurfaceState,configuration=spec,owner=ownership)=>
  resolveSurface({viewId:'0746-native-proof',hostId:'header.button',instanceId:id},undefined,configuration,state,{urlOf:()=>undefined},scheme,scheme,{ownership:owner,controlKind:'button'});
function plans(id:string){
  return Object.fromEntries(finiteStates.map(state=>[state,compilePlan(resolve(id,state))])) as Record<SurfaceState,RenderPlan>;
}
describe('finite ordinary follow painter',()=>{
  it('precomputes five ordinary states without inventing an independent ink or backing rule',()=>{
    for(const state of finiteStates)expect(canPrecomputeFollow(resolve('leaf',state))).toBe(true);
    const variants=plans('leaf'),plan=compileNativeFollow(variants)!;
    expect(plan.attrs['data-next-native-follow']).toBe('');
    expect(plan.attrs['data-next-surface-state']).toBe('default');
    expect(plan.styles['background-color']).toBe('var(--ac-next-native-bg)');
    expect(plan.children).toHaveLength(0);
    for(const state of finiteStates){
      expect(plan.vars['--ac-next-native-'+state+'-bg']).toBe(variants[state].styles['background-color']);
      for(const region of ['body','muted','icon','edge']){
        expect(plan.vars['--ac-next-native-'+state+'-'+region+'-ink']).toBe(variants[state].vars['--next-surface-'+region+'-ink']);
        expect(plan.vars['--ac-next-native-'+state+'-'+region+'-plate']).toBe(variants[state].vars['--next-surface-'+region+'-plate']??'transparent');
      }
    }
  });
  it('keeps translucent, transformed, decorated, image and custom paint on the dynamic path',()=>{
    const layer=spec.base.layers![0];
    const shapes:SurfaceSpec[]=[
      {...spec,base:{...spec.base,opacity:.5}},
      {...spec,base:{layers:[{...layer,scale:.8}]}},
      {...spec,base:{layers:[{...layer,paint:{kind:'image',picId:'data:image/png;base64,AA==',fit:'cover',position:[.5,.5]}}]}},
      {...spec,geometry:{shape:'rounded-parallelogram'}},
      {...spec,decoration:{width:2,opacity:1}},
    ];
    for(const configuration of shapes)expect(canPrecomputeFollow(resolve('leaf','hover',configuration))).toBe(false);
    expect(canPrecomputeFollow(resolve('leaf','hover',spec,{...ownership,mode:'own',themeParts:[],controlParts:ownership.themeParts}))).toBe(false);
    const variants=plans('leaf');
    variants.active={...variants.active,styles:{...variants.active.styles,'background-image':'url("different.png")'}};
    expect(compileNativeFollow(variants)).toBeUndefined();
  });
  it('shares finite state values across 1,100,1000 actual rule leases and releases them',()=>{
    const parent=document.createElement('section'),buttons:HTMLElement[]=[];
    document.body.append(parent);
    const before=nextThemeSheetMetrics(document);
    let one:number|undefined;
    try{
      for(let i=0;i<1000;i++){
        const button=document.createElement('button');button.innerHTML='<span data-next-ink="body">body</span><i data-next-ink="icon"></i>';
        parent.append(button);buttons.push(button);
        const plan=compileNativeFollow(plans('btn:'+i))!;
        applyPlan(button,bindRenderParts(plan,[{kind:'body',target:button.querySelector<HTMLElement>('[data-next-ink=body]')!},{kind:'icon',target:button.querySelector<HTMLElement>('[data-next-ink=icon]')!}]));
        if(i===0){one=nextThemeSheetMetrics(document).rules;expect(one).toBeGreaterThan(before.rules);}
        if(i===99||i===999)expect(nextThemeSheetMetrics(document).rules).toBe(one);
      }
    }finally{for(const el of buttons)clearPlan(el);parent.remove();}
    expect(nextThemeSheetMetrics(document)).toEqual(before);
  });
  it('the actual binding adapter chooses only trusted dependency-free leaves and suppresses theme state requests',()=>{
    const root=document.createElement('section');
    root.innerHTML='<header data-theme-host-id="header" data-ui-host-intent="panel"><button id="theme-palette-btn" class="toolbar-button" data-theme-host-id="header.button" data-ui-host-intent="palette-button"><span data-next-ink="body">主题<span data-next-ink="icon"><svg><path/></svg></span></span></button><button id="plain" data-theme-host-id="header.button" data-ui-host-intent="button">弟</button></header>';
    const context={game:{registry:{colorGroups:new Map()},pics:{urlOf:()=>undefined}}} as unknown as UIContext;
    const cache=new ConsumerThemeCache();
    context.next=makeConsumerTheme(context,{display:{viewId:'native-test',contentRevision:'1',sessionRevision:0},groups:new Map()},undefined,cache);
    const collect=()=>collectNextConsumerPlans(root,context);
    const lookup=(rows:ReturnType<typeof collect>,id:string)=>rows.find(item=>item.host.id===id)!;
    const rows=collect(),native=lookup(rows,'theme-palette-btn'),dynamic=lookup(rows,'plain');
    expect(nativeStateOnly(native)).toBe(true);
    expect(nativeStateOnly(dynamic)).toBe(false);
    native.host.dataset.themeState='active';native.host.setAttribute('disabled','');
    expect(native.state()).toBe('disabled');
    const patch=evaluateControlPatch(new Map([[native,false]]));
    expect(patch.plans.size).toBe(0);expect(patch.surfaces.size).toBe(0);
    const before=cache.surfaces.counts.solves;
    expect(evaluateControlPatch(new Map([[native,true]])).plans.get(native)).toBe(native.plan);
    expect(cache.surfaces.counts.solves).toBe(before);
    native.host.insertAdjacentHTML('beforeend','<i data-theme-host-id="inner" data-ui-host-intent="panel">dependency</i>');
    expect(nativeStateOnly(lookup(collect(),'theme-palette-btn'))).toBe(false);
  });
});
