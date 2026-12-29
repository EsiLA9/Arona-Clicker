import { baseThemes } from '../../arona-clicker/content/base-themes';
import type { Datapack } from '../../data-services/contracts/datapack';
import type { } from '../../engine/types';
import { allCharacters } from '../../arona-clicker/content/character/characters';
import { baseNpcs } from '../../arona-clicker/content/npcs';
import { baseAffectionStepStories, baseAffectionSteps } from '../../arona-clicker/content/character/affection-content';
import { baseBondStories, baseBondStoryEntries } from '../../arona-clicker/content/character/bond-content';
import { baseCharacterPersistConfig } from '../../arona-clicker/content/character/character-persist';
import { baseCharacterVariants } from '../../arona-clicker/content/character/character-variants';
import { baseCharaProfiles } from '../../arona-clicker/content/character/chara-profiles';
import { baseActiveStories } from '../../arona-clicker/content/story/story-active-entries';
import { basePassiveStories } from '../../arona-clicker/content/story/story-passive-entries';
import { basePassivePools } from '../../arona-clicker/content/story/story-pools';
import { baseStories } from '../../arona-clicker/content/story/stories';
import {baseAtlasMaps} from '../../arona-clicker/content/world/atlas-maps';
import { baseAreas } from '../../arona-clicker/content/world/areas';
import { baseInits } from '../../arona-clicker/content/world/inits';
import { baseSpots } from '../../arona-clicker/content/world/spots';
import { baseColorEquipments } from '../../arona-clicker/content/progression/color-equipments';
import { baseColorGroups } from '../../arona-clicker/content/progression/colors';
import { baseGearConfig, baseGearItems, baseGears } from '../../arona-clicker/content/progression/gears';
import { baseCultivateCurves } from '../../arona-clicker/content/progression/cultivate-curves';
import { baseEnhancements, baseGlobalEnhancements } from '../../arona-clicker/content/progression/enhancements';
import { baseDropTables } from '../../arona-clicker/content/economy/drop-tables';
import { baseGachaPools } from '../../arona-clicker/content/economy/gacha-pools';
import { baseItems } from '../../arona-clicker/content/economy/items';
import { baseShops } from '../../arona-clicker/content/economy/shops';
import { baseExtras } from '../../arona-clicker/content/extras';
import { basePics } from '../../arona-clicker/content/pics-assets';
import { baseResourceDefinitions } from '../../arona-clicker/content/resource-definitions';
import { baseTriggers } from '../../arona-clicker/content/triggers';

export const baseDatapack: Datapack = {
  name: 'AronaClicker Base',
  version: '1.0.0',
  inits: baseInits,
  areas: baseAreas,
  // This minimal test pack has no showcase world; exercise the real granted subgraph only.
  areaMaps:baseAtlasMaps.filter(map=>!map.atlasRoot),
  spots: baseSpots,
  shops: baseShops,
  themes: baseThemes,
  enhancements: [...baseEnhancements, ...baseGlobalEnhancements],
  activeStories: [...baseActiveStories, ...baseBondStoryEntries],
  passiveStories: [...basePassiveStories, ...baseAffectionSteps],
  passivePools: basePassivePools,
  stories: [...baseStories, ...baseBondStories, ...baseAffectionStepStories],
  items: [...baseItems, ...baseGearItems],
  dropTables: baseDropTables,
  triggerDefs: baseTriggers,
  funcletDefs: [],
  characters: allCharacters,
  npcs: baseNpcs,
  characterVariants: baseCharacterVariants,
  cultivateCurves: baseCultivateCurves,
  colorGroups: baseColorGroups,
  colorEquipments: baseColorEquipments,
  gears: baseGears,
  gearConfig: baseGearConfig,
  gachaPools: baseGachaPools,
  characterPersistConfig: baseCharacterPersistConfig,
  resourceDefinitions: baseResourceDefinitions,
  pics: basePics,
  charaProfiles: baseCharaProfiles,
  extras: baseExtras,
};
