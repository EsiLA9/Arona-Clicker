import { tagKey } from '../../engine/core/tag';
import { dependencyOrder } from '../datapack/dependency-order';
import { isSingletonField } from '../datapack/fragment-parser';
import type { AuthoringProjectSource } from './authoring-project-source';
import type { CatalogDeclaration, DefinitionCatalog } from './definition-catalog';

export interface LinkIssue {
  code: string;
  message: string;
  rows?: readonly CatalogDeclaration[];
}

export function orderProjects(sources: readonly AuthoringProjectSource[]) {
  const { ordered, issues } = dependencyOrder(sources, s => s.project.manifest ?? {
    modName: s.recordId, name: s.label, version: '', dependencies: [],
  });
  const problems: LinkIssue[] = [...issues];
  for (const source of sources) {
    if (!source.project.manifest || source.project.status !== 'complete') {
      problems.push({ code: 'input.incomplete', message: source.label + ' 的声明不完整。' });
    }
  }
  return { ordered, problems };
}

const address = (table: string, key: string) => JSON.stringify([table, key]);

/** Keep the source catalog intact. Only selected declarations participate in binding. */
export function selectDefinitions(catalog: DefinitionCatalog, problems: LinkIssue[], selectedRefs?: ReadonlySet<string>) {
  const mods = new Map(catalog.coverage.projects.map(p => [p.packageRef, p.modName]));
  const groups = new Map<string, CatalogDeclaration[]>();
  const effective = new Set<CatalogDeclaration>();
  const reason = new Map<CatalogDeclaration, 'effective' | 'contributor' | 'overridden' | 'conflict'>();
  for (const row of catalog.declarations) {
    if (selectedRefs && !selectedRefs.has(row.packageRef)) continue;
    const table = row.record.table;
    if (row.key === undefined) {
      // Unindexed legacy values still go through Registry domain validation.
      effective.add(row);
      continue;
    }
    const key = table === 'tags' ? tagKey([row.key], mods.get(row.packageRef)) : row.key;
    const id = address(table, key);
    const chain = groups.get(id);
    if (chain) chain.push(row);
    else groups.set(id, [row]);
  }
  for (const rows of groups.values()) {
    const last = rows[rows.length - 1];
    const table = last.record.table;
    const conflict = rows.some(row => row.state === 'duplicate') || table === 'tags' && rows.length > 1;
    if (conflict) {
      problems.push({ code: 'declaration.conflict', message: table + ' 重复声明：' + last.key, rows });
      for (const row of rows) reason.set(row, 'conflict');
      continue;
    }
    // Config fields and extra leaves merge in Registry. Do not discard earlier contributions.
    const merge = isSingletonField(table) || table === 'extras';
    for (const row of rows) {
      if (merge || row === last) effective.add(row);
      reason.set(row, merge ? 'contributor' : row === last ? 'effective' : 'overridden');
    }
  }
  return {
    problems, effective, reason,
    chain: (table: string, key: string): readonly CatalogDeclaration[] => groups.get(address(table, key)) ?? [],
  };
}
