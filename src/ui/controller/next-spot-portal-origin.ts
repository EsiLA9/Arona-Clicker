/** A Next facility can appear in both the ledger and detail. A portal follows only its original region. */
export function nextSpotPortalOrigin(root: HTMLElement, opener: HTMLElement, spotId: string,
  action: 'data-upgrade' | 'data-open-spot-gacha'): (() => HTMLElement|null)|undefined {
  const ownerSelector = '[data-next-visual-owner-kind="spot"][data-next-visual-owner-id]';
  const originalOwner = opener.closest<HTMLElement>(ownerSelector);
  const regionSelector = '[data-next-area-right],[data-next-area-center]';
  const originalRegion = opener.closest<HTMLElement>(regionSelector);
  if (!originalRegion || !originalOwner || originalOwner.dataset.nextVisualOwnerId !== spotId
    || !root.contains(opener) || opener.getAttribute(action) !== spotId) return;
  const regionAttribute = originalRegion.hasAttribute('data-next-area-right') ? 'data-next-area-right' : 'data-next-area-center';
  const hostId = originalOwner.dataset.nextVisualOwnerHost;
  const matches = (candidate: HTMLElement): boolean => {
    const owner = candidate.closest<HTMLElement>(ownerSelector);
    return candidate.getAttribute(action) === spotId
      && candidate.closest(regionSelector)?.hasAttribute(regionAttribute) === true
      && owner?.dataset.nextVisualOwnerId === spotId
      && owner.dataset.nextVisualOwnerHost === hostId;
  };
  return () => {
    if (root.contains(opener) && matches(opener)) return opener;
    const region = root.querySelector<HTMLElement>('[' + regionAttribute + ']');
    const candidates = [...(region?.querySelectorAll<HTMLElement>('[' + action + ']') ?? [])].filter(matches);
    return candidates.length === 1 ? candidates[0] : null;
  };
}
