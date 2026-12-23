// @vitest-environment happy-dom
import {describe,it,expect} from 'vitest';
import type {UIContext} from '../../../src/ui/runtime/context';
import {checked,serialize,type ThemeSpec} from '../../../src/engine/theme-next';
import type {ThemeDef,ThemeReach,PaintPolicy} from '../../../src/engine/types/theme';
import type {SurfaceSpec} from '../../../src/engine/theme-next/surface-contract';
import {makeConsumerTheme,collectNextConsumerPlans,ConsumerThemeCache} from '../../../src/ui/presentation/next-consumer-bindings';
import {applyRolePatch,resolveScheme} from '../../../src/engine/theme-next/scheme';

const paint=(hex:string)=>({kind:'literal' as const,hex});
const root:ThemeSpec<SurfaceSpec>={id:'blue',revision:'r1',palette:[],roles:{primary:paint('#0000ff')},surfaces:[],omitCanvasBase:false};
function fixture(html:string,themes:Record<string,ThemeDef>={},spec=root){
  const container=document.createElement('main');container.innerHTML=html;
  const context={game:{registry:{areas:new Map(Object.entries(themes).map(([id,theme])=>[id,{theme}])),colorGroups:new Map()},pics:{urlOf:()=>'/card.png'}}} as unknown as UIContext;
  const cache=new ConsumerThemeCache();
  context.next=makeConsumerTheme(context,{display:{viewId:'test',contentRevision:'1',sessionRevision:0},local:spec,groups:new Map()},undefined,cache);
  return {container,context,cache,solve:()=>collectNextConsumerPlans(container,context)};
}
const role=(binding:ReturnType<typeof collectNextConsumerPlans>[number],key:'primary'|'accent')=>{
  if(binding.surface)return checked(serialize(binding.surface.scheme.roles[key].value));
  const raw=binding.plan?.vars['--ac-'+key];
  const match=raw?.match(/^rgba\(([^,]+), ([^,]+), ([^,]+), ([^)]+)\)$/);
  if(!match)throw Error('missing scope role '+key);
  return checked(serialize({r:Number(match[1])/255,g:Number(match[2])/255,b:Number(match[3])/255,a:Number(match[4])}));
};
const primary=(binding:ReturnType<typeof collectNextConsumerPlans>[number])=>role(binding,'primary');
const accent=(binding:ReturnType<typeof collectNextConsumerPlans>[number])=>role(binding,'accent');
const byName=(bindings:ReturnType<typeof collectNextConsumerPlans>,id:string)=>bindings.find(b=>b.host.id===id)!;
const shape=`<article data-next-host-id="card" data-ui-host-intent="card" id="A" data-next-theme-kind="area" data-next-theme-id="red" data-next-control-group="new">
 <button id="B" data-next-host-id="card.action" data-ui-host-intent="button"><div data-next-host-id="bare" data-ui-host-intent="scope" id="C" data-next-control-group="new"><i id="D" data-next-host-id="bare" data-ui-host-intent="scope"></i></div></button>
 </article><article data-next-host-id="card" data-ui-host-intent="card" id="E"></article>`;
describe('Theme VI effective declarations and physical sampling',()=>{
  it.each([['backing','backingParent'],['logicalParent','themeParent'],['opener','opener']] as const)
  ('rejects missing explicit %s before theme lookup or fallback', (field,relation)=>{
    const f=fixture('<section id="canvas"></section><button id="action"></button>');
    const root=f.container,canvas=root.querySelector<HTMLElement>('#canvas')!,button=root.querySelector<HTMLElement>('#action')!;
    const run=()=>collectNextConsumerPlans(root,f.context,undefined,{root,canvas,placements:[
      {host:root,hostId:'global',instanceId:'root',independent:true},
      {host:canvas,hostId:'global',instanceId:'canvas'},
      {host:button,hostId:'header.button',instanceId:'action',[field]:document.createElement('aside')}
    ]});
    let issue:unknown;try {run();}catch(error){issue=error;}
    expect(issue).toMatchObject({code:'control-parent-missing',relation,viewId:'test',instance:{instanceId:'action'}});
  });
  it.each([['self',['#ff0000','#0000ff','#0000ff','#0000ff','#0000ff']],['group',['#ff0000','#ff0000','#0000ff','#0000ff','#0000ff']],['subtree',['#ff0000','#ff0000','#ff0000','#ff0000','#0000ff']]] as const)
  ('replays original sources according to %s', (reach,expected)=>{
    const f=fixture(shape,{red:{reach,roleColors:{primary:paint('#ff0000')}}});
    const b=f.solve();expect(['A','B','C','D','E'].map(k=>primary(byName(b,k)))).toEqual(expected);
    expect(byName(b,'C').node.groupRoot).toEqual(byName(b,'C').node.key);
  });
  it('crossing group drops outer source but preserves the inner original declaration',()=>{
    const nested=shape.replace('id="B"','id="B" data-next-theme-kind="area" data-next-theme-id="green"');
    const f=fixture(nested,{red:{reach:'group',roleColors:{primary:paint('#ff0000')}},green:{reach:'subtree',roleColors:{accent:paint('#00ff00')}}});
    const b=f.solve();
    expect(primary(byName(b,'B'))).toBe('#ff0000');
    expect(primary(byName(b,'C'))).toBe('#0000ff');
    expect(accent(byName(b,'C'))).toBe('#00ff00');
    expect(accent(byName(b,'D'))).toBe('#00ff00');
    expect(byName(b,'D').colorSources.map(x=>x.id)).toEqual(['area:green']);
  });
  it('a self inner theme expires and restores the outer subtree',()=>{
    const nested=shape.replace('id="B"','id="B" data-next-theme-kind="area" data-next-theme-id="green"');
    const f=fixture(nested,{red:{reach:'subtree',roleColors:{primary:paint('#ff0000')}},green:{reach:'self',roleColors:{primary:paint('#00ff00')}}});
    const b=f.solve();expect(primary(byName(b,'C'))).toBe('#ff0000');
    expect(primary(byName(b,'B'))).toBe('#00ff00');
  });
  it('transparent child has blue semantic scheme over a red parent sample',()=>{
    const f=fixture('<section id="A" data-next-host-id="card" data-ui-host-intent="card" data-next-theme-kind="area" data-next-theme-id="red"><i id="B" data-next-host-id="bare" data-ui-host-intent="scope"></i></section>',
      {red:{reach:'self',roleColors:{primary:paint('#ff0000')},presentation:{hosts:[{id:'card',layers:[{kind:'solid',value:'#120022'}]}]}}});
    const b=f.solve(),a=byName(b,'A'),child=byName(b,'B');
    expect(primary(child)).toBe('#0000ff');expect(child.samples).toEqual(a.samples);
    expect(checked(serialize(child.samples.colors[0]))).toBe('#120022');
  });
  it.each(['group','subtree'] as const)('one outer column owns paint; %s portal keeps separate logical and backing paths',(reach)=>{
    const f=fixture('<section data-next-host-id="rightPanel.spot" data-ui-host-intent="panel" data-ui-host-fallback="rightPanel" data-column-instance="spot-col" id="column"><div data-workspace-column="right"><article data-next-host-id="card" data-ui-host-intent="card" id="A" data-next-theme-kind="area" data-next-theme-id="red"><button data-next-host-id="card.action" data-ui-host-intent="button" id="B"></button></article></div></section>',
      {red:{reach,roleColors:{primary:paint('#ff0000')}}});
    const portal=document.createElement('aside'),rootNode=document.createElement('div'),canvas=document.createElement('div');
    portal.id='modal';portal.innerHTML='<button data-next-host-id="card.action" data-ui-host-intent="button" id="inside"></button>';
    const b=collectNextConsumerPlans(f.container,f.context,undefined,{root:rootNode,canvas,placements:[
      {host:rootNode,hostId:'global',instanceId:'root',intent:'scope',independent:true},{host:canvas,hostId:'global',instanceId:'canvas',intent:'canvas',logicalParent:rootNode},
      {host:portal,hostId:'overlay',instanceId:'portal',intent:'overlay',physicalParent:rootNode,group:true,opener:f.container.querySelector<HTMLElement>('#B')!,backing:canvas,scrim:true}
    ]});
    expect(b.filter(x=>x.node.key.hostId.startsWith('rightPanel'))).toHaveLength(1);
    expect(byName(b,'modal').node.themeParent).toEqual(byName(b,'B').node.key);
    expect(byName(b,'modal').backing?.host).toBe(canvas);
    expect(primary(byName(b,'inside'))).toEqual(reach==='subtree'?'#ff0000':'#0000ff');
    expect(byName(b,'modal').samples.confidence).toBe('unknown');
    expect(byName(b,'modal').samples.causes).toContain('modal-backdrop-blur');
  });
  it('entity child host applies its own local palette without reapplying expired entity parent color',()=>{
    const f=fixture('<article data-next-host-id="card" data-ui-host-intent="card" id="A" data-next-theme-kind="area" data-next-theme-id="red"><button data-next-host-id="card.action" data-ui-host-intent="button" id="B"></button></article><button data-next-host-id="card.action" data-ui-host-intent="button" id="other"></button>',
      {red:{reach:'self',roleColors:{primary:paint('#ff0000')},presentation:{hosts:[{id:'card.action',localTheme:{reach:'self',roleColors:{icon:paint('#4b205a')}}}]}}});
    const b=f.solve(),child=byName(b,'B'),other=byName(b,'other');
    expect(primary(child)).toBe('#0000ff');
    expect(checked(serialize(child.surface!.scheme.roles.icon.value))).toBe('#4b205a');
    expect(checked(serialize(other.surface!.scheme.roles.icon.value))).not.toBe('#4b205a');
    expect(child.colorSources).toHaveLength(1);
  });
  it('100 ordinary controls share exactly one Scheme and zero per-control role derivation',()=>{
    const f=fixture(Array.from({length:100},(_,i)=>`<button id="control-${i}" data-next-host-id="card.action" data-ui-host-intent="button"></button>`).join(''));
    const b=f.solve();
    expect(b).toHaveLength(100);expect(b.every(x=>x.surface!.scheme===f.context.next!.root)).toBe(true);
    expect(f.cache.counts.roots).toBe(1);expect(f.cache.counts.local).toBe(0);
    const repeated=f.solve();expect(repeated.every((x,i)=>x.surface===b[i].surface)).toBe(true);
    expect(applyRolePatch(f.context.next!.root,{})).toBe(f.context.next!.root);
  });
  it('shared local data derive once; explicit role patch does not regenerate other colors',()=>{
    const f=fixture(Array.from({length:100},(_,i)=>`<article data-next-host-id="card" data-ui-host-intent="card" id="card-${i}" data-next-theme-kind="area" data-next-theme-id="red"></article>`).join(''),
      {red:{reach:'self',roleColors:{primary:paint('#ff0000')}}});
    const b=f.solve();expect(b.every(x=>x.surface!.scheme===b[0].surface!.scheme)).toBe(true);expect(f.cache.counts.local).toBe(1);
    const patched=applyRolePatch(f.context.next!.root,{primary:paint('#ff0000')});
    expect(patched.roles.primary.value).not.toEqual(f.context.next!.root.roles.primary.value);
    expect(patched.roles.panel.value).toEqual(f.context.next!.root.roles.panel.value);
    expect(b[0].surface!.scheme.roles.panel.value).not.toEqual(patched.roles.panel.value);
  });
});