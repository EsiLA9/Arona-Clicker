import { tagKey } from '../../engine/core/tag';
import type { WorkingStamp } from '../datapack/author-save-contract';
import type { ProjectDiagnostic } from '../datapack/project-contract';
import { freezeDocument } from '../datapack/source-snapshot';
import type { AuthoringProjectIndex } from './authoring-project-index';
import { matchesDefinitionTable, type CatalogDeclaration, type DeclarationRef } from './definition-catalog';
import type { AuthorReference, ReferencePoint } from './reference-index';

export type ContentQueryScope =
  | { readonly kind: 'working'; readonly reportId: string; readonly selectionId: string; readonly renameRecordId?: string; readonly protectedPicIds?: readonly string[]; readonly workVector: readonly WorkingStamp[] }
  | { readonly kind: 'applied'; readonly reportId: string; readonly instanceId: string | number; readonly generation: number;
    readonly adoptionId: string | null; readonly contentRevision: number };

export interface ContentQuerySource {
  readonly packageRef: string;
  readonly recordId: string;
  readonly label: string;
  readonly recordEpoch?: string;
  readonly digest?: string;
  readonly revision?: number;
  readonly files?: readonly { readonly path: string; readonly fileRevision: number | string }[];
  readonly writable?: boolean;
  readonly selected?: boolean;
}

export interface ResourceKey { readonly table: string; readonly key: string }
export interface Occurrence { readonly reportId: string; readonly sourceSlot: number; readonly occurrenceId: string }
export type Origin =
  | { readonly kind: 'file'; readonly path: string; readonly pointer?: string; readonly fileToken: number | string; readonly writable: boolean }
  | { readonly kind: 'compiled'; readonly ordinal: number; readonly digest?: string }
  | { readonly kind: 'unproven'; readonly path: string; readonly pointer?: string };

export interface ContentRow {
  readonly at: Occurrence;
  readonly table: string;
  readonly key?: string;
  readonly ownKey?: string;
  readonly name: string;
  readonly recordId: string;
  readonly recordEpoch?: string;
  readonly sourceLabel: string;
  readonly sourceMod?: string;
  readonly source: Origin;
  readonly status: 'effective' | 'contributor' | 'overridden' | 'conflict' | 'unkeyed' | 'not-selected' | 'not-linked';
}

export interface ContentGap {
  readonly code: 'selection-unbound' | 'source-incomplete' | 'dependency-missing' | 'relation-incomplete' | 'unindexed-table';
  readonly source?: string;
  readonly sourceLabel?: string;
  readonly table?: string;
  readonly path?: string;
  readonly message: string;
}

export type ContentCoverage = Readonly<{ readonly gaps: readonly ContentGap[]; readonly complete: boolean }>;
export type ContentRead<T> =
  | { readonly status: 'ok'; readonly scope: ContentQueryScope; readonly coverage: ContentCoverage; readonly value: T }
  | { readonly status: 'stale' | 'unsupported' | 'invalid-request'; readonly reason: string };

export interface ContentReference {
  readonly id: string;
  readonly source: Occurrence;
  readonly sourcePointer?: string;
  readonly path: string;
  readonly value: string;
  readonly rawValue?: unknown;
  readonly kind: string;
  readonly scope: AuthorReference['scope'];
  readonly confidence: AuthorReference['confidence'];
  readonly status: AuthorReference['status'];
  readonly context?: Occurrence;
  readonly candidates: readonly Occurrence[];
  readonly targetLocations: readonly { readonly at: Occurrence; readonly pointer?: string; readonly path?: string }[];
}
export interface ContentMention {
  readonly source: Occurrence;
  readonly pointer?: string;
  readonly value: string;
  readonly rawValue?: unknown;
  readonly relation: string;
  readonly tableHints?: readonly string[];
  readonly status: 'declared' | 'inferred';
}
export interface QueryPageInput { readonly limit?: number; readonly cursor?: string }
export interface QueryPage<T> { readonly rows: readonly T[]; readonly count: number; readonly exact: boolean; readonly next?: string }
export interface ContentListFilter { readonly view: 'effective' | 'declared'; readonly table?: string; readonly recordId?: string; readonly prefix?: string }
export type ContentResolution =
  | { readonly status: 'one'; readonly row: ContentRow; readonly chain: readonly ContentRow[] }
  | { readonly status: 'combined'; readonly rows: readonly ContentRow[]; readonly value?: unknown }
  | { readonly status: 'conflict'; readonly rows: readonly ContentRow[] }
  | { readonly status: 'missing' }
  | { readonly status: 'unverified'; readonly provisional?: ContentRow; readonly rows: readonly ContentRow[] };
export type DeclarationResolution = { readonly status: 'unique' | 'ambiguous' | 'missing' | 'unverified'; readonly rows: readonly ContentRow[] };

export interface DiagnosticLocation {
  readonly recordId: string;
  readonly sourceLabel: string;
  readonly recordEpoch?: string;
  readonly path: string;
  readonly pointer?: string;
  readonly fileToken?: number | string;
  readonly at?: Occurrence;
}
export type ContentDiagnostic = Readonly<ProjectDiagnostic & {
  readonly location?: DiagnosticLocation;
  readonly relatedLocations: readonly DiagnosticLocation[];
  readonly reference?: ContentReference;
}>;

export interface ContentQuery {
  readonly scope: ContentQueryScope;
  readonly closed: boolean;
  effective(key: ResourceKey): ContentRead<ContentResolution>;
  declaration(recordId: string, key: ResourceKey): ContentRead<DeclarationResolution>;
  at(occurrence: Occurrence): ContentRead<{ readonly row: ContentRow; readonly value: unknown }>;
  candidates(key: ResourceKey, page?: QueryPageInput): ContentRead<QueryPage<ContentRow>>;
  list(filter: ContentListFilter, page?: QueryPageInput): ContentRead<QueryPage<ContentRow>>;
  outgoing(from: Occurrence, page?: QueryPageInput): ContentRead<QueryPage<ContentReference>>;
  incoming(to: Occurrence | ResourceKey, page?: QueryPageInput): ContentRead<QueryPage<ContentReference>>;
  mentions(key: ResourceKey, page?: QueryPageInput): ContentRead<QueryPage<ContentMention>>;
  diagnostics(page?: QueryPageInput): ContentRead<QueryPage<ContentDiagnostic>>;
  dependencies(): ContentRead<readonly { readonly recordId: string; readonly selected: boolean; readonly fileBacked: boolean }[]>;
  close(): void;
}

const token = (table: string, key: string) => JSON.stringify([table, key]);
const occurrenceKey = (ref: DeclarationRef) => JSON.stringify([ref.packageRef, ref.occurrenceId]);
const occurrenceAddress = (ref: Occurrence) => JSON.stringify([ref.sourceSlot, ref.occurrenceId]);
const immutable = <T>(value: T): T => freezeDocument(structuredClone(value)) as T;

function add<K, T>(index: Map<K, T[]>, key: K, item: T): void {
  const current = index.get(key);
  if (current) current.push(item);
  else index.set(key, [item]);
}

/** Wrap one already-built link result. No query method reads storage, resolves references, or reloads the runtime. */
export function createContentQueryProjection(reportId: string, index: AuthoringProjectIndex | undefined,
  sources: readonly ContentQuerySource[], extraGaps: readonly ContentGap[] = [],
  mergedValues?: ReadonlyMap<string, unknown>) {
  const bySlot = new Map(sources.map((source, slot) => [source.packageRef, { ...source, slot,
    files: new Map(source.files?.map(file => [file.path, file.fileRevision])) }]));
  if (bySlot.size !== sources.length) throw new Error('内容查询来源身份重复。');
  const rawRows = index?.catalog.declarations ?? [];
  const proofs = new Map(index?.coverage.projects.map(row => [row.packageRef, row]));
  const gaps = immutable<readonly ContentGap[]>([...extraGaps,
    ...(index && !index.link ? [{ code: 'selection-unbound' as const, message: '此报告没有固定覆盖选择。' }] : []),
    ...[...proofs.values()].filter(row => row.status === 'incomplete').map(row => ({
      code: 'source-incomplete' as const, source: row.packageRef, sourceLabel: bySlot.get(row.packageRef)?.label, message: row.diagnostics[0]?.message ?? '这个来源只分析了部分文件。',
      ...(row.diagnostics[0] && { path: row.diagnostics[0].path }),
    })),
    ...(index?.coverage.missingDependencies ?? []).map(source => ({
      code: 'dependency-missing' as const, source, message: '未读取所需的依赖包。',
    })),
    ...(index?.coverage.unindexedTables ?? []).map(table => ({
      code: 'unindexed-table' as const, table, message: '该来源没有这一表的声明索引。',
    })),
    ...(index?.link?.problems ?? []).filter(problem => problem.code === 'dependency.cycle' || problem.code === 'mod.conflict'
      || problem.code === 'dependency.missing')
      .map(issue => ({ code: issue.code === 'dependency.missing' ? 'dependency-missing' as const : 'selection-unbound' as const, message: issue.message })),
  ]);
  const coverage = Object.freeze({ gaps, complete: gaps.length === 0 });
  const rows = new Map<string, { readonly row: ContentRow; readonly value: unknown }>();
  const address = new Map<string, Occurrence>();
  const byResource = new Map<string, ContentRow[]>();
  const byDeclaration = new Map<string, ContentRow[]>();
  const preferred = new Map<CatalogDeclaration, ContentRow>();
  const summary = (decl: CatalogDeclaration) => preferred.get(decl);

  for (const decl of rawRows) {
    const source = bySlot.get(decl.packageRef);
    if (!source) throw new Error('内容报告的声明没有对应来源。');
    const { table, value, ordinal, source: point } = decl.record;
    const at = Object.freeze({ reportId, sourceSlot: source.slot, occurrenceId: decl.occurrenceId });
    const revision = source.files.get(point.path);
    const origin: Origin = revision !== undefined
      ? { kind: 'file', path: point.path, pointer: point.documentPointer, fileToken: revision, writable: Boolean(source.writable) }
      : source.digest !== undefined ? { kind: 'compiled', ordinal, digest: source.digest }
        : { kind: 'unproven', path: point.path, pointer: point.documentPointer };
    const key = table === 'tags' && decl.key ? tagKey([decl.key], proofs.get(decl.packageRef)?.modName) : decl.key;
    const status = source.selected === false ? 'not-selected' : decl.state === 'unkeyed' ? 'unkeyed'
      : index?.link?.reason.get(decl) ?? (decl.state === 'duplicate' ? 'conflict' : 'not-linked');
    const row: ContentRow = Object.freeze({ at, table, key, ownKey: decl.key, sourceLabel: source.label,
      sourceMod: proofs.get(decl.packageRef)?.modName, source: Object.freeze(origin), name: decl.name, recordId: source.recordId, recordEpoch: source.recordEpoch, status });
    const scoped = occurrenceAddress(at);
    if (rows.has(scoped)) throw new Error('同一来源的内容位置重复。');
    rows.set(scoped, Object.freeze({ row, value: immutable(value) }));
    address.set(occurrenceKey(decl), at);
    preferred.set(decl, row);
    if (key !== undefined) {
      add(byResource, token(table, key), row);
      add(byDeclaration, JSON.stringify([source.recordId, table, key]), row);
    }
  }
  const findAt = (point: ReferencePoint | CatalogDeclaration | undefined) => point && address.get(occurrenceKey(point));
  const incoming = new Map<string, ContentReference[]>();
  const outgoing = new Map<string, ContentReference[]>();
  const mentions = new Map<string, ContentMention[]>();
  let sequence = 0;
  for (const decl of rawRows) {
    const from = findAt(decl)!;
    const relations = index!.references(decl, 'out').outgoing;
    for (const relation of relations) {
      const targets = relation.candidates.map(candidate => findAt(candidate.point)).filter((at): at is Occurrence => Boolean(at));
      const edge = immutable({ id: reportId + ':edge:' + ++sequence, source: from,
        sourcePointer: relation.source.source.documentPointer, path: relation.source.path ?? '$',
        value: relation.value, rawValue: relation.rawValue, kind: relation.relation,
        scope: relation.scope, confidence: relation.confidence, status: relation.status,
        context: findAt(relation.context), candidates: targets,
        targetLocations: relation.candidates.flatMap(candidate => {
          const at = findAt(candidate.point);
          return at ? [{ at, pointer: candidate.point.source.documentPointer, path: candidate.point.path }] : [];
        }) });
      add(outgoing, occurrenceAddress(from), edge);
      if (index?.link && edge.status === 'resolved' && targets.length === 1) add(incoming, occurrenceAddress(targets[0]), edge);
    }
  }
  for (const { entry, point, rawValue, request } of index?.mentions ?? []) {
    const mention = immutable({ source: findAt(entry)!, pointer: point.source.documentPointer, value: request.value, rawValue,
      relation: request.relation, tableHints: request.targetKinds,
      status: request.confidence === 'declared' ? 'declared' as const : 'inferred' as const });
    if (mention.source) add(mentions, request.value, mention);
  }

  const allRows = [...rows.values()].map(item => item.row);
  // Searches and live runtime lookups need not materialize author diagnostic rows.
  function describeDiagnostics(): readonly ContentDiagnostic[] {
    const inFile = new Map<string, ContentRow[]>();
    for (const row of allRows) if (row.source.kind === 'file') {
      add(inFile, token(String(row.at.sourceSlot), row.source.path), row);
    }
    const location = (point: Pick<ProjectDiagnostic, 'packageRef' | 'path' | 'documentPointer'>): DiagnosticLocation | undefined => {
      const bound = point.packageRef && bySlot.get(point.packageRef);
      if (!bound) return;
      const pointer = point.documentPointer;
      const matches = pointer === undefined ? [] : (inFile.get(token(String(bound.slot), point.path)) ?? []).filter(row => {
        const prefix = row.source.kind === 'file' && row.source.pointer;
        return prefix !== false && prefix !== undefined && (pointer === prefix || pointer.startsWith(prefix + '/'));
      }).sort((a, b) => (b.source.kind === 'file' ? b.source.pointer?.length ?? 0 : 0)
        - (a.source.kind === 'file' ? a.source.pointer?.length ?? 0 : 0));
      const unique = matches[0] && (!matches[1] || (matches[0].source.kind === 'file' && matches[1].source.kind === 'file'
        && matches[0].source.pointer !== matches[1].source.pointer));
      return { recordId: bound.recordId, sourceLabel: bound.label, recordEpoch: bound.recordEpoch,
        path: point.path, pointer, fileToken: bound.files.get(point.path), at: unique ? matches[0].at : undefined };
    };
    const issues = [...(index?.diagnostics ?? []), ...[...proofs.values()].flatMap(project => project.diagnostics)];
    const uniqueIssues = new Map(issues.map(issue => [JSON.stringify([issue.packageRef, issue.path,
      issue.documentPointer, issue.code, issue.message]), issue]));
    const projectDiagnostics = [...uniqueIssues.values()].map(issue => ({
      ...issue, location: location(issue),
      relatedLocations: issue.related?.flatMap(point => {
        const target = location({ packageRef: point.packageRef, path: point.path, documentPointer: point.documentPointer });
        return target ? [target] : [];
      }) ?? [],
    }));
    const unresolved = [...outgoing.values()].flat().flatMap(edge => {
      if (edge.status === 'resolved' || !edge.sourcePointer) return [];
      const row = rows.get(occurrenceAddress(edge.source))?.row;
      if (row?.source.kind !== 'file') return [];
      const loc: DiagnosticLocation = { recordId: row.recordId, sourceLabel: row.sourceLabel, recordEpoch: row.recordEpoch,
        path: row.source.path, pointer: edge.sourcePointer, fileToken: row.source.fileToken, at: row.at };
      return [{ path: loc.path, documentPointer: loc.pointer, code: 'reference.' + edge.status, stage:'analyze' as const,
        message: `引用 ${edge.value}：${edge.status === 'missing' ? '未找到有效定义' : edge.status === 'ambiguous' ? '有冲突候选' : '尚不能确认绑定'}`,
        location: loc, relatedLocations: edge.targetLocations.flatMap(target => {
          const candidate = rows.get(occurrenceAddress(target.at))?.row;
          if (candidate?.source.kind !== 'file') return [];
          return [{ recordId: candidate.recordId, sourceLabel: candidate.sourceLabel, recordEpoch: candidate.recordEpoch,
            path: candidate.source.path, pointer: target.pointer, fileToken: candidate.source.fileToken, at: candidate.at }];
        }), reference: edge }];
    });
    return immutable<readonly ContentDiagnostic[]>([...projectDiagnostics, ...unresolved]);
  }
  let diagnostics: readonly ContentDiagnostic[] | undefined;
  const dependencies = immutable(sources.map(source => ({ recordId: source.recordId,
    selected: source.selected !== false, fileBacked: Boolean(source.files) || source.recordEpoch !== undefined })));
  const merged = new Map([...(mergedValues ?? [])].map(([key, value]) => [key, immutable(value)]));
  const tablesOf = (table: string) => table === 'storyEntries' ? ['activeStories', 'passiveStories'] : [table];
  const group = (key: ResourceKey) => tablesOf(key.table).flatMap(table => byResource.get(token(table, key.key)) ?? []);
  const effectiveOrder = (index?.link ? [...index.link.effective] : [])
    .flatMap(decl => { const row = summary(decl); return row && row.status !== 'not-selected' ? [row] : []; });
  const relevant = (table?: string) => coverage.gaps.some(gap => !gap.table || !table || matchesDefinitionTable(table, gap.table));

  function resolve(key: ResourceKey): ContentResolution {
    const candidates = group(key).filter(row => row.status !== 'not-selected');
    const chosen = candidates.filter(row => row.status === 'effective');
    if (chosen.length > 1 || candidates.some(row => row.status === 'conflict')) return { status: 'conflict', rows: candidates };
    if (relevant(key.table)) return { status: 'unverified', provisional: chosen[0], rows: candidates };
    if (chosen.length === 1) return { status: 'one', row: chosen[0], chain: candidates };
    const contributors = candidates.filter(row => row.status === 'contributor');
    if (contributors.length) return { status: 'combined', rows: contributors, value: merged.get(token(key.table, key.key)) };
    return candidates.length ? { status: 'unverified', rows: candidates } : { status: 'missing' };
  }

  function open(scopeInput: ContentQueryScope, isCurrent: () => boolean): ContentQuery {
    if (scopeInput.reportId !== reportId) throw new Error('内容查询作用域不属于这份报告。');
    const scope = immutable(scopeInput);
    const session = crypto.randomUUID();
    let closed = false;
    const cursors = new Map<string, { readonly operation: string; readonly begin: number }>();
    const cursorIds = new Map<string, string>();
    function read<T>(value: () => T): ContentRead<T> {
      return closed || !isCurrent() ? { status: 'stale', reason: '内容报告已更换或关闭。' }
        : { status: 'ok', scope, coverage, value: freezeDocument(value()) as T };
    }
    function position<T>(point: Occurrence, value: (entry: NonNullable<ReturnType<typeof rows.get>>) => T): ContentRead<T> {
      if (point.reportId !== reportId || closed || !isCurrent()) return { status: 'stale', reason: '内容位置已过期。' };
      const entry = rows.get(occurrenceAddress(point));
      return entry ? read(() => value(entry)) : { status: 'invalid-request', reason: '此报告没有该内容位置。' };
    }
    function page<T>(operation: string, entries: readonly T[], input: QueryPageInput | undefined, exact: boolean): ContentRead<QueryPage<T>> {
      if (closed || !isCurrent()) return { status: 'stale', reason: '内容页已失效。' };
      const size = input?.limit ?? 40;
      if (!Number.isInteger(size) || size <= 0 || size > 200) return { status: 'invalid-request', reason: '每页行数必须为 1–200。' };
      let begin = 0;
      if (input?.cursor) {
        if (!input.cursor.startsWith(session + ':')) return { status: 'stale', reason: '翻页凭据来自另一份查询。' };
        const cursor = cursors.get(input.cursor);
        if (!cursor || cursor.operation !== operation) return { status: 'invalid-request', reason: '翻页凭据与当前查询条件不符。' };
        begin = cursor.begin;
      }
      const limit = begin + size;
      let next: string | undefined;
      if (limit < entries.length) {
        const key = JSON.stringify([operation, limit]);
        next = cursorIds.get(key);
        if (!next) {
          next = session + ':' + (cursors.size + 1);
          cursorIds.set(key, next);
          cursors.set(next, { operation, begin: limit });
        }
      }
      return read(() => ({ rows: entries.slice(begin, limit), count: entries.length, exact, ...(next && { next }) }));
    }
    return Object.freeze({
      scope,
      get closed() { return closed; },
      effective: (key: ResourceKey) => read(() => resolve(key)),
      declaration: (recordId: string, key: ResourceKey) => read(() => {
        const matches = tablesOf(key.table).flatMap(table => byDeclaration.get(JSON.stringify([recordId, table, key.key])) ?? []);
        const status: DeclarationResolution['status'] = matches.length > 1 ? 'ambiguous' : matches.length ? 'unique'
          : relevant(key.table) ? 'unverified' : 'missing';
        return { status, rows: matches };
      }),
      at: (occurrence: Occurrence) => position(occurrence, entry => entry),
      candidates: (key: ResourceKey, input?: QueryPageInput) => page(JSON.stringify(['candidates', key.table, key.key]), group(key), input, !relevant(key.table)),
      list: (filter: ContentListFilter, input?: QueryPageInput) => page(JSON.stringify(['list', filter.view, filter.table, filter.recordId, filter.prefix]),
        (filter.view === 'effective' ? effectiveOrder : allRows).filter(row => (!filter.table || matchesDefinitionTable(filter.table, row.table))
          && (!filter.recordId || row.recordId === filter.recordId) && (!filter.prefix || row.key?.startsWith(filter.prefix))),
        input, !relevant(filter.table)),
      outgoing: (from: Occurrence, input?: QueryPageInput): ContentRead<QueryPage<ContentReference>> => {
        const valid = position(from, row => row);
        return valid.status === 'ok' ? page(JSON.stringify(['outgoing', from.sourceSlot, from.occurrenceId]),
          outgoing.get(occurrenceAddress(from)) ?? [], input, coverage.complete) : valid;
      },
      incoming: (to: Occurrence | ResourceKey, input?: QueryPageInput): ContentRead<QueryPage<ContentReference>> => {
        const valid = 'reportId' in to ? position(to, entry => entry.row.at) : read(() => {
          const result = resolve(to);
          return result.status === 'one' ? result.row.at : undefined;
        });
        if (valid.status !== 'ok') return valid;
        const at = valid.value;
        return page(JSON.stringify(['incoming', at?.sourceSlot, at?.occurrenceId, 'table' in to ? [to.table, to.key] : null]),
          at ? incoming.get(occurrenceAddress(at)) ?? [] : [], input, coverage.complete && Boolean(at));
      },
      mentions: (key: ResourceKey, input?: QueryPageInput) => page(JSON.stringify(['mentions', key.table, key.key]),
        (mentions.get(key.key) ?? []).filter(row => !row.tableHints || row.tableHints.some(table => matchesDefinitionTable(table, key.table)
          || matchesDefinitionTable(key.table, table))), input, coverage.complete && Boolean(index?.shadowedMentionsIncluded)),
      diagnostics: (input?: QueryPageInput): ContentRead<QueryPage<ContentDiagnostic>> => {
        if (closed || !isCurrent()) return { status: 'stale', reason: '内容页已失效。' };
        return page('diagnostics', diagnostics ??= describeDiagnostics(), input, coverage.complete);
      },
      dependencies: () => read(() => dependencies),
      close() { closed = true; cursors.clear(); cursorIds.clear(); },
    });
  }

  return Object.freeze({ open });
}
