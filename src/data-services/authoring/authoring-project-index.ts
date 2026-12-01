import { createDefinitionCatalog, type CatalogDeclaration } from './definition-catalog';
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
export function createAuthoringProjectIndex(sources: readonly AuthoringProjectSource[]) {
  const [primary, ...dependencies] = sources;
  if (!primary) return undefined;
  const byPackage = new Map(sources.map(source => [source.project.packageRef, source]));
  const catalog = createDefinitionCatalog(primary.project, dependencies.map(source => source.project));
  const referenceIndex = createReferenceIndex(catalog);
  const address = (declaration: CatalogDeclaration): AuthoringDeclaration | undefined => {
    const source = byPackage.get(declaration.packageRef);
    return source ? { recordId: source.recordId, revision: source.revision, label: source.label, declaration } : undefined;
  };
  return {
    catalog,
    coverage: catalog.coverage,
    diagnostics: referenceIndex.diagnostics,
    referenceDiagnostics: () => catalog.declarations.flatMap(declaration => {
      const outgoing = referenceIndex.relations({
        packageRef: declaration.packageRef, occurrenceId: declaration.occurrenceId,
      }, 'out').outgoing ?? [];
      return outgoing.filter(reference => reference.status !== 'resolved').flatMap(reference => {
        const source = address(declaration);
        return source ? [{ ...source, reference }] : [];
      });
    }),
    search(query: string): AuthoringDeclaration[] {
      const needle = query.trim().toLocaleLowerCase();
      return catalog.declarations.filter(item => !needle || [item.name, item.key, item.record.table,
        item.record.source.path, byPackage.get(item.packageRef)?.label].some(value => value?.toLocaleLowerCase().includes(needle)))
        .flatMap(item => { const result = address(item); return result ? [result] : []; });
    },
    candidates(table: string, id?: string): AuthoringDeclaration[] {
      const rows = id === undefined ? catalog.declarations.filter(item => item.record.table === table)
        : catalog.candidates(table, id);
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
