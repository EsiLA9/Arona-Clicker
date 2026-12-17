import type { UIController } from '../controller/controller';
import type { UIBehaviorId } from './ui-update-types';
import type { UISurfaceToken } from './ui-surface';
import { displayName } from '../../engine/core/display-name';

export interface UIBehaviorContext {
  controller: UIController;
  root: HTMLElement;
  token: UISurfaceToken;
  key: string;
}

type UIBehaviorHandler = (context: UIBehaviorContext) => boolean;

function matchingNodes(root: HTMLElement, attribute: string, key: string): HTMLElement[] {
  return [...root.querySelectorAll<HTMLElement>(`[${attribute}]`)].filter(node => {
    if (key === '*') return true;
    const datasetKey = attribute === 'data-resource'
      ? node.dataset.resource
      : attribute === 'data-gain'
        ? node.dataset.gain
        : node.dataset.spotYield;
    return datasetKey === key;
  });
}

function formatNumber(value: number): string {
  return Math.floor(value).toLocaleString('en-US');
}

function formatSpotYields(controller: UIController, spotId: string): string {
  const outputs = Object.entries(controller.game.gameNumSystem.evaluateSpotYields(spotId, controller.game.state));
  if (outputs.length === 0) return '无持续产出';
  return outputs
    .map(([resource, amount]) => `${formatNumber(amount)} ${displayName(controller.game.registry, 'resource', resource)}/t`)
    .join(' · ');
}

export class UIBehaviorRegistry {
  private readonly handlers = new Map<UIBehaviorId, UIBehaviorHandler>();

  register(id: UIBehaviorId, handler: UIBehaviorHandler): void {
    this.handlers.set(id, handler);
  }

  apply(id: UIBehaviorId, context: UIBehaviorContext): boolean {
    return this.handlers.get(id)?.(context) ?? false;
  }
}

export function createDefaultUIBehaviorRegistry(): UIBehaviorRegistry {
  const registry = new UIBehaviorRegistry();
  registry.register('resource.value', ({ controller, root, key }) => {
    const nodes = matchingNodes(root, 'data-resource', key);
    if (!nodes.length) return false;
    const view = controller.game.getView();
    for (const node of nodes) {
      const id = node.dataset.resource;
      if (!id) continue;
      const value = id === 'frame' ? view.totalFrames : view.resources[id] ?? 0;
      const shown = formatNumber(value);
      if (node.textContent !== shown) node.textContent = shown;
      const conditional = node.closest<HTMLElement>('[data-resource-has-amount]');
      if (conditional && conditional.hidden !== (value <= 0)) conditional.hidden = value <= 0;
    }
    return true;
  });
  registry.register('resource.gain', ({ controller, root, key }) => {
    const nodes = matchingNodes(root, 'data-gain', key);
    if (!nodes.length) return false;
    const { game } = controller;
    const state = game.state;
    for (const node of nodes) {
      const resource = node.dataset.gain;
      if (!resource || node.closest('[hidden]')) continue;
      const value = game.gameNumSystem.evaluateResourceGain(resource, state);
      const shown = `+${formatNumber(value)}/t`;
      if (node.textContent !== shown) node.textContent = shown;
    }
    return true;
  });
  registry.register('spot.yield', ({ controller, root, key }) => {
    let changed = false;
    for (const node of matchingNodes(root, 'data-spot-yield', key)) {
      const spotId = node.dataset.spotYield;
      if (!spotId) continue;
      node.textContent = `产出 ${formatSpotYields(controller, spotId)}`;
      changed = true;
    }
    return changed;
  });
  registry.register('spot.click', ({ controller, root, key }) => {
    const { game } = controller;
    const state = game.state;
    let changed = false;
    for (const button of root.querySelectorAll<HTMLButtonElement>('[data-collect-spot][data-collect-function]')) {
      const { collectSpot, collectFunction } = button.dataset;
      if (!collectSpot || (key !== '*' && key !== collectSpot)) continue;
      const spot = game.world.spots.get(collectSpot);
      const disabled = !spot || spot.areaId !== state.currentAreaId || !game.spotFunctionalitySystem.functionalitiesOf(spot, state)
        .some(fn => fn.kind === 'clickYield' && fn.id === collectFunction);
      if (button.disabled !== disabled) {
        button.disabled = disabled;
        button.dataset.themeState = disabled ? 'disabled' : 'inactive';
        changed = true;
      }
    }
    return changed;
  });
  return registry;
}
