import { declarationKey } from '../datapack/declarations';
import { projectRecord } from '../datapack/project-value';
import { type DefinitionRecord, type ProjectRead } from '../datapack/project-contract';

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

export interface DeclarationIdentity {
  readonly recordId: string;
  readonly table: string;
  readonly key: string;
}

export function declarationAddress(recordId: string, table: string, key: string): string {
  return JSON.stringify([recordId, table, key]);
}

export function sameResource(a: DeclarationIdentity, b: DeclarationIdentity): boolean {
  return a.table === b.table && a.key === b.key;
}

export function sameDeclaration(a: DeclarationIdentity, b: DeclarationIdentity): boolean {
  return a.recordId === b.recordId && sameResource(a, b);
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
  const projects = [project, ...dependencies];
  if (new Set(projects.map(input => input.packageRef)).size !== projects.length) throw new Error('内容报告来源身份重复。');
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
      if (byOccurrence.has(entry.occurrenceId)) throw new Error(`内容出现位置重复：${input.packageRef} / ${entry.occurrenceId}`);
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
    if (group.length < 2) continue;
    const seen = new Map<string, IndexedDeclaration>();
    for (const entry of group) {
      const prior = seen.get(entry.packageRef);
      if (prior) prior.state = entry.state = 'duplicate';
      else seen.set(entry.packageRef, entry);
    }
  }
  const modNameOf = (input: ProjectRead) => input.manifest?.modName
    ?? (input.status === 'complete' ? input.datapack.modName : undefined);
  const provided = new Set(projects.map(modNameOf));
  const coverage = {
    projects: projects.map(input => ({
      packageRef: input.packageRef, modName: modNameOf(input), formatVersion: input.manifest?.formatVersion,
      status: input.status, diagnostics: input.diagnostics,
    })),
    missingDependencies: [...new Set(projects.flatMap(input => input.manifest?.dependencies ?? []))]
      .filter(name => !provided.has(name)),
    unindexedTables: ['tags', 'extras'].filter(table => projects.some(input =>
      input.manifest?.formatVersion !== 2 && input.files.some(file => file.raw && Object.prototype.hasOwnProperty.call(file.raw, table)))),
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

export function definitionKey(record: DefinitionRecord): string | undefined {
  return record.key ?? (record.table === 'tags' ? undefined : declarationKey(record.table, record.value));
}

function definitionName(value: unknown): string | undefined {
  const data = projectRecord(value);
  for (const field of ['displayName', 'name', 'title', 'openingTitle', 'label']) {
    const name = data?.[field];
    if (typeof name === 'string' && name.trim()) return name;
  }
  return undefined;
}
