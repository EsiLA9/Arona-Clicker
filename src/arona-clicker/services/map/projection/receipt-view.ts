import type { MapRunCardEffectModifierReceipt } from '../../../contracts/map/map-run';
import type {
  MapEffectShieldTraceEntry,
  MapEffectStatusCategoryRemoveTraceEntry,
  MapEffectStatusConsumeTraceEntry,
  MapEffectStatusExpiryTriggerTraceEntry,
  MapEffectStatusDamageTriggerTraceEntry,
  MapEffectStatusRemoveTraceEntry,
  MapEffectTraceEntry,
  MapEffectTriggerTraceEntry,
} from '../../../contracts/map/map-effects';
import { parseMapRunCardRef } from '../map-card-catalog';

export function freezeMapEffectStatusRemoveTrace(entry: MapEffectStatusRemoveTraceEntry): MapEffectStatusRemoveTraceEntry {
  return Object.freeze({
    ...entry,
    ...(entry.source === undefined ? {} : { source: Object.freeze({ ...entry.source }) }),
    identity: Object.freeze({ ...entry.identity }),
    removed: Object.freeze(entry.removed.map(row => Object.freeze({
      statusIndexBefore: row.statusIndexBefore,
      status: Object.freeze({
        ...row.status,
        holder: Object.freeze({ ...row.status.holder }),
        source: Object.freeze({ ...row.status.source }),
      }),
    }))),
  });
}

export function freezeMapEffectStatusConsumeTrace(entry: MapEffectStatusConsumeTraceEntry): MapEffectStatusConsumeTraceEntry {
  const copyStatus = (status: MapEffectStatusConsumeTraceEntry['changes'][number]['statusBefore']) => Object.freeze({
    ...status,
    holder: Object.freeze({ ...status.holder }),
    source: Object.freeze({ ...status.source }),
  });
  return Object.freeze({
    ...entry,
    ...(entry.source === undefined ? {} : { source: Object.freeze({ ...entry.source }) }),
    identity: Object.freeze({ ...entry.identity }),
    changes: Object.freeze(entry.changes.map(change => Object.freeze({
      ...change,
      statusBefore: copyStatus(change.statusBefore),
      statusAfter: change.statusAfter === null ? null : copyStatus(change.statusAfter),
    }))),
  });
}

export function freezeMapEffectStatusCategoryRemoveTrace(entry: MapEffectStatusCategoryRemoveTraceEntry): MapEffectStatusCategoryRemoveTraceEntry {
  return Object.freeze({
    ...entry,
    ...(entry.source === undefined ? {} : { source: Object.freeze({ ...entry.source }) }),
    identity: Object.freeze({ ...entry.identity }),
    removed: Object.freeze(entry.removed.map(row => Object.freeze({
      statusIndexBefore: row.statusIndexBefore,
      status: Object.freeze({
        ...row.status,
        holder: Object.freeze({ ...row.status.holder }),
        source: Object.freeze({ ...row.status.source }),
      }),
    }))),
  });
}

export function freezeMapEffectTrace(entry: MapEffectTraceEntry): MapEffectTraceEntry {
  const damageProtection = entry.op === 'damage' && entry.damageProtection ? Object.freeze({
    ...entry.damageProtection,
    statusBefore: Object.freeze({
      ...entry.damageProtection.statusBefore,
      holder: Object.freeze({ ...entry.damageProtection.statusBefore.holder }),
      source: Object.freeze({ ...entry.damageProtection.statusBefore.source }),
    }),
    statusAfter: entry.damageProtection.statusAfter === null ? null : Object.freeze({
      ...entry.damageProtection.statusAfter,
      holder: Object.freeze({ ...entry.damageProtection.statusAfter.holder }),
      source: Object.freeze({ ...entry.damageProtection.statusAfter.source }),
    }),
  }) : undefined;
  return Object.freeze({
    ...entry,
    ...(entry.source === undefined ? {} : { source: Object.freeze({ ...entry.source }) }),
    ...('identity' in entry && entry.identity ? { identity: Object.freeze({ ...entry.identity }) } : {}),
    ...('batch' in entry && entry.batch ? { batch: Object.freeze({ ...entry.batch }) } : {}),
    ...('selector' in entry && entry.selector ? { selector: Object.freeze({ ...entry.selector }) } : {}),
    ...('identities' in entry ? { identities: Object.freeze(entry.identities.map(identity => Object.freeze({ ...identity }))) } : {}),
    ...('reads' in entry ? { reads: Object.freeze(entry.reads.map(read => Object.freeze({ ...read,
      ...('identity' in read && read.identity ? { identity: Object.freeze({ ...read.identity }) } : {}),
    }))) } : {}),
    ...(damageProtection === undefined ? {} : { damageProtection }),
  }) as MapEffectTraceEntry;
}

export function freezeMapEffectShieldTrace(entry: MapEffectShieldTraceEntry): MapEffectShieldTraceEntry {
  return Object.freeze({
    ...entry,
    ...(entry.source === undefined ? {} : { source: Object.freeze({ ...entry.source }) }),
    identity: Object.freeze({ ...entry.identity }),
  });
}

export function freezeMapEffectTriggerTrace(entry: MapEffectTriggerTraceEntry): MapEffectTriggerTraceEntry {
  if (entry.event === 'enemyDefeated') return Object.freeze({
    ...entry,
    target: Object.freeze({ kind: 'enemy' as const, id: entry.target.id }),
    rewardRecipient: Object.freeze({ kind: 'partyCharacter' as const, id: entry.rewardRecipient.id }),
  });
  return Object.freeze({ ...entry, target: Object.freeze({ ...entry.target }) });
}

export function freezeMapEffectStatusExpiryTriggerTrace(entry: MapEffectStatusExpiryTriggerTraceEntry): MapEffectStatusExpiryTriggerTraceEntry {
  return Object.freeze({
    ...entry,
    status: Object.freeze({
      ...entry.status,
      holder: Object.freeze({ ...entry.status.holder }),
      source: Object.freeze({ ...entry.status.source }),
    }),
    holder: Object.freeze({ ...entry.holder }),
  });
}

export function freezeMapEffectStatusDamageTriggerTrace(entry: MapEffectStatusDamageTriggerTraceEntry): MapEffectStatusDamageTriggerTraceEntry {
  return Object.freeze({ ...entry,
    status: Object.freeze({ ...entry.status, holder: Object.freeze({ ...entry.status.holder }), source: Object.freeze({ ...entry.status.source }) }),
    holder: Object.freeze({ ...entry.holder }),
  });
}

export function freezeCardEffectModifierReceipt(entry: MapRunCardEffectModifierReceipt): MapRunCardEffectModifierReceipt {
  return Object.freeze({
    ...entry,
    sourceCardRef: Object.freeze({ ...parseMapRunCardRef(entry.sourceCardRef)!, scope: Object.freeze({ ...entry.sourceCardRef.scope }) }),
    targetCardRef: Object.freeze({ ...parseMapRunCardRef(entry.targetCardRef)!, scope: Object.freeze({ ...entry.targetCardRef.scope }) }),
    hits: Object.freeze(entry.hits.map(hit => Object.freeze({
      ...hit,
      identity: Object.freeze({ ...hit.identity }),
      ...(hit.batch === undefined ? {} : { batch: Object.freeze({ ...hit.batch }) }),
    }))),
  });
}
