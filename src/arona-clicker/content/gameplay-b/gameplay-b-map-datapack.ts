import type { Datapack } from '../../../data-services/contracts/datapack';
import { spot } from '../def-factory/spot';
import { tagPath } from '../../../engine/core/tag';
import { ruinsFieldTripMap, RUINS_TRIP_ENTRY } from './ruins-field-trip';

export const GAMEPLAY_B_MAP_SPOT_ID = 'gameplay-b:spot:operation_terminal';

const mapSpot = spot(GAMEPLAY_B_MAP_SPOT_ID, 'base:area:schale_main')
  .name('地图终端')
  .desc('选择学生前往废墟调查。')
  .cost(0)
  .maxLevel(1)
  .tags(tagPath('tactical'), tagPath('office'))
  .build();

export const gameplayBMapDatapack: Datapack = {
  modName: 'gameplay-b',
  name: 'Gameplay B Map',
  version: '1.0.1',
  inits: [],
  areas: [],
  spots: [{
    ...mapSpot,
    functionalities: [
      ...(mapSpot.functionalities ?? []),
      { id: RUINS_TRIP_ENTRY, kind: 'mapEntry', mapId: ruinsFieldTripMap.id, mapEntryLabel: '出发 · 废墟调查' },
    ],
  }],
  maps: [ruinsFieldTripMap],
  enhancements: [],
  activeStories: [],
  passiveStories: [],
  stories: [],
  items: [],
  funcletDefs: [],
  characters: [],
};
