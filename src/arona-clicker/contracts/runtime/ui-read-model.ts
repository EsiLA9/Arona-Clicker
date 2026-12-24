import type { GameReadModel } from './game-read-model';
import type { PackCatalogReadModel, PackCatalogCommands } from './runtime';
import type { ContentCatalogQueryPort } from './content-catalog';
import type { ConditionQueryPort } from './condition-query';
import type { Condition } from '../../../engine/contracts/expression';
import type { ConditionState } from '../../../engine/contracts/state-query';
import type { EntityPresentationQueryPort } from '../presentation/entity-presentation-query';

export const definitionTables = [
  'inits', 'areas', 'spots', 'maps', 'areaMaps', 'operationEvents', 'operationLocations', 'operationActions',
  'studentOperationProfiles', 'operationStrategyProfiles', 'operationCardPools', 'enhancements', 'activeStories',
  'passiveStories', 'stories', 'storyDirectories', 'items', 'dropTables', 'milestones', 'milestoneListeners',
  'achievements', 'funcletDefs', 'characters', 'resourceDefinitions', 'pics', 'charaProfiles', 'passivePools',
  'characterVariants', 'cultivateCurves', 'colorGroups', 'colorEquipments', 'themeDesigns', 'favoriteItems',
  'uniqueWeapons', 'traits', 'gears', 'gachaPools', 'shops', 'storyEntries',
] as const;

export interface UiRegistryQuery extends ContentCatalogQueryPort {
  readonly loadedModNames:ReadonlySet<string>;
  spotsOfArea(areaId:string):string[];
}
export interface UiConditionQuery extends ConditionQueryPort {
  evaluate(condition:Condition,state:ConditionState):boolean;
}
export interface RuntimeUiReadModel extends GameReadModel, Partial<PackCatalogReadModel> {
  readonly hasSavedCheckpoint:boolean;
  readonly packEditing:{readonly canCreate:boolean;readonly canReviseMetadata:boolean;readonly canCopyAuthorPack:boolean;readonly canExportAuthorArchive:boolean};
  readonly running:boolean;
  readonly registry:UiRegistryQuery;
  readonly conditionSystem:UiConditionQuery;
  getWorldGeneration():string;
  hasRuntimeDefinition(table:string,key:string):boolean;
}
/** Only the existence check needs tables outside the projected UI catalog.
 * These are read-only indexes, not registry mutators or owner services. */
export type UiReadRegistrySource=UiRegistryQuery & Readonly<Record<typeof definitionTables[number],Pick<ReadonlyMap<string,unknown>,'has'>>>;
export type RuntimeUiReadSource=Omit<GameReadModel,'registry'|'conditionSystem'|'entityPresentation'>
  & {readonly registry:UiReadRegistrySource;readonly conditionSystem:UiConditionQuery;readonly entityPresentation:EntityPresentationQueryPort;
    readonly running:boolean;readonly inits:{getRuntimeGeneration():number};readonly hasSavedCheckpoint?:boolean;readonly instanceId?:number}
  & Partial<PackCatalogReadModel & Pick<PackCatalogCommands,'createEmptyEditingPack'|'updateEditingPackMetadata'|'createAuthorEditingPack'|'exportAuthorArchive'>>;
