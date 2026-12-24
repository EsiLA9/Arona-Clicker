import type { GameReadModel } from '../../../arona-clicker/contracts/runtime/runtime';
import type { GameView } from '../../../arona-clicker/contracts/runtime/view';
import type { ViewFormatting } from '../../presentation/view-format';
import type { EntityPresentationReadContext } from '../presentation/entity-presentation';

export type TooltipFormatting = Pick<ViewFormatting,'escapeHtml'|'formatNumber'|'nameOf'>;
type Read<G extends keyof GameReadModel> = { game: Pick<GameReadModel,G> };
type View<V extends keyof GameView> = { view: Pick<GameView,V> };
type World<W extends keyof GameReadModel['world']> = { world: Pick<GameReadModel['world'],W> };

export type ConditionReadContext = Read<'state'|'conditionSystem'>;
export type EnhancementRevealContext = ConditionReadContext & View<'unlockedEnhancements'>;
export type SpotRevealContext = ConditionReadContext & Read<'spot'> & View<'spotLevels'>;
export type InitRevealContext = ConditionReadContext & View<'unlockedInits'|'resources'>;
export type AreaRevealContext = Read<'areaMap'> & View<'visitedAreas'>;
export type StoryRevealContext = ConditionReadContext & View<'storyLog'>;
export type RevealTextContext = ConditionReadContext & TooltipFormatting;
export type YieldContext = Read<'state'> & { game: { gameNumSystem: Pick<GameReadModel['gameNumSystem'],'evaluateSpotYields'> } };
export type ResourceTooltipContext = TooltipFormatting & View<'resources'|'activeInit'> & {
  game: Read<'state'>['game'] & {
    gameNumSystem: Pick<GameReadModel['gameNumSystem'],'evaluateResourceGain'>;
    statsService: Pick<GameReadModel['statsService'],'evaluate'>;
    registry: Pick<GameReadModel['registry'],'resourceDefinitions'>;
  };
};
export type SpotTooltipContext = RevealTextContext & SpotRevealContext & YieldContext & EntityPresentationReadContext
  & Read<'spotFunctionalitySystem'> & World<'effectiveSpotTags'|'tagName'|'tagDescription'|'tagNameForSpotTag'|'tagDescriptionForSpotTag'>;
export type EnhancementTooltipContext = RevealTextContext & EnhancementRevealContext & EntityPresentationReadContext
  & Read<'affectorEngine'> & World<'tagName'>;
export type AreaTooltipContext = RevealTextContext & AreaRevealContext & YieldContext & EntityPresentationReadContext
  & Read<'world'|'getAreaTravelStatus'> & View<'currentAreaId'|'spotLevels'>;
export type InitTooltipContext = TooltipFormatting & InitRevealContext & EntityPresentationReadContext
  & View<'activeInit'> & World<'areas'|'areasOfInit'|'spotsOfArea'>;
export type ItemTooltipContext = RevealTextContext & View<'inventory'>;
export type CodexTooltipContext = TooltipFormatting & Read<'registry'|'state'>;
export type MapTooltipContext = TooltipFormatting & { game: { mapRun: Pick<GameReadModel['mapRun'],'getWorkspaceView'> } };
export type TooltipReadContext = ResourceTooltipContext & SpotTooltipContext & EnhancementTooltipContext
  & AreaTooltipContext & InitTooltipContext & ItemTooltipContext & CodexTooltipContext & MapTooltipContext
  & World<'spots'|'inits'|'areas'>;
