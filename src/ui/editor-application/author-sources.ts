import type { createRuntimeUiHost } from '../../arona-clicker/runtime/runtime-ui-host';
import type { EditorPackSource, PackCatalogReadModel } from '../../arona-clicker/contracts/runtime/runtime';
import type { WorkbenchContentRuntime } from '../workspace/pack-working-files';
import type { UIContext } from '../runtime/context';
import type { EditorWorkbench } from '../workspace/editor-workbench';
import { authorPackAvailable, editorPackSources } from '../workspace/runtime-pack-source';
import { cachedWorkingProject, readWorkingProject, retryWorkingProject, type PackWorkingCopy } from '../../data-services/datapack/working-copy';
import type { ProjectRead } from '../../data-services/datapack/project-source';
import { createAuthoringProjectIndex, type AuthoringProjectIndex } from '../../data-services/authoring/authoring-project-index';
import { worldCatalogFromProject, type WorldAuthoringSource } from '../runtime-editor/world-authoring-source';
import { compiledProject } from '../../data-services/datapack/compiled-project';

interface AuthorSourcesHost {
  runtime():WorkbenchContentRuntime|undefined;
  packs():ReturnType<typeof createRuntimeUiHost>['packs'];
  session():EditorWorkbench['session'];
  open():boolean;
  alive():boolean;
  blocked():boolean;
  context():UIContext;
  observe(copy:PackWorkingCopy):void;
  changed(id:string,reason:'author-source-ready'|'working-project-ready'):void;
}

/** Owns immutable file reads, index snapshots and subscriptions, independent of
 * the active game page and document projection. */
export class WorkbenchAuthorSources {
  constructor(private readonly host:AuthorSourcesHost){}
  release():void {
    const sources=[...this.worldProjectCache.values()];
    this.worldProjectCache.clear();
    this.requestedWorldAuthorViews.clear();
    this.fixedProjects.clear();
    this.authoringProjectIndexCache=undefined;
    // All subscriptions are independently owned; release every one.
    let failure:unknown;
    for(const source of sources)try{source.unsubscribe?.();}catch(error){failure??=error;}
    if(failure)throw failure;
  }
  retryFailed():void { for(const source of this.worldProjectCache.values())source.retry?.(); }
  private readonly worldProjectCache = new Map<string, {
    copy: PackWorkingCopy; generation?: number; project?: ProjectRead; unsubscribe?: () => void;
    task?: Promise<void>; error?: string; retry?: () => void;
  }>();

  private readonly requestedWorldAuthorViews = new Map<string, { revision?: number; task?: Promise<void>; error?: string }>();

  private authoringProjectIndexCache?: {
    selection: string;
    inputs: {recordId:string; revision:number; label:string; project:ProjectRead}[];
    index: AuthoringProjectIndex;
  };

  explorerSourceReads(): { task?: Promise<void>; error?: string }[] {
    const runtime = this.host.runtime();
    const query = this.host.packs();
    return [...[...this.requestedWorldAuthorViews]
      .filter(([id]) => !runtime?.workingCopies.owns(id) && authorPackAvailable(query, id))
      .map(([, request]) => request),
      ...[...this.worldProjectCache].filter(([id, source]) => authorPackAvailable(query,id) && runtime?.workingCopies.get(id) === source.copy)
        .map(([, source]) => source.project ? {} : source)];
  }

  prepareAuthoringSources(catalog?: ReturnType<PackCatalogReadModel['getPackCatalog']>, retryFailed = false): void {
    const runtime = this.host.runtime();
    const session = this.host.session();
    if (!this.host.alive() || !session || !runtime || this.host.blocked()) return;
    const query = this.host.packs();
    const revision = query.getRunningPackRevision?.();
    const entries = editorPackSources(query);
    const ids = new Set(entries.map(entry => entry.packRecordId));
    for (const [id, request] of this.requestedWorldAuthorViews) if (!ids.has(id) || request.revision !== revision) this.requestedWorldAuthorViews.delete(id);
    for (const entry of entries) {
      const id = entry.packRecordId;
      const previous = this.requestedWorldAuthorViews.get(id);
      if (entry.editingMode !== 'editing'
        || runtime.workingCopies.owns(id) || !runtime.canOpenAuthorFilePack?.(id)
        || previous && previous.revision === revision && (!retryFailed || !previous.error)) continue;
      const request: { revision?: number; task?: Promise<void>; error?: string } = { revision };
      this.requestedWorldAuthorViews.set(id, request);
      const current = () => !!this.host.alive() && this.host.session() === session && query.getRunningPackRevision?.() === revision
        && this.requestedWorldAuthorViews.get(id) === request && authorPackAvailable(query, id);
      const clear = () => {
        if (this.requestedWorldAuthorViews.get(id) === request) this.requestedWorldAuthorViews.delete(id);
      };
      request.task = runtime.openAuthoringWorkingView(id, current).then(() => {
        const stillCurrent = current();
        clear();
        if (!stillCurrent) return;
        this.host.changed(id, 'author-source-ready');
      }, error => {
        if (!current() || this.requestedWorldAuthorViews.get(id) !== request) { clear(); return; }
        request.task = undefined;
        request.error = '读取作者文件失败：' + String(error);
        this.host.changed(id, 'author-source-ready');
      });
    }
  }

  private readonly worldCatalogCache = new WeakMap<ProjectRead, ReturnType<typeof worldCatalogFromProject>>();
  private readonly fixedProjects = new Map<string,{source:EditorPackSource;project:ProjectRead;generation?:number}>();

  worldAuthoringSources(ctx: UIContext, indexOnly = false): WorldAuthoringSource[] {
    const runtime = this.host.runtime();
    if (!runtime) return [];
    const query = ctx.game as typeof ctx.game & Partial<PackCatalogReadModel>;
    if (this.host.open()) this.prepareAuthoringSources();
    const generation = query.getRunningPackRevision?.();
    const scoped = editorPackSources(query);
    const entries = scoped.filter(entry => entry.editingMode === 'editing');
    const activeIds = new Set(entries.map(entry => entry.packRecordId));
    for (const [id, cached] of this.worldProjectCache) if (!activeIds.has(id) || !runtime.workingCopies.owns(id)) {
      cached.unsubscribe?.();
      this.worldProjectCache.delete(id);
    }
    const sources: WorldAuthoringSource[] = [];
    for (const entry of entries) {
      const id = entry.packRecordId;
      const copy = runtime.workingCopies.get(id);
      if (!copy) continue;
      let cached = this.worldProjectCache.get(id);
      if (!cached || cached.copy !== copy || cached.generation !== generation) {
        cached?.unsubscribe?.();
        cached = { copy, generation, project: cachedWorkingProject(copy) };
        this.worldProjectCache.set(id, cached);
        const current = () => this.host.alive() && query.getRunningPackRevision?.() === generation && authorPackAvailable(query,id) && this.worldProjectCache.get(id) === cached
          && runtime.workingCopies.get(id) === cached!.copy;
        const load = (retryFailed = false) => {
          if (cached!.task) return;
          cached!.error = undefined;
          const retryCopy = retryFailed ? cached!.copy : undefined;
          // One read per record at a time. A burst of immutable accepted copies
          // coalesces before work starts; during a slow read only its latest
          // successor may be read/published. Observers still see every edit.
          cached!.task = Promise.resolve().then(async () => {
            while (current()) {
              const snapshot = cached!.copy;
              try {
                const project = cached!.project ?? cachedWorkingProject(snapshot)
                  ?? await (snapshot === retryCopy ? retryWorkingProject(snapshot) : readWorkingProject(snapshot));
                if (!current() || cached!.copy !== snapshot) continue;
                cached!.project = project;
              } catch (error) {
                if (!current() || cached!.copy !== snapshot) continue;
                cached!.error = '读取工作项目失败：' + String(error);
              }
              break;
            }
            cached!.task = undefined;
            if (current() && (!this.host.blocked() || cached!.error)) this.host.changed(id, 'working-project-ready');
          });
        };
        cached.retry = () => { if (cached!.error && !cached!.task) load(true); };
        cached.unsubscribe = runtime.workingCopies.subscribe(id, next => {
          if (!this.host.alive() || query.getRunningPackRevision?.() !== generation || this.worldProjectCache.get(id) !== cached || !authorPackAvailable(query,id)
            || cached!.copy === next) return;
          // Publish the new cache identity before notifying document observers;
          // a synchronous re-projection must reuse this same pending reader.
          cached!.copy = next;
          cached!.project = undefined;
          cached!.error = undefined;
          load();
          this.host.observe(next);
        });
        if (!cached.project) load();
      }
      // An explicit navigation may have just awaited this exact revision via
      // readWorkingProject. Its completed read is already authoritative even
      // while the coalescing reader retires an obsolete snapshot.
      if (cached.copy === copy && !cached.project) cached.project = cachedWorkingProject(copy);
      if (cached.project && cached.copy === copy) {
        let catalog = this.worldCatalogCache.get(cached.project);
        if (!catalog) {
          catalog = worldCatalogFromProject(cached.project);
          this.worldCatalogCache.set(cached.project, catalog);
        }
        sources.push({ packRecordId: id, sourceKey: `pack:${id}`,
          label: `${entry.name} · ${entry.version} · ${id}`, project: cached.project, catalog,
          diagnostics: cached.project.diagnostics });
      }
    }
    const inputs = sources.map(source => ({
      recordId: source.packRecordId,
      revision: runtime.workingCopies.get(source.packRecordId)?.revision ?? 0,
      label: source.label,
      project: source.project,
    }));
    // Ordinary dependencies are fixed read-only declarations. Include their
    // exact library records, never a value from the active player's registry.
    const scope=new Set(scoped.map(row=>row.packRecordId));
    const fixedScope = new Set(scoped.filter(row => row.editingMode !== 'editing').map(row => row.packRecordId));
    for (const [id, fixed] of this.fixedProjects) if (!fixedScope.has(id) || fixed.generation !== generation) this.fixedProjects.delete(id);
    for (const entry of scoped) {
      if (entry.editingMode === 'editing') continue;
      // A working declaration is authoritative for its own Mod; do not mix
      // the adopted sibling version into its declaration/reference index.
      if (sources.some(source => source.project.manifest?.modName === entry.modName)) continue;
      const id = entry.packRecordId;
      if(!scope.has(id))continue;
      if (sources.some(source => source.packRecordId === id)) continue;
      let fixed = this.fixedProjects.get(id);
      // The formal source projection preserves row identity while its exact
      // published record and library owner are unchanged. Unstable embedded
      // read models naturally miss; a Mod/version string is not a witness.
      if (!fixed || fixed.source !== entry) {
        this.fixedProjects.delete(id);
        const record = query.getPackRecord?.(id);
        if (!record) continue;
        // compiledProject only consumes identity, manifest and declarations.
        fixed = {generation,source:entry,project:compiledProject({ id, manifest: record.manifest, datapack: record.datapack } as Parameters<typeof compiledProject>[0])};
        this.fixedProjects.set(id, fixed);
      }
      inputs.push({ recordId:id, revision:0, label:entry.name, project:fixed.project });
    }
    // Working projects are immutable snapshots. Never serialize their entire file trees on a keystroke.
    const cachedIndex = this.authoringProjectIndexCache;
    const selection = JSON.stringify([generation, [...scope]]);
    if (!inputs.length) this.authoringProjectIndexCache = undefined;
    else if (!cachedIndex || cachedIndex.selection !== selection || cachedIndex.inputs.length !== inputs.length
      || inputs.some(({recordId,revision,label,project},i) => {
        const old = cachedIndex.inputs[i];
        return old.project !== project || old.recordId !== recordId || old.revision !== revision || old.label !== label;
      })) {
      const index = createAuthoringProjectIndex(inputs, 'search', {
        selectedIds: scope,
      });
      this.authoringProjectIndexCache = index ? { selection, inputs, index } : undefined;
    }
    const authoringIndex = this.authoringProjectIndexCache?.index;
    if (indexOnly) return sources.map(source => ({ ...source, authoringIndex }));
    const dependencyHints = scoped.flatMap(entry => entry.dependencies.filter(mod => !scoped.some(source => source.modName === mod))
      .map(dependency => ({packId:entry.packRecordId, dependency, status:'missing' as string})));
    return sources.map(source => {
      const referenceDiagnostics = authoringIndex?.referenceDiagnostics(source.packRecordId) ?? [];
      const duplicateDefinitions = (authoringIndex?.declarationsForRecord(source.packRecordId) ?? []).filter(item => item.declaration.state === 'duplicate');
      const authoringDiagnostics = [
        ...referenceDiagnostics.map(item => `${item.reference.status} ${item.declaration.record.table}.${item.declaration.key ?? item.declaration.record.occurrenceId} ${item.reference.relation}`),
        ...duplicateDefinitions.map(item => `duplicate ${item.declaration.record.table}.${item.declaration.key ?? item.declaration.record.occurrenceId} · ${item.declaration.record.source.path}`),
        ...dependencyHints.filter(item => item.packId === source.packRecordId && item.status !== 'enabled')
          .map(item => `${item.dependency} · ${item.status === 'missing' ? '依赖缺失' : '依赖未启用'}`),
      ];
      return { ...source, authoringIndex, authoringDiagnostics };
    });
  }

  authorStoryWorkingProjects() {
    this.worldAuthoringSources(this.host.context(), true);
    return this.worldProjectCache;
  }

  authoringProjectIndex() {
    this.worldAuthoringSources(this.host.context(), true);
    return this.authoringProjectIndexCache?.index;
  }

}
