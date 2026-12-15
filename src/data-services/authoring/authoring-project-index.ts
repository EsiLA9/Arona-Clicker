import { orderProjects, selectDefinitions } from './content-link';
import { createDefinitionCatalog, type DeclarationIdentity, type CatalogDeclaration } from './definition-catalog';
import { createReferenceIndex, type AuthorReference, type ReferenceDirection } from './reference-index';
import type { ProjectRead } from '../datapack/project-source';

export interface AuthoringProjectSource {
  readonly recordId: string;
  readonly revision: number;
  readonly label: string;
  readonly project: ProjectRead;
}

export interface AuthoringDeclaration {
  readonly recordId: string;
  readonly revision: number;
  readonly label: string;
  readonly declaration: CatalogDeclaration;
}

/** Shared read-only search and reference view over the exact working revisions supplied by the editor. */
export function createAuthoringProjectIndex(sources: readonly AuthoringProjectSource[], mode: 'search' | 'link' = 'search',
  options: { readonly includeShadowedMentions?: boolean; readonly selectedIds?: ReadonlySet<string> } = {}) {
  if (new Set(sources.map(source => source.project.packageRef)).size !== sources.length
    || new Set(sources.map(source => source.recordId)).size !== sources.length) {
    throw new Error('同一份内容报告不能重复使用来源身份。');
  }
  const chosen = options.selectedIds ? sources.filter(source => options.selectedIds!.has(source.recordId)) : sources;
  const excluded = options.selectedIds ? sources.filter(source => !options.selectedIds!.has(source.recordId)) : [];
  const selection = mode === 'link' ? orderProjects(chosen) : undefined;
  const [primary, ...dependencies] = selection ? [...selection.ordered, ...excluded] : sources;
  if (!primary) return undefined;
  const byPackage = new Map(sources.map(source => [source.project.packageRef, source]));
  const catalog = createDefinitionCatalog(primary.project, dependencies.map(source => source.project));
  const link = selection && selectDefinitions(catalog, selection.problems,
    options.selectedIds && new Set(selection.ordered.map(source => source.project.packageRef)));
  const referenceIndex = createReferenceIndex(catalog, link?.effective, options.includeShadowedMentions);
  const address = (declaration: CatalogDeclaration): AuthoringDeclaration | undefined => {
    const source = byPackage.get(declaration.packageRef);
    return source ? { recordId: source.recordId, revision: source.revision, label: source.label, declaration } : undefined;
  };
  const byTable = new Map<string, AuthoringDeclaration[]>();
  const byRecord = new Map<string, AuthoringDeclaration[]>();
  const searchable = catalog.declarations.flatMap(declaration => {
    const row = address(declaration);
    if (!row) return [];
    const table = declaration.record.table;
    const aliases = table === 'activeStories' || table === 'passiveStories' ? [table, 'storyEntries'] : [table];
    for (const name of aliases) {
      if (!byTable.has(name)) byTable.set(name, []);
      byTable.get(name)!.push(row);
    }
    if (!byRecord.has(row.recordId)) byRecord.set(row.recordId, []);
    byRecord.get(row.recordId)!.push(row);
    return [{ row, keys: [declaration.name, declaration.key, table, declaration.record.source.path, row.label]
      .flatMap(key => key ? [key.toLocaleLowerCase()] : []) }];
  });
  const missing = new Map<string, { source: AuthoringDeclaration; reference: AuthorReference }[]>();
  function referenceDiagnostics(recordId: string) {
    if (!missing.has(recordId)) {
      missing.set(recordId, (byRecord.get(recordId) ?? []).flatMap(source => {
        const outgoing = referenceIndex.relations(source.declaration, 'out').outgoing ?? [];
        return outgoing.filter(reference => reference.status !== 'resolved').map(reference => ({ source, reference }));
      }));
    }
    return missing.get(recordId)!;
  }
  return {
    catalog, link,
    resolve({ recordId, table, key }: DeclarationIdentity) {
      const rows = catalog.candidates(table, key).flatMap(item => {
        const row = address(item);
        return row?.recordId === recordId ? [row] : [];
      });
      if (!rows.length) return { kind: 'missing' as const };
      if (rows.length > 1) return { kind: 'ambiguous' as const, rows };
      return { kind: 'unique' as const, row: rows[0] };
    },
    coverage: catalog.coverage,
    diagnostics: referenceIndex.diagnostics,
    mentions: referenceIndex.mentions,
    shadowedMentionsIncluded: !link || Boolean(options.includeShadowedMentions),
    referenceDiagnostics: (recordId?: string) => (recordId === undefined ? [...byRecord.keys()] : [recordId])
      .flatMap(id => referenceDiagnostics(id).map(({ source, reference }) => ({ ...source, reference }))),
    declarationsForRecord: (recordId: string): readonly AuthoringDeclaration[] => byRecord.get(recordId) ?? [],
    search(query: string): AuthoringDeclaration[] {
      const needle = query.trim().toLocaleLowerCase();
      return searchable.filter(item => !needle || item.keys.some(key => key.includes(needle))).map(item => item.row);
    },
    candidates(table: string, id?: string): AuthoringDeclaration[] {
      if (id === undefined) return [...(byTable.get(table) ?? [])];
      const rows = catalog.candidates(table, id);
      return rows.flatMap(item => { const result = address(item); return result ? [result] : []; });
    },
    references(ref: { packageRef: string; occurrenceId: string }, direction: ReferenceDirection = 'both') {
      const relations = referenceIndex.relations(ref, direction);
      const describe = (relation: AuthorReference) => ({ ...relation,
        sourceDeclaration: catalog.get(relation.source),
        contextDeclaration: relation.context && catalog.get(relation.context),
        candidates: relation.candidates.map(candidate => ({ point: candidate, declaration: catalog.get(candidate) })) });
      return {
        incoming: (relations.incoming ?? []).map(describe),
        outgoing: (relations.outgoing ?? []).map(describe),
      };
    },
    address,
  };
}

export type AuthoringProjectIndex = NonNullable<ReturnType<typeof createAuthoringProjectIndex>>;
