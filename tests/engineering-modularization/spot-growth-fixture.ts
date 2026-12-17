import type { Datapack } from '../../src/data-services/contracts/datapack';
import { Expr, and, cond } from '../../src/engine/types';

export const WORLD = 'growth:init:world';
export const HOME = 'growth:area:home';
export const NEXT = 'growth:area:next';
export const FACILITY = 'growth:spot:filter';
export const COLLECTOR = 'growth:spot:collector';
export const WATER = 'growth:resource:water';

export function growthPack(free: boolean): Datapack {
  return {
    name: '集水台', version: '1', modName: 'growth',
    resourceDefinitions: [{ resourceId: WATER, label: '水滴', showWhen: 'hasAmount' }],
    inits: [{ id: WORLD, name: '集水台', description: '', defaultAreas: [HOME] }],
    areas: [
      { id: HOME, initId: WORLD, name: '山脚', description: '', defaultSpots: [], adjacentAreaIds: [NEXT] },
      { id: NEXT, initId: WORLD, name: '山腰', description: '', defaultSpots: [], adjacentAreaIds: [HOME],
        enterCondition: and(cond('spotLevel', FACILITY, '>=', 2)) },
    ],
    spots: [
      { id: COLLECTOR, areaId: HOME, name: '岩缝', description: '', tags: [], purchaseOptions: [],
        functionalities: [{ id: 'collect', kind: 'clickYield', requiresOwned: false, resource: WATER, amount: 2 }] },
      { id: FACILITY, areaId: HOME, name: '集水设备', description: '', tags: [], maxLevel: 2,
        purchaseOptions: [{ id: 'first', costs: free ? [] : [{ type: 'resource', resourceId: WATER, amount: Expr.const(6) }] }],
        functionalities: [{ id: 'flow', kind: 'linearYield', resource: WATER, amountPerLevel: 4 }],
        levelUpgrades: [{ level: 2, effects: [], paymentOptions: [{ id: 'grow',
          costs: [{ type: 'resource', resourceId: WATER, amount: Expr.const(8) }],
        }] }],
      },
    ],
    enhancements: [], items: [], funcletDefs: [], characters: [], activeStories: [], passiveStories: [], stories: [],
  };
}
