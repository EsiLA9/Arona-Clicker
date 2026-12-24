import type { BackgroundLayerDef, ThemeDef } from '../../../engine/types/theme';
import type { UIContext } from '../../runtime/context';
import type { PanelState } from '../shared/app-shell';
import { resolveEntityPresentation } from '../presentation/entity-presentation';
import { getAreaReveal, getSpotReveal, getSpotYieldBreakdown } from '../tooltip/tooltip';
import { getForegroundInteractionStatus } from '../../workspace/foreground-interaction';
import { travelErrorText } from '../shared/errors';
import { safeImageUrl } from '../../presentation/next-surfaces';
import { isPicRef } from '../../../data-services/contracts/pic';
import type { NextVisualSource, NextVisualCandidate } from './next-visual-image';

import type { PaymentOptionView } from '../../../arona-clicker/services/economy/payment-service';
import type { SpotPaymentAction } from '../../../arona-clicker/contracts/world/spot-query';

export interface NextSpotPurchase {
  action: SpotPaymentAction;
  options: readonly PaymentOptionView[];
  enabled: boolean;
  blockedReason?: string;
}
export interface NextAreaSpot {
  id: string; name: string; description: string; level?: number; status: string;
  utilityKnown: boolean; owned: boolean; global?: boolean; image?: NextAreaImage;
  outputs?: readonly {resource:string;amount:number}[];
  purchase?: NextSpotPurchase;
}
export interface NextAreaImage { url: string; opacity: number }
export interface NextAreaModel {
  area?: { id: string; name: string; description: string; initName: string; utilityKnown:boolean; image?: NextAreaImage };
  sources: NextVisualSource[];
  overviewAllowed: boolean;
  destinations: { id: string; name: string; current: boolean; locked: boolean; reason?: string; method?: string }[];
  spots: NextAreaSpot[];
  stories: { id: string; title: string; blocked: boolean }[];
  map?: { areaId: string; blocked: boolean };
  collectedMapIndex?: number;
  collectedMapBlocked?: boolean;
}

type ForegroundState = Pick<PanelState, 'conversationVariantId' | 'storyGate' | 'storyReplay' | 'workspace' | 'workspaceNavigation' | 'areaMapSession'>;

function imageCandidates(layers: readonly BackgroundLayerDef[] | undefined, parentOpacity = 1): NextVisualCandidate[] {
  if (!Number.isFinite(parentOpacity) || parentOpacity <= 0 || parentOpacity > 1) return [];
  const candidates: NextVisualCandidate[] = [];
  for (const layer of layers ?? []) {
    if (layer.enabled === false || layer.kind !== 'image' || !isPicRef(layer.value)) continue;
    const alpha = layer.opacity ?? 1;
    if (!Number.isFinite(alpha) || alpha <= 0 || alpha > 1) continue;
    candidates.push({picId: layer.value, opacity: alpha * parentOpacity});
  }
  return candidates;
}

/** The existing authored hosts determine candidates, never the component's geometry. */
function illustration(theme: ThemeDef | null | undefined, kind: 'area' | 'spot', panorama=false): NextVisualCandidate[] {
  if (!theme) return [];
  const hosts=theme.presentation?.hosts;
  const host = hosts?.find(h => h.id === (kind === 'spot' ? 'card' : 'left.panel'));
  const authoredPanorama=panorama?hosts?.find(h=>h.id==='centerPanel.area.main'):undefined;
  return [...imageCandidates(authoredPanorama?.layers,authoredPanorama?.opacity??1),
    ...imageCandidates(host?.layers, host?.opacity ?? 1), ...imageCandidates(theme.background)];
}

function immediateImage(ctx: UIContext, candidates: readonly NextVisualCandidate[]): NextAreaImage | undefined {
  for (const {picId,opacity} of candidates) {
    const url = ctx.game.pics.urlOf(picId);
    if (safeImageUrl(url)) return {url,opacity};
  }
  return undefined;
}
function gateText(reason: 'StoryBlocked' | 'ChoicePending' | 'ConfirmationPending' | 'Busy'): string {
  switch (reason) {
    case 'StoryBlocked': return '剧情进行中，无法移动';
    case 'ChoicePending': return '请先选择剧情选项';
    case 'ConfirmationPending': return '请先确认当前操作';
    case 'Busy': return '正在处理其他操作';
  }
}

/** Read the current local area only; all admission decisions come from the
 * existing read model and the controller rechecks them before any command. */
export function buildNextAreaModel(ctx: UIContext, state: ForegroundState, options?:{parts?:readonly ('left'|'center'|'right')[]}): NextAreaModel {
  const wants=(part:'left'|'center'|'right')=>!options?.parts||options.parts.includes(part);
  const { game, view } = ctx;
  const result: NextAreaModel = { sources: [], overviewAllowed: false, destinations: [], spots: [], stories: [] };
  const current = view.currentAreaId ? game.world.areas.get(view.currentAreaId) : undefined;
  if (!current || current.initId !== view.activeInit) return result;

  const reveal = getAreaReveal(ctx, current);
  const presentation = reveal.nameKnown ? resolveEntityPresentation(ctx, 'area', current.id) : undefined;
  const known = reveal.nameKnown && reveal.utilityKnown;
  const areaCandidates = known ? illustration(presentation ? presentation.theme : current.theme, 'area') : [];
  const areaEntity = {kind:'area' as const,id:current.id};
  result.sources.push(
    {part:'area-cover',entity:areaEntity,candidates:areaCandidates},
    {part:'area-panorama',entity:areaEntity,candidates:known?illustration(presentation?presentation.theme:current.theme,'area',true):[]},
  );
  result.area = {
    id: current.id,
    name: reveal.nameKnown ? presentation?.name ?? current.name : '未知区域',
    description: known ? presentation?.description ?? current.description : '',
    utilityKnown:known,
    initName: ctx.nameOf('init', current.initId),
    image: immediateImage(ctx, areaCandidates),
  };
  result.overviewAllowed = getForegroundInteractionStatus(game, state, 'openAreaOverview').allowed;
  if(wants('left')) {
    result.destinations.push({ id: current.id, name: result.area.name, current: true, locked: false });

    const travelGate = getForegroundInteractionStatus(game, state, 'attemptAreaTravel');
    for (const id of new Set(game.reachableAreaIds())) {
      const area = game.world.areas.get(id);
      if (!area || area.id === current.id || area.initId !== current.initId) continue;
      const areaInfo = game.areaMap.getAreaInfo(id);
      if (!areaInfo.existenceKnown) continue;
      const travel = game.getAreaTravelStatus(id);
      result.destinations.push({
        id,
        name: areaInfo.nameKnown ? resolveEntityPresentation(ctx, 'area', id)?.name ?? area.name : '未知区域',
        current: false,
        locked: !travelGate.allowed || !travel.success,
        reason: !travelGate.allowed ? gateText(travelGate.reason) : !travel.success ? travelErrorText[travel.error] : undefined,
        method: travel.success ? travel.method : undefined,
      });
    }

  }
  if(wants('center')||wants('right')) for (const id of new Set(game.world.spotsOfArea(current.id))) {
    const spot = game.world.spots.get(id);
    // Physical affiliation remains local even when its progress is shared globally.
    if (!spot || spot.areaId !== current.id) continue;
    const info = getSpotReveal(ctx, spot);
    if (info.stage === 'invisible') continue;
    const nameKnown = info.nameKnown;
    const utilityKnown = nameKnown && info.utilityKnown;
    const display = nameKnown ? resolveEntityPresentation(ctx, 'spot', id) : undefined;
    const owned = info.stage === 'owned';
    const level = view.spotLevels[id] ?? 0;
    const action: SpotPaymentAction = owned ? 'upgrade' : 'unlock';
    const max = utilityKnown ? game.spot.getEffectiveMaxLevel(id) : undefined;
    const atCap = utilityKnown && owned && max !== undefined && level >= max;
    // One authoritative quote per row; no forward simulation or inferred unit cost.
    const options = utilityKnown && !atCap ? game.spot.getPaymentOptions(id, action) : [];
    const levelCondition = utilityKnown && owned ? spot.levelUpgrades?.find(row=>row.level===level+1)?.condition : undefined;
    const levelConditionMet = !levelCondition || game.conditionSystem.evaluateGroup(levelCondition,game.state);
    const enabled = result.overviewAllowed && levelConditionMet && (owned || info.stage === 'purchaseable')
      && options.some(option => option.status === 'available');
    // The formal command rechecks this existing authored level condition and quote.
    const blockedReason = !result.overviewAllowed ? '请先完成当前剧情操作'
      : !owned && info.stage !== 'purchaseable' ? '尚未解锁' : !levelConditionMet ? '升级条件未满足'
        : options.some(option=>option.status==='available') ? undefined
          : options.some(option=>option.status==='insufficient') ? '支付材料不足' : '支付条件未满足';
    const spotCandidates = utilityKnown ? illustration(display ? display.theme : spot.theme, 'spot') : [];
    result.sources.push({part:'spot:'+spot.id,entity:{kind:'spot',id:spot.id},candidates:spotCandidates});
    result.spots.push({
      id,
      name: nameKnown ? display?.name ?? spot.name : '未知设施',
      description: utilityKnown ? display?.description ?? spot.description : '',
      level: utilityKnown ? level : undefined,
      status: (spot.global && utilityKnown ? '全局共享 · ' : '') + (atCap ? '已满级' : owned ? '已启用' : !utilityKnown ? '信息未揭示' : info.stage === 'purchaseable' ? '可解锁' : '尚未解锁'),
      utilityKnown, owned, global: utilityKnown && spot.global || undefined,
      image: immediateImage(ctx, spotCandidates),
      outputs: utilityKnown ? getSpotYieldBreakdown(ctx,spot).outputs : undefined,
      purchase: utilityKnown && options.length ? {action,options,enabled,blockedReason} : undefined,
    });
  }

  if(wants('left')||wants('center')){
    result.stories = game.story.getAreaStoryDeliveries(current.id).map(delivery => ({
      id: delivery.id ?? delivery.entryId,
      title: delivery.title,
      blocked: !result.overviewAllowed || game.story.isBlockingInteraction(delivery.owner),
    }));
    const mapGate = getForegroundInteractionStatus(game, state, 'openAreaMap');
    const mapRouteAllowed = !state.workspace && (!state.workspaceNavigation
      || state.workspaceNavigation.current.kind === 'game' || state.workspaceNavigation.current.kind === 'area');
    const mapBlocked = !mapGate.allowed || !mapRouteAllowed || !!state.areaMapSession;
    const map = game.areaMap.getEntryView(current.id);
    if (map.ready) result.map = { areaId: current.id, blocked: mapBlocked };
    else {
      const index = game.areaMap.getCollectedMapEntries().findIndex(entry => entry.available);
      if (index >= 0) { result.collectedMapIndex = index; result.collectedMapBlocked = mapBlocked; }
    }
  }
  return result;
}
