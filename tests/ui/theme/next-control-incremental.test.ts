// @vitest-environment happy-dom
import {describe,expect,it} from 'vitest';
import {ControlIndex} from '../../../src/ui/presentation/next-control-index';
import {collectNextConsumerPlans,ConsumerThemeCache,makeConsumerTheme,markedPlacement,type ThemePlacement,type ConsumerBinding} from '../../../src/ui/presentation/next-consumer-bindings';
import type {ThemeDef} from '../../../src/engine/types/theme';
import type {UIContext} from '../../../src/ui/runtime/context';
const shape=(b:ConsumerBinding)=>({node:b.node,colors:b.colorSources,policy:b.policySources,ownership:b.ownership,samples:b.samples,ink:b.surface?.ink,plan:b.plan&&{...b.plan,fingerprint:undefined},parent:b.parent?.node.key,backing:b.backing?.node.key,style:b.styleParent?.node.key});
function model(n:number){
  const main=document.createElement('main');
  main.innerHTML='<article id="card" data-next-theme-kind="area" data-next-theme-id="red" data-next-host-id="card" data-ui-host-intent="card" data-next-control-group="new"><button id="button" data-next-host-id="card.action" data-ui-host-intent="mini-action" data-next-control-reentry="true" class="mini-action"><i id="transparent" data-next-host-id="bare"></i></button><div id="group" data-next-host-id="bare" data-next-control-group="new" data-next-theme-kind="area" data-next-theme-id="green"><b id="leaf" data-next-host-id="bare"></b></div></article>'+Array.from({length:n},(_,i)=>'<aside data-next-host-id="card" data-ui-host-intent="card" id="other-'+i+'"></aside>').join('');
  const areas=new Map<string,{theme:ThemeDef}>([['red',{theme:{}}],['green',{theme:{reach:'subtree',roleColors:{accent:{kind:'literal',hex:'#00cc69'}}}}]]);
  const cache=new ConsumerThemeCache(),ctx={game:{registry:{areas,colorGroups:new Map()},pics:{urlOf:()=>undefined}}} as unknown as UIContext;
  ctx.next=makeConsumerTheme(ctx,{display:{viewId:'index',contentRevision:'v1',sessionRevision:0},groups:new Map(),local:{id:'blue',revision:'1',roles:{primary:{kind:'literal',hex:'#112299'}},palette:[],surfaces:[],omitCanvasBase:false}},undefined,cache);
  const full=(use=ctx)=>collectNextConsumerPlans(main,use);
  const index=new ControlIndex(full());
  const find=(id:string)=>main.querySelector<HTMLElement>('#'+id)!;
  const partial=(elements:HTMLElement[],removed:HTMLElement[]=[],force=[])=>{const dirty=new Map<HTMLElement,ThemePlacement>(elements.map(h=>[h,markedPlacement(h)]));
    const result=index.prepare(dirty,new Set(removed),new Set(force),(placements,hasExternalDependents)=>collectNextConsumerPlans(main,ctx,undefined,{exact:true,placements,hasExternalDependents}));result.apply();return result;};
  const compare=()=>{const fresh={...ctx};fresh.next=makeConsumerTheme(fresh,ctx.next!.input,undefined,new ConsumerThemeCache());const reference=full(fresh);
    expect(index.byElement.size).toBe(reference.length);for(const b of reference)expect(shape(index.byElement.get(b.host)!)).toEqual(shape(b));};
  return {main,index,areas,find,partial,compare};
}
describe('committed source index vs independently rebuilt forest',()=>{
  it.each([1,100,1000])('editing one declaration never visits any of %i unrelated siblings',n=>{
    const h=model(n),card=h.find('card');
    for(const reach of ['self','group','subtree','self'] as const){
      h.areas.get('red')!.theme={reach,roleColors:{primary:{kind:'literal',hex:'#dd1234'}}};
      const patch=h.partial([card]);
      expect(patch.rows.every(b=>!b.host.id.startsWith('other'))).toBe(true);expect(patch.visits).toBeLessThanOrEqual(35);h.compare();
    }
    h.areas.get('red')!.theme={};h.partial([card]);h.compare();
  });
  it('moves the same control, replaces it without changing its business key, and forgets removed declarations',()=>{
    const h=model(1),child=h.find('transparent'),group=h.find('group');group.append(child);h.partial([child]);h.compare();
    const replacement=child.cloneNode() as HTMLElement;child.replaceWith(replacement);h.partial([replacement],[child]);h.compare();
    expect(h.index.byElement.has(child)).toBe(false);expect(h.index.byElement.has(replacement)).toBe(true);
  });
});