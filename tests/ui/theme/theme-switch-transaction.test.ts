// @vitest-environment happy-dom
import {it,expect} from 'vitest';
import {NextPipeline} from '../../../src/ui/controller/next-pipeline';
import type {RenderPlan} from '../../../src/ui/presentation/next-render-plan';
it('switch is atomic across hosts and a late candidate cannot paint after replacement or teardown',()=>{
 const a=document.createElement('div'), b=document.createElement('button'), drawn=new Map<HTMLElement,string>();let freed=0;
 const make=(id:string)=>({fingerprint:id,key:{viewId:'test',hostId:'card',instanceId:id}} as RenderPlan);
 const pipe=new NextPipeline((host,plan)=>{drawn.set(host,plan.fingerprint);if(plan.fingerprint==='bad')throw Error('write failure');},host=>{drawn.delete(host)});
 const candidate=(x:string,y:string)=>pipe.prepare('r1',[{host:a,plan:make(x)},{host:b,plan:make(y)}],()=>{freed++});
 const original=candidate('blue','blue'); expect(drawn.size).toBe(0);expect(pipe.commit(original)).toBe(true);
 const obsolete=candidate('old','old'), next=candidate('pink','bad'); expect(pipe.commit(obsolete)).toBe(false);
 expect(()=>pipe.commit(next)).toThrow('write failure');expect([...drawn.values()]).toEqual(['blue','blue']);
 const late=candidate('yellow','yellow');pipe.dispose();expect(pipe.commit(late)).toBe(false);expect(drawn.size).toBe(0);expect(freed).toBe(4);
});

it('releases discarded candidates once and retains an exact recoverable plan for a failed handoff',()=>{
 const host=document.createElement('section'),seen=new Set<string>();let released=0;
 const pipe=new NextPipeline((_host,plan)=>{seen.add(plan.fingerprint)},()=>seen.clear());
 const other=new NextPipeline(()=>{throw Error('unexpected foreign plan')},()=>{});
 const make=(fingerprint:string)=>({fingerprint,key:{viewId:'first',hostId:'host',instanceId:'1'}} as RenderPlan);
 const offered=pipe.prepare('local-v1',[{host,plan:make('red')}],()=>released++);
 expect(other.commit(offered)).toBe(false);expect(released).toBe(0);
 expect(pipe.commit(offered)).toBe(true);expect(pipe.commit(offered)).toBe(false);expect(released).toBe(1);
 expect(()=>pipe.prepare('invalid',[{host,plan:make('x')},{host,plan:make('y')}],()=>released++)).toThrow();
 expect(pipe.receipt(host)?.plan.fingerprint).toBe('red');expect(released).toBe(2);
 const recover=pipe.suspend();expect(seen.size).toBe(0);expect(recover()).toBe(true);expect(recover()).toBe(false);
 expect([...seen]).toEqual(['red']);expect(pipe.receipt(host)?.inputRevision).toBe('local-v1');
 const discarded=pipe.prepare('late',[{host,plan:make('yellow')}],()=>released++);pipe.dispose();
 expect(pipe.commit(discarded)).toBe(false);expect(released).toBe(3);expect(pipe.receipt(host)).toBeUndefined();
});
