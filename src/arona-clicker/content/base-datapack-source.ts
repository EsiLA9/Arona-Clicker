import {builtinPictureAssets} from './builtin-pictures';
import {baseAtlasMaps} from './world/atlas-maps';
import {baseMapArtwork} from './base-map-artwork';
import { usesManifestOrder, declarationKey } from '../../data-services/datapack/declarations';
import { DATAPACK_LIST_FIELDS } from '../../data-services/datapack/fragment-parser';
import type { Datapack } from '../../data-services/contracts/datapack';
import type { AreaMapDef } from '../../data-services/contracts/area-map';
import { baseAreas } from './world/areas';
import { allCharacters } from './character/characters';
import { baseDropTables } from './economy/drop-tables';
import { baseEnhancements, baseGlobalEnhancements } from './progression/enhancements';
import { baseInits } from './world/inits';
import { baseItems } from './economy/items';
import { baseSpots } from './world/spots';
import { baseCharaProfiles } from './character/chara-profiles';
import { basePics } from './pics-assets';
import { baseCultivateCurves } from './progression/cultivate-curves';
import { baseCharacterVariants } from './character/character-variants';
import { baseColorGroups } from './progression/colors';
import { baseColorEquipments } from './progression/color-equipments';
import { baseGearConfig, baseGearItems, baseGears } from './progression/gears';
import { baseGachaPools } from './economy/gacha-pools';
import { baseAffectionStepStories, baseAffectionSteps } from './character/affection-content';
import { baseBondStoryEntries, baseBondStories } from './character/bond-content';
import { baseTriggers } from './triggers';
import { baseStories } from './story/stories';
import { baseActiveStories } from './story/story-active-entries';
import { basePassiveStories } from './story/story-passive-entries';
import { basePassivePools } from './story/story-pools';
import type { } from '../../engine/types';
import { baseResourceDefinitions } from './resource-definitions';
import { baseNpcs } from './npcs';
import { baseExtras } from './extras';
import { themeShowcaseAreas, themeShowcaseEnhancements, themeShowcaseInits, themeShowcasePassiveStories, themeShowcaseSpots } from './theme-showcase';
import { baseShops } from './economy/shops';
import { baseThemes } from './base-themes';

const defaultInits = [...baseInits, ...themeShowcaseInits];
const navigationMapId = (initId: string) => initId.replace(':init:', ':area-map:');
const defaultAreas = [...baseAreas, ...themeShowcaseAreas].map(def => ({
  ...def, navigationMapId: navigationMapId(def.initId),
}));
// One small authored-content projection per Init; travel still uses the Area topology.
const defaultAreaMaps: AreaMapDef[] = defaultInits.map(init => {
  const millennium = init.id==='base:init:millennium';
  const areas = defaultAreas.filter(area => area.initId === init.id);
  const nodeId = (areaId: string) => areaId.split(':')[2];
  const areaIds = new Set(areas.map(area => area.id));
  const edges = new Map<string, AreaMapDef['edges'][number]>();
  for (const area of areas) {
    for (const adjacentId of area.adjacentAreaIds ?? []) {
      if (!areaIds.has(adjacentId)) continue;
      const [fromNodeId, toNodeId] = [nodeId(area.id), nodeId(adjacentId)].sort();
      edges.set(`${fromNodeId}:${toNodeId}`, { fromNodeId, toNodeId });
    }
  }
  return {
    id: navigationMapId(init.id), type:'area', initId:init.id, name: `${init.name}区域图`,
    ...(millennium ? {background:{grid:'diamond' as const,spacing:60}} : {}),
    nodes: areas.map((area, index) => ({
      id: nodeId(area.id), position: { x: (index % 3) * 240, y: Math.floor(index / 3) * 180 },
      appearance:baseMapArtwork(nodeId(area.id),index===0),
      functionalities: [{ id:'main',kind: 'attemptAreaTravel', areaId: area.id }],
    })),
    edges: [...edges.values()].map(edge=>millennium?{...edge,ground:true}:edge),
  };
});
const defaultSpots = [...baseSpots, ...themeShowcaseSpots];
const defaultEnhancements = [...baseEnhancements, ...baseGlobalEnhancements, ...themeShowcaseEnhancements];
const defaultVariants = baseCharacterVariants;

/** Kept separate from the runtime JSON package so source modules remain untouched. */
export const baseDatapackSource: Datapack = {
  name: 'AronaClicker',
  version: '1.0.3',
  inits: defaultInits,
  areas: defaultAreas,
  areaMaps: [...defaultAreaMaps,...baseAtlasMaps],
  spots: defaultSpots,
  enhancements: defaultEnhancements,
  items: [...baseItems, ...baseGearItems],
  characters: allCharacters,
  npcs: baseNpcs,
  characterVariants: defaultVariants,
  dropTables: baseDropTables,
  pics: basePics,
  charaProfiles: baseCharaProfiles,
  cultivateCurves: baseCultivateCurves,
  colorGroups: baseColorGroups,
  colorEquipments: baseColorEquipments,
  gears: baseGears,
  gearConfig: baseGearConfig,
  gachaPools: baseGachaPools,
  shops: baseShops,
  themes: baseThemes,
  triggerDefs: baseTriggers,
  passivePools: basePassivePools,
  passiveStories: [...basePassiveStories, ...baseAffectionSteps, ...themeShowcasePassiveStories],
  stories: [...baseStories, ...baseBondStories, ...baseAffectionStepStories],
  activeStories: [...baseActiveStories, ...baseBondStoryEntries],
  funcletDefs: [],
  resourceDefinitions: baseResourceDefinitions,
  extras: baseExtras,
};

// Match the declared reader's canonical order without mutating shared content arrays.
for (const table of DATAPACK_LIST_FIELDS) {
  const rows = baseDatapackSource[table];
  if (!rows || usesManifestOrder(table)) continue;
  Object.assign(baseDatapackSource, { [table]: [...rows].sort((a, b) => {
    const left = declarationKey(table, a)!;
    const right = declarationKey(table, b)!;
    return left < right ? -1 : left > right ? 1 : 0;
  }) });
}

export const baseDatapackExportAssets = [
  { sourceUrl: basePics[0].src, sourcePath: 'src/data/Hoshino.png', packagePath: 'images/Hoshino.png' },
  { sourceUrl: basePics[3].src, sourcePath: 'src/data/background-triangles.svg', packagePath: 'images/background-triangles.svg' },
  { sourceUrl: basePics[4].src, sourcePath: 'src/data/ba_triangles.svg', packagePath: 'images/ba_triangles.svg' },
  ...builtinPictureAssets.map(a=>({sourceUrl:a.sourceUrl,sourceSvg:a.picture.svg,packagePath:a.packagePath})),
] as const;
