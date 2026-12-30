import { orderProjects, selectDefinitions } from './content-link';
import { createDefinitionCatalog, type DeclarationIdentity, type CatalogDeclaration } from './definition-catalog';
import { createReferenceIndex, type AuthorReference, type ReferenceDirection } from './reference-index';
import { contentIdForDeclaration, isContentType, type ContentId } from './content-id';

import type { AuthoringProjectSource } from './authoring-project-source';
export type { AuthoringProjectSource } from './authoring-project-source';

export interface AuthoringDeclaration {
  readonly recordId: string;
  readonly revision: number;
  readonly label: string;
  readonly declaration: CatalogDeclaration;
  readonly contentId?: ContentId;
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
  const modOf = ({ project }: AuthoringProjectSource) => project.manifest?.modName
    ?? (project.status === 'complete' ? project.datapack.modName : undefined);
  const owners = new Map(sources.map(source => [source.recordId, source]));
  const byMod = new Map<string, AuthoringProjectSource[]>();
  for (const source of sources) {
    const mod = modOf(source);
    if (!mod) continue;
    const variants = byMod.get(mod);
    if (variants) variants.push(source);
    else byMod.set(mod, [source]);
  }
  const sourcesForMod = (mod: string, preferred?: string): readonly AuthoringProjectSource[] => {
    const preferredSource = preferred === undefined ? undefined : owners.get(preferred);
    if (preferredSource && modOf(preferredSource) === mod) return [preferredSource];
    const variants = byMod.get(mod) ?? [];
    const active = options.selectedIds && variants.filter(item => options.selectedIds!.has(item.recordId));
    return active?.length ? active : variants;
  };
  const catalog = createDefinitionCatalog(primary.project, dependencies.map(source => source.project));
  const link = selection && selectDefinitions(catalog, selection.problems,
    options.selectedIds && new Set(selection.ordered.map(source => source.project.packageRef)));
  // Lookup-only consumers (including Story calls) need not scan every declaration's references.
  let referenceIndex:ReturnType<typeof createReferenceIndex>|undefined;
  const references=()=>referenceIndex??=createReferenceIndex(catalog,link?.effective,options.includeShadowedMentions);
  const address = (declaration: CatalogDeclaration): AuthoringDeclaration | undefined => {
    const source = byPackage.get(declaration.packageRef);
    return source ? { recordId: source.recordId, revision: source.revision, label: source.label, declaration,
      contentId: contentIdForDeclaration(modOf(source), declaration.record) } : undefined;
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
        const outgoing = references().relations(source.declaration, 'out').outgoing ?? [];
        return outgoing.filter(reference => reference.status !== 'resolved').map(reference => ({ source, reference }));
      }));
    }
    return missing.get(recordId)!;
  }
  function resolveRows(rows: AuthoringDeclaration[]) {
    if (!rows.length) return { kind: 'missing' as const };
    if (rows.length > 1) return { kind: 'ambiguous' as const, rows };
    return { kind: 'unique' as const, row: rows[0] };
  }
  function rowsAt(records: readonly AuthoringProjectSource[], table: string, key: string) {
    const selectedRecords = new Set(records.map(source => source.recordId));
    return catalog.candidates(table, key).flatMap(item => {
      const row = address(item);
      return row && selectedRecords.has(row.recordId) ? [row] : [];
    });
  }
  return {
    catalog, link,
    forRecord({ recordId, table, key }: DeclarationIdentity): ContentId | undefined {
      const source = owners.get(recordId);
      const mod = source && modOf(source);
      return mod && isContentType(table) ? { mod, type: table, id: key } : undefined;
    },
    resolve({ recordId, table, key }: DeclarationIdentity) {
      const owner = owners.get(recordId);
      return resolveRows(owner ? rowsAt([owner], table, key) : []);
    },
    resolveContent(id: ContentId, options: { readonly ownerRecordId?: string } = {}) {
      const scope = sourcesForMod(id.mod, options.ownerRecordId);
      const rows = rowsAt(scope, id.type, id.id);
      // A logical address describes a declaration, not which imported version to edit.
      if (scope.length > 1 && rows.length) return { kind: 'ambiguous' as const, rows,
        owners: scope.map(source => source.recordId) };
      return resolveRows(rows);
    },
    resolveReference(ownerRecordId: string, tables: readonly string[], key: string, explicitMod?: string) {
      const owner = owners.get(ownerRecordId);
      if (!owner || !key) return resolveRows([]);
      const read = (scope: readonly AuthoringProjectSource[]) => resolveRows(
        [...new Set(tables.flatMap(table => table === 'storyEntries' ? ['activeStories', 'passiveStories'] : [table]))]
          .flatMap(table => rowsAt(scope, table, key)));
      if (explicitMod !== undefined) {
        const scope = sourcesForMod(explicitMod, ownerRecordId);
        const result = read(scope);
        return scope.length > 1 && result.kind === 'unique' ? { kind: 'ambiguous' as const, rows: [result.row] } : result;
      }
      const local = read([owner]);
      if (local.kind !== 'missing') return local;
      const reached = new Set<AuthoringProjectSource>([owner]);
      const visit = (mod: string) => {
        for (const dependency of sourcesForMod(mod, ownerRecordId)) {
          if (reached.has(dependency)) continue;
          reached.add(dependency);
          for (const required of dependency.project.manifest?.dependencies ?? []) visit(required);
        }
      };
      for (const dependency of owner.project.manifest?.dependencies ?? []) visit(dependency);
      visit('base');
      reached.delete(owner);
      return read([...reached]);
    },
    coverage: catalog.coverage,
    coversSource(recordId:string,revision:number,project?:AuthoringProjectSource['project']) {
      const source=owners.get(recordId);
      return !!source&&source.revision===revision&&(!project||source.project===project);
    },
    get diagnostics(){return references().diagnostics;},
    get mentions(){return references().mentions;},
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
      const relations = references().relations(ref, direction);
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
