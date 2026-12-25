/** 1025 removed the old Base training Spot, which was initially owned at Lv.1
 * in historical Schale saves. Preserve that single world-local holding as an
 * inert historical fact, without registering an executable or visible Spot.
 *
 * This is not a fallback for unknown content. Only call when the spot's
 * current definition is absent. A real definition still owns its validation.
 */
export function isRetiredBaseSpotHolding(spotId: string, initId: string | undefined, level: number): boolean {
  return spotId === 'base:spot:variant_training' && initId === 'base:init:schale_office' && level === 1;
}
