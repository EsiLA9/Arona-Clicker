// @vitest-environment happy-dom
import {expect,it} from 'vitest';
import {NextPipeline} from '../../../src/ui/controller/next-pipeline';
import type {RenderPlan} from '../../../src/ui/presentation/next-render-plan';

const plan=(key:string,value:string)=>({key:{hostId:key,viewId:'proof',instanceId:key},fingerprint:value} as RenderPlan);
it('a child patch reads its candidate parent and untouched backing, even when visited first',()=>{
  const parent=document.createElement('div'), child=document.createElement('button'), backing=document.createElement('aside');
  const seen:Array<string|undefined>=[];
  const writer=new NextPipeline((host,p,frames)=>{
    if(host===child)seen.push(frames?.get(parent)?.fingerprint,frames?.get(backing)?.fingerprint);
  },()=>{});
  writer.commit(writer.prepare('root',[{host:parent,plan:plan('parent','blue')},{host:backing,plan:plan('backing','black')},{host:child,plan:plan('child','follow')}]));
  expect(writer.patch([{host:child,plan:plan('child','hover')},{host:parent,plan:plan('parent','green')}])).toBe(true);
  expect(seen).toEqual(['blue','black','green','black']);
});
it('if a release throws after a previous host was removed, both paint and receipt survive, and suspend can be retried',()=>{
  const a=document.createElement('div'),b=document.createElement('div'),paint=new Map<HTMLElement,RenderPlan>();
  let fail=true;
  const writer=new NextPipeline((el,p)=>{paint.set(el,p)},el=>{paint.delete(el);if(el===b&&fail){fail=false;throw Error('release')}});
  const pa=plan('a','pink'),pb=plan('b','red');
  writer.commit(writer.prepare('before',[{host:a,plan:pa},{host:b,plan:pb}]));
  const ra=writer.receipt(a);expect(()=>writer.suspend()).toThrow('release');expect(paint.get(a)).toBe(pa);expect(paint.get(b)).toBe(pb);expect(writer.receipt(a)).toEqual(ra);
  const undo=writer.suspend();expect(paint.size).toBe(0);expect(undo()).toBe(true);expect(writer.receipt(a)).toEqual(ra);
});

it('disposal after a failed clear restores the previous receipt and can be retried',()=>{
  const a=document.createElement('div'),paint=new Map<HTMLElement,RenderPlan>();let fail=true;
  const writer=new NextPipeline((host,p)=>paint.set(host,p),host=>{paint.delete(host);if(fail){fail=false;throw Error('clear')}});
  writer.commit(writer.prepare('r',[{host:a,plan:plan('a','red')}]));
  const prior=writer.receipt(a);
  expect(()=>writer.dispose()).toThrow('clear');expect(writer.receipt(a)).toEqual(prior);expect(paint.size).toBe(1);
  writer.dispose();expect(writer.receipt(a)).toBeUndefined();expect(paint.size).toBe(0);
});
