import { matchesDefinitionTable } from '../../data-services/authoring/definition-catalog';
import { collectOperationReferences } from '../../data-services/registry/runtime-content-operation-references';
import { collectDefinitionReferences } from '../../data-services/registry/runtime-content-reference-rules';
import type { ReferenceEntry } from '../../data-services/registry/runtime-content-reference-types';
import { readWorkingProject, type PackWorkingCopy } from '../../data-services/datapack/working-copy';
import { projectEntityKey } from '../../data-services/datapack/project-source';
import type { Datapack } from '../../data-services/contracts/datapack';

type EntryTable = 'activeStories' | 'passiveStories';

export async function workingEntryReferenceBlockers(copies: ReadonlyMap<string, PackWorkingCopy>, fallback: readonly Datapack[],
  id: string, table: EntryTable, change?: { table: EntryTable; activation: string }): Promise<string[]> {
  const projects = await Promise.all([...copies.values()].map(readWorkingProject));
  const unreadable = projects.flatMap(project => project.files.filter(file => file.role === 'definition' && !file.raw));
  if (unreadable.length) throw new Error(`无法核对引用，请先修正工作文件：${unreadable.map(file => file.path).join('、')}`);
  const modNames = new Set(projects.map(project => project.manifest?.modName));
  const entries: (ReferenceEntry & { source: string })[] = [];
  for (const project of projects) for (const record of project.definitions) {
    const fullId = projectEntityKey(record.value) ?? null;
    entries.push({ ref: { definitionKind: record.table, fullId }, value: record.value, source: record.source.path });
  }
  for (const pack of fallback) {
    if (modNames.has(pack.modName ?? 'base')) continue;
    for (const [definitionKind, values] of Object.entries(pack)) if (Array.isArray(values)) {
      for (const value of values) {
        const fullId = projectEntityKey(value) ?? null;
        entries.push({ ref: { definitionKind, fullId }, value, source: pack.modName ?? 'base' });
      }
    }
  }
  const blockers: string[] = [];
  for (const entry of entries) {
    for (const ref of [...collectDefinitionReferences(entry.ref, entry.value, entries), ...collectOperationReferences(entry.ref, entry.value, entries)]) {
      if (ref.value !== id || !ref.targetKinds?.some(kind => matchesDefinitionTable(kind, table))) continue;
      if (change && ref.targetKinds.some(kind => matchesDefinitionTable(kind, change.table))
        && (entry.ref.definitionKind !== 'passivePools' || change.activation === 'random')) continue;
      blockers.push(`${entry.source} · ${entry.ref.fullId ?? entry.ref.definitionKind} · ${ref.path}（${ref.relation}）`);
    }
  }
  return [...new Set(blockers)];
}
