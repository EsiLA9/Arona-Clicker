import type { GameplayBActionHost, OperationFocusTarget } from './gameplay-b-action-port';
import type { OperationView } from '../../arona-clicker/contracts/operation/operation-view';
import { closeOperationWorkspaceMap, moveOperationWorkspaceMap, readOperationSceneDraft, saveOperationSceneDraft, setOperationWorkspaceTab, type OperationSceneDraft } from '../components/operation/operation-workspace';
import { operationRelationAnchors, operationRelationPath } from '../presentation/operation-card-relation';
import { resumeOperationCardHoverOverlay, suspendOperationCardHoverOverlay } from '../presentation/operation-card-hover-overlay';
import { requestPreparedCardLayout, preparedLayer } from './operation-card-layout';
import { operationWorkspaceHost, readLegalTargetIds, readLegalTargetMap, updateSceneFaceAccessibleName, updateFaceSelection, saveSceneDraftFromWorkspace, saveSceneDraftFromElement, operationLocationId, readCommandVersion, refreshAfterCommand, updateCostPreview, operationErrorText } from './operation-draft-actions';

interface OperationCardDrag {
  readonly source: HTMLButtonElement;
  readonly runId:string;
  readonly planVersion:number;
  readonly pointerId: number;
  readonly startX: number;
  readonly startY: number;
  readonly candidateIds: readonly string[];
  readonly dropMode: 'target' | 'scene-performer';
  readonly performerCandidateIds: readonly string[];
  active: boolean;
  hoveredActorId: string | null;
}

const cardDrags = new WeakMap<GameplayBActionHost, OperationCardDrag>();
const cancelledCardPointers=new WeakMap<GameplayBActionHost,{source:HTMLButtonElement;pointerId:number}>();
const gestureObservers=new WeakMap<GameplayBActionHost,MutationObserver>();
const suppressedCardClicks = new WeakMap<GameplayBActionHost, HTMLButtonElement>();
interface OperationMapDrag { readonly pointerId: number; readonly runId: string; readonly startX: number; readonly startY: number; readonly originX: number; readonly originY: number; readonly popup: HTMLElement; readonly capture:HTMLElement; }
const operationMapDrags = new WeakMap<GameplayBActionHost, OperationMapDrag>();
interface CardRelationPreviewState {
  pointer: HTMLButtonElement | null;
  focus: HTMLButtonElement | null;
}
const cardRelationPreviews = new WeakMap<GameplayBActionHost, CardRelationPreviewState>();
const CARD_DRAG_THRESHOLD=7;
function releasePointer(source:HTMLElement,id:number):void {
  try{if(source.hasPointerCapture?.(id))source.releasePointerCapture(id);}catch{/* Already detached. */}
}
function cardDragCurrent(ctrl:GameplayBActionHost,drag:OperationCardDrag):boolean {
  const workspace=ctrl.panelState.workspace;
  return drag.source.isConnected&&ctrl.root.contains(drag.source)&&workspace?.type==='operation'&&workspace.runId===drag.runId
    &&ctrl.game.operationEntry.getView(drag.runId)?.planVersion===drag.planVersion;
}
function endMapDrag(ctrl:GameplayBActionHost,drag:OperationMapDrag):void {
  operationMapDrags.delete(ctrl);releasePointer(drag.capture,drag.pointerId);
}
function suppressTrailingCardClick(ctrl:GameplayBActionHost,source:HTMLButtonElement):void {
  suppressedCardClicks.set(ctrl,source);
  window.setTimeout(()=>{if(suppressedCardClicks.get(ctrl)===source)suppressedCardClicks.delete(ctrl);},0);
}
function cancelCardDrag(ctrl:GameplayBActionHost,drag:OperationCardDrag,suppress:boolean):void {
  cardDrags.delete(ctrl);
  if(suppress&&drag.active)cancelledCardPointers.set(ctrl,{source:drag.source,pointerId:drag.pointerId});
  releasePointer(drag.source,drag.pointerId);clearCardDragPresentation(ctrl,drag);
}
function reconcileCardGestures(ctrl:GameplayBActionHost):void {
  const drag=cardDrags.get(ctrl);
  if(drag&&!cardDragCurrent(ctrl,drag))cancelCardDrag(ctrl,drag,false);
  const popup=operationMapDrags.get(ctrl),state=ctrl.panelState.workspace;
  if(popup&&(!popup.popup.isConnected||popup.popup.hidden||state?.type!=='operation'||state.runId!==popup.runId))endMapDrag(ctrl,popup);
  const preview=cardRelationPreviews.get(ctrl);
  if(preview?.pointer&&!preview.pointer.isConnected)preview.pointer=null;
  if(preview?.focus&&!preview.focus.isConnected)preview.focus=null;
}

function actorTargetAtPoint(ctrl: GameplayBActionHost, x: number, y: number, allowedIds: readonly string[]): string | null {
  const hit = document.elementFromPoint(x, y)?.closest<HTMLElement>('[data-operation-actor-target]');
  if (hit?.dataset.operationActorTarget && allowedIds.includes(hit.dataset.operationActorTarget)) return hit.dataset.operationActorTarget;
  for (const actor of ctrl.root.querySelectorAll<HTMLElement>('[data-operation-actor-target]')) {
    const id = actor.dataset.operationActorTarget;
    if (!id || !allowedIds.includes(id)) continue;
    const rect = actor.getBoundingClientRect();
    if (x >= rect.left && x <= rect.right && y >= rect.top && y <= rect.bottom) return id;
  }
  return null;
}

function drawCardRelation(ctrl: GameplayBActionHost, source: HTMLElement, targetActorId: string | null): void {
  const host = operationWorkspaceHost(source);
  const path = host?.querySelector<SVGPathElement>('[data-operation-drag-relation]');
  const target = targetActorId
    ? [...(host?.querySelectorAll<HTMLElement>('[data-operation-actor-target]') ?? [])].find(actor => actor.dataset.operationActorTarget === targetActorId)
    : null;
  if (!path || !target) {
    path?.setAttribute('visibility', 'hidden');
    return;
  }
  const svg = path.ownerSVGElement;
  if (!svg) return;
  path.removeAttribute('visibility');
  const svgRect = svg.getBoundingClientRect();
  svg.setAttribute('viewBox', `0 0 ${Math.max(1, svgRect.width)} ${Math.max(1, svgRect.height)}`);
  const sourceRect = source.getBoundingClientRect();
  const targetRect = target.getBoundingClientRect();
  const anchors = operationRelationAnchors(sourceRect, targetRect);
  const pathAnchors = {
    ...anchors,
    source: [anchors.source[0] - svgRect.left, anchors.source[1] - svgRect.top] as const,
    target: [anchors.target[0] - svgRect.left, anchors.target[1] - svgRect.top] as const,
  };
  path.setAttribute('d', operationRelationPath(pathAnchors));
  path.dataset.sourcePort = anchors.sourcePort;
  path.dataset.targetPort = anchors.targetPort;
  path.removeAttribute('visibility');
}

function currentActionRelationTarget(face: HTMLButtonElement): string | null {
  if (face.disabled || face.getAttribute('aria-pressed') !== 'true'
    || face.dataset.targetSelectionMode === 'all-eligible') return null;
  const legalTargetIds = readLegalTargetIds(face);
  if (!legalTargetIds.length) return null;
  let selectedTarget: string | undefined;
  if (face.matches('[data-operation-scene-choice], [data-operation-card-toggle]')) {
    try {
      const values = JSON.parse(face.dataset.selectedTargetActorIds ?? '[]') as unknown;
      selectedTarget = Array.isArray(values) ? values.find((id): id is string => typeof id === 'string' && legalTargetIds.includes(id)) : undefined;
    } catch { selectedTarget = undefined; }
  } else selectedTarget = face.dataset.selectedTargetActorId;
  const targetActorId = selectedTarget && legalTargetIds.includes(selectedTarget)
    ? selectedTarget
    : face.dataset.defaultTargetActorId || legalTargetIds[0];
  return targetActorId && legalTargetIds.includes(targetActorId) ? targetActorId : null;
}

function renderCardRelationPreview(ctrl: GameplayBActionHost): void {
  if (cardDrags.get(ctrl)?.active) return;
  const state = cardRelationPreviews.get(ctrl);
  const face = [state?.pointer, state?.focus].find(candidate =>
    candidate?.isConnected && currentActionRelationTarget(candidate),
  ) ?? null;
  if (!face) {
    const path = ctrl.root.querySelector<SVGPathElement>('[data-operation-drag-relation]');
    path?.setAttribute('visibility', 'hidden');
    return;
  }
  drawCardRelation(ctrl, face, currentActionRelationTarget(face));
}

function clearCardDragPresentation(ctrl: GameplayBActionHost, drag: OperationCardDrag): void {
  drag.source.classList.remove('is-card-drag-source');
  for (const actor of ctrl.root.querySelectorAll<HTMLElement>('[data-operation-actor-target].is-card-legal-target, [data-operation-actor-target].is-card-hover-target')) {
    actor.classList.remove('is-card-legal-target', 'is-card-hover-target');
  }
  const host = operationWorkspaceHost(drag.source);
  const path = host?.querySelector<SVGPathElement>('[data-operation-drag-relation]');
  path?.setAttribute('visibility', 'hidden');
  const preview = cardRelationPreviews.get(ctrl);
  if (preview?.pointer === drag.source) preview.pointer = null;
  if (preview?.focus === drag.source) preview.focus = null;
  const status = host?.querySelector<HTMLElement>('[data-operation-drag-status]');
  if (status) status.hidden = true;
  drag.source.closest<HTMLElement>('[data-workspace-frame="operation"]')?.classList.remove('is-card-dragging');
  resumeOperationCardHoverOverlay(ctrl.root);
}

function announceCardDrag(drag: OperationCardDrag, message: string): void {
  const host = operationWorkspaceHost(drag.source);
  const status = host?.querySelector<HTMLElement>('[data-operation-drag-status]');
  if (!status) return;
  status.textContent = message;
  status.hidden = false;
}

function announceCurrentOperationDrag(ctrl: GameplayBActionHost, message: string): void {
  const status = ctrl.root.querySelector<HTMLElement>('[data-workspace-frame="operation"] [data-operation-drag-status]');
  if (!status) return;
  status.textContent = message;
  status.hidden = false;
}

export function selectSceneCardTarget(ctrl: GameplayBActionHost, face: HTMLButtonElement, targetActorId: string): void {
  if (face.dataset.targetSelectionMode === 'all-eligible') return;
  const option = face.closest<HTMLElement>('[data-operation-scene-option]');
  const card = face.closest<HTMLElement>('[data-operation-scene-card]');
  if (!option || !card) return;
  card.querySelectorAll<HTMLElement>('[data-operation-scene-choice]').forEach(choice => updateFaceSelection(choice, choice === face));
  card.querySelectorAll<HTMLElement>('[data-operation-scene-option]').forEach(row => row.classList.toggle('is-selected', row === option));
  const map = readLegalTargetMap(face);
  const performerId = face.dataset.actorId ?? '';
  const legalTargets = map[performerId] ?? [];
  if (!legalTargets.includes(targetActorId)) return;
  let selectedTargets: string[] = [];
  try { const values = JSON.parse(face.dataset.selectedTargetActorIds ?? '[]') as unknown; if (Array.isArray(values)) selectedTargets = values.filter((id): id is string => typeof id === 'string' && legalTargets.includes(id)); } catch { /* use an empty draft */ }
  if (face.dataset.targetMode === 'global') {
    if (face.dataset.targetDefaulted === 'true') selectedTargets = [targetActorId];
    else if (selectedTargets.includes(targetActorId)) {
      selectedTargets = selectedTargets.length === 1 ? selectedTargets : selectedTargets.filter(id => id !== targetActorId);
    } else selectedTargets.push(targetActorId);
  } else selectedTargets = [targetActorId];
  face.dataset.targetDefaulted = 'false';
  face.dataset.selectedTargetActorIds = JSON.stringify(selectedTargets);
  face.dataset.legalTargetActorIds = JSON.stringify(legalTargets);
  const host = operationWorkspaceHost(face);
  const names = selectedTargets.map(id => [...(host?.querySelectorAll<HTMLElement>('[data-operation-actor-target]') ?? [])].find(actor => actor.dataset.operationActorTarget === id)?.querySelector<HTMLElement>('header strong')?.textContent?.trim() ?? '已选择目标');
  face.dataset.targetSummary = names.length ? '→ ' + names.join('、') : '拖到人物上指定目标';
  const summaryNode = face.querySelector<HTMLElement>('[data-operation-card-target-summary]');
  if (summaryNode) summaryNode.textContent = face.dataset.targetSummary;
  updateSceneFaceAccessibleName(face);
  saveSceneDraftFromElement(face);
  updateCostPreview(ctrl, face.closest<HTMLElement>('[data-workspace-frame="operation"]'));
}

export function applyPlayerCardTarget(ctrl: GameplayBActionHost, face: HTMLButtonElement, targetActorId: string): void {
  if (face.dataset.targetSelectionMode === 'all-eligible') return;
  const card = face.closest<HTMLElement>('[data-operation-player-card]');
  if (!card) return;
  face.setAttribute('aria-pressed', 'true');
  card.classList.add('is-selected');
  const actorId = face.dataset.actorId ?? '';
  const legalTargets = readLegalTargetIds(face);
  if (!legalTargets.includes(targetActorId)) return;
  let selectedTargets: string[] = [];
  try { const values = JSON.parse(face.dataset.selectedTargetActorIds ?? '[]') as unknown; if (Array.isArray(values)) selectedTargets = values.filter((id): id is string => typeof id === 'string' && legalTargets.includes(id)); } catch { /* use an empty draft */ }
  selectedTargets = face.dataset.targetMode === 'global'
    ? selectedTargets.includes(targetActorId) ? selectedTargets.filter(id => id !== targetActorId) : [...selectedTargets, targetActorId]
    : [targetActorId];
  face.dataset.selectedTargetActorIds = JSON.stringify(selectedTargets);
  const host = operationWorkspaceHost(face);
  const names = selectedTargets.map(id => [...(host?.querySelectorAll<HTMLElement>('[data-operation-actor-target]') ?? [])].find(actor => actor.dataset.operationActorTarget === id)?.querySelector<HTMLElement>('header strong')?.textContent?.trim() ?? '已选择目标');
  face.dataset.targetSummary = names.length ? '→ ' + names.join('、') : '拖到人物上指定目标';
  const summary = face.querySelector<HTMLElement>('[data-operation-card-target-summary]');
  if (summary) summary.textContent = face.dataset.targetSummary;
  updateSceneFaceAccessibleName(face);
  saveSceneDraftFromElement(face);
  updateCostPreview(ctrl, face.closest<HTMLElement>('[data-workspace-frame="operation"]'));
}

export function targetsAfterPerformerChange(
  previous: { readonly actorId?: string; readonly targetActorIds: readonly string[] } | undefined,
  nextActorId: string | undefined,
  legalTargets: readonly string[],
): string[] {
  if (previous && previous.actorId === nextActorId) return [...previous.targetActorIds];
  if (!previous?.actorId) return legalTargets.length === 1 ? [legalTargets[0]!] : [];
  return previous.targetActorIds.filter(targetActorId => legalTargets.includes(targetActorId));
}

function sceneActionTargetsAfterPerformerChange(
  previous: { readonly actorId?: string; readonly targetActorIds: readonly string[] } | undefined,
  nextActorId: string | undefined,
  legalTargets: readonly string[],
): string[] {
  if (previous && previous.actorId === nextActorId && previous.targetActorIds.length > 0) return [...previous.targetActorIds];
  const retained = previous?.targetActorIds.filter(targetActorId => legalTargets.includes(targetActorId)) ?? [];
  return retained.length ? retained : legalTargets[0] ? [legalTargets[0]] : [];
}

function applyCardDrop(ctrl: GameplayBActionHost, drag: OperationCardDrag, targetActorId: string): void {
  const face = drag.source;
  const kind = face.dataset.cardKind;
  if (kind === 'battle-action' || kind === 'scene-character-action') {
    const command = readCommandVersion(face);
    const actorId = face.dataset.actorId;
    const actionId = face.dataset.actionId;
    if (!command || !actorId || !actionId) return;
    const target = [...ctrl.root.querySelectorAll<HTMLElement>('[data-operation-actor-target]')]
      .find(actor => actor.dataset.operationActorTarget === targetActorId);
    const targetName = target?.querySelector<HTMLElement>('header strong')?.textContent?.trim()
      ?? target?.querySelector<HTMLElement>('strong')?.textContent?.trim()
      ?? '指定人物';
    try {
      ctrl.commands.operation.reviseIntervention({ ...command, draft: { actorId, actionId, targetActorId } });
      refreshAfterCommand(ctrl, command.runId, { type: 'action', actorId, actionId });
      announceCurrentOperationDrag(ctrl, '已把行动目标设为 ' + targetName + '。');
    } catch (error) {
      const message = operationErrorText(error);
      try { refreshAfterCommand(ctrl, command.runId, { type: 'action', actorId, actionId }, message); } catch { ctrl.toast.show(message, 'error'); }
    }
    return;
  }
  if (kind === 'scene-action') {
    if (drag.dropMode === 'scene-performer') {
      applyGlobalScenePerformer(ctrl, face, targetActorId);
      announceCardDrag(drag, '行动卡已挂靠到角色卡；再次拖动可选择作用目标。');
      return;
    }
    if (face.dataset.targetSelectionMode === 'all-eligible') {
      announceCardDrag(drag, '全体合格目标会按当前状态自动确定，不接受手动目标。');
      return;
    }
    selectSceneCardTarget(ctrl, face, targetActorId);
    announceCardDrag(drag, '已把這张行动牌指向合法目标。');
    return;
  }
  if (kind === 'player-card') {
    if (drag.dropMode === 'scene-performer') {
      applyPlayerCardPerformer(ctrl, face, targetActorId);
      announceCardDrag(drag, '场景牌已加入并挂靠到角色卡；再次拖动可选择作用目标。');
      return;
    }
    if (face.dataset.targetSelectionMode === 'all-eligible') {
      announceCardDrag(drag, '全体合格目标会按当前状态自动确定，不接受手动目标。');
      return;
    }
    applyPlayerCardTarget(ctrl, face, targetActorId);
    announceCardDrag(drag, '已把这张场景卡指向合法目标。');
  }
}

function applyPlayerCardPerformer(ctrl: GameplayBActionHost, face: HTMLButtonElement, actorId: string): void {
  const command = readCommandVersion(face);
  const locationId = operationLocationId(face);
  const view = command ? ctrl.game.operationEntry.getView(command.runId) : null;
  const cardInstanceId = face.closest<HTMLElement>('[data-operation-player-card]')?.dataset.operationPlayerCard;
  const card = view?.playerCards.hand.find(item => item.cardInstanceId === cardInstanceId);
  const localActivation = card?.performerPolicy === 'optional-student' && actorId === '';
  if (!command || !locationId || !view || !card || card.performerPolicy === 'none'
    || (!localActivation && !card.eligibleActorIds.includes(actorId))) return;
  const workspace = operationWorkspaceHost(face);
  const mountedDraft = workspace ? saveSceneDraftFromWorkspace(workspace) : null;
  const draft = mountedDraft ?? readOperationSceneDraft(command.runId, command.planVersion, locationId) ?? { selections: [], cards: [] };
  const legalTargets = localActivation ? card.legalActorlessTargetActorIds : card.legalTargetActorIdsByActorId[actorId] ?? [];
  const previous = draft.cards.find(item => item.cardInstanceId === card.cardInstanceId);
  const targetActorIds = card.targetSelectionMode === 'all-eligible'
    ? []
    : targetsAfterPerformerChange(previous, actorId || undefined, legalTargets);
  const cards = draft.cards.filter(item => item.cardInstanceId !== card.cardInstanceId);
  cards.push({ cardInstanceId: card.cardInstanceId, ...(actorId ? { actorId } : {}), targetActorIds });
  saveOperationSceneDraft(command.runId, command.planVersion, locationId, { ...draft, cards });
  ctrl.requestOperationWorkspaceRefresh(view, null);
  updateCostPreview(ctrl, workspace);
}

function applyGlobalScenePerformer(ctrl: GameplayBActionHost, face: HTMLButtonElement, actorId: string): void {
  const command = readCommandVersion(face);
  const locationId = operationLocationId(face);
  const view = command ? ctrl.game.operationEntry.getView(command.runId) : null;
  const action = view?.currentSceneActions.find(row => row.id === face.dataset.sceneActionId
    && row.scope === 'global' && row.performerPolicy !== 'none');
  if (!command || !locationId || !view || !action || actorId && !action.eligibleActorIds.includes(actorId)
    || !actorId && action.performerPolicy !== 'optional-student') return;
  const workspace = operationWorkspaceHost(face);
  const mountedDraft = workspace ? saveSceneDraftFromWorkspace(workspace) : null;
  const draft = mountedDraft ?? readOperationSceneDraft(command.runId, command.planVersion, locationId) ?? { selections: [], cards: [] };
  const previous = draft.selections.find(selection => selection.sceneActionId === action.id);
  const legalTargets = actorId ? action.legalTargetActorIdsByActorId[actorId] ?? [] : action.legalActorlessTargetActorIds;
  const targetActorIds = action.targetSelectionMode === 'all-eligible'
    ? []
    : sceneActionTargetsAfterPerformerChange(previous, actorId || undefined, legalTargets);
  saveOperationSceneDraft(command.runId, command.planVersion, locationId, {
    ...draft,
    selections: [
      ...draft.selections.filter(selection => selection.sceneActionId !== action.id),
      { sceneActionId: action.id, ...(actorId ? { actorId } : {}), targetActorIds },
    ],
  });
  ctrl.requestOperationWorkspaceRefresh(view, null);
  updateCostPreview(ctrl, workspace);
}

function focusPerformerPicker(ctrl: GameplayBActionHost, identity: string): void {
  const picker = [...ctrl.root.querySelectorAll<HTMLDetailsElement>('[data-operation-performer-picker]')]
    .find(node => node.dataset.cardKind === 'player-card' && node.dataset.cardIdentity === identity);
  const summary = picker?.querySelector<HTMLElement>(':scope > summary');
  summary?.focus({ preventScroll: true });
}

export function togglePreparedActionAlternatives(ctrl: GameplayBActionHost, current: HTMLElement, actorId: string, focusAlternative: boolean): void {
  const host = operationWorkspaceHost(current);
  if (!host) return;
  const layer = preparedLayer(host);
  if (!layer) return;
  const alternatives = [...layer.querySelectorAll<HTMLElement>('[data-operation-action-alternative]')]
    .filter(option => option.dataset.operationActionOwnerId === actorId);
  const panel = [...layer.querySelectorAll<HTMLElement>('[data-operation-action-alternatives-panel]')]
    .find(item => item.dataset.operationActionOwnerId === actorId);
  const isExpanded = current.getAttribute('aria-expanded') === 'true'
    || alternatives.some(option => !option.hidden)
    || Boolean(panel && !panel.hidden);
  const expanded = !isExpanded;
  current.setAttribute('aria-expanded', String(expanded));
  alternatives.forEach(option => { option.hidden = !expanded; });
  if (panel) panel.hidden = !expanded;
  if (expanded && focusAlternative) {
    alternatives.find(option => option instanceof HTMLButtonElement && !option.disabled)?.focus({ preventScroll: true });
  }
  requestPreparedCardLayout(ctrl);
}

function focusPublicPlayerCard(ctrl: GameplayBActionHost, identity: string): void {
  const card = [...ctrl.root.querySelectorAll<HTMLElement>('[data-operation-player-hand] [data-operation-player-card]')]
    .find(node => node.dataset.operationPlayerCard === identity);
  card?.querySelector<HTMLButtonElement>('[data-operation-card-toggle]')?.focus({ preventScroll: true });
}

export function assignClickedPerformer(ctrl: GameplayBActionHost, target: HTMLElement): void {
  const cardKind = target.dataset.cardKind;
  const identity = target.dataset.cardIdentity;
  const actorId = target.dataset.performerActorId;
  const command = readCommandVersion(target);
  const view = command ? ctrl.game.operationEntry.getView(command.runId) : null;
  if (!command || !view || view.planVersion !== command.planVersion || !actorId) return;
  if (cardKind === 'player-card' && identity) {
    const face = [...ctrl.root.querySelectorAll<HTMLButtonElement>('[data-operation-card-toggle]')]
      .find(button => button.dataset.cardInstanceId === identity);
    if (!face) return;
    applyPlayerCardPerformer(ctrl, face, actorId);
    focusPerformerPicker(ctrl, identity);
  }
}

export function clearClickedPerformer(ctrl: GameplayBActionHost, target: HTMLElement): void {
  const cardKind = target.dataset.cardKind;
  const identity = target.dataset.cardIdentity;
  const command = readCommandVersion(target);
  const view = command ? ctrl.game.operationEntry.getView(command.runId) : null;
  if (!command || cardKind !== 'player-card' || !identity || !view || view.planVersion !== command.planVersion) return;
  const workspace = operationWorkspaceHost(target);
  const locationId = view.currentLocationId;
  const draft = workspace ? saveSceneDraftFromWorkspace(workspace) : readOperationSceneDraft(command.runId, command.planVersion, locationId);
  if (!draft) return;
  const next: OperationSceneDraft = { ...draft, cards: draft.cards.filter(card => card.cardInstanceId !== identity) };
  saveOperationSceneDraft(command.runId, command.planVersion, locationId, next);
  ctrl.requestOperationWorkspaceRefresh(view, null);
  updateCostPreview(ctrl, operationWorkspaceHost(ctrl.root));
  focusPublicPlayerCard(ctrl, identity);
}

export function restoreMapOpenerFocus(ctrl: GameplayBActionHost, workspace: HTMLElement, runId: string, opener: HTMLElement | null): void {
  if (opener?.closest<HTMLElement>('[data-operation-right-view="background"]')?.hidden) {
    setOperationWorkspaceTab(runId, 'background');
    for (const tab of workspace.querySelectorAll<HTMLElement>('[data-operation-right-tab]')) {
      const selected = tab.dataset.operationRightTab === 'background';
      tab.setAttribute('aria-selected', String(selected));
      tab.tabIndex = selected ? 0 : -1;
    }
    for (const panel of workspace.querySelectorAll<HTMLElement>('[data-operation-right-view]')) panel.hidden = panel.dataset.operationRightView !== 'background';
    requestPreparedCardLayout(ctrl);
  }
  opener?.focus({ preventScroll: true });
}

export function bindCardTargetGestures(ctrl: GameplayBActionHost, signal:AbortSignal): void {
  const on=<K extends keyof HTMLElementEventMap>(type:K,handler:(event:HTMLElementEventMap[K])=>void,capture=false)=>ctrl.root.addEventListener(type,handler,{capture,signal});
  const relationPreviewState = (): CardRelationPreviewState => {
    let state = cardRelationPreviews.get(ctrl);
    if (!state) {
      state = { pointer: null, focus: null };
      cardRelationPreviews.set(ctrl, state);
    }
    return state;
  };
  const actionFaceFrom = (target: EventTarget | null): HTMLButtonElement | null => {
    if (!(target instanceof Element)) return null;
    const face = target.closest<HTMLButtonElement>('[data-operation-action-current][data-operation-action], [data-operation-scene-choice], [data-operation-card-toggle]');
    return face && currentActionRelationTarget(face) ? face : null;
  };
  on('pointerover', event => {
    if (cardDrags.get(ctrl)?.active) return;
    const face = actionFaceFrom(event.target);
    if (!face) return;
    if (event.relatedTarget instanceof Node && face.contains(event.relatedTarget)) return;
    relationPreviewState().pointer = face;
    renderCardRelationPreview(ctrl);
  });
  on('pointerout', event => {
    const face = actionFaceFrom(event.target);
    if (!face || event.relatedTarget instanceof Node && face.contains(event.relatedTarget)) return;
    const state = relationPreviewState();
    if (state.pointer === face) state.pointer = null;
    renderCardRelationPreview(ctrl);
  });
  on('focusin', event => {
    const face = actionFaceFrom(event.target);
    if (!face) return;
    relationPreviewState().focus = face;
    renderCardRelationPreview(ctrl);
  });
  on('focusout', event => {
    const face = actionFaceFrom(event.target);
    if (!face || event.relatedTarget instanceof Node && face.contains(event.relatedTarget)) return;
    const state = relationPreviewState();
    if (state.focus === face) state.focus = null;
    renderCardRelationPreview(ctrl);
  });
  on('pointerdown', event => {
    if (event.button !== 0 || ctrl.panelState.workspace?.type !== 'operation') return;
    reconcileCardGestures(ctrl);
    if(cardDrags.has(ctrl)||operationMapDrags.has(ctrl))return;
    cancelledCardPointers.delete(ctrl);suppressedCardClicks.delete(ctrl);
    const rawTarget = event.target;
    if (!(rawTarget instanceof Element)) return;
    const mapHandle = rawTarget.closest<HTMLElement>('[data-operation-map-drag-handle]');
    if (mapHandle && !rawTarget.closest('button')) {
      const popup = mapHandle.closest<HTMLElement>('[data-operation-map-popup]');
      const opener = ctrl.root.querySelector<HTMLElement>('[data-operation-map-open]');
      const runId = opener?.dataset.runId;
      if (!popup || popup.hidden || !runId) return;
      const rect = popup.getBoundingClientRect();
      const drag: OperationMapDrag = { pointerId: event.pointerId, runId, startX: event.clientX, startY: event.clientY, originX: rect.left, originY: rect.top, popup, capture:mapHandle };
      operationMapDrags.set(ctrl, drag);
      try { mapHandle.setPointerCapture(event.pointerId); } catch { /* Capture can fail if the workspace is being disposed. */ }
      event.preventDefault();
      return;
    }
    const face = rawTarget.closest<HTMLButtonElement>('[data-operation-action], [data-operation-scene-choice], [data-operation-card-toggle]');
    if (!face || face.disabled) return;
    const command=readCommandVersion(face);
    if(!command||command.runId!==ctrl.panelState.workspace.runId||ctrl.game.operationEntry.getView(command.runId)?.planVersion!==command.planVersion)return;
    const performerCandidateIds = (face.dataset.sceneActionScope === 'global' || face.dataset.cardKind === 'player-card')
      && face.dataset.performerPolicy !== 'none'
      && (face.dataset.performerPolicy === 'selected-student' || face.getAttribute('aria-pressed') !== 'true')
      ? (() => {
        try {
          const value = JSON.parse(face.dataset.operationPerformerCandidateActorIds ?? '[]') as unknown;
          return Array.isArray(value) ? value.filter((id): id is string => typeof id === 'string') : [];
        } catch { return []; }
      })()
      : [];
    const dropMode: OperationCardDrag['dropMode'] = performerCandidateIds.length > 0 && !face.dataset.actorId
      ? 'scene-performer'
      : 'target';
    if (dropMode === 'target' && face.dataset.targetSelectionMode === 'all-eligible') return;
    const candidateIds = dropMode === 'scene-performer' ? performerCandidateIds : readLegalTargetIds(face);
    if (!candidateIds.length || dropMode === 'target' && candidateIds.length < 2 && face.dataset.cardKind === 'battle-action') return;
    const drag: OperationCardDrag = {
      source: face,
      ...command,
      pointerId: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      candidateIds,
      dropMode,
      performerCandidateIds,
      active: false,
      hoveredActorId: null,
    };
    cardDrags.set(ctrl, drag);
    try { face.setPointerCapture(event.pointerId); } catch { /* Browser may refuse capture when a region is replaced. */ }
  });
  on('pointermove', event => {
    reconcileCardGestures(ctrl);
    const mapDrag = operationMapDrags.get(ctrl);
    if (mapDrag && mapDrag.pointerId === event.pointerId) {
      const rect = mapDrag.popup.getBoundingClientRect();
      const x = Math.max(8, Math.min(window.innerWidth - rect.width - 8, mapDrag.originX + event.clientX - mapDrag.startX));
      const y = Math.max(8, Math.min(window.innerHeight - rect.height - 8, mapDrag.originY + event.clientY - mapDrag.startY));
      mapDrag.popup.style.setProperty('--operation-map-x', `${x}px`);
      mapDrag.popup.style.setProperty('--operation-map-y', `${y}px`);
      moveOperationWorkspaceMap(mapDrag.runId, x, y);
      if (event.cancelable) event.preventDefault();
      return;
    }
    const drag = cardDrags.get(ctrl);
    if (!drag || drag.pointerId !== event.pointerId) return;
    if (!drag.active && Math.hypot(event.clientX - drag.startX, event.clientY - drag.startY) >= CARD_DRAG_THRESHOLD) {
      drag.active = true;
      suspendOperationCardHoverOverlay(ctrl.root);
      drawCardRelation(ctrl, drag.source, null);
      drag.source.classList.add('is-card-drag-source');
      drag.source.closest<HTMLElement>('[data-workspace-frame="operation"]')?.classList.add('is-card-dragging');
      for (const actor of ctrl.root.querySelectorAll<HTMLElement>('[data-operation-actor-target]')) {
        if (drag.candidateIds.includes(actor.dataset.operationActorTarget ?? '')) actor.classList.add('is-card-legal-target');
      }
      announceCardDrag(drag, drag.dropMode === 'scene-performer'
        ? '拖到角色卡上，将行动挂靠到该角色；按 Escape 取消。'
        : '拖到高亮人物上设置合法目标；执行者归属不会改变。按 Escape 取消。');
    }
    if (!drag.active) return;
    if (event.cancelable) event.preventDefault();
    const targetId = actorTargetAtPoint(ctrl, event.clientX, event.clientY, drag.candidateIds);
    if (drag.hoveredActorId !== targetId) {
      for (const actor of ctrl.root.querySelectorAll<HTMLElement>('[data-operation-actor-target].is-card-hover-target')) actor.classList.remove('is-card-hover-target');
      drag.hoveredActorId = targetId;
      if (targetId) {
        for (const actor of ctrl.root.querySelectorAll<HTMLElement>('[data-operation-actor-target]')) {
          if (actor.dataset.operationActorTarget === targetId) actor.classList.add('is-card-hover-target');
        }
      }
      drawCardRelation(ctrl, drag.source, targetId);
    }
  });
  on('pointerup', event => {
    const mapDrag = operationMapDrags.get(ctrl);
    if (mapDrag && mapDrag.pointerId === event.pointerId) { endMapDrag(ctrl,mapDrag); return; }
    const cancelled=cancelledCardPointers.get(ctrl);
    if(cancelled?.pointerId===event.pointerId){cancelledCardPointers.delete(ctrl);suppressTrailingCardClick(ctrl,cancelled.source);return;}
    const drag = cardDrags.get(ctrl);
    if (!drag || drag.pointerId !== event.pointerId) return;
    const current=cardDragCurrent(ctrl,drag);
    cardDrags.delete(ctrl);
    if (drag.active) {
      suppressTrailingCardClick(ctrl,drag.source);
      const targetId = actorTargetAtPoint(ctrl, event.clientX, event.clientY, drag.candidateIds);
      clearCardDragPresentation(ctrl, drag);
      if (current&&targetId) applyCardDrop(ctrl, drag, targetId);
      else announceCardDrag(drag, drag.dropMode === 'scene-performer' ? '未指定执行者：请把卡牌放到角色卡上。' : '未更改目标：请放到高亮人物上。');
    } else {
      // A normal click should keep the focused/hovered current-action preview visible.
    }
  });
  const cancel = (event: PointerEvent): void => {
    const mapDrag = operationMapDrags.get(ctrl);
    if (mapDrag && mapDrag.pointerId === event.pointerId) { endMapDrag(ctrl,mapDrag); return; }
    const drag = cardDrags.get(ctrl);
    if (!drag || drag.pointerId !== event.pointerId) return;
    cancelCardDrag(ctrl,drag,event.type==='lostpointercapture');
  };
  on('pointercancel', cancel);
  on('lostpointercapture', cancel, true);
  on('keydown', event => {
    const rawTarget = event.target;
    if (rawTarget instanceof Element && rawTarget.matches('[data-operation-right-tab]') && ['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) {
      event.preventDefault();
      const tabs = [...(operationWorkspaceHost(rawTarget)?.querySelectorAll<HTMLButtonElement>('[data-operation-right-tab]') ?? [])];
      const index = tabs.indexOf(rawTarget as HTMLButtonElement);
      const next = event.key === 'Home' ? tabs[0] : event.key === 'End' ? tabs[tabs.length - 1] : tabs[(index + (event.key === 'ArrowRight' ? 1 : -1) + tabs.length) % tabs.length];
      next?.focus({ preventScroll: true });
      next?.click();
      return;
    }
    const mapHandle = rawTarget instanceof Element ? rawTarget.closest<HTMLElement>('[data-operation-map-drag-handle]') : null;
    if (mapHandle && ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(event.key)) {
      event.preventDefault();
      const popup = mapHandle.closest<HTMLElement>('[data-operation-map-popup]');
      const opener = operationWorkspaceHost(mapHandle)?.querySelector<HTMLElement>('[data-operation-map-open]');
      const runId = opener?.dataset.runId;
      if (popup && runId) {
        const rect = popup.getBoundingClientRect();
        const delta = 24;
        const x = Math.max(8, Math.min(window.innerWidth - rect.width - 8, rect.left + (event.key === 'ArrowLeft' ? -delta : event.key === 'ArrowRight' ? delta : 0)));
        const y = Math.max(8, Math.min(window.innerHeight - rect.height - 8, rect.top + (event.key === 'ArrowUp' ? -delta : event.key === 'ArrowDown' ? delta : 0)));
        popup.style.setProperty('--operation-map-x', `${x}px`);
        popup.style.setProperty('--operation-map-y', `${y}px`);
        moveOperationWorkspaceMap(runId, x, y);
      }
      return;
    }
    if (event.key !== 'Escape') return;
    const popup = ctrl.root.querySelector<HTMLElement>('[data-operation-map-popup]:not([hidden])');
    if (popup) {
      event.preventDefault();
      const workspace = operationWorkspaceHost(popup) ?? ctrl.root;
      const opener = workspace.querySelector<HTMLElement>('[data-operation-map-open][aria-expanded="true"]')
        ?? workspace.querySelector<HTMLElement>('[data-operation-map-open]');
      const runId = opener?.dataset.runId;
      const mapId = popup.dataset.operationMapPopup;
      if (runId && mapId) closeOperationWorkspaceMap(runId, mapId);
      popup.hidden = true;
      const mapDrag=operationMapDrags.get(ctrl);if(mapDrag)endMapDrag(ctrl,mapDrag);
      for (const mapOpener of workspace.querySelectorAll<HTMLElement>('[data-operation-map-open]')) {
        mapOpener.setAttribute('aria-expanded', 'false');
      }
      if (runId) restoreMapOpenerFocus(ctrl, workspace, runId, opener);
      return;
    }
    const drag = cardDrags.get(ctrl);
    if (drag) {
      event.preventDefault();
      event.stopPropagation();
      cancelCardDrag(ctrl,drag,true);
      drag.source.focus({ preventScroll: true });
      return;
    }
    const host = operationWorkspaceHost(rawTarget instanceof Element ? rawTarget : null);
    const expandedCurrent = host?.querySelector<HTMLElement>('[data-operation-action-current][aria-expanded="true"], [data-operation-action-current-toggle][aria-expanded="true"]');
    if (expandedCurrent) {
      event.preventDefault();
      for (const panel of host?.querySelectorAll<HTMLElement>('[data-operation-action-alternatives-panel], [data-operation-action-alternative]') ?? []) panel.hidden = true;
      expandedCurrent?.setAttribute('aria-expanded', 'false');
      expandedCurrent.focus({ preventScroll: true });
    }
  }, true);
  on('click', event => {
    if (event.detail === 0) return;
    const source = suppressedCardClicks.get(ctrl);
    const rawTarget = event.target;
    if (!source || !(rawTarget instanceof Element)) return;
    const clickedFace = rawTarget.closest<HTMLElement>('[data-operation-action], [data-operation-scene-choice], [data-operation-card-toggle]');
    if (clickedFace !== source) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    suppressedCardClicks.delete(ctrl);
  }, true);
  if(typeof MutationObserver!=='undefined'){
    const observer=new MutationObserver(()=>reconcileCardGestures(ctrl));
    observer.observe(ctrl.root,{childList:true,subtree:true});gestureObservers.set(ctrl,observer);
  }
}

export function disposeCardGestures(ctrl:GameplayBActionHost):void {
  const drag=cardDrags.get(ctrl);
  gestureObservers.get(ctrl)?.disconnect();gestureObservers.delete(ctrl);
  if(drag)cancelCardDrag(ctrl,drag,false);
  const popup=operationMapDrags.get(ctrl);if(popup)endMapDrag(ctrl,popup);
  cardRelationPreviews.delete(ctrl);suppressedCardClicks.delete(ctrl);cancelledCardPointers.delete(ctrl);
}
