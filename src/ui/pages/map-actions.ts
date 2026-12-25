import type { GameplayBActionHost, OperationFocusTarget } from './gameplay-b-action-port';
import type { MapRunEncounterCommitCommand, MapRunEncounterDraftToken, MapRunShopDraftToken } from '../../arona-clicker/contracts/map/map-run';
import type { MapEntrySourceBinding } from '../workspace/panel-state';
import { escapeHtml } from '../runtime/context';
import { withSurfaceStyles } from '../utilities/surface-styles';

function mapEntrySourceAvailable(ctrl: GameplayBActionHost, source: MapEntrySourceBinding | undefined, mapId: string): boolean {
  if (!source || source.mapId !== mapId) return false;
  const spot = ctrl.game.world.spots.get(source.spotId);
  if (!spot || spot.areaId !== ctrl.game.getView().currentAreaId
    || !ctrl.spotUtilityKnown(spot)) return false;
  const functionality = ctrl.game.spotFunctionalitySystem.functionalitiesOf(spot, ctrl.game.state)
    .find(fn => fn.id === source.functionalityId && fn.kind === 'mapEntry' && fn.mapId === mapId);
  return !!functionality && (!functionality.condition
    || ctrl.game.conditionSystem.evaluateGroup(functionality.condition, ctrl.game.state));
}

function mapFunctionAvailable(ctrl: GameplayBActionHost, target: HTMLElement, mapId: string): boolean {
  return mapEntrySourceAvailable(ctrl, {
    spotId: target.dataset.mapEntrySpot ?? '',
    functionalityId: target.dataset.mapEntryFunctionality ?? '',
    mapId: target.dataset.mapEntryMapId ?? '',
  }, mapId);
}

function mapEntryGateReason(ctrl: GameplayBActionHost, ignoreCurrentModal = false): string | null {
  if (ctrl.game.story.isBlockingInteraction()) return '请先完成当前剧情或对话。';
  if (ctrl.panelState.sendGate || ctrl.panelState.storyGate || ctrl.panelState.openingBanner) return '请先完成当前对话。';
  if (!ignoreCurrentModal && ctrl.modal.isOpen()) return '请先完成当前确认。';
  if (ctrl.panelState.workspace || ctrl.panelState.service !== 'game') return '当前页面无法进入地图准备。';
  return null;
}

function onMapRoute(ctrl: GameplayBActionHost, runId: string): boolean {
  const route = ctrl.panelState.workspaceNavigation?.current;
  return !ctrl.panelState.workspace && ctrl.panelState.service === 'game'
    && route?.kind === 'map' && route.runId === runId;
}

function getActiveMapRunForRoute(ctrl: GameplayBActionHost, runId: string, ignoreCurrentModal = false) {
  const route = ctrl.panelState.workspaceNavigation?.current;
  const onEntryRoute = !ctrl.panelState.workspace && ctrl.panelState.service === 'game'
    && route?.kind === 'map-entry';
  if (!onMapRoute(ctrl, runId) && !onEntryRoute) return null;
  const run = ctrl.game.mapRun.getSnapshot();
  if (!run || run.runId !== runId || run.status !== 'inProgress') return null;
  if (onMapRoute(ctrl, runId)) return run;
  if (!onEntryRoute || route.kind !== 'map-entry' || route.mapId !== run.mapId
    || !mapEntrySourceAvailable(ctrl, ctrl.panelState.mapEntrySource, run.mapId)
    || mapEntryGateReason(ctrl, ignoreCurrentModal)) return null;
  return run;
}

function restoreMapControlFocus(ctrl: GameplayBActionHost, focusKey: string): void {
  ctrl.root.querySelector<HTMLButtonElement>(`[data-map-focus-key="${focusKey}"]:not(:disabled)`)?.focus();
}

function openMapRestartConfirmation(ctrl: GameplayBActionHost, runId: string): void {
  if (!getActiveMapRunForRoute(ctrl, runId)) return;
  const openedFromEntry = ctrl.panelState.workspaceNavigation?.current.kind === 'map-entry';
  let confirmed = false;
  ctrl.modal.open({
    title: '重新游戏',
    body: '<p>这会重新开始整张地图，从起点重新出发，并重置当前地图进度、队伍 HP 和本局资源。已经写入长期档案的变化不会回滚。</p>',
    footer: '<button type="button" class="modal-close">取消</button><button type="button" class="primary-button" data-modal-action="restart-map-run">重新游戏</button>',
    onClose: () => { if (!confirmed) restoreMapControlFocus(ctrl, 'map-restart'); },
    onAction: action => {
      if (action !== 'restart-map-run') return;
      const current = getActiveMapRunForRoute(ctrl, runId, true);
      confirmed = true;
      ctrl.modal.close();
      if (!current) {
        ctrl.toast.show('地图进度已变化，请重新打开当前路线。', 'info');
        return;
      }
      if (openedFromEntry) ctrl.panelState.mapEntrySubmitting = true;
      try {
        const restarted = ctrl.commands.restartMap(runId);
        ctrl.replaceWorkspaceRoute({ kind: 'map', runId: restarted.runId });
        ctrl.render();
        restoreMapControlFocus(ctrl, 'map-restart');
      } catch {
        ctrl.toast.show('整张地图未能重新开始，当前进度仍保留。', 'error');
        if (openedFromEntry) {
          ctrl.panelState.mapEntrySubmitting = false;
          ctrl.render();
          restoreMapControlFocus(ctrl, 'map-restart');
        }
      } finally {
        ctrl.panelState.mapEntrySubmitting = false;
      }
    },
  });
}

function openMapAbandonConfirmation(ctrl: GameplayBActionHost, runId: string): void {
  const run = getActiveMapRunForRoute(ctrl, runId);
  if (!run) return;
  const openedFromEntry = ctrl.panelState.workspaceNavigation?.current.kind === 'map-entry';
  let confirmed = false;
  ctrl.modal.open({
    title: '放弃当前地图',
    body: openedFromEntry
      ? '<p>这会清除当前地图进度和本局资源，并留在这张地图的准备页。不会自动开始下一局；已经写入长期档案的变化不会回滚。</p>'
      : '<p>这会丢弃当前整张地图的进度和本局资源，并返回进入地图前的位置。之后可以从地图入口重新开始；已经写入长期档案的变化不会回滚。</p>',
    footer: '<button type="button" class="modal-close">继续游戏</button><button type="button" class="primary-button map-workspace__danger-confirm" data-modal-action="abandon-map-run">放弃游戏</button>',
    onClose: () => { if (!confirmed) restoreMapControlFocus(ctrl, 'map-abandon'); },
    onAction: action => {
      if (action !== 'abandon-map-run') return;
      const current = getActiveMapRunForRoute(ctrl, runId, true);
      confirmed = true;
      ctrl.modal.close();
      if (!current) {
        ctrl.toast.show('地图进度已变化，请重新打开当前路线。', 'info');
        return;
      }
      try {
        if (openedFromEntry) ctrl.panelState.mapEntrySubmitting = true;
        ctrl.commands.abandonMap(runId);
        if (openedFromEntry) {
          ctrl.panelState.mapEntrySubmitting = false;
          ctrl.render();
          ctrl.root.querySelector<HTMLButtonElement>('[data-map-entry-focus-key="primary"]:not(:disabled)')?.focus();
        } else {
          ctrl.returnFromMapWorkspace(runId);
          ctrl.render();
          [...ctrl.root.querySelectorAll<HTMLButtonElement>('[data-map-entry-open]')]
            .find(button => button.dataset.mapEntryMapId === current.mapId)?.focus();
        }
      } catch {
        ctrl.toast.show('地图游戏未能放弃，当前进度仍保留。', 'error');
        if (openedFromEntry) {
          ctrl.panelState.mapEntrySubmitting = false;
          ctrl.render();
          restoreMapControlFocus(ctrl, 'map-abandon');
        }
      } finally {
        ctrl.panelState.mapEntrySubmitting = false;
      }
    },
  });
}

function readMapDraftToken(target: HTMLElement): MapRunEncounterDraftToken | null {
  const nodeId = target.dataset.mapDraftNodeId;
  const activityId = target.dataset.mapDraftActivityId;
  const round = Number(target.dataset.mapDraftRound);
  const draftVersion = Number(target.dataset.mapDraftVersion);
  if (!nodeId || !Number.isSafeInteger(round) || round < 1
    || !Number.isSafeInteger(draftVersion) || draftVersion < 0) return null;
  return {
    nodeId,
    ...(activityId ? { activityId } : {}),
    round,
    draftVersion,
  };
}

function readMapShopDraftToken(target: HTMLElement): MapRunShopDraftToken | null {
  const nodeId = target.dataset.mapShopNodeId;
  const activityId = target.dataset.mapShopActivityId;
  const draftVersion = Number(target.dataset.mapShopDraftVersion);
  const baseStep = Number(target.dataset.mapBaseStep);
  if (!nodeId || !activityId || !Number.isSafeInteger(draftVersion) || draftVersion < 0 || !Number.isSafeInteger(baseStep) || baseStep < 0) return null;
  return { nodeId, activityId, draftVersion, baseStep };
}

function mapCommandErrorText(error: unknown): string {
  const detail = error instanceof Error ? error.message : '';
  if (/StepConflict/.test(detail)) return '该步已按另一选择结算，已显示当前地图。';
  if (/StepExpired|FutureStep|WrongRun|stale|version is stale/i.test(detail)) return '行动状态已更新，请检查当前准备和目标后重试。';
  if (/target|目标/i.test(detail)) return '目标已失效，请重新选择当前合法目标。';
  if (/useCondition|inventory|Consumable|Item.*(?:missing|not|no longer)/i.test(detail)) return '道具条件或库存已变化，请重新检查。';
  if (/PlayerCost|resource cost|afford|resource balance/i.test(detail)) return '本轮费用或资源余额不足，请调整行动后重试。';
  return '地图行动暂时无法完成；请检查当前行动状态后重试。';
}

function refreshMapWorkspacePreservingActionFocus(ctrl: GameplayBActionHost, runId: string, source: HTMLElement): void {
  const focusKey = source.dataset.mapFocusKey;
  const focusRegionKey = source.closest<HTMLElement>('[data-map-region-key]')?.dataset.mapRegionKey;
  ctrl.requestMapWorkspaceRefresh(runId);
  if (!focusKey) return;
  const region = [...ctrl.root.querySelectorAll<HTMLElement>('[data-map-workspace-region]')]
    .find(candidate => candidate.dataset.mapRunId === runId);
  const replacement = [...(region?.querySelectorAll<HTMLElement>('[data-map-focus-key]') ?? [])]
    .find(candidate => candidate.dataset.mapFocusKey === focusKey
      && !candidate.closest('[data-map-hand-picker]:not(.is-open):not(:popover-open)')
      && !(candidate instanceof HTMLButtonElement && candidate.disabled));
  if (replacement) {
    replacement.focus({ preventScroll: true });
    return;
  }
  const sourceFallback = focusKey === 'ability-clear'
    ? region?.querySelector<HTMLElement>('[data-map-ability-draft]:not(:disabled)')
    : focusKey === 'item-clear'
      ? region?.querySelector<HTMLElement>('[data-map-item-draft]:not(:disabled)')
      : null;
  const focusRegion = focusRegionKey
    ? [...(region?.querySelectorAll<HTMLElement>('[data-map-region-key]') ?? [])]
      .find(candidate => candidate.dataset.mapRegionKey === focusRegionKey)
    : undefined;
  const additionalTargetFallback = focusKey.includes('additional-target-clear:')
    ? focusRegion?.querySelector<HTMLButtonElement>(
      '[data-map-target-additional], [data-map-target-enemy-additional], [data-map-ability-target-additional], [data-map-item-target-additional]',
    )
    : null;
  const stateHeading = region?.querySelector<HTMLElement>('[data-map-run-result="failure"] [data-map-focus-heading], [data-map-encounter-state="active"] [data-map-focus-heading]');
  (sourceFallback ?? additionalTargetFallback ?? stateHeading)?.focus({ preventScroll: true });
}

function closeMapHandPicker(picker: HTMLElement): void {
  if (picker.matches(':popover-open')) picker.hidePopover();
  else picker.classList.remove('is-open');
  for (const card of picker.closest('.map-workspace__unit-card-stack')?.querySelectorAll<HTMLElement>('[data-map-hand-stack-toggle]') ?? []) {
    card.setAttribute('aria-expanded', 'false');
  }
}

/** Map Entry and Map commands share the existing Spot action delegation, with route-only entry and region-only commands. */
export function handleMapClick(ctrl: GameplayBActionHost, event: MouseEvent): boolean {
  const rawTarget = event.target;
  if (!(rawTarget instanceof Element)) return false;
  const stackToggle = rawTarget.closest<HTMLElement>('[data-map-hand-stack-toggle]');
  for (const picker of ctrl.root.querySelectorAll<HTMLElement>('[data-map-hand-picker]')) {
    const open = picker.matches(':popover-open') || picker.classList.contains('is-open');
    if (!open) continue;
    if (stackToggle?.dataset.pickerId === picker.id) {
      closeMapHandPicker(picker);
      return true;
    }
    if (!picker.contains(rawTarget)) {
      closeMapHandPicker(picker);
    }
  }
  const target = rawTarget.closest<HTMLElement>(
    '[data-map-entry-open], [data-map-entry-start], [data-map-entry-continue-run], [data-map-entry-leave], [data-map-back-to-entry], [data-map-back], [data-map-restart], [data-map-abandon], [data-map-show-map], [data-map-complete-encounter], [data-map-hand-stack-toggle], [data-map-action-swap], [data-map-player-command], [data-map-target], [data-map-target-clear], [data-map-target-enemy], [data-map-target-enemy-clear], [data-map-target-additional], [data-map-target-additional-clear], [data-map-target-enemy-additional], [data-map-ability-target-additional], [data-map-ability-target-additional-clear], [data-map-item-target-additional], [data-map-item-target-additional-clear], [data-map-ability-draft], [data-map-item-draft], [data-map-ability-target], [data-map-item-target], [data-map-ability-clear], [data-map-item-clear], [data-map-clear-override], [data-map-commit], [data-map-shop-offer], [data-map-shop-leave]',
  );
  if (!target) return false;
  if (target instanceof HTMLButtonElement && target.disabled) return true;

  const surface = target.hasAttribute('data-map-entry-open') ? 'map-entry'
    : target.matches('[data-map-entry-start], [data-map-entry-continue-run], [data-map-restart]') ? 'map'
    : undefined;
  if (!surface) return handleLoadedMapClick(ctrl, target);
  withSurfaceStyles(ctrl, surface, target, () => {
    if (!target.matches(':disabled')) handleLoadedMapClick(ctrl, target);
  });
  return true;
}

function handleMapEntryClick(ctrl:GameplayBActionHost,target:HTMLElement):boolean {
  if (target.hasAttribute('data-map-entry-open')) {
    const mapId = target.dataset.mapEntryOpen;
    const source: MapEntrySourceBinding = {
      spotId: target.dataset.mapEntrySpot ?? '',
      functionalityId: target.dataset.mapEntryFunctionality ?? '',
      mapId: target.dataset.mapEntryMapId ?? '',
    };
    const gateReason = mapEntryGateReason(ctrl);
    if (!mapId || mapId !== source.mapId || !mapFunctionAvailable(ctrl, target, mapId) || gateReason) {
      if (gateReason) ctrl.toast.show(gateReason, 'info');
      return true;
    }
    const currentRoute = ctrl.panelState.workspaceNavigation?.current;
    if (currentRoute?.kind === 'map-entry' && currentRoute.mapId === mapId) return true;
    ctrl.enterMapEntry(source);
    ctrl.render();
    return true;
  }

  if (target.hasAttribute('data-map-entry-leave')) {
    const source = ctrl.panelState.mapEntrySource;
    if (ctrl.returnFromMapEntry()) {
      ctrl.render();
      if (source) {
        [...ctrl.root.querySelectorAll<HTMLButtonElement>('[data-map-entry-open]')]
          .find(button => button.dataset.mapEntrySpot === source.spotId
            && button.dataset.mapEntryFunctionality === source.functionalityId
            && button.dataset.mapEntryMapId === source.mapId)?.focus();
      }
    }
    return true;
  }

  if (target.hasAttribute('data-map-entry-start')) {
    const mapId = target.dataset.mapEntryStart;
    const route = ctrl.panelState.workspaceNavigation?.current;
    const source = ctrl.panelState.mapEntrySource;
    const gateReason = mapEntryGateReason(ctrl);
    if (!mapId || route?.kind !== 'map-entry' || route.mapId !== mapId
      || !mapEntrySourceAvailable(ctrl, source, mapId) || gateReason
      || ctrl.panelState.mapEntrySubmitting) {
      if (gateReason) ctrl.toast.show(gateReason, 'info');
      ctrl.render();
      return true;
    }
    const currentView = ctrl.game.mapRun.getEntryView(mapId);
    if (currentView.mode !== 'fresh') {
      ctrl.toast.show(currentView.reason === 'party-ineligible' ? '固定队伍暂不满足准入条件。' : '地图进度已变化，请重新检查准备页。', 'info');
      ctrl.render();
      return true;
    }
    ctrl.panelState.mapEntrySubmitting = true;
    try {
      const latestView = ctrl.game.mapRun.getEntryView(mapId);
      if (latestView.mode !== 'fresh' || !mapEntrySourceAvailable(ctrl, source, mapId)
        || mapEntryGateReason(ctrl) || ctrl.panelState.workspaceNavigation?.current.kind !== 'map-entry') {
        ctrl.toast.show('地图准入或入口状态已变化，请重新检查准备页。', 'info');
        ctrl.render();
        return true;
      }
      const run = ctrl.commands.startMap(mapId);
      ctrl.replaceWorkspaceRoute({ kind: 'map', runId: run.runId });
      ctrl.render();
    } catch {
      ctrl.toast.show('地图暂时无法开始，请检查队伍准入和当前入口。', 'error');
      ctrl.render();
    } finally {
      ctrl.panelState.mapEntrySubmitting = false;
    }
    return true;
  }

  if (target.hasAttribute('data-map-entry-continue-run')) {
    const runId = target.dataset.mapEntryContinueRun;
    const route = ctrl.panelState.workspaceNavigation?.current;
    const mapId = route?.kind === 'map-entry' ? route.mapId : undefined;
    const source = ctrl.panelState.mapEntrySource;
    const gateReason = mapEntryGateReason(ctrl);
    const view = mapId ? ctrl.game.mapRun.getEntryView(mapId) : null;
    const run = ctrl.game.mapRun.getSnapshot();
    if (!runId || !mapId || route?.kind !== 'map-entry' || !view || view.mode !== 'resume'
      || view.progress?.runId !== runId || !run || run.runId !== runId || run.mapId !== mapId || run.status !== 'inProgress'
      || !mapEntrySourceAvailable(ctrl, source, mapId) || gateReason) {
      if (gateReason) ctrl.toast.show(gateReason, 'info');
      ctrl.render();
      return true;
    }
    ctrl.replaceWorkspaceRoute({ kind: 'map', runId });
    ctrl.render();
    return true;
  }

  if (target.hasAttribute('data-map-back-to-entry')) {
    const runId = target.dataset.mapBackToEntry;
    const run = runId ? getActiveMapRunForRoute(ctrl, runId) : null;
    if (run && ctrl.panelState.mapEntrySource && ctrl.returnMapToEntry(run.runId, run.mapId)) {
      ctrl.render();
      ctrl.root.querySelector<HTMLButtonElement>('[data-map-entry-focus-key="primary"]:not(:disabled)')?.focus();
    } else if (run && ctrl.returnFromMapWorkspace(run.runId)) {
      ctrl.render();
    }
    return true;
  }

  if (target.hasAttribute('data-map-restart')) {
    const runId = target.dataset.mapRestart;
    if (runId) openMapRestartConfirmation(ctrl, runId);
    return true;
  }

  if (target.hasAttribute('data-map-abandon')) {
    const runId = target.dataset.mapAbandon;
    if (runId) openMapAbandonConfirmation(ctrl, runId);
    return true;
  }

  if (target.hasAttribute('data-map-back')) {
    const runId = target.dataset.mapBack;
    if (runId && onMapRoute(ctrl, runId) && ctrl.returnFromMapWorkspace(runId)) ctrl.render();
    return true;
  }

  return false;
}

function handleMapRunControls(ctrl:GameplayBActionHost,target:HTMLElement,runId:string):boolean {
    if (target.hasAttribute('data-map-show-map')) {
      ctrl.toggleMapOverview(runId);
    } else if (target.hasAttribute('data-map-hand-stack-toggle')) {
      const pickerId = target.dataset.pickerId;
      const picker = pickerId ? ctrl.root.querySelector<HTMLElement>(`#${CSS.escape(pickerId)}`) : null;
      if (!picker) return true;
      const nativePopover = typeof picker.showPopover === 'function';
      if (nativePopover && picker.dataset.mapPopoverBound !== 'true') {
        picker.addEventListener('toggle', () => {
          const open = picker.matches(':popover-open');
          const stack = picker.closest('.map-workspace__unit-card-stack');
          for (const card of stack?.querySelectorAll<HTMLElement>('[data-map-hand-stack-toggle]') ?? []) {
            card.setAttribute('aria-expanded', String(open && card.dataset.actionId === picker.dataset.triggerActionId && card.dataset.actionKind === picker.dataset.triggerActionKind));
          }
        });
        picker.dataset.mapPopoverBound = 'true';
      }
      const wasOpen = nativePopover ? picker.matches(':popover-open') : picker.classList.contains('is-open');
      for (const card of target.closest('.map-workspace__unit-card-stack')?.querySelectorAll<HTMLElement>('[data-map-hand-stack-toggle]') ?? []) {
        card.setAttribute('aria-expanded', 'false');
      }
      if (wasOpen) {
        if (nativePopover) picker.hidePopover();
        else picker.classList.remove('is-open');
      } else {
        picker.dataset.triggerActionId = target.dataset.actionId ?? '';
        picker.dataset.triggerActionKind = target.dataset.actionKind ?? '';
        if (nativePopover) picker.showPopover();
        else picker.classList.add('is-open');
        const anchor = target.getBoundingClientRect();
        const bounds = picker.getBoundingClientRect();
        const width = bounds.width;
        const height = bounds.height;
        const left = Math.min(window.innerWidth - width - 8, Math.max(8, anchor.right + 8));
        const top = Math.min(window.innerHeight - height - 8, Math.max(8, anchor.top));
        picker.style.left = `${left}px`;
        picker.style.top = `${top}px`;
        target.setAttribute('aria-expanded', 'true');
      }
    } else if (target.hasAttribute('data-map-complete-encounter')) {
      const expectedStep = Number(target.dataset.mapBaseStep);
      const draft = readMapDraftToken(target);
      if (!draft || !Number.isSafeInteger(expectedStep) || expectedStep < 0) return true;
      ctrl.commands.completeMapEncounter(runId,expectedStep,draft);
      ctrl.requestMapWorkspaceRefresh(runId);
    } else return false;
    return true;
 }
function handleMapDraftCommands(ctrl:GameplayBActionHost,target:HTMLElement,runId:string):boolean {
    if (target.hasAttribute('data-map-action-swap') || target.hasAttribute('data-map-player-command')) {
      const draft = readMapDraftToken(target);
      const characterId = target.dataset.characterId;
      const actionId = target.dataset.actionId;
      if (!draft || !characterId || !actionId) return true;
      const picker = target.closest<HTMLElement>('[data-map-hand-picker]');
      if (picker) closeMapHandPicker(picker);
      if (target.hasAttribute('data-map-action-swap')) {
        ctrl.commands.swapMapPreparedAction(runId, characterId, actionId, draft);
      } else {
        ctrl.commands.issueMapPlayerCommand(runId, characterId, actionId, draft);
      }
      refreshMapWorkspacePreservingActionFocus(ctrl, runId, target);
    } else if (target.hasAttribute('data-map-target-additional')
      || target.hasAttribute('data-map-target-additional-clear')
      || target.hasAttribute('data-map-target-enemy-additional')
      || target.hasAttribute('data-map-ability-target-additional')
      || target.hasAttribute('data-map-ability-target-additional-clear')
      || target.hasAttribute('data-map-item-target-additional')
      || target.hasAttribute('data-map-item-target-additional-clear')) {
      const draft = readMapDraftToken(target);
      if (!draft) return true;
      const isClear = target.hasAttribute('data-map-target-additional-clear')
        || target.hasAttribute('data-map-ability-target-additional-clear')
        || target.hasAttribute('data-map-item-target-additional-clear');
      const additionalTarget = isClear ? null
        : target.dataset.targetEnemyId
          ? { kind: 'enemy' as const, enemyId: target.dataset.targetEnemyId }
          : target.dataset.targetCharacterId
            ? { kind: 'partyCharacter' as const, characterId: target.dataset.targetCharacterId }
            : null;
      if (!isClear && !additionalTarget) return true;
      if (target.hasAttribute('data-map-target-additional')
        || target.hasAttribute('data-map-target-additional-clear')
        || target.hasAttribute('data-map-target-enemy-additional')) {
        const characterId = target.dataset.characterId;
        if (!characterId) return true;
        ctrl.commands.setMapPreparedAdditionalTarget(runId, characterId, additionalTarget, draft);
      } else if (target.hasAttribute('data-map-ability-target-additional')
        || target.hasAttribute('data-map-ability-target-additional-clear')) {
        ctrl.commands.setMapAbilityAdditionalTarget(runId, additionalTarget, draft);
      } else {
        ctrl.commands.setMapItemAdditionalTarget(runId, additionalTarget, draft);
      }
      refreshMapWorkspacePreservingActionFocus(ctrl, runId, target);
    } else if (target.hasAttribute('data-map-target-enemy') || target.hasAttribute('data-map-target-enemy-clear')) {
      const draft = readMapDraftToken(target);
      const characterId = target.dataset.characterId;
      if (!draft || !characterId) return true;
      const targetEnemyId = target.hasAttribute('data-map-target-enemy-clear')
        ? null
        : target.dataset.targetEnemyId ?? null;
      if (!target.hasAttribute('data-map-target-enemy-clear') && targetEnemyId === null) return true;
      ctrl.commands.setMapPreparedEnemyTarget(runId, characterId, targetEnemyId, draft);
      refreshMapWorkspacePreservingActionFocus(ctrl, runId, target);
    } else if (target.hasAttribute('data-map-target') || target.hasAttribute('data-map-target-clear')) {
      const draft = readMapDraftToken(target);
      const characterId = target.dataset.characterId;
      if (!draft || !characterId) return true;
      const targetCharacterId = target.hasAttribute('data-map-target-clear')
        ? null
        : target.dataset.targetCharacterId ?? null;
      if (!target.hasAttribute('data-map-target-clear') && targetCharacterId === null) return true;
      ctrl.commands.setMapPreparedTarget(runId, characterId, targetCharacterId, draft);
      refreshMapWorkspacePreservingActionFocus(ctrl, runId, target);
    } else if (target.hasAttribute('data-map-ability-clear')) {
      const draft = readMapDraftToken(target);
      if (!draft) return true;
      ctrl.commands.setMapAbilityDraft(runId, null, null, draft);
      refreshMapWorkspacePreservingActionFocus(ctrl, runId, target);
    } else if (target.hasAttribute('data-map-item-clear')) {
      const draft = readMapDraftToken(target);
      if (!draft) return true;
      ctrl.commands.setMapItemDraft(runId, null, null, draft);
      refreshMapWorkspacePreservingActionFocus(ctrl, runId, target);
    } else if (target.hasAttribute('data-map-ability-draft')) {
      const draft = readMapDraftToken(target);
      const actionId = target.dataset.actionId;
      if (!draft || !actionId) return true;
      const selected = target.getAttribute('aria-pressed') === 'true';
      ctrl.commands.setMapAbilityDraft(runId, selected ? null : actionId, null, draft);
      refreshMapWorkspacePreservingActionFocus(ctrl, runId, target);
    } else if (target.hasAttribute('data-map-item-draft')) {
      const draft = readMapDraftToken(target);
      const itemId = target.dataset.itemId;
      if (!draft || !itemId) return true;
      const selected = target.getAttribute('aria-pressed') === 'true';
      ctrl.commands.setMapItemDraft(runId, selected ? null : itemId, null, draft);
      refreshMapWorkspacePreservingActionFocus(ctrl, runId, target);
    } else if (target.hasAttribute('data-map-ability-target') || target.hasAttribute('data-map-item-target')) {
      const draft = readMapDraftToken(target);
      const actionId = target.dataset.actionId;
      if (!draft || !actionId) return true;
      const sourceTarget = target.dataset.targetEnemyId
        ? { kind: 'enemy' as const, enemyId: target.dataset.targetEnemyId }
        : target.dataset.targetCharacterId
          ? { kind: 'partyCharacter' as const, characterId: target.dataset.targetCharacterId }
          : null;
      if (!sourceTarget) return true;
      if (target.hasAttribute('data-map-ability-target')) {
        ctrl.commands.setMapAbilityDraft(runId, actionId, sourceTarget, draft);
      } else {
        const itemId = target.dataset.itemId;
        if (!itemId) return true;
        ctrl.commands.setMapItemDraft(runId, itemId, sourceTarget, draft);
      }
      refreshMapWorkspacePreservingActionFocus(ctrl, runId, target);
    } else if (target.hasAttribute('data-map-clear-override')) {
      const draft = readMapDraftToken(target);
      const characterId = target.dataset.characterId;
      if (!draft || !characterId) return true;
      ctrl.commands.clearMapActionOverride(runId, characterId, draft);
      refreshMapWorkspacePreservingActionFocus(ctrl, runId, target);
    } else return false;
    return true;
 }
function handleMapSettlements(ctrl:GameplayBActionHost,target:HTMLElement,runId:string):boolean {
    if (target.hasAttribute('data-map-commit')) {
      const draft = readMapDraftToken(target);
      const expectedCommitVersion = Number(target.dataset.mapExpectedCommitVersion);
      const expectedStep = Number(target.dataset.mapBaseStep);
      const choiceKey = target.dataset.mapChoiceKey;
      if (!draft || !choiceKey || !Number.isSafeInteger(expectedCommitVersion) || expectedCommitVersion < 0
        || !Number.isSafeInteger(expectedStep) || expectedStep < 0) return true;
      const command: MapRunEncounterCommitCommand = {
        runId,
        requestId:globalThis.crypto.randomUUID(),
        expectedCommitVersion,expectedStep,choiceKey,
        draft,
      };
      const outcome = ctrl.commands.commitMapEncounterRound(command);
      if (outcome.status === 'indeterminate') {
        ctrl.toast.show('该步骤无法确认是否结算，请勿重试。编号：' + outcome.operationId, 'error');
      } else if (outcome.status === 'rejected') ctrl.toast.show(mapCommandErrorText(new Error(outcome.reason)), 'error');
      refreshMapWorkspacePreservingActionFocus(ctrl, runId, target);
    } else if (target.hasAttribute('data-map-shop-offer')) {
      const draft = readMapShopDraftToken(target);
      const offerId = target.dataset.offerId;
      if (!draft || !offerId) return true;
      const requestId = globalThis.crypto.randomUUID();
      const surface = ctrl.getCurrentSurfaceToken();
      const run = ctrl.commands.purchaseMapShopOffer(runId, offerId, requestId, draft);
      if (!ctrl.isSurfaceCurrent(surface)) return true;
      const receipt = run.activeActivity?.lastPurchase;
      if (receipt?.requestId === requestId && receipt.offerId === offerId) {
        const names = (rows: typeof receipt.costs) => rows.map(row => row.amount + ' ' + ctrl.resourceName(row.resourceId)).join('、') || '无';
        const healed = receipt.heal ? ' · 实际恢复 ' + receipt.heal.restored + ' HP' : '';
        ctrl.toast.show(escapeHtml('购买完成 · 实付 ' + names(receipt.costs) + ' · 资源变化 ' + names(receipt.effects) + healed), 'success');
      }
      refreshMapWorkspacePreservingActionFocus(ctrl, runId, target);
    } else if (target.hasAttribute('data-map-shop-leave')) {
      const draft = readMapShopDraftToken(target);
      if (!draft) return true;
      ctrl.commands.leaveMapShop(runId, draft);
      ctrl.requestMapWorkspaceRefresh(runId);
    } else return false;
    return true;
 }
function handleLoadedMapClick(ctrl:GameplayBActionHost,target:HTMLElement):boolean {
  if(handleMapEntryClick(ctrl,target))return true;
  const runId = target.dataset.mapRunId;
  if (!runId || !onMapRoute(ctrl, runId)) return true;
  try {
    if(handleMapRunControls(ctrl,target,runId))return true;
    if(handleMapDraftCommands(ctrl,target,runId))return true;
    handleMapSettlements(ctrl,target,runId);
  } catch (error) {
    ctrl.toast.show(mapCommandErrorText(error), 'error');
    refreshMapWorkspacePreservingActionFocus(ctrl, runId, target);
  }
  return true;
}
