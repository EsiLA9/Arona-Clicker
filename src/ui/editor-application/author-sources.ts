import type { createRuntimeUiHost } from '../../arona-clicker/runtime/runtime-ui-host';
import type { PackCatalogReadModel } from '../../arona-clicker/contracts/runtime/runtime';
import type { WorkbenchContentRuntime } from '../workspace/pack-working-files';
import type { UIContext } from '../runtime/context';
import type { EditorWorkbench } from '../workspace/editor-workbench';
import { runtimePackAvailable, runtimePackId } from '../workspace/runtime-pack-source';
import { cachedWorkingProject, readWorkingProject, retryWorkingProject, type PackWorkingCopy } from '../../data-services/datapack/working-copy';
import type { ProjectRead } from '../../data-services/datapack/project-source';
import { createAuthoringProjectIndex, type AuthoringProjectIndex } from '../../data-services/authoring/authoring-project-index';
import { worldCatalogFromProject, type WorldAuthoringSource } from '../runtime-editor/world-authoring-source';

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
    generation?: number;
    inputs: {recordId:string; revision:number; label:string; project:ProjectRead}[];
    index: AuthoringProjectIndex;
  };

  explorerSourceReads(): { task?: Promise<void>; error?: string }[] {
    const runtime = this.host.runtime();
    const query = this.host.packs();
    const revision = query.getRunningPackRevision?.();
    return [...[...this.requestedWorldAuthorViews]
      .filter(([id, request]) => request.revision === revision && !runtime?.workingCopies.owns(id) && runtimePackAvailable(query, id, revision))
      .map(([, request]) => request),
      ...[...this.worldProjectCache].filter(([id, source]) => source.generation === revision && runtime?.workingCopies.get(id) === source.copy)
        .map(([, source]) => source.project ? {} : source)];
  }

  prepareAuthoringSources(catalog?: ReturnType<PackCatalogReadModel['getPackCatalog']>, retryFailed = false): void {
    const runtime = this.host.runtime();
    const session = this.host.session();
    if (!this.host.alive() || !session || !runtime || this.host.blocked()) return;
    const query = this.host.packs();
    const revision = query.getRunningPackRevision?.();
    for (const entry of (catalog ?? runtime.getPackCatalog()).entries) {
      const id = entry.packRecordId ?? entry.id;
      const previous = this.requestedWorldAuthorViews.get(id);
      if (entry.editingMode !== 'editing' || runtimePackId(query, entry.modName) !== id
        || runtime.workingCopies.owns(id) || !runtime.canOpenAuthorFilePack?.(id)
        || previous && previous.revision === revision && (!retryFailed || !previous.error)) continue;
      const request: { revision?: number; task?: Promise<void>; error?: string } = { revision };
      this.requestedWorldAuthorViews.set(id, request);
      const current = () => !!this.host.alive() && this.host.session() === session && runtimePackAvailable(query, id, revision);
      const clear = () => {
        if (this.requestedWorldAuthorViews.get(id) === request) this.requestedWorldAuthorViews.delete(id);
      };
      request.task = runtime.openAuthoringWorkingView(id, current).then(() => {
        clear();
        if (!current()) return;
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

  worldAuthoringSources(ctx: UIContext, indexOnly = false): WorldAuthoringSource[] {
    const runtime = this.host.runtime();
    if (!runtime) return [];
    const query = ctx.game as typeof ctx.game & Partial<PackCatalogReadModel>;
    const catalog = query.getPackCatalog?.();
    if (this.host.open()) this.prepareAuthoringSources(catalog);
    const generation = query.getRunningPackRevision?.();
    const entries = catalog?.entries.filter(entry => entry.editingMode === 'editing'
      && runtimePackId(query, entry.modName) === (entry.packRecordId ?? entry.id)) ?? [];
    const activeIds = new Set(entries.map(entry => entry.packRecordId ?? entry.id));
    for (const [id, cached] of this.worldProjectCache) if (!activeIds.has(id) || !runtime.workingCopies.owns(id)) {
      cached.unsubscribe?.();
      this.worldProjectCache.delete(id);
    }
    const sources: WorldAuthoringSource[] = [];
    for (const entry of entries) {
      const id = entry.packRecordId ?? entry.id;
      const copy = runtime.workingCopies.get(id);
      if (!copy) continue;
      let cached = this.worldProjectCache.get(id);
      if (!cached || cached.copy !== copy || cached.generation !== generation) {
        cached?.unsubscribe?.();
        cached = { copy, generation, project: cachedWorkingProject(copy) };
        this.worldProjectCache.set(id, cached);
        const current = () => this.host.alive() && query.getRunningPackRevision?.() === generation
          && runtimePackId(query, entry.modName) === id && this.worldProjectCache.get(id) === cached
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
          if (!this.host.alive() || this.worldProjectCache.get(id) !== cached || query.getRunningPackRevision?.() !== generation
            || runtimePackId(query, entry.modName) !== id || cached!.copy === next) return;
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
    // Working projects are immutable snapshots. Never serialize their entire file trees on a keystroke.
    const cachedIndex = this.authoringProjectIndexCache;
    if (!inputs.length) this.authoringProjectIndexCache = undefined;
    else if (!cachedIndex || cachedIndex.generation !== generation || cachedIndex.inputs.length !== inputs.length
      || inputs.some(({recordId,revision,label,project},i) => {
        const old = cachedIndex.inputs[i];
        return old.project !== project || old.recordId !== recordId || old.revision !== revision || old.label !== label;
      })) {
      const running = query.getRunningPackSources?.();
      const rank = new Map(running?.map((pack, i) => [pack.packRecordId, i]));
      const selected = inputs.every(input => rank.has(input.recordId));
      const index = selected
        ? createAuthoringProjectIndex([...inputs].sort((a, b) => rank.get(a.recordId)! - rank.get(b.recordId)!), 'link')
        : createAuthoringProjectIndex(inputs);
      this.authoringProjectIndexCache = index ? { generation, inputs, index } : undefined;
    }
    const authoringIndex = this.authoringProjectIndexCache?.index;
    if (indexOnly) return sources.map(source => ({ ...source, authoringIndex }));
    const dependencyHints = catalog?.dependencies ?? [];
    return sources.map(source => {
      const referenceDiagnostics = (authoringIndex?.referenceDiagnostics(source.packRecordId) ?? []).filter(item =>
        item.reference.status !== 'missing' || !item.reference.targetKinds?.some(kind => ctx.game.hasRuntimeDefinition?.(kind, item.reference.value)));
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
    return this.worldAuthoringSources(this.host.context(), true)[0]?.authoringIndex;
  }

}
