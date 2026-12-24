import type { UIBehaviorId } from './ui-update-types';
import type { UISurfaceToken } from './ui-surface';
import { displayName } from '../../engine/core/display-name';
import type { RuntimeUiReadModel } from '../../arona-clicker/contracts/runtime/ui-read-model';

export interface UIBehaviorContext {
  queries: UIBehaviorQueries;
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

export interface UIBehaviorQueries {
  resourceValues(): {totalFrames:number;resources:Readonly<Record<string,number>>};
  resourceGain(resource:string):number;
  spotYields(spotId:string):readonly {name:string;amount:number}[];
  spotClickEnabled(spotId:string,functionalityId:string|undefined):boolean;
}
/** At composition only; leaves can neither mutate runtime nor retain a controller. */
export function createUIBehaviorQueries(game: RuntimeUiReadModel): UIBehaviorQueries {
  return {
    resourceValues:()=>{const view=game.getView();return {totalFrames:view.totalFrames,resources:view.resources};},
    resourceGain:resource=>game.gameNumSystem.evaluateResourceGain(resource,game.state),
    spotYields:spotId=>Object.entries(game.gameNumSystem.evaluateSpotYields(spotId,game.state))
      .map(([resource,amount])=>({name:displayName(game.registry,'resource',resource),amount})),
    spotClickEnabled:(spotId,functionalityId)=>{
      const spot=game.world.spots.get(spotId),state=game.state;
      return !!spot&&spot.areaId===state.currentAreaId&&game.spotFunctionalitySystem.functionalitiesOf(spot,state)
        .some(fn=>fn.kind==='clickYield'&&fn.id===functionalityId);
    },
  };
}
function formatSpotYields(queries:UIBehaviorQueries,spotId:string):string {
  const outputs=queries.spotYields(spotId);
  return outputs.length?outputs.map(({name,amount})=>`${formatNumber(amount)} ${name}/t`).join(' · '):'无持续产出';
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
  registry.register('resource.value', ({ queries, root, key }) => {
    const nodes = matchingNodes(root, 'data-resource', key);
    if (!nodes.length) return false;
    const view = queries.resourceValues();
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
  registry.register('resource.gain', ({ queries, root, key }) => {
    const nodes = matchingNodes(root, 'data-gain', key);
    if (!nodes.length) return false;
    for (const node of nodes) {
      const resource = node.dataset.gain;
      if (!resource || node.closest('[hidden]')) continue;
      const value = queries.resourceGain(resource);
      const shown = `+${formatNumber(value)}/t`;
      if (node.textContent !== shown) node.textContent = shown;
    }
    return true;
  });
  registry.register('spot.yield', ({ queries, root, key }) => {
    let changed = false;
    for (const node of matchingNodes(root, 'data-spot-yield', key)) {
      const spotId = node.dataset.spotYield;
      if (!spotId) continue;
      node.textContent = `产出 ${formatSpotYields(queries, spotId)}`;
      changed = true;
    }
    return changed;
  });
  registry.register('spot.click', ({ queries, root, key }) => {
    let changed = false;
    for (const button of root.querySelectorAll<HTMLButtonElement>('[data-collect-spot][data-collect-function]')) {
      const { collectSpot, collectFunction } = button.dataset;
      if (!collectSpot || (key !== '*' && key !== collectSpot)) continue;
      const disabled = !queries.spotClickEnabled(collectSpot,collectFunction);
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
