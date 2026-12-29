/** A public answer about ONE currently supplied action, never a permission token.
 * Ask again against the current source and state when committing a command. */
export type InteractionAvailability<R extends string> =
  | { state: 'hidden' }
  | { state: 'disabled'; reason: R | 'Unavailable' }
  | { state: 'available' };

export function interactionAvailability<R extends string>(facts: {
  exists: boolean;
  disclosed: boolean;
  authorized?: boolean;
  conditionMet?: boolean;
  hideOnConditionFailure?: boolean;
  domainFailure?: R;
  conditionFailure?: R;
  authorizationFailure?: R;
  reasonDisclosed?: boolean;
}): InteractionAvailability<R> {
  if (!facts.exists || !facts.disclosed) return { state: 'hidden' };
  if (facts.conditionMet === false && facts.hideOnConditionFailure) return { state: 'hidden' };
  const blocked = facts.authorized === false || facts.conditionMet === false || facts.domainFailure !== undefined;
  if (!blocked) return { state: 'available' };
  const reason = facts.authorized === false ? facts.authorizationFailure
    : facts.conditionMet === false ? facts.conditionFailure : facts.domainFailure;
  return { state: 'disabled', reason: facts.reasonDisclosed && reason ? reason : 'Unavailable' };
}
