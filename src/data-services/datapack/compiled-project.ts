import type { StoredPack } from './pack-record';
import type { DefinitionRecord, ProjectRead } from './project-contract';
import { declarationKey, pointerToken } from './declarations';
import { DATAPACK_LIST_FIELDS, DATAPACK_SINGLETON_FIELDS } from './fragment-parser';

/** A compiled bundle already owns values, not source documents. Do not invent physical paths. */
export function compiledProject(record: StoredPack): ProjectRead {
  const { id, datapack, manifest } = record;
  const packageRef = 'compiled:' + id;
  const definitions: DefinitionRecord[] = [];
  function add(table: string, value: unknown, ordinal: number, pointer: string, key = declarationKey(table, value)) {
    definitions.push({ table, value, ordinal, key, occurrenceId: pointer,
      source: { packageRef, path: '<' + id + '>', documentPointer: pointer } });
  }
  for (const table of DATAPACK_LIST_FIELDS) {
    datapack[table]?.forEach((row, i) => add(table, row, i, '/' + table + '/' + i));
  }
  for (const table of DATAPACK_SINGLETON_FIELDS) {
    if (datapack[table] !== undefined) add(table, datapack[table], 0, '/' + table);
  }
  Object.entries(datapack.extras ?? {}).forEach(([key, value], i) => add('extras', value, i, '/extras/' + pointerToken(key), key));
  return { project: packageRef, packageRef, definitions, manifest, datapack, status: 'complete', files: [], diagnostics: [] };
}
