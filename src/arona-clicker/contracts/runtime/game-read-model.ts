import type { OwnedOfflineActivation } from './offline-production';
import type { CommerceHistory } from '../economy/commerce-history';
import type { PlayerState } from '../../types/state';
import type { GameView } from './view';
import type { TravelResult, StoryView } from './results';
import type { DevLogEntry } from '../../../engine/core/dev-log';
import type { ContentCatalogQueryPort } from './content-catalog';
import type { AreaMapQueryPort } from '../world/area-map-query';
import type { RuntimeContentBrowserQueryPort } from '../../../data-services/contracts/runtime-content-browser';
import type { ValueQueryPort } from './value-query';
import type { ConditionQueryPort } from './condition-query';
import type { GameNumQueryPort } from '../../../engine/contracts/game-num-query';
import type { AffectorQueryPort } from './affector-query';
import type { AvailabilityQueryPort } from '../character/availability-query';
import type { GachaQueryPort } from '../economy/gacha-query';
import type { SpotFunctionalityQueryPort } from '../../../engine/contracts/spot-functionality-query';
import type { StatsQueryContext } from '../../../engine/contracts/stats';
import type { PicQueryPort } from '../presentation/pic-query';
import type { SpotQueryPort } from '../world/spot-query';
import type { RosterQueryPort } from '../character/roster-query';
import type { ColorQueryPort } from '../progression/color-query';
import type { ColorEquipmentQueryPort } from '../progression/color-equipment-query';
import type { GearQueryPort } from '../progression/gear-query';
import type { StoryQueryPort } from '../story/story-query';
import type { WorldCatalogQueryPort } from '../world/world-catalog';
import type { ShopQueryPort } from '../economy/shop-query';
import type { EntityPresentationQueryPort } from '../presentation/entity-presentation-query';
import type { AchievementViewItem } from './achievement-query';
import type { OperationObservation } from '../operation/operation-observation';
import type { OperationViewQuery } from '../operation/operation-view';
import type { MapRun } from '../map/map-run';
import type { MapRunQuery } from './map-run-query';
import type { UserThemeState } from '../../types/user-theme';

export interface UserThemeReadPort {
  get():Readonly<UserThemeState>;
  capability():{active:boolean;sources:readonly string[]};
}

/** UI 可读取的 AronaClicker 运行时快照与查询能力。 */
export interface GameReadModel {
  getCurrentOfflineActivation?(): OwnedOfflineActivation | null;
  /** Existence of one effective declaration; does not expose the underlying table. */
  hasRuntimeDefinition?(table: string, key: string): boolean;
  readonly areaMap: AreaMapQueryPort;
  readonly state: Readonly<PlayerState>;
  readonly registry: ContentCatalogQueryPort;
  /** 当前 Registry 的只读有效内容图鉴；不包含 PackCatalog / 编辑态 Draft。 */
  readonly runtimeContentBrowser: RuntimeContentBrowserQueryPort;
  readonly world: WorldCatalogQueryPort;
  readonly valueSystem: ValueQueryPort;
  readonly conditionSystem: ConditionQueryPort;
  readonly gameNumSystem: GameNumQueryPort;
  readonly affectorEngine: AffectorQueryPort;
  readonly rosterSystem: RosterQueryPort;
  readonly availabilityService: AvailabilityQueryPort;
  readonly colorSystem: ColorQueryPort;
  readonly entityPresentation?: EntityPresentationQueryPort;
  readonly colorEquipmentSystem: ColorEquipmentQueryPort;
  readonly gearSystem: GearQueryPort;
  readonly gachaService: GachaQueryPort;
  readonly spotFunctionalitySystem: SpotFunctionalityQueryPort;
  readonly shopService: ShopQueryPort;
  readonly statsService: StatsQueryContext;
  readonly pics: PicQueryPort;
  readonly userThemeService: UserThemeReadPort;
  readonly story: StoryQueryPort;
  readonly spot: SpotQueryPort;
  getEnhancementPurchaseQuote(enhancementId:string): import('../economy/payment').PaymentAuthorization|null;
  /** Read-only Gameplay B projection; excludes EventRun and all mutation commands. */
  readonly operationEntry: OperationViewQuery;
  /** Detached read-only MapRun and current Encounter projection. */
  readonly mapRun: MapRunQuery;
  /** Latest settled display per commerce kind; never grants permission to replay a confirmation. */
  getRecentCommerce(): CommerceHistory;
  getView(): GameView;
  getAchievementView(): readonly AchievementViewItem[];
  availableAreaIds(areaId: string): string[];
  /** Current navigation destinations: direct exits and valid explored routes. */
  reachableAreaIds(): string[];
  /** Pure snapshot of normal player travel admission; never performs travel. */
  getAreaTravelStatus(areaId: string): TravelResult;
  getStoryView(owner: string): StoryView | null;
  getDevLogs(): readonly DevLogEntry[];
  getOperationObservations(options?: { readonly limit?: number }): readonly OperationObservation[];
  getOperationObservation(captureId: string): OperationObservation | null;
}
