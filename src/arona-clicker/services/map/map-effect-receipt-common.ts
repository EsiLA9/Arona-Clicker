import { type MapEncounterStatusInstance, type MapEffectProgramSourceIdentity } from "../../contracts/map/map-effects";
import { type GameplayMapDef, type GameplayEncounterDef, type GameplayMapActionDef } from "../../../data-services/contracts/gameplay-map";
import { mapCardActorKey } from "./map-card-effects";
import { type TagRef } from "../../../engine/core/tag";
import { type NormalizedGameplayMapEffectInstruction, type NormalizedGameplayMapEffectCondition, normalizeMapActionEffects } from "../../../data-services/normalization/gameplay-map-effect-program";

export type Row = Record<string, any>;

export type CurrentEncounter = {
  readonly nodeId: string;
  readonly activityId?: string;
  readonly round: number;
  readonly locals?: unknown;
  readonly statuses?: readonly MapEncounterStatusInstance[];
  readonly partyHp?: readonly { readonly characterId: string; readonly currentHp: number }[];
  readonly enemies?: readonly { readonly enemyId: string; readonly currentHp: number }[];
};

export interface MapEffectReceiptBalances {
  readonly partyActor?: readonly { readonly characterId: string; readonly resourceId: string; readonly value: number }[];
  readonly partyTeam?: readonly { readonly resourceId: string; readonly value: number }[];
  readonly enemyActor?: readonly { readonly enemyId: string; readonly resourceId: string; readonly value: number }[];
  readonly enemyTeam?: readonly { readonly resourceId: string; readonly value: number }[];
}

export interface MapEffectReceiptContext {
  /** Trusted parent Run identity supplied by the caller/checkpoint. */
  readonly runId: string;
  readonly map: GameplayMapDef;
  readonly encounter: GameplayEncounterDef;
  readonly currentEncounter?: CurrentEncounter | null;
  /** Trusted balances from the still-active checkpoint; used only for end-state comparison. */
  readonly currentBalances?: MapEffectReceiptBalances | null;
}

export interface MapEffectReceiptValidation {
  readonly ok: boolean;
  readonly errors: readonly string[];
}

export const record = (value: unknown): value is Row => typeof value === 'object' && value !== null && !Array.isArray(value);

export const safeInt = (value: unknown): value is number => Number.isSafeInteger(value);

export const id = (value: unknown): value is string => typeof value === 'string' && value.length > 0;

export function comparable(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(comparable);
  if (record(value)) return Object.fromEntries(Object.keys(value).sort().map(key => [key, comparable(value[key])]));
  return value;
}

export const same = (left: unknown, right: unknown) => {
  try { return JSON.stringify(comparable(left)) === JSON.stringify(comparable(right)); }
  catch { return false; }
};

export const exact = (value: Row, keys: readonly string[]) => Object.keys(value).every(key => keys.includes(key))
  && keys.every(key => Object.prototype.hasOwnProperty.call(value, key));

export const knownFields = (value: Row, required: readonly string[], optional: readonly string[] = []) =>
  required.every(key => Object.prototype.hasOwnProperty.call(value, key))
  && Object.keys(value).every(key => required.includes(key) || optional.includes(key));

export const identityKey = (identity: Row): string => `${identity.kind}:${identity.id}`;

export const sourceKeyFor = (source: MapEffectProgramSourceIdentity): string => source.kind === 'partyCharacter' || source.kind === 'enemy'
  ? mapCardActorKey(source.kind, source.id)
  : source.kind === 'ability' ? JSON.stringify(['ability', source.actionId])
    : JSON.stringify(['item', source.itemId, source.actionId]);

export type PreparedTagCountLookup = (side: 'party', tag: TagRef) => number;

export function validIdentity(value: unknown): value is Row {
  if (!record(value)) return false;
  if (value.kind === 'partyCharacter' || value.kind === 'enemy') return exact(value, ['kind', 'id']) && id(value.id);
  if (value.kind === 'team') return exact(value, ['kind', 'side']) && (value.side === 'party' || value.side === 'enemy');
  return value.kind === 'encounterLocal' && exact(value, ['kind']);
}

export type SourceInfo = { source: MapEffectProgramSourceIdentity; action: GameplayMapActionDef; target: Row | null; targetCard: Row | null; settlement: Row; skipped: boolean };

export type Rule = { op: string; path: string; instruction?: NormalizedGameplayMapEffectInstruction; prepareAmount?: number; condition?: NormalizedGameplayMapEffectCondition };

export function normalizeProgramAction(action: GameplayMapActionDef) {
  if (!action.effectProgram) return null;
  return normalizeMapActionEffects({
    id: action.id,
    name: action.name,
    ...(action.description === undefined ? {} : { description: action.description }),
    eligibleCharacterIds: action.eligibleCharacterIds,
    target: action.target,
    ...(action.tendencyRole === undefined ? {} : { tendencyRole: action.tendencyRole }),
    ...(action.costs === undefined ? {} : { costs: action.costs }),
    effectProgram: action.effectProgram,
  });
}

export function rulesFor(action: GameplayMapActionDef): Map<string, Rule> {
  const normalized = normalizeProgramAction(action);
  if (!normalized) return new Map();
  const result = new Map<string, Rule>();
  for (const prepare of normalized.prepare) {
    result.set(prepare.originPath, { op: 'discountSCost', path: prepare.originPath, prepareAmount: prepare.amount });
  }
  const visit = (instructions: readonly NormalizedGameplayMapEffectInstruction[]) => {
    for (const instruction of instructions) {
      result.set(instruction.originPath, {
        op: instruction.op, path: instruction.originPath, instruction,
        ...(instruction.op === 'when' ? { condition: instruction.condition } : {}),
      });
      if (instruction.op === 'when') {
        const condition = (value: NormalizedGameplayMapEffectCondition) => {
          result.set(value.originPath, { op: value.kind, path: value.originPath, condition: value });
          if (value.kind === 'not') condition(value.condition);
          else if (value.kind === 'all' || value.kind === 'any') value.conditions.forEach(condition);
        };
        condition(instruction.condition);
        visit(instruction.then); visit(instruction.else ?? []);
      }
    }
  };
  visit(normalized.resolve);
  return result;
}

export function isE2Instruction(instruction: NormalizedGameplayMapEffectInstruction | undefined): boolean {
  if (!instruction || (instruction.op !== 'damage' && instruction.op !== 'heal')) return false;
  return typeof instruction.target === 'object' || typeof instruction.amount !== 'number' || instruction.repeat !== undefined;
}

export function e2InstructionRefs(infos: Map<string, SourceInfo>): Set<string> {
  const refs = new Set<string>();
  for (const [sourceKey, info] of infos) for (const [path, rule] of rulesFor(info.action)) {
    if (isE2Instruction(rule.instruction)) refs.add(`${sourceKey}|${info.action.id}|${path}`);
  }
  return refs;
}

export function initialLocals(encounter: GameplayEncounterDef, round: number): { counters: Map<string, { value?: number; min: number; max: number }>; flags: Map<string, boolean | undefined> } {
  return {
    counters: new Map((encounter.locals?.counters ?? []).map(counter => [counter.id, {
      ...(round === 1 ? { value: counter.initial } : {}), min: counter.min, max: counter.max,
    }])),
    flags: new Map((encounter.locals?.flags ?? []).map(flag => [flag.id, round === 1 ? flag.initial : undefined])),
  };
}

export function settlementRows(receipt: Row): Row[] {
  const result: Row[] = [];
  if (Array.isArray(receipt.settlements)) for (const row of receipt.settlements) if (record(row)) result.push(row);
  if (record(receipt.ability)) result.push(receipt.ability);
  if (record(receipt.item)) result.push(receipt.item);
  if (Array.isArray(receipt.enemyActions)) for (const row of receipt.enemyActions) if (record(row)) result.push(row);
  return result;
}

export function settlementSource(row: Row): MapEffectProgramSourceIdentity | null {
  if (!id(row.actionId)) return null;
  if (id(row.itemId)) return { kind: 'item', itemId: row.itemId, actionId: row.actionId };
  if (id(row.characterId)) return { kind: 'partyCharacter', id: row.characterId };
  if (id(row.enemyId)) return { kind: 'enemy', id: row.enemyId };
  return row.playerCostSpent === 1 ? { kind: 'ability', actionId: row.actionId } : null;
}

export function changeIdentity(change: Row): Row | null {
  if (change.scope === 'actor') return id(change.characterId) ? { kind: 'partyCharacter', id: change.characterId }
    : id(change.enemyId) ? { kind: 'enemy', id: change.enemyId } : null;
  return change.scope === 'team' ? { kind: 'team', side: change.teamSide === 'enemy' ? 'enemy' : 'party' } : null;
}

export function hasLiveSuccessor(receipt: Row, context: MapEffectReceiptContext): boolean {
  const current = context.currentEncounter;
  return !!current && current.nodeId === receipt.nodeId
    && (current.activityId ?? null) === (receipt.activityId ?? null)
    && current.round === Number(receipt.round) + 1;
}

export function receiptRowFor(receipt: Row, source: MapEffectProgramSourceIdentity): Row {
  if (source.kind === 'partyCharacter') return (Array.isArray(receipt.settlements) ? receipt.settlements : []).find((row: unknown) => record(row) && row.characterId === source.id) as Row ?? {};
  if (source.kind === 'enemy') return (Array.isArray(receipt.enemyActions) ? receipt.enemyActions : []).find((row: unknown) => record(row) && row.enemyId === source.id) as Row ?? {};
  return record(receipt[source.kind]) ? receipt[source.kind] as Row : {};
}

export function encounterMatchesScope(map: GameplayMapDef, nodeId: unknown, activityId: unknown, encounter: GameplayEncounterDef): boolean {
  if (!id(nodeId)) return false;
  const node = map.nodes.find(row => row.id === nodeId);
  if (!node) return false;
  if (activityId === null || activityId === undefined) return node.encounter === encounter;
  return node.activities?.some(activity => activity.id === activityId && activity.encounter === encounter) ?? false;
}
