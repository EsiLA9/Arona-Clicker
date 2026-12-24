import type { AuthorContentSession } from '../../data-services/authoring/author-content-session';
import type { Datapack } from '../../data-services/contracts/datapack';
import type { RunningPackSource } from '../../arona-clicker/contracts/runtime/runtime';
import { buildAuthorStoryAnalysis,type AuthorStoryAnalysis,type AuthorStorySelection,type AuthorStorySource } from './author-story-analysis';

interface AnalysisSourceSessionPort {
  session(recordId:string):Pick<AuthorContentSession,'subscribeChanges'|'selections'|'restoration'>|undefined;
  generation():number|undefined;
  working():ReadonlyMap<string,{copy:{revision:number};project?:AuthorStorySource['project'];error?:string}>;
  running():readonly RunningPackSource[];
  editable(): (recordId:string)=>boolean|undefined;
  fixed(row:RunningPackSource,dependencies:readonly string[]):Datapack|undefined;
  live():boolean;
  refresh():void;
}

/** One owner of the source-scoped analysis cache and coalesced subscription. */
export class AuthorStoryAnalysisSession {
  private analysis?: {recordId:string;generation?:number;inputs:readonly AuthorStorySource[];selections:readonly AuthorStorySelection[];value:AuthorStoryAnalysis};
  private watch?: {session:object;dispose:()=>void};
  private queued=false;
  constructor(private readonly port:AnalysisSourceSessionPort){}
  read(recordId:string):AuthorStoryAnalysis|undefined {
    const session=this.port.session(recordId);
    if(!session)return;
    if(this.watch?.session!==session){
      this.watch?.dispose();
      this.watch={session,dispose:session.subscribeChanges(()=>this.invalidate())};
    }
    const selections = session.selections();
    const generation = this.port.generation();
    const previous = this.analysis;
    const working = this.port.working();
    const running = this.port.running();
    const sources = new Map<string, typeof running[number]>();
    const visit = (id?: string) => {
      const row = running.find(pack => pack.packRecordId === id);
      if (!row || sources.has(row.packRecordId)) return;
      sources.set(row.packRecordId, row);
      for (const mod of working.get(row.packRecordId)?.project?.manifest?.dependencies ?? row.dependencies ?? []) visit(running.find(item => item.modName === mod)?.packRecordId);
    };
    // Observe all editable project sources for reverse references, plus their legal dependencies.
    visit(recordId);
    const isEditable = this.port.editable();
    for (const item of running) if (isEditable(item.packRecordId)) visit(item.packRecordId);
    visit(running.find(item => item.modName === 'base')?.packRecordId);
    const inputs: AuthorStorySource[] = [...sources.values()].map(row => {
      const { packRecordId: id, modName: mod, name: label } = row;
      const dependencies = working.get(id)?.project?.manifest?.dependencies ?? row.dependencies ?? [];
      const base = { recordId: id, mod, label, dependencies, revision: 0 };
      if (isEditable(id)) {
        const cache = working.get(id);
        const restoring = session.restoration(id);
        // Source preference restoration is authoritative. Do not publish any current rows until it settles.
        if (restoring) return { ...base, issue: restoring.kind === 'loading' ? 'loading' : 'invalid' };
        return { ...base, revision: cache?.copy.revision ?? 0, project: cache?.project,
          issue: cache?.error
            || cache?.project?.status === 'incomplete' ? 'invalid' : !cache?.project ? 'loading' : undefined };
      }
      const cached = previous?.generation === generation ? previous?.inputs.find(input => input.recordId === id) : undefined;
      if (cached?.project) return cached;
      const fixed = this.port.fixed(row,dependencies);
      if (!fixed) return { ...base, issue: 'invalid' };
      // Immutable non-author packs have no working files. Adapt just their declared Story/Entry rows to the shared resolver.
      const definitions = (['stories', 'activeStories', 'passiveStories'] as const).flatMap(table =>
        fixed[table].map((value, ordinal) => ({ table, key: value.id, value, ordinal,
          occurrenceId: `${table}/${ordinal}`, source: { path: 'content.json', documentPointer: `/${table}/${ordinal}` } })));
      return { ...base, project: { status: 'complete', project: id, packageRef: 'published:' + id, datapack: fixed,
        definitions, diagnostics: [], files: [], manifest: { modName: mod, name: label, version: row.version, dependencies: [...dependencies] } } };
    });
    if (previous?.recordId === recordId && previous.generation === generation && previous.inputs.length === inputs.length
      && previous.selections.length === selections.length && previous.selections.every((value, i) => value === selections[i])
      && previous.inputs.every((old, i) => old.recordId === inputs[i].recordId && old.project === inputs[i].project
        && old.revision === inputs[i].revision && old.issue === inputs[i].issue)) return previous.value;
    const value = buildAuthorStoryAnalysis(recordId, inputs, selections);
    this.analysis = { recordId, generation, inputs, selections, value };
    return value;
  }

  release():void {
    this.watch?.dispose();
    this.watch=undefined;
    this.analysis=undefined;
  }
  invalidate(recordId?:string):boolean{
    if(!this.port.live()||!this.analysis||recordId&&!this.analysis.inputs.some(row=>row.recordId===recordId))return false;
    if(!this.queued){
      this.queued=true;
      const watch=this.watch;
      queueMicrotask(()=>{
        this.queued=false;
        if(!this.port.live()||!this.analysis||watch!==this.watch)return;
        const before=this.analysis.value;
        if(this.read(this.analysis.recordId)!==before)this.port.refresh();
      });
    }
    return true;
  }
}
