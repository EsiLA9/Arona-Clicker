import {describe,it,expect,vi} from 'vitest';
import type {PicQueryPort} from '../../../src/arona-clicker/contracts/presentation/pic-query';
import {NextImageReadiness,type NextVisualSource} from '../../../src/ui/components/world/next-visual-image';

const ref=(part:string, ...ids:string[]):NextVisualSource=>({
  part,entity:{kind:'area',id:'A'},candidates:ids.map(picId=>({picId,opacity:.4})),
});
function source(initial:Record<string,string>={},subscribable=true){
  const urls=new Map(Object.entries(initial));
  const listeners=new Set<(ids:readonly string[])=>void>();
  const port:PicQueryPort={urlOf:vi.fn(id=>urls.get(id??'')),defOf:()=>undefined,
    onChanged:subscribable?watch=>{listeners.add(watch);return()=>{listeners.delete(watch);};}:undefined};
  return {port,urls,listeners,emit:(...ids:string[])=>listeners.forEach(w=>w(ids))};
}
const flush=async()=>{for(let n=0;n<6;n++)await Promise.resolve();};
function setup(timeoutMs=1000){
  const jobs:{url:string;signal:AbortSignal;ok:(ok:boolean)=>void;reject:()=>void}[]=[];
  const changes=vi.fn();
  const load=vi.fn((url:string,signal:AbortSignal)=>new Promise<boolean>((ok,reject)=>jobs.push({url,signal,ok,reject:()=>reject(Error('decode rejected'))})));
  const session=new NextImageReadiness(changes,{load,timeoutMs});
  return {jobs,changes,load,session};
}
describe('mounted picture readiness',()=>{
  it('shares concurrent URL, retains receipt, and only re-resolves changed references including a preferred missing source',async()=>{
    const {port,urls,listeners,emit}=source({fallback:'/fallback.png',shared:'/fallback.png',other:'/other.png'});
    const {session,jobs,changes}=setup();
    try{
      const sources=[ref('cover','preferred','fallback'),ref('panorama','shared'),ref('spot','other')];
      const first=session.sync(sources,port);
      expect(first.get('cover')?.status).toBe('pending');
      expect(session.sync(sources,port).get('cover')).toBe(first.get('cover'));
      expect(changes).not.toHaveBeenCalled();
      await flush();
      expect(jobs.map(j=>j.url)).toEqual(['/fallback.png','/other.png']);
      jobs[0].ok(true);await flush();
      expect((await first.get('cover')?.pending)?.ready?.picId).toBe('fallback');
      expect(session.snapshot().get('cover')?.receipt).toBe(first.get('cover')?.receipt);
      expect(session.snapshot().get('panorama')?.ready?.url).toBe('/fallback.png');
      changes.mockClear();vi.mocked(port.urlOf).mockClear();
      emit('unrelated');
      expect(port.urlOf).not.toHaveBeenCalled();expect(changes).not.toHaveBeenCalled();
      urls.set('preferred','/preferred.png');emit('preferred');
      expect(port.urlOf).toHaveBeenCalledTimes(2);
      expect(changes).toHaveBeenCalledWith(['cover']);
      expect(session.snapshot().get('cover')?.ready?.url).toBe('/fallback.png');
      await flush();jobs.at(-1)!.ok(true);await flush();
      expect(session.snapshot().get('cover')?.ready?.url).toBe('/preferred.png');
      expect(session.snapshot().get('panorama')?.ready?.url).toBe('/fallback.png');
      expect(listeners.size).toBe(1);
    }finally{session.dispose();}
    expect(listeners.size).toBe(0);
  });
  it('rejects stale A→B→A completions, actual img failures and retries after registration',async()=>{
    const {port,urls,emit}=source({a:'/a.png',b:'/b.png'});
    const {session,jobs}=setup();
    try{
      const a=ref('cover','a'), b={...ref('cover','b'),entity:{kind:'area' as const,id:'B'}};
      const first=session.sync([a],port).get('cover')!;
      await flush();
      const second=session.sync([b],port).get('cover')!;await flush();
      const third=session.sync([a],port).get('cover')!;await flush();
      expect(first.receipt).not.toBe(third.receipt);
      expect(jobs[0].signal.aborted).toBe(true);
      expect(jobs[1].signal.aborted).toBe(true);
      expect((await first.pending)?.status).toBe('empty');
      expect((await second.pending)?.status).toBe('empty');
      jobs[0].ok(true);jobs[1].ok(true);await flush();
      expect(session.snapshot().get('cover')?.status).toBe('pending');
      jobs[2].ok(true);await flush();
      const ready=session.snapshot().get('cover')!;
      session.failPresented('cover',first.receipt,'/a.png');
      expect(session.snapshot().get('cover')).toBe(ready);
      session.failPresented('cover',ready.receipt,'/a.png');
      expect(session.snapshot().get('cover')?.status).toBe('failed');
      urls.set('a','/new-a.png');emit('a');await flush();
      jobs.at(-1)!.ok(true);await flush();
      expect(session.snapshot().get('cover')?.ready?.url).toBe('/new-a.png');
    }finally{session.dispose();}
  });
  it('shares independent layer requests with identical addresses, retires only removed consumers and supports explicitly controlled URL',async()=>{
    const a=source({shared:'/layer.png'}),{session,jobs,changes}=setup();
    try{
      const one=ref('cover:layer-one','shared'),two=ref('cover:layer-two','shared'),direct=ref('spot:layer-direct','/explicit.png');
      const initial=session.sync([one,two,direct],a.port);await flush();
      expect(jobs.map(job=>job.url)).toEqual(['/layer.png','/explicit.png']);
      session.sync([two,direct],a.port);
      expect(jobs[0].signal.aborted).toBe(false);
      const replacement=session.sync([one,two,direct],a.port);
      expect(replacement.get(one.part)?.receipt).not.toBe(initial.get(one.part)?.receipt);
      expect(replacement.get(two.part)?.receipt).toBe(initial.get(two.part)?.receipt);
      expect(jobs).toHaveLength(2);
      jobs[1].ok(true);jobs[0].ok(true);await flush();
      expect(session.snapshot().get(one.part)?.ready?.url).toBe('/layer.png');
      expect(session.snapshot().get(two.part)?.ready?.url).toBe('/layer.png');
      expect(session.snapshot().get(direct.part)?.ready?.url).toBe('/explicit.png');
      session.failPresented(one.part,initial.get(one.part)!.receipt,'/layer.png');
      expect(session.snapshot().get(one.part)?.status).toBe('ready');
      changes.mockClear();a.emit('unrelated');expect(changes).not.toHaveBeenCalled();
    }finally{session.dispose();}
  });
  it('handles bounded failures, invalid URLs, source replacement and no-event explicit refresh',async()=>{
    vi.useFakeTimers();
    const a=source({a:'/a.png',fallback:'/fallback.png',bad:'javascript:alert(1)'});
    const b=source({a:'/new.png'},false);
    const {session,jobs,changes}=setup(50);
    try{
      const rows=[ref('cover','bad','a','fallback')];
      const first=session.sync(rows,a.port).get('cover')!;
      await flush();jobs[0].reject();await flush();
      expect(jobs[1].url).toBe('/fallback.png');
      await vi.advanceTimersByTimeAsync(50);
      expect((await first.pending)?.status).toBe('timeout');
      expect(session.snapshot().get('cover')?.ready).toBeUndefined();
      a.emit('a');await flush();
      expect(jobs.at(-1)!.url).toBe('/a.png');
      const ongoing=session.snapshot().get('cover')!;
      session.sync(rows,b.port);await flush();
      expect(a.listeners.size).toBe(0);
      expect((await ongoing.pending)?.status).toBe('empty');
      expect(jobs.at(-1)!.url).toBe('/new.png');
      jobs.at(-1)!.ok(true);await flush();
      b.urls.set('a','/updated.png');
      session.sync(rows,b.port);await flush();
      expect(jobs.at(-1)!.url).toBe('/updated.png');
      const pending=session.snapshot().get('cover')!;
      changes.mockClear();session.dispose();
      jobs.at(-1)!.ok(true);await flush();
      expect((await pending.pending)?.status).toBe('empty');
      expect(changes).not.toHaveBeenCalled();
      expect(session.snapshot().size).toBe(0);
    }finally{session.dispose();vi.useRealTimers();}
  });
});