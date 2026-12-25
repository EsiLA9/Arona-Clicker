import type { GameplayBActionHost } from './gameplay-b-action-port';
import { operationCurrentCardPoint, operationAlternativeCardPlan } from '../controller/operation-card-layout-plan';

const disposedLayouts=new WeakSet<GameplayBActionHost>();
interface PreparedLayerFrame {
  readonly id: number;
  readonly cancel: (id: number) => void;
}

const preparedLayerFrames = new WeakMap<GameplayBActionHost, PreparedLayerFrame>();

interface PreparedLayerResizeState {
  readonly observer: ResizeObserver;
  readonly observed: Set<Element>;
}

const preparedLayerResizeStates = new WeakMap<GameplayBActionHost, PreparedLayerResizeState>();

interface PreparedLayerObservationState {
  readonly root: HTMLElement;
  readonly scrollListener: EventListener;
  readonly mutationObserver: MutationObserver | null;
}

const preparedLayerObservationStates = new WeakMap<GameplayBActionHost, PreparedLayerObservationState>();

export function preparedLayer(host: HTMLElement): HTMLElement | null {
  return [...host.children].find(child => child instanceof HTMLElement && child.matches('[data-operation-prepared-card-layer]')) as HTMLElement | undefined ?? null;
}

function layoutPreparedCardsForHost(host: HTMLElement): void {
  const layer = preparedLayer(host);
  if (!layer) return;
  const layerRect = layer.getBoundingClientRect();
  const hostRect = host.getBoundingClientRect();
  const layerLeft = layerRect.width > 0 ? layerRect.left : hostRect.left;
  const layerTop = layerRect.height > 0 ? layerRect.top : hostRect.top;
  const layerWidth = layerRect.width > 0 ? layerRect.width : hostRect.width;
  if (layerWidth <= 0 || hostRect.height <= 0) return;

  const anchors = new Map<string, HTMLElement>();
  for (const anchor of host.querySelectorAll<HTMLElement>('[data-operation-card-anchor]')) {
    const actorId = anchor.dataset.operationCardAnchor;
    if (actorId) anchors.set(actorId, anchor);
  }
  const cards = [...layer.children].filter((child): child is HTMLElement =>
    child instanceof HTMLElement && child.classList.contains('operation-prepared-card'),
  );
  const cardsByOwner = new Map<string, HTMLElement[]>();
  for (const card of cards) {
    const ownerId = card.dataset.operationPreparedOwnerId;
    if (!ownerId) continue;
    const owned = cardsByOwner.get(ownerId) ?? [];
    owned.push(card);
    cardsByOwner.set(ownerId, owned);
  }
  const dimension = (element: HTMLElement, axis: 'width' | 'height', fallback: number): number => {
    const rect = element.getBoundingClientRect();
    return rect[axis] || element[axis === 'width' ? 'offsetWidth' : 'offsetHeight'] || fallback;
  };
  const place = (element: HTMLElement, left: number, top: number, width: number, height: number): void => {
    element.hidden = false;
    element.style.left = `${Math.round(left * 100) / 100}px`;
    element.style.top = `${Math.round(top * 100) / 100}px`;
    element.dataset.positioned = 'true';
  };

  for (const [ownerId, ownerCards] of cardsByOwner) {
    const panel = [...layer.children].find(child => child instanceof HTMLElement
      && child.matches('[data-operation-action-alternatives-panel]')
      && child.dataset.operationActionOwnerId === ownerId) as HTMLElement | undefined;
    const hideOwnerCards = (): void => {
      ownerCards.forEach(card => {
        card.hidden = true;
        card.removeAttribute('data-positioned');
      });
      if (panel) panel.hidden = true;
    };
    const owner = anchors.get(ownerId);
    if (!owner?.isConnected) {
      hideOwnerCards();
      continue;
    }
    const current = ownerCards.find(card => card.hasAttribute('data-operation-action-current') || card.hasAttribute('data-operation-action-current-toggle'));
    const currentWidth = current ? dimension(current, 'width', 112) : 0;
    const currentHeight = current ? dimension(current, 'height', 62) : 0;
    const placeInsideOwner = Boolean(current && owner.getBoundingClientRect().width >= currentWidth + 16);
    if (placeInsideOwner) {
      const reserve = `${Math.ceil(currentHeight + 16)}px`;
      if (owner.style.getPropertyValue('--operation-action-card-reserve') !== reserve) {
        owner.style.setProperty('--operation-action-card-reserve', reserve);
      }
    } else {
      owner.style.removeProperty('--operation-action-card-reserve');
    }
    const ownerRect = owner.getBoundingClientRect();
    if (ownerRect.width <= 0 || ownerRect.height <= 0) {
      hideOwnerCards();
      continue;
    }
    if (current) {
      const width = currentWidth;
      const height = currentHeight;
      const {left,top}=operationCurrentCardPoint(hostRect,ownerRect,{left:layerLeft,top:layerTop},{width,height},placeInsideOwner);
      place(current, left, top, width, height);

      const alternatives = ownerCards.filter(card => card.hasAttribute('data-operation-action-alternative'));
      const open = current.getAttribute('aria-expanded') === 'true';
      if (panel) panel.hidden = !open;
      for (const card of alternatives) card.hidden = !open;
      const clearAction = panel?.querySelector<HTMLElement>('[data-operation-clear]');
      if (open && (alternatives.length > 0 || clearAction) && panel) {
        const sizes = alternatives.map(card => ({width:dimension(card,'width',112),height:dimension(card,'height',62)}));
        const panelPlan=operationAlternativeCardPlan(hostRect,{left:layerLeft,top:layerTop},{left,top,width,height},sizes,!!clearAction);
        panel.style.left = `${panelPlan.left}px`;
        panel.style.top = `${panelPlan.top}px`;
        panel.style.width = `${panelPlan.width}px`;
        panel.style.height = `${panelPlan.height}px`;
        panel.dataset.positioned = 'true';
        if (clearAction) {
          clearAction.style.left = '8px';
          clearAction.style.bottom = '6px';
        }
        alternatives.forEach((card,index)=>{const pos=panelPlan.cards[index];place(card,pos.left,pos.top,pos.width,pos.height);});
      }
    }

    for (const card of ownerCards.filter(item => item.matches('[data-operation-intent]'))) {
      card.hidden = false;
      const width = dimension(card, 'width', 112);
      const height = dimension(card, 'height', 62);
      place(card, ownerRect.right - layerLeft - width + 8, ownerRect.bottom - layerTop - height + 8, width, height);
    }
  }

}

function updatePreparedLayerResizeObservations(ctrl: GameplayBActionHost): void {
  if (typeof ResizeObserver === 'undefined') return;
  let state = preparedLayerResizeStates.get(ctrl);
  if (!state) {
    const observer = new ResizeObserver(() => requestPreparedCardLayout(ctrl));
    state = { observer, observed: new Set<Element>() };
    preparedLayerResizeStates.set(ctrl, state);
  }
  const next = new Set<Element>();
  for (const host of ctrl.root.querySelectorAll<HTMLElement>('[data-workspace-frame="operation"]')) {
    next.add(host);
    const layer = preparedLayer(host);
    if (layer) next.add(layer);
    for (const anchor of host.querySelectorAll<HTMLElement>('[data-operation-card-anchor]')) next.add(anchor);
  }
  for (const element of state.observed) {
    if (next.has(element) && element.isConnected) continue;
    state.observer.unobserve(element);
    state.observed.delete(element);
  }
  for (const element of next) {
    if (state.observed.has(element)) continue;
    state.observer.observe(element);
    state.observed.add(element);
  }
}

export function requestPreparedCardLayout(ctrl: GameplayBActionHost): void {
  if (disposedLayouts.has(ctrl)) return;
  if (preparedLayerFrames.has(ctrl)) return;
  const usesAnimationFrame = typeof window.requestAnimationFrame === 'function';
  const request = usesAnimationFrame
    ? (callback: FrameRequestCallback) => window.requestAnimationFrame(callback)
    : (callback: FrameRequestCallback) => window.setTimeout(() => callback(Date.now()), 0);
  const cancel = usesAnimationFrame && typeof window.cancelAnimationFrame === 'function'
    ? (id: number) => window.cancelAnimationFrame(id)
    : (id: number) => window.clearTimeout(id);
  let scheduledFrame: PreparedLayerFrame | null = null;
  const frame = request(() => {
    if (scheduledFrame && preparedLayerFrames.get(ctrl) === scheduledFrame) preparedLayerFrames.delete(ctrl);
    if (disposedLayouts.has(ctrl)) return;
    for (const host of ctrl.root.querySelectorAll<HTMLElement>('[data-workspace-frame="operation"]')) layoutPreparedCardsForHost(host);
    updatePreparedLayerResizeObservations(ctrl);
  });
  scheduledFrame = { id: frame, cancel };
  preparedLayerFrames.set(ctrl, scheduledFrame);
}

export function observePreparedCardLayout(ctrl: GameplayBActionHost): void {
  if (disposedLayouts.has(ctrl) || preparedLayerObservationStates.has(ctrl)) return;
  const schedule = () => requestPreparedCardLayout(ctrl);
  ctrl.root.addEventListener('scroll', schedule, true);
  let observer: MutationObserver | null = null;
  if (typeof MutationObserver !== 'undefined') {
    observer = new MutationObserver(records => {
      const changedOperation = records.some(record => {
        const target = record.target instanceof Element ? record.target : record.target.parentElement;
        if (target?.closest('[data-workspace-frame="operation"]')) return true;
        return [...record.addedNodes].some(node => node instanceof Element
          && (node.matches('[data-workspace-frame="operation"]') || node.querySelector('[data-workspace-frame="operation"]')));
      });
      if (changedOperation) schedule();
    });
    observer.observe(ctrl.root, { childList: true, subtree: true });
  }
  preparedLayerObservationStates.set(ctrl, { root: ctrl.root, scrollListener: schedule, mutationObserver: observer });
  requestPreparedCardLayout(ctrl);
}


export function disposePreparedCardLayout(ctrl:GameplayBActionHost):void {
  disposedLayouts.add(ctrl);
  const observation = preparedLayerObservationStates.get(ctrl);
  if (observation) {
    observation.root.removeEventListener('scroll', observation.scrollListener, true);
    observation.mutationObserver?.disconnect();
    preparedLayerObservationStates.delete(ctrl);
  }

  const resizeState = preparedLayerResizeStates.get(ctrl);
  if (resizeState) {
    resizeState.observer.disconnect();
    resizeState.observed.clear();
    preparedLayerResizeStates.delete(ctrl);
  }

  const pendingFrame = preparedLayerFrames.get(ctrl);
  if (pendingFrame) {
    pendingFrame.cancel(pendingFrame.id);
    preparedLayerFrames.delete(ctrl);
  }

}
