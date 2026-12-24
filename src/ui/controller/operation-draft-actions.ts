import type { GameplayBActionHost, OperationFocusTarget } from './gameplay-b-action-port';
import { OperationAdmissionError } from '../../arona-clicker/services/operation/operation-participant-admission';
import { OperationInterventionPreviewError } from '../../arona-clicker/services/operation/operation-intervention-preview';
import { OperationRuntimeError } from '../../arona-clicker/services/operation/operation-runtime-service';
import type { OperationSceneActionBatchCommand } from '../../arona-clicker/contracts/operation/operation-scene-action';
import type { OperationView } from '../../arona-clicker/contracts/operation/operation-view';
import { saveOperationSceneDraft, type OperationSceneDraft } from '../components/operation/operation-workspace';

export function operationErrorText(error: unknown, selectedCharacterIds?: readonly string[]): string {
  if (error instanceof OperationAdmissionError) {
    const roster = selectedCharacterIds ?? [];
    const missing = roster.filter(characterId => error.diagnostics.some(diagnostic =>
      diagnostic.includes(`Character ${characterId}`)
      && (diagnostic.includes('has no owned Registry Variant') || diagnostic.includes('is not unlocked')),
    ));
    if (missing.length > 0) {
      return `还需要持有并解锁：${missing.join('、')}。`;
    }
    return '行动准入检查没有通过，请确认当前入口要求的角色均已持有并解锁；系统不会自动补发角色。';
  }
  if (error instanceof OperationInterventionPreviewError) {
    if (error.code === 'operation:intervention:action-not-affordable') return '剩余行动资源不足，无法采用这个方案。';
    if (error.code === 'operation:intervention:plan-conflict') return '这个方案与当前其他行动冲突；可以先取消已有修订。';
    if (error.code === 'operation:intervention:group-target-scene-only') return '全体合格目标仅支持场景行动。';
    if (error.code === 'operation:intervention:no-legal-target' || error.code === 'operation:intervention:invalid-target') return '目标已经变化，请检查当前行动计划后重选。';
    if (error.code === 'operation:intervention:stale-plan') return '行动计划刚刚更新了，已刷新状态，请再试一次。';
    return '这个行动现在无法修改，已刷新当前计划。';
  }
  if (error instanceof OperationRuntimeError) {
    if (error.reason === 'StepConflict') return '这一步已经按另一项选择结算，已显示当前进度。';
    if (error.reason === 'DraftChanged') return '暂存方案已换过，原按钮不能确认新方案。';
    if (error.reason === 'WrongRun' || error.reason === 'StepExpired' || error.reason === 'FutureStep'
      || error.diagnostics.some(message => message.includes('stale'))) return '行动计划刚刚更新了，请重新确认当前选择。';
  }
  return '操作暂时无法完成，已刷新当前行动状态。';
}

export function readCommandVersion(element: HTMLElement): { runId: string; planVersion: number } | null {
  const runId = element.dataset.runId;
  const planVersion = Number(element.dataset.planVersion);
  if (!runId || !Number.isSafeInteger(planVersion) || planVersion < 0) return null;
  return { runId, planVersion };
}

export function refreshAfterCommand(ctrl: GameplayBActionHost, runId: string, focus: OperationFocusTarget, notice: string | null = null): void {
  const view = ctrl.game.operationEntry.getView(runId);
  ctrl.requestOperationWorkspaceRefresh(view, focus, notice);
  updateCostPreview(ctrl, operationWorkspaceHost(ctrl.root));
}

function scenePreviewErrorText(error: unknown): string {
  const detail = error instanceof OperationRuntimeError ? error.diagnostics.join(' ') : error instanceof Error ? error.message : '';
  if (/恰好选择/.test(detail)) return detail;
  const exactChoice = detail.match(/SceneAction choice requires exactly (\d+) of (\d+) offers; received (\d+)/);
  if (exactChoice) return '请从 ' + exactChoice[2] + ' 项候选中恰好选择 ' + exactChoice[1] + ' 项；当前选择 ' + exactChoice[3] + ' 项。';
  if (/unaffordable|resource costs exceed|cost exceeds/i.test(detail)) return '本批费用不足；请取消部分选择或改选执行者。';
  if (/target count is invalid|at least one|至少选择一名|选择一名目标/i.test(detail)) return '请为已选行动明确指定合法目标。';
  if (/target.*outside|target.*invalid|目标已经失效|所选场景目标/i.test(detail)) return '目标已经变化，请重新选择合法目标。';
  if (/performer|执行者|qualified/i.test(detail)) return '请为所选行动分配一名合格执行者。';
  if (/stale|planVersion/i.test(detail)) return '行动计划刚刚更新了，请重新检查本批。';
  return '当前方案无法结算；请检查执行者、目标和费用。';
}

export function updateCostPreview(ctrl: GameplayBActionHost, workspace: HTMLElement | null): void {
  if (!workspace) return;
  const previewNode = workspace.querySelector<HTMLElement>('[data-operation-cost-preview]');
  const submit = workspace.querySelector<HTMLButtonElement>('[data-operation-scene-submit]');
  if (!previewNode || !submit) return;
  const command = readCommandVersion(submit);
  const view = command ? ctrl.game.operationEntry.getView(command.runId) : null;
  if (!command || !view || view.planVersion !== command.planVersion
    || view.currentActionMode === null && view.currentScene?.autoCharacterActions !== true) {
    previewNode.dataset.previewStatus = 'unavailable';
    previewNode.textContent = '行动计划已更新，请重新检查本批。';
    submit.disabled = true;
    return;
  }
  try {
    const draft = saveSceneDraftFromWorkspace(workspace) ?? { selections: [], cards: [] };
    const choiceCount = workspace.querySelector<HTMLElement>('[data-scene-choice-count]');
    if (choiceCount && view.currentSceneActionChoice) {
      const count = draft.selections.filter(selection => view.currentSceneActionChoice!.candidateSceneActionIds.includes(selection.sceneActionId)).length;
      choiceCount.textContent = '已选 ' + count + ' / ' + view.currentSceneActionChoice.chooseExactly;
    }
    const batch = readOperationSceneBatchCommand(view, command, draft);
    const result = ctrl.game.operationEntry.previewSceneActionBatch(batch);
    const actionCosts = result.actionCosts.map(cost => {
      const actorName = view.actorStates.find(actor => actor.id === cost.actorId)?.displayName ?? '角色';
      const payer = cost.scope === 'team' ? '小组' : actorName;
      const resource = cost.resourceId === 'stamina' ? '体力' : cost.resourceId === 'coordination' ? '协调' : cost.resourceId === 'focus' ? '专注' : cost.resourceId;
      return payer + ' ' + resource + ' ' + cost.amount;
    });
    const balance = result.cost;
    previewNode.dataset.previewStatus = 'valid';
    previewNode.textContent = '本批支付 ' + balance.totalCost + ' PlayerCost · 余额 ' + balance.balanceBefore + ' → ' + balance.balanceAfter +
      (actionCosts.length ? ' · 执行费用：' + actionCosts.join('、') : ' · 无额外执行费用') +
      '。Runtime 预览未写入状态；确认后一次结算。';
    submit.disabled = false;
  } catch (error) {
    previewNode.dataset.previewStatus = 'invalid';
    previewNode.textContent = scenePreviewErrorText(error);
    submit.disabled = true;
  }
}

export function operationWorkspaceHost(element: Element | null): HTMLElement | null {
  return element?.closest<HTMLElement>('[data-workspace-frame="operation"]')
    ?? element?.querySelector<HTMLElement>('[data-workspace-frame="operation"]')
    ?? null;
}

export function readLegalTargetIds(face: HTMLElement): string[] {
  try {
    const value = JSON.parse(face.dataset.legalTargetActorIds ?? '[]') as unknown;
    return Array.isArray(value) ? value.filter((id): id is string => typeof id === 'string') : [];
  } catch {
    return [];
  }
}

export function readLegalTargetMap(face: HTMLElement): Record<string, string[]> {
  try {
    const value = JSON.parse(face.dataset.legalTargetMap ?? '{}') as Record<string, unknown>;
    return Object.fromEntries(Object.entries(value).map(([actorId, targets]) => [actorId,
      Array.isArray(targets) ? targets.filter((id): id is string => typeof id === 'string') : [],
    ]));
  } catch {
    return {};
  }
}

export function updateSceneFaceAccessibleName(face: HTMLElement): void {
  const title = face.querySelector<HTMLElement>('.operation-card-title')?.textContent?.trim() ?? '';
  const description = face.querySelector<HTMLElement>('.operation-card-description')?.textContent?.trim() ?? '';
  const cost = face.dataset.playerCost;
  const summary = face.dataset.targetSummary
    ?? face.querySelector<HTMLElement>('[data-operation-card-target-summary]')?.textContent?.trim()
    ?? '';
  const pieces = [title, description, cost ? `${cost} Cost` : '', summary];
  if (face.dataset.cardKind === 'player-card') {
    pieces.push(face.getAttribute('aria-pressed') === 'true' ? '已加入本批' : '加入本批');
  }
  face.setAttribute('aria-label', pieces.filter(Boolean).join('。'));
}

export function updateFaceSelection(face: HTMLElement, selected: boolean): void {
  face.setAttribute('aria-pressed', String(selected));
  face.classList.toggle('is-selected', selected);
  face.closest<HTMLElement>('[data-operation-scene-option]')?.classList.toggle('is-selected', selected);
}

export function operationLocationId(element: HTMLElement): string {
  return element.closest<HTMLElement>('[data-workspace-frame="operation"]')
    ?.querySelector<HTMLElement>('[data-operation-location]')?.dataset.operationLocation ?? '';
}

/** Copy reversible card choices from the mounted controls without consulting OperationView. */
export function saveSceneDraftFromWorkspace(workspace: HTMLElement): OperationSceneDraft | null {
  const source = workspace.querySelector<HTMLElement>('[data-operation-scene-submit]')
    ?? workspace.querySelector<HTMLElement>('[data-operation-scene-choice], [data-operation-card-toggle], [data-operation-purchase-toggle]');
  const command = source ? readCommandVersion(source) : null;
  const locationId = operationLocationId(workspace);
  if (!command || !locationId) return null;

  const selections: OperationSceneDraft['selections'][number][] = [];
  for (const card of workspace.querySelectorAll<HTMLElement>('[data-operation-scene-card]')) {
    const face = card.querySelector<HTMLElement>('[data-operation-scene-choice][aria-pressed="true"]');
    const option = face?.closest<HTMLElement>('[data-operation-scene-option]');
    if (!face || !option) continue;
    const performerId = card.hasAttribute('data-global-scene-card') ? face.dataset.actorId : card.dataset.actorId;
    const sceneActionId = face.dataset.sceneActionId;
    if (!sceneActionId) continue;
    let targetActorIds: string[] = [];
    try {
      const values = JSON.parse(face.dataset.selectedTargetActorIds ?? '[]') as unknown;
      if (Array.isArray(values)) targetActorIds = values.filter((id): id is string => typeof id === 'string' && readLegalTargetIds(face).includes(id));
    } catch { targetActorIds = []; }
    selections.push({ sceneActionId, ...(performerId ? { actorId: performerId } : {}), targetActorIds });
  }

  const cards: OperationSceneDraft['cards'][number][] = [];
  for (const card of workspace.querySelectorAll<HTMLElement>('[data-operation-player-card].is-selected')) {
    const face = card.querySelector<HTMLElement>('[data-operation-card-toggle]');
    const cardInstanceId = card.dataset.operationPlayerCard;
    const actorId = face?.dataset.actorId;
    if (!face || !cardInstanceId || (!actorId && face.dataset.performerPolicy !== 'none' && face.dataset.performerPolicy !== 'optional-student')) continue;
    let targetActorIds: string[] = [];
    try {
      const values = JSON.parse(face.dataset.selectedTargetActorIds ?? '[]') as unknown;
      if (Array.isArray(values)) targetActorIds = values.filter((id): id is string => typeof id === 'string' && readLegalTargetIds(face).includes(id));
    } catch { targetActorIds = []; }
    cards.push({ cardInstanceId, ...(actorId ? { actorId } : {}), targetActorIds });
  }

  const purchases = [...workspace.querySelectorAll<HTMLButtonElement>('[data-operation-purchase-toggle][aria-pressed="true"]')]
    .flatMap(face => face.dataset.offerId ? [{ offerId: face.dataset.offerId }] : []);
  const draft: OperationSceneDraft = { selections, cards, ...(purchases.length ? { purchases } : {}) };
  saveOperationSceneDraft(command.runId, command.planVersion, locationId, draft);
  return draft;
}

export function saveSceneDraftFromElement(element: HTMLElement): void {
  const workspace = element.closest<HTMLElement>('[data-workspace-frame="operation"]');
  if (workspace) saveSceneDraftFromWorkspace(workspace);
}

/** Initial staging uses the same choices the pure renderer presents before any local edits. */
export function defaultSceneDraftFromView(view: OperationView): OperationSceneDraft {
  void view;
  return { selections: [], cards: [] };
}

export function readOperationSceneBatchCommand(
  view: OperationView,
  command: { readonly runId: string; readonly planVersion: number },
  draft: OperationSceneDraft,
): OperationSceneActionBatchCommand {
  if (!view.currentActionMode && view.currentScene?.autoCharacterActions !== true) throw new Error('Scene action controls are unavailable');
  if (!view.currentActionMode && draft.selections.length > 0) throw new Error('This Scene does not accept player SceneAction selections.');
  const choice = view.currentSceneActionChoice;
  if (choice) {
    const selectedIds = draft.selections.map(selection => selection.sceneActionId);
    if (selectedIds.some(id => !choice.candidateSceneActionIds.includes(id))) throw new Error('本批包含不属于当前 M 选 N 候选组的行动。');
    if (new Set(selectedIds).size !== selectedIds.length) throw new Error('同一候选行动只能选择一次。');
    if (selectedIds.length !== choice.chooseExactly) {
      throw new Error('请从 ' + choice.candidateSceneActionIds.length + ' 项候选中恰好选择 ' + choice.chooseExactly + ' 项；当前选择 ' + selectedIds.length + ' 项。');
    }
  }
  const selections: OperationSceneActionBatchCommand['selections'][number][] = [];
  if (view.currentActionMode === 'individual') {
    for (const saved of draft.selections) {
      if (!saved?.sceneActionId || !saved.actorId) throw new Error('所选个人行动缺少执行者。');
      const action = view.currentSceneActions.find(item => item.id === saved.sceneActionId && item.scope === 'individual');
      if (!action || !action.eligibleActorIds.includes(saved.actorId)) throw new Error('所选场景行动已经失效，请重新选择。');
      const legalTargets = action.legalTargetActorIdsByActorId[saved.actorId] ?? [];
      const targetActorIds = saved.targetActorIds;
      if (action.targetSelectionMode === 'all-eligible') {
        if (legalTargets.length === 0) throw new Error('当前没有合格目标，无法执行全体目标行动。');
        if (targetActorIds.length > 0) throw new Error('全体目标行动不接受手动目标列表。');
      }
      if (action.targetSelectionMode !== 'all-eligible' && legalTargets.length > 0 && targetActorIds.length === 0) throw new Error('请为个人行动选择一名目标。');
      if (targetActorIds.some(id => !legalTargets.includes(id))) throw new Error('所选场景目标已经失效，请重新选择。');
      selections.push({ sceneActionId: action.id, actorId: saved.actorId, targetActorIds });
    }
  } else if (view.currentActionMode === 'global') {
    if (!choice && draft.selections.length > 1) throw new Error('全队批次最多选择一项行动。');
    for (const saved of draft.selections) {
      const action = view.currentSceneActions.find(item => item.id === saved.sceneActionId && item.scope === 'global');
      if (!action) throw new Error('所选场景行动已经失效，请重新选择。');
      if (action.performerPolicy === 'selected-student' && (!saved.actorId || !action.eligibleActorIds.includes(saved.actorId))) {
        throw new Error('请先把这张行动牌分配给一名学生。');
      }
      if (action.performerPolicy === 'none' && saved.actorId) throw new Error('免执行者行动不能绑定学生。');
      if (saved.actorId && !action.eligibleActorIds.includes(saved.actorId)) throw new Error('所选执行者已经失效，请重新选择。');
      const legalTargets = saved.actorId
        ? action.legalTargetActorIdsByActorId[saved.actorId] ?? []
        : action.legalActorlessTargetActorIds;
      if (action.targetSelectionMode === 'all-eligible') {
        if (legalTargets.length === 0) throw new Error('当前没有合格目标，无法执行全体目标行动。');
        if (saved.targetActorIds.length > 0) throw new Error('全体目标行动不接受手动目标列表。');
      }
      if (action.targetSelectionMode !== 'all-eligible' && legalTargets.length > 0 && saved.targetActorIds.length === 0) throw new Error('请至少选择一名行动目标；也可以取消这张行动并跳过本批。');
      if (saved.targetActorIds.some(id => !legalTargets.includes(id))) throw new Error('所选场景目标已经失效，请重新选择。');
      selections.push({ sceneActionId: action.id, ...(saved.actorId ? { actorId: saved.actorId } : {}), targetActorIds: saved.targetActorIds });
    }
  } else if (draft.selections.length > 0) {
    throw new Error('This Scene does not accept player SceneAction selections.');
  }
  const cards: NonNullable<OperationSceneActionBatchCommand['cards']>[number][] = [];
  for (const saved of draft.cards) {
    const { cardInstanceId, actorId } = saved;
    if (!cardInstanceId) throw new Error('玩家卡牌无效。');
    const viewCard = view.playerCards.hand.find(item => item.cardInstanceId === cardInstanceId);
    if (!viewCard) throw new Error('玩家卡牌已离开手牌，请重新选择。');
    if (viewCard.performerPolicy === 'selected-student' && (!actorId || !viewCard.eligibleActorIds.includes(actorId))) throw new Error('玩家卡牌执行者已失效，请重新选择。');
    if (viewCard.performerPolicy === 'optional-student' && actorId && !viewCard.eligibleActorIds.includes(actorId)) throw new Error('玩家卡牌执行者已失效，请重新选择。');
    if (viewCard.performerPolicy === 'none' && actorId) throw new Error('免执行者玩家卡不能绑定学生。');
    const legalTargets = actorId
      ? viewCard.legalTargetActorIdsByActorId[actorId] ?? []
      : viewCard.legalActorlessTargetActorIds;
    if (viewCard.targetSelectionMode === 'all-eligible') {
      if (legalTargets.length === 0) throw new Error('当前没有合格目标，无法执行全体目标卡牌。');
      if (saved.targetActorIds.length > 0) throw new Error('全体目标卡牌不接受手动目标列表。');
    }
    if (viewCard.targetSelectionMode !== 'all-eligible' && legalTargets.length > 0 && saved.targetActorIds.length === 0) throw new Error('玩家卡牌至少要选择一名目标。');
    if (saved.targetActorIds.some(id => !legalTargets.includes(id))) throw new Error('玩家卡牌目标已经失效，请重新选择。');
    cards.push({ cardInstanceId, ...(actorId ? { actorId } : {}), targetActorIds: saved.targetActorIds });
  }
  const purchases: NonNullable<OperationSceneActionBatchCommand['purchases']>[number][] = [];
  for (const saved of draft.purchases ?? []) {
    const offer = view.currentScenePurchaseOffers.find(item => item.id === saved.offerId);
    if (!offer || offer.purchased) throw new Error('所选购买项已失效或已在本次 Run 购买，请重新检查。');
    purchases.push({ offerId: offer.id });
  }
  return { ...command, selections, ...(cards.length ? { cards } : {}), ...(purchases.length ? { purchases } : {}) };
}
