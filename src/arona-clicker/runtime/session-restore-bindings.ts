import type { AuthoringProjectIndex } from '../../data-services/authoring/authoring-project-index';
import type { MapContentResolver } from '../contracts/map/map-content-resolver';
import type { OperationContentResolver } from '../contracts/operation/operation-content-resolver';
import type { SessionBinding, SessionDomain } from '../contracts/runtime/save-checkpoint';

const bindingTables = ['maps', 'operationEvents', 'operationLocations', 'operationActions',
  'studentOperationProfiles', 'operationStrategyProfiles', 'operationCardPools'] as const;
type BindingTable = (typeof bindingTables)[number];
const isBindingTable = (value: string): value is BindingTable => (bindingTables as readonly string[]).includes(value);
export type ReadBindingOrigin = (table: BindingTable, key: string) => string | null;
type Digest = (value: unknown) => Promise<string>;
const address = (table: BindingTable, key: string) => JSON.stringify([table, key]);

/**
 * Projection of the existing selected declarations, not another winner policy.
 * A moved source has the same logical owner; a recreated author record does not.
 */
export function readSelectedOrigins(
  index: AuthoringProjectIndex,
  recordEpochs: ReadonlyMap<string, string> = new Map(),
): ReadBindingOrigin {
  const selected = index.link;
  if (!selected || selected.problems.length > 0) throw new Error('Session bindings need one successful content selection.');
  const origins = new Map<string, string>();
  for (const row of selected.effective) {
    if (!row.key || !isBindingTable(row.record.table)) continue;
    const at = index.address(row);
    if (!at) throw new Error('Effective declaration lacks a stable content source.');
    const owner = JSON.stringify([at.recordId, recordEpochs.get(at.recordId) ?? null]);
    const key = address(row.record.table, row.key);
    origins.set(key, owner);
  }
  return (table, key) => origins.get(address(table, key)) ?? null;
}

type Reference = Readonly<{ table: BindingTable; key: string; value: unknown }>;

interface BindingInput {
  readonly ruleVersion: string;
  readonly originOf: ReadBindingOrigin;
  readonly digest: Digest;
}

async function bind(
  input: BindingInput, root: Reference, version: number, effective: unknown, dependencies: readonly Reference[],
): Promise<SessionBinding> {
  if (!Number.isSafeInteger(version) || version < 1) throw new Error('Session resume version is invalid: ' + root.key);
  const logicalOrigin = input.originOf(root.table, root.key);
  if (logicalOrigin === null) throw new Error('Session root lacks a selected source: ' + root.key);
  const seen = new Set<string>();
  const dependencyEntries = await Promise.all(dependencies.map(async dependency => {
    const name = address(dependency.table, dependency.key);
    if (seen.has(name)) throw new Error('Session dependency repeated: ' + name);
    seen.add(name);
    const origin = input.originOf(dependency.table, dependency.key);
    if (origin === null) throw new Error('Session dependency lacks a selected source: ' + name);
    return [name, await input.digest([input.ruleVersion, name, origin, dependency.value])] as const;
  }));
  return Object.freeze({
    key: root.key, logicalOrigin, declaredVersion: version,
    rulesDigest: await input.digest([input.ruleVersion, root.table, effective]),
    dependencies: Object.freeze(Object.fromEntries(dependencyEntries)),
  });
}

export async function buildMapRestoreBinding(
  id: string, map: MapContentResolver, input: BindingInput,
): Promise<SessionBinding | null> {
  const found = map.resolveFieldTrip?.(id)??map.resolve(id);
  if (!found) return null;
  if (found.id !== id) throw new Error('Map resolver substituted: ' + id);
  // A Map declaration is a closed snapshot of its authored nodes, ordering,
  // effect programs and local decks. The owner still validates live Item/party IDs.
  return bind(input, { table: 'maps', key: id, value: found }, found.resumeVersion, found, []);
}

export async function buildOperationRestoreBinding(
  id: string, operations: OperationContentResolver, input: BindingInput,
): Promise<SessionBinding | null> {
  const found = operations.resolve(id);
  if (!found) return null;
  if (found.eventDefinition.id !== id) throw new Error('Operation resolver substituted: ' + id);
  const dependencies: Reference[] = [];
  const append = <T extends { id: string }>(table: BindingTable, rows: readonly T[]) => {
    for (const value of rows) dependencies.push({ table, key: value.id, value });
  };
  append('operationLocations', found.eventDefinition.locations);
  append('operationActions', found.actionDefinitions);
  append('studentOperationProfiles', found.studentProfiles);
  append('operationStrategyProfiles', found.operationStrategyProfiles ?? []);
  append('operationCardPools', found.operationCardPools ?? []);
  // Preserve resolver ordering as well as individual dependency origins. The
  // same set of actions arranged differently is not the same turn decision.
  return bind(input, { table: 'operationEvents', key: id, value: found.eventDefinition },
    found.eventDefinition.resumeVersion ?? 0, found, dependencies);
}

/** Digest material once, before the host's write barrier. Reads afterward are synchronous. */
export async function buildSessionRestoreBindings(options: BindingInput & {
  readonly map: MapContentResolver;
  readonly mapIds: Iterable<string>;
  readonly operation: OperationContentResolver;
  readonly operationIds: Iterable<string>;
}): Promise<(domain: SessionDomain, key: string) => SessionBinding | null> {
  const [maps, operations] = await Promise.all([
    Promise.all([...new Set(options.mapIds)].map(async key =>
      [key, await buildMapRestoreBinding(key, options.map, options)] as const)),
    Promise.all([...new Set(options.operationIds)].map(async key =>
      [key, await buildOperationRestoreBinding(key, options.operation, options)] as const)),
  ]);
  const values = { map: new Map(maps), operation: new Map(operations) };
  return (domain, key) => values[domain].get(key) ?? null;
}
