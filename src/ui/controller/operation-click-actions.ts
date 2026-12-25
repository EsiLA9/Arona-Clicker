import type { GameplayBActionHost, OperationFocusTarget } from './gameplay-b-action-port';
import { withSurfaceStyles } from '../utilities/surface-styles';
import { clearOperationSceneDraft, closeOperationWorkspaceMap, readOperationSceneDraft, saveOperationSceneDraft, setOperationWorkspaceTab, toggleOperationWorkspaceMap, type OperationSceneDraft } from '../components/operation/operation-workspace';
import { operationErrorText, readCommandVersion, refreshAfterCommand, updateCostPreview, operationWorkspaceHost, updateFaceSelection, readLegalTargetIds, readLegalTargetMap, updateSceneFaceAccessibleName, saveSceneDraftFromWorkspace, saveSceneDraftFromElement, defaultSceneDraftFromView, readOperationSceneBatchCommand } from './operation-draft-actions';
import { assignClickedPerformer, clearClickedPerformer, togglePreparedActionAlternatives, restoreMapOpenerFocus, selectSceneCardTarget, applyPlayerCardTarget } from './operation-card-gestures';
import { requestPreparedCardLayout } from './operation-card-layout';

function startSample(ctrl: GameplayBActionHost, eventId: string, characterIds: readonly string[]): void {
  if (!ctrl.game.operationEntry.getLaunchEntries().some(entry => entry.eventId === eventId)) return;
  if (characterIds.length === 0 || characterIds.some(id => typeof id !== 'string' || id.trim().length === 0)
    || new Set(characterIds).size !== characterIds.length) return;
  try {
    if(!ctrl.openOperationWorkspace(()=>ctrl.commands.operation.start(eventId,[...characterIds]).runId))return;
    // Route identity changes once; renderWorkspace reads the newly started OperationView once.
    ctrl.render();
    updateCostPreview(ctrl, operationWorkspaceHost(ctrl.root));
  } catch (error) {
    const message = operationErrorText(error, characterIds);
    ctrl.toast.show(message, 'error');
  }
}

/** 抽象关卡入口：调用方提供 Event ID，阵容和当前世界线准入由领域查询决定。 */
export function enterOperationEvent(ctrl: GameplayBActionHost, eventId: string, restart = false): void {
  const entry = ctrl.game.operationEntry.getLaunchEntries().find(candidate => candidate.eventId === eventId);
  if (!entry) return;
  const current = ctrl.game.operationEntry.getView();
  if (!restart && current?.eventId === eventId) {
    if(!ctrl.openOperationWorkspace(current.runId))return;
    ctrl.render();
    updateCostPreview(ctrl, operationWorkspaceHost(ctrl.root));
    return;
  }
  if (!entry.admission.available || current?.status === 'inProgress') return;
  startSample(ctrl, eventId, entry.characterIds);
}

function operationFunctionAvailable(ctrl: GameplayBActionHost, target: HTMLElement, eventId: string): boolean {
  const spotId = target.dataset.operationSpot;
  const spot = spotId ? ctrl.game.world.spots.get(spotId) : undefined;
  if (!spot || spot.areaId !== ctrl.game.getView().currentAreaId || !ctrl.spotUtilityKnown(spot)) return false;
  const fn = ctrl.game.spotFunctionalitySystem.functionalitiesOf(spot, ctrl.game.state)
    .find(candidate => candidate.id === target.dataset.operationFunctionality && candidate.kind === 'operationEntry' && candidate.operationEventId === eventId);
  return !!fn && (!fn.condition || ctrl.game.conditionSystem.evaluateGroup(fn.condition, ctrl.game.state));
}

function handleOperationChromeClick(ctrl:GameplayBActionHost,rawTarget:Element):boolean {
  const workspace=operationWorkspaceHost(rawTarget);
  const rightTab = rawTarget.closest<HTMLElement>('[data-operation-right-tab]');
  if (rightTab && workspace) {
    const runId = rightTab.dataset.runId;
    const tab = rightTab.dataset.operationRightTab as 'enemies' | 'background' | undefined;
    if (!runId || !tab) return true;
    setOperationWorkspaceTab(runId, tab);
    for (const button of workspace.querySelectorAll<HTMLElement>('[data-operation-right-tab]')) {
      const selected = button === rightTab;
      button.setAttribute('aria-selected', String(selected));
      button.tabIndex = selected ? 0 : -1;
    }
    for (const panel of workspace.querySelectorAll<HTMLElement>('[data-operation-right-view]')) panel.hidden = panel.dataset.operationRightView !== tab;
    requestPreparedCardLayout(ctrl);
    return true;
  }
  const mapOpen = rawTarget.closest<HTMLElement>('[data-operation-map-open]');
  if (mapOpen && workspace) {
    const runId = mapOpen.dataset.runId;
    const mapId = mapOpen.dataset.operationMapOpen;
    if (!runId || !mapId) return true;
    const popup = workspace.querySelector<HTMLElement>('[data-operation-map-popup]');
    if (!popup) return true;
    const opening = popup.hidden;
    toggleOperationWorkspaceMap(runId, mapId);
    popup.hidden = !opening;
    for (const opener of workspace.querySelectorAll<HTMLElement>('[data-operation-map-open]')) {
      opener.setAttribute('aria-expanded', String(opening && opener === mapOpen));
    }
    if (opening) popup.querySelector<HTMLElement>('[data-operation-map-drag-handle]')?.focus({ preventScroll: true });
    return true;
  }
  const popupClose = rawTarget.closest<HTMLElement>('[data-operation-map-popup-close]');
  if (popupClose && workspace) {
    const popup = popupClose.closest<HTMLElement>('[data-operation-map-popup]');
    const opener = workspace.querySelector<HTMLElement>('[data-operation-map-open][aria-expanded="true"]')
      ?? workspace.querySelector<HTMLElement>('[data-operation-map-open]');
    const runId = opener?.dataset.runId;
    const mapId = popup?.dataset.operationMapPopup;
    if (runId && mapId) closeOperationWorkspaceMap(runId, mapId);
    if (popup) popup.hidden = true;
    for (const mapOpener of workspace.querySelectorAll<HTMLElement>('[data-operation-map-open]')) {
      mapOpener.setAttribute('aria-expanded', 'false');
    }
    if (runId) restoreMapOpenerFocus(ctrl, workspace, runId, opener);
    return true;
  }
  return false;
 }
function handleOperationDraftClick(ctrl:GameplayBActionHost,target:HTMLElement,event:MouseEvent):boolean {
  if (target.hasAttribute('data-operation-card-actor')) {
    assignClickedPerformer(ctrl, target);
    return true;
  }
  if (target.hasAttribute('data-operation-performer-clear')) {
    clearClickedPerformer(ctrl, target);
    return true;
  }
  if (target.matches('[data-operation-purchase-toggle]')) {
    const command = readCommandVersion(target);
    const view = command ? ctrl.game.operationEntry.getView(command.runId) : null;
    const offerId = target.dataset.offerId;
    const workspace = operationWorkspaceHost(target);
    if (!command || !view || !offerId || !workspace || view.planVersion !== command.planVersion) return true;
    const offer = view.currentScenePurchaseOffers.find(item => item.id === offerId);
    if (!offer || offer.purchased || !offer.affordable) return true;
    const draft = saveSceneDraftFromWorkspace(workspace) ?? { selections: [], cards: [] };
    const selected = target.getAttribute('aria-pressed') === 'true';
    const purchases = selected
      ? (draft.purchases ?? []).filter(item => item.offerId !== offerId)
      : [...(draft.purchases ?? []).filter(item => item.offerId !== offerId), { offerId }];
    const draftWithoutPurchases: OperationSceneDraft = { selections: draft.selections, cards: draft.cards };
    saveOperationSceneDraft(command.runId, command.planVersion, view.currentLocationId, {
      ...draftWithoutPurchases,
      ...(purchases.length ? { purchases } : {}),
    });
    ctrl.requestOperationWorkspaceRefresh(view, null);
    updateCostPreview(ctrl, workspace);
    return true;
  }
  if (target.matches('[data-operation-action-current-toggle]')) {
    const actorId = target.dataset.operationActionOwnerId;
    if (!actorId) return true;
    togglePreparedActionAlternatives(ctrl, target, actorId, event.detail === 0);
    return true;
  }
  if (target.matches('[data-operation-action][aria-pressed="true"]')) {
    const actorId = target.dataset.operationActionOwnerId;
    if (!actorId) return true;
    togglePreparedActionAlternatives(ctrl, target, actorId, event.detail === 0);
    return true;
  }
  if (target.matches('[data-operation-action][data-operation-action-alternative]')) {
    const targetIds = readLegalTargetIds(target);
    if (targetIds.length > 1 && !target.dataset.defaultTargetActorId) return true;
  }
  if (target.matches('[data-operation-scene-choice]')) {
    const card = target.closest<HTMLElement>('[data-operation-scene-card]');
    const selectedOption = target.closest<HTMLElement>('[data-operation-scene-option]');
    if (!card || !selectedOption) return true;
    const wasSelected = target.getAttribute('aria-pressed') === 'true';
    if (target.dataset.performerPolicy === 'selected-student' && !target.dataset.actorId) {
      if (wasSelected) {
        updateFaceSelection(target, false);
        selectedOption.classList.remove('is-selected');
        if (card.dataset.selectedSceneActionId === target.dataset.sceneActionId) card.dataset.selectedSceneActionId = '';
        saveSceneDraftFromElement(target);
        updateCostPreview(ctrl, target.closest<HTMLElement>('[data-workspace-frame="operation"]'));
      }
      ctrl.toast.show('这项行动不能直接激活。请将行动卡拖到合格角色卡上分配执行者。', 'error');
      return true;
    }
    if (wasSelected) {
      updateFaceSelection(target, false);
      selectedOption.classList.remove('is-selected');
      saveSceneDraftFromElement(target);
      const command = readCommandVersion(target);
      const view = command ? ctrl.game.operationEntry.getView(command.runId) : null;
      const workspace = operationWorkspaceHost(target);
      if (view && workspace) {
        ctrl.requestOperationWorkspaceRefresh(view, null);
        updateCostPreview(ctrl, workspace);
      }
      return true;
    }
    card.querySelectorAll<HTMLElement>('[data-operation-scene-choice]').forEach(button => updateFaceSelection(button, button === target));
    card.querySelectorAll<HTMLElement>('[data-operation-scene-option]').forEach(option => option.classList.toggle('is-selected', option === selectedOption));
    if (card) card.dataset.selectedSceneActionId = target.dataset.sceneActionId ?? '';
    saveSceneDraftFromElement(target);
    updateCostPreview(ctrl, target.closest<HTMLElement>('[data-workspace-frame="operation"]'));
    return true;
  }
  if (target.matches('[data-operation-card-toggle]')) {
    if (target.getAttribute('aria-disabled') === 'true') return true;
    if (target.dataset.performerPolicy === 'selected-student' && !target.dataset.actorId) {
      const card = target.closest<HTMLElement>('[data-operation-player-card]');
      const picker = card?.querySelector<HTMLElement>('[data-operation-performer-picker]');
      if (picker) {
        (picker as HTMLDetailsElement).open = true;
        picker.querySelector<HTMLButtonElement>('[data-operation-card-actor]')?.focus({ preventScroll: true });
      }
      return true;
    }
    if (target.dataset.actorId) {
      target.setAttribute('aria-pressed', 'false');
      target.closest<HTMLElement>('[data-operation-player-card]')?.classList.remove('is-selected');
      saveSceneDraftFromElement(target);
      const command = readCommandVersion(target);
      const view = command ? ctrl.game.operationEntry.getView(command.runId) : null;
      if (view) {
        ctrl.requestOperationWorkspaceRefresh(view, null);
        updateCostPreview(ctrl, operationWorkspaceHost(ctrl.root));
      }
      return true;
    }
    const selected = target.getAttribute('aria-pressed') !== 'true';
    target.setAttribute('aria-pressed', String(selected));
    const card = target.closest<HTMLElement>('[data-operation-player-card]');
    card?.classList.toggle('is-selected', selected);
    saveSceneDraftFromElement(target);
    updateCostPreview(ctrl, target.closest<HTMLElement>('[data-workspace-frame="operation"]'));
    return true;
  }

  return false;
 }
function handleOperationEntryClick(ctrl:GameplayBActionHost,target:HTMLElement):boolean {
  if (target.matches('[data-operation-start], [data-operation-resume-run]')) {
    const restart = target.hasAttribute('data-operation-start');
    const eventId = restart ? target.dataset.operationStart : target.dataset.operationEventId;
    const runId = target.dataset.operationResumeRun;
    if (!eventId || (!restart && !runId)) return true;
    withSurfaceStyles(ctrl, 'operation', target, () => {
      if (target.matches(':disabled') || !operationFunctionAvailable(ctrl, target, eventId)) return;
      if (restart) {
        enterOperationEvent(ctrl, eventId, true);
        return;
      }
      const current = ctrl.game.operationEntry.getView();
      if (!current || current.runId !== runId || current.eventId !== eventId) return;
      const focusWasOnResume = document.activeElement === target;
      if(!ctrl.openOperationWorkspace(current.runId))return;
      ctrl.render();
      updateCostPreview(ctrl, operationWorkspaceHost(ctrl.root));
      if (focusWasOnResume) ctrl.root.querySelector<HTMLButtonElement>('[data-operation-back]')?.focus({ preventScroll: true });
    });
    return true;
  }
  if (target.hasAttribute('data-operation-back')) {
    if (ctrl.panelState.workspace?.type === 'operation') ctrl.disposeWorkspace();
    return true;
  }

  return false;
 }
function handleOperationCommitClick(ctrl:GameplayBActionHost,target:HTMLElement):void {
  if (ctrl.panelState.workspace?.type !== 'operation') return;
  const command = readCommandVersion(target);
  if (!command || command.runId !== ctrl.panelState.workspace.runId) return;
  const runId = command.runId;

  try {
  if (target.hasAttribute('data-operation-action')) {
      const actorId = target.dataset.actorId;
      const actionId = target.dataset.actionId;
      if (!actorId || !actionId) return;
      const targetActorId = target.dataset.defaultTargetActorId;
      ctrl.commands.operation.reviseIntervention({
        ...command,
        draft: { actorId, actionId, ...(targetActorId ? { targetActorId } : {}) },
      });
      refreshAfterCommand(ctrl, runId, { type: 'action', actorId, actionId });
      return;
    }


    if (target.hasAttribute('data-operation-clear')) {
      const actorId = target.dataset.actorId;
      if (!actorId) return;
      ctrl.commands.operation.clearIntervention(command);
      refreshAfterCommand(ctrl, runId, { type: 'clear', actorId });
      return;
    }

    if (target.hasAttribute('data-operation-commit')) {
      ctrl.commands.operation.commitBeat(command);
      refreshAfterCommand(ctrl, runId, { type: 'commit' });
      return;
    }

    if (target.hasAttribute('data-operation-scene-skip')) {
      ctrl.commands.operation.commitSceneActionBatch({ ...command, selections: [], cards: [], purchases: [], skip: true });
      clearOperationSceneDraft(runId);
      refreshAfterCommand(ctrl, runId, { type: 'commit' });
      return;
    }

    if (target.hasAttribute('data-operation-scene-submit')) {
      const view = ctrl.game.operationEntry.getView(runId);
      if (!view) return;
      if (command.planVersion !== view.planVersion) {
        // No original immutable input exists on this control; do not construct an empty command.
        refreshAfterCommand(ctrl, runId, { type: 'commit' }, '行动计划已经更新，请重新确认当前选择。');
        return;
      }
      let draft = readOperationSceneDraft(runId, command.planVersion, view.currentLocationId);
      if (!draft) {
        draft = defaultSceneDraftFromView(view);
        saveOperationSceneDraft(runId, command.planVersion, view.currentLocationId, draft);
      }
      const batch = readOperationSceneBatchCommand(view, command, draft);
      saveOperationSceneDraft(runId, command.planVersion, view.currentLocationId, batch as OperationSceneDraft);
      ctrl.commands.operation.commitSceneActionBatch(batch);
      clearOperationSceneDraft(runId);
      refreshAfterCommand(ctrl, runId, { type: 'commit' });
      return;
    }

    if (target.hasAttribute('data-operation-scene-commit')) {
      const draftId = target.dataset.operationDraft;
      if (!draftId) return;
      ctrl.commands.operation.commitStagedSceneActionBatch({...command,draftId});
      clearOperationSceneDraft(runId);
      refreshAfterCommand(ctrl, runId, { type: 'commit' });
      return;
    }

    if (target.hasAttribute('data-operation-clear-scene')) {
      const view = ctrl.game.operationEntry.getView(runId);
      const locationId = view?.currentLocationId;
      const pending = view?.pendingSceneActionBatch?.preview;
      const draftId = target.dataset.operationDraft;
      if (!draftId) return;
      ctrl.commands.operation.clearSceneActionBatchDraft({...command,draftId});
      const updated = locationId ? ctrl.game.operationEntry.getView(runId) : null;
      if (pending && updated) {
        const draft: OperationSceneDraft = {
          selections: pending.selections.map(selection => ({ sceneActionId: selection.sceneActionId, actorId: selection.actorId, targetActorIds: selection.targetActorIds })),
          cards: pending.cards.map(card => ({ cardInstanceId: card.cardInstanceId, actorId: card.actorId, targetActorIds: card.targetActorIds })),
          ...(pending.purchases?.length ? { purchases: pending.purchases.map(purchase => ({ offerId: purchase.offerId })) } : {}),
        };
        saveOperationSceneDraft(runId, updated.planVersion, updated.currentLocationId, draft);
        ctrl.requestOperationWorkspaceRefresh(updated, { type: 'commit' });
        return;
      }
      refreshAfterCommand(ctrl, runId, { type: 'commit' });
      return;
    }

    if (target.hasAttribute('data-operation-route')) {
      const routeId = target.dataset.routeId;
      if (!routeId) return;
      ctrl.commands.operation.transitionRoute({ ...command, routeId });
      clearOperationSceneDraft(runId);
      refreshAfterCommand(ctrl, runId, { type: 'commit' });
      return;
    }

    if (target.hasAttribute('data-operation-reward')) {
      const outcome = ctrl.commands.operation.claimOutcomeReward(command);
      const notice = outcome.status === 'indeterminate' ? '奖励是否入账尚未确认，不要重试。编号：' + outcome.operationId
        : outcome.status === 'rejected' ? (outcome.reason === 'AlreadyClaimed' ? '这笔奖励已经领过。' : '当前行动奖励无法领取，请检查状态。')
        : outcome.replayed ? '这笔奖励已经入账。' : null;
      refreshAfterCommand(ctrl, runId, { type: 'commit' }, notice);
    }
  } catch (error) {
    const message = operationErrorText(error);
    try {
      refreshAfterCommand(ctrl, runId, { type: 'commit' }, message);
    } catch {
      ctrl.toast.show(message, 'error');
    }
  }
 }
export function handleOperationClick(ctrl:GameplayBActionHost,event:MouseEvent):void {
  const rawTarget=event.target;if(!(rawTarget instanceof Element))return;
  if(handleOperationChromeClick(ctrl,rawTarget))return;
  const target = rawTarget.closest<HTMLElement>(
    '[data-operation-start], [data-operation-resume-run], [data-operation-back], [data-operation-action-current-toggle], [data-operation-action], [data-operation-clear], [data-operation-commit], [data-operation-scene-submit], [data-operation-scene-skip], [data-operation-scene-commit], [data-operation-clear-scene], [data-operation-route], [data-operation-reward], [data-operation-scene-choice], [data-operation-purchase-toggle], [data-operation-card-toggle], [data-operation-card-actor], [data-operation-performer-clear]',
  );
  if (!target || target instanceof HTMLButtonElement && target.disabled) return;
  if(handleOperationDraftClick(ctrl,target,event))return;
  if(handleOperationEntryClick(ctrl,target))return;
  handleOperationCommitClick(ctrl,target);
}
