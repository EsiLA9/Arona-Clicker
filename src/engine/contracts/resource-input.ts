/** The wildcard is not a valid resource ID (even in standalone fixtures). */
export const ANY_RESOURCE_INPUT = Symbol('any resource input');
export type ResourceInput = string | typeof ANY_RESOURCE_INPUT;
