import type {
  OperationResolutionBatch,
  OperationResolution,
  OperationResolutionNumericChange,
  OperationResolutionMembershipChange,
} from '../../contracts/operation/operation-resolution';
import { isOperationRecord as isRecord, isNonEmptyOperationId as nonEmptyId } from './operation-definition-validation';
import type { OperationBoundedValueDef, OperationMembershipChange } from '../../contracts/operation/operation';
import {
  frozenCopy,
  OperationRuntimeError,
  isInBounds,
  type MutableRun,
  type RunRules,
  type MutableActorState,
} from './operation-run-model';

export function toResolution(batch: OperationResolutionBatch, sequence: number): Omit<OperationResolution, 'timelineSequence'|'operationId'> {
  const { nextRandomState: _nextRandomState, ...persisted } = batch;
  return frozenCopy({ ...persisted, resolutionSequence: sequence });
}

function resolutionTargetKey(change: OperationResolutionNumericChange): string {
  return JSON.stringify(change.target);
}

export function applyResolutionChanges(
  run: MutableRun,
  changes: readonly OperationResolutionNumericChange[],
  rules: RunRules,
): void {
  if (!Array.isArray(changes)) throw new OperationRuntimeError(['Resolution numericChanges must be an array']);
  const seen = new Set<string>();
  for (const candidate of changes) {
    if (!isRecord(candidate) || !isRecord(candidate.target)
      || !Number.isFinite(candidate.before) || !Number.isFinite(candidate.after)
      || !Number.isFinite(candidate.delta) || !Number.isFinite(candidate.requestedDelta)) {
      throw new OperationRuntimeError(['Resolution contains a malformed numeric change']);
    }
    const change = candidate as unknown as OperationResolutionNumericChange;
    const target = change.target;
    const key = resolutionTargetKey(change);
    if (seen.has(key)) throw new OperationRuntimeError(['Resolution repeats a numeric target: ' + key]);
    seen.add(key);
    let current: number | undefined;
    let bounds: OperationBoundedValueDef | undefined;
    switch (target.kind) {
      case 'actorHp': {
        const actor = rules.actors.get(target.actorId);
        const state = run.actorStates.find(item => item.id === target.actorId);
        current = state?.hp;
        bounds = actor?.hp;
        if (!state || !actor) throw new OperationRuntimeError(['Resolution references an undeclared Actor: ' + target.actorId]);
        break;
      }
      case 'actorResource': {
        const actor = rules.actors.get(target.actorId);
        const state = run.actorStates.find(item => item.id === target.actorId);
        current = state?.resources[target.resourceId];
        bounds = actor?.resources?.[target.resourceId];
        if (!state || !actor || !bounds) throw new OperationRuntimeError(['Resolution references an undeclared Actor resource']);
        break;
      }
      case 'teamResource': {
        const team = rules.teams.get(target.teamId);
        const state = run.teamStates.find(item => item.id === target.teamId);
        current = state?.resources[target.resourceId];
        bounds = team?.resources?.[target.resourceId];
        if (!state || !team || !bounds) throw new OperationRuntimeError(['Resolution references an undeclared Team resource']);
        break;
      }
      case 'track': {
        current = run.eventState.tracks[target.trackId];
        bounds = rules.tracks.get(target.trackId);
        if (current === undefined || !bounds) throw new OperationRuntimeError(['Resolution references an undeclared Event Track']);
        break;
      }
      default:
        throw new OperationRuntimeError(['Resolution contains an unsupported numeric target']);
    }
    if (current === undefined || current !== change.before || !bounds || !isInBounds(change.after, bounds)) {
      throw new OperationRuntimeError(['Resolution numeric change no longer matches its commit-start value or bounds']);
    }
    switch (target.kind) {
      case 'actorHp':
        run.actorStates.find(item => item.id === target.actorId)!.hp = change.after;
        break;
      case 'actorResource':
        run.actorStates.find(item => item.id === target.actorId)!.resources[target.resourceId] = change.after;
        break;
      case 'teamResource':
        run.teamStates.find(item => item.id === target.teamId)!.resources[target.resourceId] = change.after;
        break;
      case 'track':
        run.eventState.tracks[target.trackId] = change.after;
        break;
    }
  }
}

export function applyResolutionMembershipChanges(
  run: MutableRun,
  changes: readonly OperationResolutionMembershipChange[],
  rules: RunRules,
): void {
  if (!Array.isArray(changes)) throw new OperationRuntimeError(['Resolution membershipChanges must be an array']);
  const seen = new Set<string>();
  const facts = new Set(run.eventState.knownFactIds);
  const items = new Set(run.eventState.heldItemIds);
  for (const candidate of changes) {
    if (!isRecord(candidate) || !isRecord(candidate.target)
      || !nonEmptyId(candidate.target.id) || typeof candidate.before !== 'boolean' || typeof candidate.after !== 'boolean') {
      throw new OperationRuntimeError(['Resolution contains a malformed membership change']);
    }
    const change = candidate as unknown as OperationResolutionMembershipChange;
    const { kind, id } = change.target;
    const key = kind + ':' + id;
    if (seen.has(key)) throw new OperationRuntimeError(['Resolution repeats a membership target: ' + key]);
    seen.add(key);
    const collection = kind === 'knownFact' ? facts : kind === 'heldItem' ? items : null;
    const declarations = kind === 'knownFact' ? rules.facts : kind === 'heldItem' ? rules.items : null;
    if (!collection || !declarations?.has(id)) {
      throw new OperationRuntimeError(['Resolution references an undeclared membership target: ' + key]);
    }
    if (collection.has(id) !== change.before) {
      throw new OperationRuntimeError(['Resolution membership change no longer matches its commit-start value: ' + key]);
    }
    if (change.after) collection.add(id);
    else collection.delete(id);
  }
  run.eventState.knownFactIds = [...facts];
  run.eventState.heldItemIds = [...items];
}

export function applyResolutionPositionChanges(
  run: MutableRun,
  changes: OperationResolutionBatch['positionChanges'],
  rules: RunRules,
): void {
  if (!Array.isArray(changes)) throw new OperationRuntimeError(['Resolution positionChanges must be an array']);
  const pending: { state: MutableActorState; after: string }[] = [];
  const seen = new Set<string>();
  for (const candidate of changes) {
    if (!isRecord(candidate) || !nonEmptyId(candidate.actorId) || !nonEmptyId(candidate.after)
      || (candidate.before !== null && !nonEmptyId(candidate.before))) {
      throw new OperationRuntimeError(['Resolution contains a malformed position change']);
    }
    if (seen.has(candidate.actorId)) throw new OperationRuntimeError(['Resolution repeats a position target: ' + candidate.actorId]);
    seen.add(candidate.actorId);
    const state = run.actorStates.find(actor => actor.id === candidate.actorId);
    if (!state || !rules.actors.has(candidate.actorId)) {
      throw new OperationRuntimeError(['Resolution position change references an undeclared Actor: ' + candidate.actorId]);
    }
    if ((state.positionId ?? null) !== candidate.before) {
      throw new OperationRuntimeError(['Resolution position change no longer matches its commit-start value']);
    }
    if (!Array.isArray(candidate.sources) || candidate.sources.length === 0) {
      throw new OperationRuntimeError(['Resolution position change has no authored source']);
    }
    pending.push({ state, after: candidate.after });
  }
  for (const change of pending) change.state.positionId = change.after;
}

export function validateMembershipChanges(
  changes: unknown,
  declarations: ReadonlySet<string>,
  path: string,
  issues: string[],
): OperationMembershipChange[] {
  if (changes === undefined) return [];
  if (!Array.isArray(changes)) {
    issues.push(path + ' must be an array');
    return [];
  }
  const parsed: OperationMembershipChange[] = [];
  const seen = new Set<string>();
  changes.forEach((change, index) => {
    if (!isRecord(change) || !nonEmptyId(change.id)) {
      issues.push(path + '[' + index + '].id must be a non-empty ID');
      return;
    }
    if (seen.has(change.id)) issues.push(path + ' contains duplicate ID: ' + change.id);
    seen.add(change.id);
    if (!declarations.has(change.id)) issues.push(path + ' contains undeclared ID: ' + change.id);
    if (typeof change.present !== 'boolean') issues.push(path + '[' + index + '].present must be boolean');
    else parsed.push({ id: change.id, present: change.present });
  });
  return parsed;
}
