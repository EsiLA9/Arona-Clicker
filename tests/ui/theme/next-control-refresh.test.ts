// @vitest-environment happy-dom
import {describe,it,expect,vi} from 'vitest';
import { NextThemeSession, type NextThemeSessionHost } from '../../../src/ui/controller/next-theme-session';
import type { UIContext } from '../../../src/ui/runtime/context';
import {ConsumerThemeCache,makeConsumerTheme,collectNextConsumerPlans} from '../../../src/ui/presentation/next-consumer-bindings';
import {evaluateControlPatch,nativeStateOnly} from '../../../src/ui/presentation/next-control-refresh';
const fixture=(nativeOwn=false)=>{
  const container=document.createElement('main');
  container.innerHTML='<div data-next-host-id="card" data-ui-host-intent="card" id="card"><button class="mini-action" data-next-host-id="card.action" data-ui-host-intent="mini-action" id="change"><i data-next-host-id="bare" id="inside"></i></button></div><button class="mini-action" data-next-host-id="card.action" data-ui-host-intent="mini-action" id="other"></button>';
  const context={game:{registry:{colorGroups:new Map()},pics:{urlOf:()=>undefined}}} as unknown as UIContext;
  const cache=new ConsumerThemeCache();
  context.next=makeConsumerTheme(context,{display:{viewId:'test',contentRevision:'1',sessionRevision:0},groups:new Map(),local:nativeOwn?{id:'native',revision:'1',roles:{},palette:[],surfaces:[{hostId:'card.action',base:{},paintPolicy:{mode:'own'}}],omitCanvasBase:false}:undefined},undefined,cache);
  const solve=()=>collectNextConsumerPlans(container,context);
  const original=solve();
  const find=(id:string)=>original.find(b=>b.host.id===id)!;
  return {container,cache,solve,original,find};
};
describe('dependency-local patch and session rollback',()=>{
  it('leaves only unsubscribed trusted native leaves to CSS, not backing producers or follow mode',()=>{
    const native=fixture(true),leaf=native.find('other'),producer=native.find('change'),follow=fixture().find('other');
    expect(nativeStateOnly(leaf)).toBe(true);expect(nativeStateOnly(producer)).toBe(false);expect(nativeStateOnly(follow)).toBe(false);
    leaf.host.setAttribute('disabled','');producer.host.setAttribute('disabled','');follow.host.setAttribute('disabled','');
    expect(leaf.state()).toBe('disabled');
    expect(evaluateControlPatch(new Map([[leaf,false]])).plans.size).toBe(0);
    const dependentPatch=evaluateControlPatch(new Map([[producer,false]]));
    expect(dependentPatch.committedStates.get(producer)).toBe('disabled');
    expect(dependentPatch.plans.has(producer)).toBe(false); // CSS handles its own feedback; dependents are still evaluated
    expect(evaluateControlPatch(new Map([[follow,false]])).plans.has(follow)).toBe(true);
    leaf.host.removeAttribute('disabled');leaf.host.dataset.themeState='active';
    expect(leaf.state()).toBe('active');
    expect(evaluateControlPatch(new Map([[leaf,false]])).plans.size).toBe(0);
    expect(leaf.surface).toBeUndefined();expect(leaf.committedState).toBe('default');
    const afterStructure=native.solve().find(b=>b.host===leaf.host)!;
    expect(afterStructure.surface).toBe(leaf.surface);expect(afterStructure.plan?.fingerprint).toBe(leaf.plan?.fingerprint);
    expect(afterStructure.state()).toBe('active');
  });
  it('matches a full traversal while leaving an unrelated sibling unvisited by the solver',()=>{
    const f=fixture(),change=f.find('change'),inside=f.find('inside'),other=f.find('other');
    const oldOther=other.surface;
    change.host.setAttribute('disabled','');
    const next=evaluateControlPatch(new Map([[inside,false],[change,false]]));
    expect(next.surfaces.has(change)).toBe(true);
    expect(next.surfaces.has(inside)).toBe(false);
    expect(next.samples.has(inside)).toBe(true);
    expect(next.surfaces.has(other)).toBe(false);expect(next.plans.has(other)).toBe(false);
    const full=f.solve();
    for(const item of f.original){
      const fresh=full.find(b=>b.host===item.host)!;
      expect(next.surfaces.get(item)??item.surface).toEqual(fresh.surface);
      expect(next.samples.get(item)??item.samples).toEqual(fresh.samples);
      expect(next.plans.get(item)??item.plan).toEqual(fresh.plan);
    }
    expect(full.find(b=>b.host===other.host)?.surface).toBe(oldOther);
  });
  it('unchanged anchors can be rebound without deriving or submitting unrelated nodes',()=>{
    const f=fixture(),change=f.find('change');
    expect(evaluateControlPatch(new Map([[change,false]])).plans.size).toBe(0);
    const before=f.cache.surfaces.counts.solves;
    const result=evaluateControlPatch(new Map([[change,true]]));
    expect(result.surfaces.size).toBe(0);expect(result.plans.size).toBe(1);
    expect(f.cache.surfaces.counts.solves).toBe(before);
  });
  it('failed candidate leaves cache usable as the previously committed revision',()=>{
    const f=fixture(),change=f.find('change'),previous=change.surface;
    const undo=f.cache.surfaces.checkpoint();
    change.host.setAttribute('disabled','');expect(evaluateControlPatch(new Map([[change,false]])).surfaces.has(change)).toBe(true);
    undo.restore();change.host.removeAttribute('disabled');
    expect(f.solve().find(b=>b.host===change.host)?.surface).toBe(previous);
  });
  it('handoff suspension failure restores active session and listeners, and can retry',()=>{
    const root=document.createElement('main');document.body.append(root);
    const restoreTool=vi.fn();
    let source='old';
    const host={root,nextActive:()=>true,tool:{checkpoint:()=>restoreTool},modal:{owns:()=>false},
      getSource:()=>source,setSource:(value:string)=>{source=value;}} as unknown as NextThemeSessionHost;
    const session=new NextThemeSession(host);
    const internal=session as unknown as {active:boolean;listen:()=>void;observer?:MutationObserver;events?:AbortController};
    internal.active=true;internal.listen();
    document.documentElement.setAttribute('data-theme-next','');
    vi.spyOn(session.writer,'suspend').mockImplementationOnce(()=>{throw Error('release failed')});
    try{
      const legacy=vi.fn();
      expect(()=>session.handToLegacy(legacy)).toThrow('release failed');
      expect(legacy).not.toHaveBeenCalled();expect(internal.active).toBe(true);
      expect(internal.observer).toBeDefined();expect(internal.events?.signal.aborted).toBe(false);
      expect(document.documentElement.hasAttribute('data-theme-next')).toBe(true);expect(restoreTool).toHaveBeenCalledOnce();
      session.handToLegacy(legacy);expect(legacy).toHaveBeenCalledOnce();expect(internal.active).toBe(false);
    }finally{session.dispose();root.remove();document.documentElement.removeAttribute('data-theme-next');}
  });
});