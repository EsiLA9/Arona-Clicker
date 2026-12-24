import { RegistryError } from './registry-error';
import type { GameplayMapDef } from '../contracts/gameplay-map';
import { isRecord } from './plain-record';

/** Validate the static topology embedded in each Gameplay B Map. */
export function validateMapTopologies(maps: readonly GameplayMapDef[] | undefined): void {
  for (const map of maps ?? []) {
    if (!Number.isSafeInteger(map.resumeVersion) || map.resumeVersion < 1) {
      throw new RegistryError(`Map "${map.id}" resumeVersion must be a positive safe integer`);
    }
    if (!Array.isArray(map.nodes) || map.nodes.length === 0) {
      throw new RegistryError(`Map "${map.id}" nodes 必须是非空数组`);
    }
    if (!Array.isArray(map.exitNodeIds) || map.exitNodeIds.length === 0) {
      throw new RegistryError(`Map "${map.id}" 至少需要一个 exitNodeId`);
    }
    if (!Array.isArray(map.edges)) {
      throw new RegistryError(`Map "${map.id}" edges 必须是数组`);
    }

    const nodeIds = new Set<string>();
    for (const node of map.nodes) {
      if (!node.id) throw new RegistryError(`Map "${map.id}" 的 Node id 不能为空`);
      if (nodeIds.has(node.id)) {
        throw new RegistryError(`Map "${map.id}" 含重复 Node id "${node.id}"`);
      }
      nodeIds.add(node.id);
    }

    if (!nodeIds.has(map.startNodeId)) {
      throw new RegistryError(`Map "${map.id}" references unknown start Node "${map.startNodeId ?? ''}"`);
    }
    const exitIds = new Set<string>();
    for (const exitNodeId of map.exitNodeIds) {
      if (!nodeIds.has(exitNodeId)) {
        throw new RegistryError(`Map "${map.id}" references unknown exit Node "${exitNodeId}"`);
      }
      if (exitIds.has(exitNodeId)) {
        throw new RegistryError(`Map "${map.id}" 含重复 exitNodeId "${exitNodeId}"`);
      }
      exitIds.add(exitNodeId);
    }

    const edges = new Set<string>();
    for (const edge of map.edges) {
      if (!nodeIds.has(edge.fromNodeId)) {
        throw new RegistryError(`Map "${map.id}" Edge references unknown source Node "${edge.fromNodeId ?? ''}"`);
      }
      if (!nodeIds.has(edge.toNodeId)) {
        throw new RegistryError(`Map "${map.id}" Edge references unknown destination Node "${edge.toNodeId ?? ''}"`);
      }
      if (edge.fromNodeId === edge.toNodeId) {
        throw new RegistryError(`Map "${map.id}" Edge cannot connect Node "${edge.fromNodeId}" to itself`);
      }
      const key = JSON.stringify([edge.fromNodeId, edge.toNodeId]);
      if (edges.has(key)) {
        throw new RegistryError(`Map "${map.id}" 含重复 Edge "${edge.fromNodeId}" → "${edge.toNodeId}"`);
      }
      edges.add(key);
    }
  }
}

/** Validate fixed MapRun party references and the explicit starting PlayerCost. */
export function validateMapRunContent(
  maps: readonly GameplayMapDef[] | undefined,
  knownCharacterIds: ReadonlySet<string>,
): void {
  const isNonEmptyString = (value: unknown): value is string =>
    typeof value === 'string' && value.trim().length > 0;
  for (const map of maps ?? []) {
    const rawMapRunFacts: unknown = map.mapRunFacts;
    if (rawMapRunFacts !== undefined) {
      const factsPath = `Map "${map.id}" mapRunFacts`;
      if (!isRecord(rawMapRunFacts)) throw new RegistryError(`${factsPath} 必须是 Counter / Flag 声明对象`);
      const extraField = Object.keys(rawMapRunFacts).find(field => !['counters', 'flags'].includes(field));
      if (extraField !== undefined) throw new RegistryError(`${factsPath} 含合同外字段 "${extraField}"`);
      const rawCounters: unknown = rawMapRunFacts.counters;
      const rawFlags: unknown = rawMapRunFacts.flags;
      if (rawCounters !== undefined && !Array.isArray(rawCounters)) {
        throw new RegistryError(`${factsPath}.counters 必须是数组`);
      }
      if (rawFlags !== undefined && !Array.isArray(rawFlags)) {
        throw new RegistryError(`${factsPath}.flags 必须是数组`);
      }
      const counters = (rawCounters ?? []) as unknown[];
      const flags = (rawFlags ?? []) as unknown[];
      if (counters.length + flags.length > 64) {
        throw new RegistryError(`${factsPath} Counter / Flag 总数不能超过 64`);
      }
      const factIds = new Set<string>();
      for (const [index, rawCounter] of counters.entries()) {
        const counterPath = `${factsPath}.counters[${index}]`;
        if (!isRecord(rawCounter)) throw new RegistryError(`${counterPath} 必须是 Counter 声明对象`);
        const counterExtra = Object.keys(rawCounter).find(field => !['id', 'initial', 'min', 'max'].includes(field));
        if (counterExtra !== undefined) throw new RegistryError(`${counterPath} 含合同外字段 "${counterExtra}"`);
        if (!isNonEmptyString(rawCounter.id)) throw new RegistryError(`${counterPath}.id 必须是非空字符串`);
        if (factIds.has(rawCounter.id)) throw new RegistryError(`${factsPath} 含重复 Counter / Flag id "${rawCounter.id}"`);
        if (!Number.isSafeInteger(rawCounter.initial)
          || !Number.isSafeInteger(rawCounter.min)
          || !Number.isSafeInteger(rawCounter.max)
          || (rawCounter.min as number) > (rawCounter.initial as number)
          || (rawCounter.initial as number) > (rawCounter.max as number)) {
          throw new RegistryError(`${counterPath} initial、min、max 必须为安全整数且 min ≤ initial ≤ max`);
        }
        factIds.add(rawCounter.id);
      }
      for (const [index, rawFlag] of flags.entries()) {
        const flagPath = `${factsPath}.flags[${index}]`;
        if (!isRecord(rawFlag)) throw new RegistryError(`${flagPath} 必须是 Flag 声明对象`);
        const flagExtra = Object.keys(rawFlag).find(field => !['id', 'initial'].includes(field));
        if (flagExtra !== undefined) throw new RegistryError(`${flagPath} 含合同外字段 "${flagExtra}"`);
        if (!isNonEmptyString(rawFlag.id)) throw new RegistryError(`${flagPath}.id 必须是非空字符串`);
        if (factIds.has(rawFlag.id)) throw new RegistryError(`${factsPath} 含重复 Counter / Flag id "${rawFlag.id}"`);
        if (typeof rawFlag.initial !== 'boolean') throw new RegistryError(`${flagPath}.initial 必须是 boolean`);
        factIds.add(rawFlag.id);
      }
    }

    const partyCharacterIds: unknown = map.partyCharacterIds;
    if (!Array.isArray(partyCharacterIds) || partyCharacterIds.length === 0) {
      throw new RegistryError(`Map "${map.id}" partyCharacterIds 必须是非空数组`);
    }

    const seenCharacterIds = new Set<string>();
    for (const [index, characterId] of partyCharacterIds.entries()) {
      if (typeof characterId !== 'string' || characterId.trim().length === 0) {
        throw new RegistryError(`Map "${map.id}" partyCharacterIds[${index}] 必须是非空 Character ID`);
      }
      if (seenCharacterIds.has(characterId)) {
        throw new RegistryError(`Map "${map.id}" partyCharacterIds 含重复 Character ID "${characterId}"`);
      }
      seenCharacterIds.add(characterId);
      if (!knownCharacterIds.has(characterId)) {
        throw new RegistryError(`Map "${map.id}" references unknown Character "${characterId}"`);
      }
    }

    if (!Number.isSafeInteger(map.initialPlayerCost) || map.initialPlayerCost < 0) {
      throw new RegistryError(`Map "${map.id}" initialPlayerCost must be a non-negative safe integer`);
    }

    const rawInitialPartyHp: unknown = map.initialPartyHp;
    if (!Array.isArray(rawInitialPartyHp)) {
      throw new RegistryError(`Map "${map.id}" initialPartyHp 必须显式配置固定队伍每名角色的 HP`);
    }
    const configuredCharacterIds = new Set<string>();
    for (const [index, rawHp] of rawInitialPartyHp.entries()) {
      const hpPath = `Map "${map.id}" initialPartyHp[${index}]`;
      if (!isRecord(rawHp)) throw new RegistryError(`${hpPath} 必须是 HP 配置对象`);
      const extraField = Object.keys(rawHp).find(field => !['characterId', 'initialHp', 'maxHp'].includes(field));
      if (extraField !== undefined) throw new RegistryError(`${hpPath} 含合同外字段 "${extraField}"`);
      if (!isNonEmptyString(rawHp.characterId)) {
        throw new RegistryError(`${hpPath}.characterId 必须是非空 Character ID`);
      }
      if (!knownCharacterIds.has(rawHp.characterId)) {
        throw new RegistryError(`${hpPath}.characterId references unknown Character "${rawHp.characterId}"`);
      }
      if (!seenCharacterIds.has(rawHp.characterId)) {
        throw new RegistryError(`${hpPath}.characterId 必须属于 Map partyCharacterIds`);
      }
      if (configuredCharacterIds.has(rawHp.characterId)) {
        throw new RegistryError(`Map "${map.id}" initialPartyHp 含重复 Character "${rawHp.characterId}"`);
      }
      if (!Number.isSafeInteger(rawHp.maxHp) || (rawHp.maxHp as number) <= 0) {
        throw new RegistryError(`${hpPath}.maxHp 必须是正安全整数`);
      }
      if (!Number.isSafeInteger(rawHp.initialHp)
        || (rawHp.initialHp as number) < 1
        || (rawHp.initialHp as number) > (rawHp.maxHp as number)) {
        throw new RegistryError(`${hpPath}.initialHp 必须在 1..maxHp 范围内`);
      }
      configuredCharacterIds.add(rawHp.characterId);
    }
    for (const characterId of seenCharacterIds) {
      if (!configuredCharacterIds.has(characterId)) {
        throw new RegistryError(`Map "${map.id}" 缺少固定队员 "${characterId}" 的 initialPartyHp 配置`);
      }
    }
  }
}
