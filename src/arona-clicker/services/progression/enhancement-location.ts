import type { EnhancementAttachment } from '../../../data-services/contracts/enhancement';

export function enhancementAtArea(
  host: EnhancementAttachment, currentAreaId: string | null | undefined,
  spots: ReadonlyMap<string, { areaId?: string }>, visible: Readonly<Record<string, boolean>>,
): boolean {
  if (!currentAreaId || !host) return false;
  if (host.kind === 'area') return host.areaId === currentAreaId;
  return host.kind === 'spot' && spots.get(host.spotId)?.areaId === currentAreaId && !!visible[host.spotId];
}
