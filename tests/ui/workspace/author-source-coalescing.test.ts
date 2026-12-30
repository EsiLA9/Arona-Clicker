import { expect, it, vi } from 'vitest';
import { WorkbenchAuthorSources } from '../../../src/ui/editor-application/author-sources';
import type { UIContext } from '../../../src/ui/runtime/context';
import type { ProjectRead } from '../../../src/data-services/datapack/project-source';
import * as working from '../../../src/data-services/datapack/working-copy';
import type { PackWorkingCopy } from '../../../src/data-services/datapack/working-copy';

it('coalesces superseded project reads but observes every accepted revision and never publishes a stale project', async ()=>{
  const record='edit:demo', modName='demo';
  const revision=(n:number):PackWorkingCopy=>({recordId:record,originalId:'demo',source:'generated',baseline:[],changes:{},revision:n});
  const project=(n:number):ProjectRead=>({project:'read-'+n,packageRef:'demo',status:'incomplete',files:[],definitions:[],diagnostics:[]});
  let copy=revision(0), subscribed:((next:PackWorkingCopy)=>void)|undefined;
  const catalog={entries:[{id:record,editingMode:'editing',modName,name:'Demo',version:'1'}]};
  const query={getPackCatalog:()=>catalog,getRunningPackRevision:()=>1,getRunningPackId:()=>record,
    getRunningPackSources:()=>[{packRecordId:record}],getEditorPackSources:()=>[{packRecordId:record,modName,name:'Demo',version:'1',editingMode:'editing',temporary:false,dependencies:[],stories:[],entries:[]}]};
  const ctx={game:query} as unknown as UIContext;
  const copies={get:()=>copy,owns:()=>true,subscribe:(_record:string,next:(value:PackWorkingCopy)=>void)=>{
    subscribed=next;return ()=>{subscribed=undefined;};
  }};
  const observe=vi.fn(), changed=vi.fn();
  const host={runtime:()=>({workingCopies:copies}),packs:()=>query,session:()=>undefined,open:()=>false,
    alive:()=>true,blocked:()=>false,context:()=>ctx,observe,changed} as unknown as ConstructorParameters<typeof WorkbenchAuthorSources>[0];
  const sources=new WorkbenchAuthorSources(host);
  // A synchronous re-projection by an observer must not replace the active
  // reader with a new reader for the just-accepted revision.
  const observedTasks:Promise<void>[]=[];
  observe.mockImplementation(()=>{sources.worldAuthoringSources(ctx,true);observedTasks.push(sources.explorerSourceReads()[0].task!);});
  const calls:number[]=[];
  const pending=new Map<number,{resolve:(p:ProjectRead)=>void;reject:(error:Error)=>void}>();
  const read=vi.spyOn(working,'readWorkingProject').mockImplementation(snapshot=>{
    calls.push(snapshot.revision);
    return new Promise((resolve,reject)=>pending.set(snapshot.revision,{resolve,reject}));
  });
  const accept=(n:number)=>{copy=revision(n);subscribed!(copy);};
  try{
    expect(sources.worldAuthoringSources(ctx,true)).toEqual([]);
    accept(1);accept(2);
    await vi.waitFor(()=>expect(calls).toEqual([2]));
    const task=sources.explorerSourceReads()[0].task;
    accept(3);accept(4);
    expect(sources.explorerSourceReads()[0].task).toBe(task);
    pending.get(2)!.reject(new Error('superseded failure'));
    await vi.waitFor(()=>expect(calls).toEqual([2,4]));
    expect(changed).not.toHaveBeenCalled();
    expect(sources.worldAuthoringSources(ctx,true)).toEqual([]);
    const latest=project(4);
    pending.get(4)!.resolve(latest);
    await task;
    expect(sources.worldAuthoringSources(ctx,true)[0].project).toBe(latest);
    expect(observe.mock.calls.map(([value])=>value.revision)).toEqual([1,2,3,4]);
    expect(observedTasks).toEqual([task,task,task,task]);
    expect(changed.mock.calls).toEqual([[record,'working-project-ready']]);
  } finally {sources.release();read.mockRestore();}
});
