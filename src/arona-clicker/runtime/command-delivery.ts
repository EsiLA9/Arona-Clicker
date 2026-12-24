import type { ObservationBatch } from '../../engine/core/event-bus';
import type { GameEvent } from '../../engine/types/events';
import type { NotificationWarning } from '../contracts/runtime/command-outcome';
function describe(error: unknown): string {
  try { return (error instanceof Error ? error.message : String(error)).slice(0, 320); }
  catch { return 'Command execution failed'; }
}

/** Only post-commit observations. Failure is diagnostic and never rolls back installed owners. */
export function publishCommittedObservations(capture:ObservationBatch<GameEvent>,
 deliveries:readonly {label:string;work:()=>void}[],kind:string):readonly NotificationWarning[]{
      const warnings: NotificationWarning[] = [];
      const warn = (observer: string, error: unknown) => warnings.push(Object.freeze({
        eventIndex: -1, eventType: kind, observer, code: 'DeliveryFailed', message: describe(error),
      }));
      try { warnings.push(...capture.publish()); }
      catch (error) { warn('event-publication', error); }
      for (const { label, work } of deliveries) {
        try { work(); } catch (error) { warn(label, error); }
      }
      return Object.freeze(warnings);
}
