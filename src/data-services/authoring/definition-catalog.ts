import { DATAPACK_SINGLETON_FIELDS, isListField } from '../datapack/fragment-parser';
import { projectRecord, type DefinitionRecord, type ProjectRead } from '../datapack/project-source';

export interface DeclarationRef {
  readonly packageRef: string;
  readonly occurrenceId: string;
}

export interface CatalogDeclaration extends DeclarationRef {
  readonly record: DefinitionRecord;
  readonly key?: string;
  readonly name: string;
  readonly state: 'unique' | 'duplicate' | 'unkeyed';
}

export interface DefinitionFilter {
  table?: string;
  id?: string;
  query?: string;
  file?: string;
}

type IndexedDeclaration = Omit<CatalogDeclaration, 'state'> & { state: CatalogDeclaration['state'] };
const storyEntryTables: readonly string[] = ['activeStories', 'passiveStories'];

export function createDefinitionCatalog(project: ProjectRead, dependencies: readonly ProjectRead[] = []) {
  const projects = [...new Map([project, ...dependencies].map(input => [input.packageRef, input])).values()];
  const definitionKeys = new Map<string, IndexedDeclaration[]>();
  const occurrences = new Map<string, Map<string, CatalogDeclaration>>();
  const declarations: IndexedDeclaration[] = [];
  for (const input of projects) {
    const byOccurrence = new Map<string, CatalogDeclaration>();
    occurrences.set(input.packageRef, byOccurrence);
    for (const record of input.definitions) {
      const key = definitionKey(record);
      const name = definitionName(record.value) ?? key ?? record.table;
      const entry: IndexedDeclaration = { packageRef: input.packageRef, occurrenceId: record.occurrenceId,
        record, key, name, state: key === undefined ? 'unkeyed' : 'unique' };
      byOccurrence.set(entry.occurrenceId, entry);
      declarations.push(entry);
      if (key === undefined) continue;
      const groupKey = JSON.stringify([record.table, key]);
      const group = definitionKeys.get(groupKey);
      if (group) group.push(entry);
      else definitionKeys.set(groupKey, [entry]);
    }
  }
  for (const group of definitionKeys.values()) {
    if (group.length > 1) for (const entry of group) entry.state = 'duplicate';
  }
  const modNameOf = (input: ProjectRead) => input.manifest?.modName
    ?? (input.status === 'complete' ? input.datapack.modName : undefined);
  const provided = new Set(projects.map(modNameOf));
  const coverage = {
    projects: projects.map(input => ({
      packageRef: input.packageRef, modName: modNameOf(input),
      status: input.status, diagnostics: input.diagnostics,
    })),
    missingDependencies: [...new Set(projects.flatMap(input => input.manifest?.dependencies ?? []))]
      .filter(name => !provided.has(name)),
    unindexedTables: ['tags', 'extras'].filter(table => projects.some(input =>
      input.files.some(file => file.raw && Object.prototype.hasOwnProperty.call(file.raw, table)))),
  };
  return {
    declarations: declarations as readonly CatalogDeclaration[],
    coverage,
    get: ({ packageRef, occurrenceId }: DeclarationRef) => occurrences.get(packageRef)?.get(occurrenceId),
    candidates(table: string, key: string): readonly CatalogDeclaration[] {
      const tables = table === 'storyEntries' ? storyEntryTables : [table];
      return tables.flatMap(table => definitionKeys.get(JSON.stringify([table, key])) ?? []);
    },
    find(filter: DefinitionFilter = {}): readonly CatalogDeclaration[] {
      const query = filter.query?.trim().toLowerCase();
      return declarations.filter(({ record, key, name }) =>
        (filter.table === undefined || matchesDefinitionTable(filter.table, record.table))
        && (filter.id === undefined || key === filter.id)
        && (filter.file === undefined || record.source.path === filter.file)
        && (!query || name.toLowerCase().includes(query) || key?.toLowerCase().includes(query)));
    },
  };
}

export type DefinitionCatalog = ReturnType<typeof createDefinitionCatalog>;

export function matchesDefinitionTable(kind: string, table: string): boolean {
  return kind === table || (kind === 'storyEntries' && storyEntryTables.includes(table));
}

function definitionKey({ table, value }: DefinitionRecord): string | undefined {
  if ((DATAPACK_SINGLETON_FIELDS as readonly string[]).includes(table)) return table;
  if (!isListField(table) || table === 'tags') return undefined;
  const key = projectRecord(value)?.[table === 'resourceDisplays' ? 'resourceId' : 'id'];
  return typeof key === 'string' && key.trim() ? key : undefined;
}

function definitionName(value: unknown): string | undefined {
  const data = projectRecord(value);
  for (const field of ['displayName', 'name', 'title', 'openingTitle', 'label']) {
    const name = data?.[field];
    if (typeof name === 'string' && name.trim()) return name;
  }
  return undefined;
}
