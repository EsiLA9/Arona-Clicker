import type { StoryDraft, StoryDraftNode } from './model';
import { currentDraft,setInsertionPoint,canBindStoryNodeToFlagReader,canBindStoryNodeToChoiceOption,bindStoryNodeToFlagReader,bindStoryNodeToChoiceOption,isGeneratedStoryNodeId,moveNodeToInsertionPoint } from './model';
import { currentRelatedFlagCatalog } from './flag-catalog-view';
import { bindFlagTableNode,canBindFlagTableNode } from './flag-table-binding';
import { copyStoryNode,pasteStoryNode,type StoryNodeClipboard } from './node-clipboard';
import type { StoryNodeContextMenu } from './node-context-menu';
import { hasStoryNodeOverlay } from './property-fields';
import { editProperty,type PropertyPath } from './property-model';
import { valueAt } from './structured-value';
import type { BindingState,WorkingNodeBinding,StoryReadBinding,PropertyBinding } from './binding-contracts';

const STORY_EDITOR_DRAG_TYPE = 'application/x-acprogram-story-editor';
type StoryEditorDragItem = { version: 1; draftId: string; nodeId: string } &
  ({ kind: 'story-node' } | { kind: 'story-flag'; flagName: string; optionId?: string });
function readStoryDragItem(event: DragEvent): StoryEditorDragItem | undefined {
  const raw = event.dataTransfer?.getData(STORY_EDITOR_DRAG_TYPE);
  if (!raw) return;
  try {
    const value: unknown = JSON.parse(raw);
    if (!value || typeof value !== 'object') return;
    const item = value as Partial<StoryEditorDragItem>;
    return item.version === 1 && typeof item.draftId === 'string' && typeof item.nodeId === 'string'
      && (item.kind === 'story-node' || item.kind === 'story-flag' && typeof item.flagName === 'string' && (item.optionId === undefined || typeof item.optionId === 'string'))
      ? item as StoryEditorDragItem : undefined;
  } catch { return; }
}
function hasFlowFlag(node: StoryDraftNode, flagName: string, optionId?: string): boolean {
  if (optionId === undefined) return node.requiresFlag === flagName;
  if (node.type !== 'click' || node.interaction.kind !== 'choice') return false;
  const option = node.interaction.options?.find(option => option.id === optionId);
  return option?.requiresFlag === flagName || Array.isArray(option?.marks) && option.marks.includes(flagName);
}
function storyDropAnchor(target: Element | null, clientY: number, nodes: readonly { id: string }[]): string | null | undefined {
  const dropTarget = target?.closest<HTMLElement>('[data-story-drop-target]');
  if (dropTarget?.dataset.storyDropTarget === 'insertion-point') {
    if (dropTarget.hasAttribute('data-story-insertion-end')) return null;
    return dropTarget.dataset.storyInsertionBefore;
  }
  if (dropTarget?.dataset.storyDropTarget === 'story-node') {
    const nodeId = dropTarget.dataset.editorNode;
    const index = nodes.findIndex(node => node.id === nodeId);
    if (index < 0) return undefined;
    const rect = dropTarget.getBoundingClientRect();
    return clientY < rect.top + rect.height / 2 ? nodeId! : nodes[index + 1]?.id ?? null;
  }
  return undefined;
}
function workingDropAnchor(flow: HTMLElement, event: DragEvent): string | null | undefined {
  const nodes = [...flow.querySelectorAll<HTMLElement>(':scope > [data-editor-node]')].map(node => ({ id: node.dataset.editorNode! }));
  return storyDropAnchor(event.target instanceof Element ? event.target : null, event.clientY, nodes);
}
interface ChoiceFlagDropTarget { choiceNodeId: string; optionIndex: number; optionId: string }
function choiceFlagDropTarget(target: Element | null): ChoiceFlagDropTarget | undefined {
  const card = target?.closest<HTMLElement>('[data-story-drop-target="choice-flag"]');
  if (!card) return;
  const optionIndex = Number(card.dataset.storyOptionIndex);
  const choiceNodeId = card.dataset.storyChoiceNode;
  const optionId = card.dataset.storyOptionId;
  return choiceNodeId && optionId && Number.isInteger(optionIndex) && optionIndex >= 0 ? { choiceNodeId, optionIndex, optionId } : undefined;
}
function storyFlagBindingDrop(target: Element | null, item: StoryEditorDragItem) {
  const element = target?.closest<HTMLElement>(item.kind === 'story-flag' ? '[data-editor-node]' : '[data-story-drop-target="story-flag-reader"]');
  const flagName = item.kind === 'story-flag' ? item.flagName : element?.dataset.storyFlagName;
  const nodeId = item.kind === 'story-flag' ? element?.dataset.editorNode : item.nodeId;
  return element && flagName && nodeId ? { element, flagName, nodeId } : undefined;
}
function clearStoryFlagDropStates(flow: HTMLElement): void {
  for (const element of flow.querySelectorAll<HTMLElement>('[data-story-flag-drop-status]')) delete element.dataset.storyFlagDropStatus;
}

function flagTableDropTarget(target: EventTarget | null): HTMLElement | null {
  return target instanceof Element && !target.closest('.story-editor-flag-details')
    ? target.closest<HTMLElement>('[data-story-drop-target="story-flag-table"]')
    : null;
}
function highlightStoryDropAnchor(flow: HTMLElement, beforeNodeId: string | null): void {
  for (const slot of flow.querySelectorAll<HTMLElement>('[data-story-drop-target="insertion-point"]')) {
    const active = beforeNodeId === null ? slot.hasAttribute('data-story-insertion-end') : slot.dataset.storyInsertionBefore === beforeNodeId;
    slot.classList.toggle('is-drop-target', active);
  }
}

interface OverlaySource {id:string;copy:{recordId:string}}
export interface NodeInteractionPorts extends BindingState,StoryReadBinding,WorkingNodeBinding,PropertyBinding{
  readonly nodeMenu:Pick<StoryNodeContextMenu,'open'|'dismissBeforeMutation'>;
  selectNode(id:string|null):void;
  isOpen():boolean;
  activeBrowseId():string|undefined;
  clearFlagTableDrop(row:HTMLElement):void;
  editWorkingNodeOrder(action:'up'|'down'|'delete-node'|{nodeId:string;before:string|null}):boolean;
  openGeneratedNodeIdPrompt(draftId:string,nodeId:string,optionId:string):void;
  workingCanvasDocument():StoryDraft['document']|undefined;
  workingTargetSource():OverlaySource|undefined;
  handleSceneCard(root:HTMLElement,event:MouseEvent):void;
  updateLinkedStoryInput(field:HTMLInputElement):void;
  linkedStoryIsCurrent(field:HTMLInputElement):boolean;
}
type OverlayDrag={root:HTMLElement;working:OverlaySource|undefined;initial:string;moved:boolean;pointerId:number;draftId:string;nodeId:string;
  path:PropertyPath;overlay:HTMLElement;canvas:HTMLElement;pixels:boolean;x:number;y:number;baseX:number;baseY:number;offsetX:number;offsetY:number};
/** One editor-local drag/clipboard owner shared by independently mounted columns. */
export class StoryNodeInteractions{
  private draggingItem:StoryEditorDragItem|null=null;
  private nodeClipboard?:StoryNodeClipboard;
  private overlayDrag?:OverlayDrag;
  handlers(root:HTMLElement,ports:NodeInteractionPorts,canWrite:()=>boolean){
    const select = (event: Event): void => {
      const target = event.target instanceof Element ? event.target.closest<HTMLElement>('[data-editor-node]') : null;
      if (!target || !root.contains(target)) return;
      if (event.type === 'contextmenu') event.preventDefault();
      ports.selectNode(target.dataset.editorNode??null);
    };
    const contextMenu = (event: MouseEvent): void => {
      const element = event.target instanceof Element ? event.target : null;
      if (!element || element.closest('input, textarea, select, [contenteditable]')) return;
      const gap = element.closest<HTMLElement>('[data-story-insertion-before], [data-story-insertion-end]');
      const node = element.closest<HTMLElement>('[data-editor-node]');
      const anchor = gap ?? node;
      const draft = currentDraft(ports.state), targetId = ports.state.target?.id;
      if (!anchor || !root.contains(anchor) || !draft || ports.state.target?.kind !== 'story') return;
      event.preventDefault();
      const live = () => canWrite() && ports.isOpen() && anchor.isConnected && currentDraft(ports.state) === draft && ports.state.target?.kind === 'story' && ports.state.target.id === targetId;
      if (gap) {
        const before = gap.hasAttribute('data-story-insertion-end') ? null : gap.dataset.storyInsertionBefore!;
        if (!setInsertionPoint(ports.state,before)) return;
        ports.requestRefresh();
        ports.nodeMenu.open(anchor,event.clientX,event.clientY,'粘贴',!this.nodeClipboard || ports.writeBlocked,() => {
          if (!live() || !this.nodeClipboard) return;
          const pasted = pasteStoryNode(ports.state,this.nodeClipboard,before);
          if (!pasted) return;
          ports.state.inspectorView = 'node'; ports.state.error = null; ports.state.notice = `已粘贴节点 ${pasted.id}`; ports.requestRefresh();
        });
      } else {
        select(event);
        const nodeId = node!.dataset.editorNode!;
        ports.nodeMenu.open(anchor,event.clientX,event.clientY,'复制',false,() => {
          if (!live()) return;
          const copied = copyStoryNode(draft,nodeId);
          if (!copied) return;
          this.nodeClipboard = copied; ports.state.notice = `已复制节点 ${nodeId}`; ports.requestRefresh();
        });
      }
    };
    const dragStart = (event: DragEvent): void => {
      if(event.target instanceof Element&&event.target.closest('[data-story-performance-toggle], [data-story-overlay-canvas]')) {event.preventDefault();return;}
      const target = event.target instanceof Element ? event.target.closest<HTMLElement>('[data-editor-node]') : null;
      const draft = currentDraft(ports.state);
      if (!target || !root.contains(target) || !event.dataTransfer) { event.preventDefault(); return; }
      const nodeId = target.dataset.editorNode ?? '';
      const flag = event.target instanceof Element ? event.target.closest<HTMLElement>('[data-story-drop-target="story-flag-reader"]') : null;
      const working = target.closest('[data-story-working-order]');
      if (working) {
        const instance = ports.activeBrowseId();
        if (!instance || !nodeId || flag) { event.preventDefault(); return; }
        const item: StoryEditorDragItem = { version: 1, kind: 'story-node', draftId: instance, nodeId };
        this.draggingItem = item;
        event.dataTransfer.setData(STORY_EDITOR_DRAG_TYPE, JSON.stringify(item));
        event.dataTransfer.effectAllowed = 'move';
        target.classList.add('is-dragging');
        return;
      }
      const node = draft?.document.nodes.find(node => node.id === nodeId);
      if (!draft || !node || ports.writeBlocked) { event.preventDefault(); return; }
      const flagName = flag?.dataset.storyFlagName;
      const optionId = flag?.closest<HTMLElement>('[data-story-option-id]')?.dataset.storyOptionId;
      const origin = { version: 1 as const, draftId: draft.draftId, nodeId };
      if (flagName && !hasFlowFlag(node, flagName, optionId)) { event.preventDefault(); return; }
      const item: StoryEditorDragItem = flagName
        ? { ...origin, kind: 'story-flag', flagName, optionId }
        : { ...origin, kind: 'story-node' };
      this.draggingItem = item;
      event.dataTransfer.setData(STORY_EDITOR_DRAG_TYPE, JSON.stringify(item));
      event.dataTransfer.effectAllowed = 'copyMove';
      (flag ?? target).classList.add('is-dragging');
    };
    const dragOver = (event: DragEvent): void => {
      const flagRow = flagTableDropTarget(event.target);
      if (flagRow && root.contains(flagRow)) {
        const draft = currentDraft(ports.state), item = this.draggingItem;
        if (!draft || ports.state.target?.kind !== 'story' || ports.writeBlocked || item?.kind !== 'story-node' || item.draftId !== draft.draftId || !event.dataTransfer?.types.includes(STORY_EDITOR_DRAG_TYPE)) return;
        for (const row of root.querySelectorAll<HTMLElement>('[data-story-drop-target="story-flag-table"]')) if (row !== flagRow) ports.clearFlagTableDrop(row);
        const plan = flagRow.dataset.storyFlagKind === 'local' ? canBindFlagTableNode(draft,currentRelatedFlagCatalog(ports.editorContext(),ports.state),flagRow.dataset.storyFlagName!,flagRow.dataset.storyFlagScope!,item.nodeId) : {ok:false as const};
        flagRow.classList.toggle('is-drop-target',plan.ok); flagRow.classList.toggle('is-drop-invalid',!plan.ok);
        const status = plan.ok ? plan.changed ? '可绑定' : '已绑定' : '不可绑定';
        flagRow.dataset.storyFlagDropStatus = status;
        flagRow.querySelector('summary')?.setAttribute('data-drop-label', status);
        event.preventDefault(); event.dataTransfer.dropEffect = plan.ok ? 'move' : 'none'; return;
      }
      const flow = event.target instanceof Element ? event.target.closest<HTMLElement>('.story-editor-flow') : null;
      const draft = currentDraft(ports.state);
      const item = this.draggingItem;
      if (flow?.hasAttribute('data-story-working-order')) {
        if (item?.kind !== 'story-node' || item.draftId !== ports.activeBrowseId() || !event.dataTransfer?.types.includes(STORY_EDITOR_DRAG_TYPE)) return;
        const anchor = workingDropAnchor(flow, event);
        if (anchor === undefined || anchor === item.nodeId) return;
        event.preventDefault();
        event.dataTransfer.dropEffect = 'move';
        highlightStoryDropAnchor(flow, anchor);
        return;
      }
      if (!flow || !draft || ports.writeBlocked || !item || draft.draftId !== item.draftId
        || !event.dataTransfer?.types.includes(STORY_EDITOR_DRAG_TYPE)) return;
      clearStoryFlagDropStates(flow);
      const element = event.target instanceof Element ? event.target : null;
      const binding = storyFlagBindingDrop(element, item);
      if (binding) {
        const plan = canBindStoryNodeToFlagReader(draft, binding.flagName, binding.nodeId);
        highlightStoryDropAnchor(flow, ports.state.insertionBeforeNodeId);
        binding.element.dataset.storyFlagDropStatus = plan.ok ? plan.changed ? '可绑定' : '已绑定' : '不可绑定';
        event.preventDefault();
        event.dataTransfer.dropEffect = plan.ok ? 'copy' : 'none';
        return;
      }
      if (item.kind !== 'story-node') return;
      const choiceTarget = choiceFlagDropTarget(element);
      const option = element?.closest<HTMLElement>('[data-story-drop-target="choice-flag"]');
      if (choiceTarget && option) {
        const plan = canBindStoryNodeToChoiceOption(draft, choiceTarget.choiceNodeId, choiceTarget.optionIndex, choiceTarget.optionId, item.nodeId);
        highlightStoryDropAnchor(flow, ports.state.insertionBeforeNodeId);
        option.dataset.storyFlagDropStatus = plan.ok ? plan.created ? '可绑定' : '已绑定' : '不可绑定';
        event.preventDefault();
        event.dataTransfer.dropEffect = plan.ok ? 'copy' : 'none';
        return;
      }
      const anchor = storyDropAnchor(element, event.clientY, draft.document.nodes);
      if (anchor === undefined || anchor === item.nodeId) return;
      event.preventDefault();
      if (event.dataTransfer) event.dataTransfer.dropEffect = 'move';
      highlightStoryDropAnchor(flow, anchor);
    };
    const dragLeave = (event: DragEvent): void => {
      const binding = event.target instanceof Element ? event.target.closest<HTMLElement>('[data-story-flag-drop-status]') : null;
      if (binding && !(event.relatedTarget instanceof Node && binding.contains(event.relatedTarget))) delete binding.dataset.storyFlagDropStatus;
      const flagRow = flagTableDropTarget(event.target);
      if (flagRow && flagTableDropTarget(event.relatedTarget) !== flagRow) ports.clearFlagTableDrop(flagRow);
      const flow = event.target instanceof Element ? event.target.closest<HTMLElement>('.story-editor-flow') : null;
      if (!flow || event.relatedTarget instanceof Node && flow.contains(event.relatedTarget)) return;
      clearStoryFlagDropStates(flow);
      highlightStoryDropAnchor(flow, ports.state.insertionBeforeNodeId);
    };
    const drop = (event: DragEvent): void => {
      const flagRow = flagTableDropTarget(event.target);
      if (flagRow && root.contains(flagRow)) {
        const draft = currentDraft(ports.state), item = readStoryDragItem(event);
        if (!draft || ports.state.target?.kind !== 'story' || ports.writeBlocked || item?.kind !== 'story-node' || item.draftId !== draft.draftId) return;
        event.preventDefault();
        const result = flagRow.dataset.storyFlagKind === 'local' ? bindFlagTableNode(draft,currentRelatedFlagCatalog(ports.editorContext(),ports.state),flagRow.dataset.storyFlagName!,flagRow.dataset.storyFlagScope!,item.nodeId) : {ok:false,reason:'全局标记不能作为节点的局部执行条件。'};
        ports.state.error = result.ok ? null : result.reason;
        ports.state.inspectorView = 'story'; ports.state.storyInspectorTab = 'flags';
        ports.clearFlagTableDrop(flagRow);
        ports.requestRefresh(); return;
      }
      const flow = event.target instanceof Element ? event.target.closest<HTMLElement>('.story-editor-flow') : null;
      const draft = currentDraft(ports.state);
      const item = readStoryDragItem(event);
      if (flow?.hasAttribute('data-story-working-order')) {
        if (item?.kind !== 'story-node' || item.draftId !== ports.activeBrowseId()) return;
        const anchor = workingDropAnchor(flow, event);
        if (anchor === undefined || anchor === item.nodeId) return;
        event.preventDefault();
        ports.editWorkingNodeOrder({ nodeId: item.nodeId, before: anchor });
        ports.requestRefresh();
        highlightStoryDropAnchor(flow, ports.state.insertionBeforeNodeId);
        return;
      }
      if (!flow || !draft || ports.writeBlocked || !item || item.draftId !== draft.draftId) return;
      const source = draft.document.nodes.find(node => node.id === item.nodeId);
      if (!source || item.kind === 'story-flag' && !hasFlowFlag(source, item.flagName, item.optionId)) return;
      const element = event.target instanceof Element ? event.target : null;
      const binding = storyFlagBindingDrop(element, item);
      if (binding) {
        event.preventDefault();
        const result = bindStoryNodeToFlagReader(ports.state, binding.flagName, binding.nodeId);
        if (!result.ok) ports.state.error = result.reason;
        else ports.state.error = null;
        ports.requestRefresh();
        clearStoryFlagDropStates(flow);
        highlightStoryDropAnchor(flow, ports.state.insertionBeforeNodeId);
        return;
      }
      if (item.kind !== 'story-node') return;
      const choiceTarget = choiceFlagDropTarget(element);
      if (choiceTarget) {
        event.preventDefault();
        const result = bindStoryNodeToChoiceOption(ports.state, choiceTarget.choiceNodeId, choiceTarget.optionIndex, choiceTarget.optionId, item.nodeId);
        if (!result.ok) {
          ports.state.error = result.reason;
          ports.requestRefresh();
        } else {
          ports.state.error = null;
          ports.requestRefresh();
          if (result.created && isGeneratedStoryNodeId(item.nodeId)) ports.openGeneratedNodeIdPrompt(draft.draftId, item.nodeId, choiceTarget.optionId);
        }
        clearStoryFlagDropStates(flow);
        highlightStoryDropAnchor(flow, ports.state.insertionBeforeNodeId);
        return;
      }
      const anchor = storyDropAnchor(event.target instanceof Element ? event.target : null, event.clientY, draft.document.nodes);
      if (anchor === undefined || anchor === item.nodeId) return;
      event.preventDefault();
      if (moveNodeToInsertionPoint(ports.state, item.nodeId, anchor)) ports.requestRefresh();
      highlightStoryDropAnchor(flow, ports.state.insertionBeforeNodeId);
    };
    const dragEnd = (): void => {
      for (const row of root.querySelectorAll<HTMLElement>('[data-story-drop-target="story-flag-table"]')) ports.clearFlagTableDrop(row);
      this.draggingItem = null;
      const flow = root.matches('.story-editor-flow') ? root : root.querySelector<HTMLElement>('.story-editor-flow');
      for (const target of flow?.querySelectorAll('.is-dragging') ?? []) target.classList.remove('is-dragging');
      if (flow) { clearStoryFlagDropStates(flow); highlightStoryDropAnchor(flow, ports.state.insertionBeforeNodeId); }
    };
    const overlayPointerDown = (event: PointerEvent): void => {
      if (event.button !== 0) return;
      const target = event.target instanceof Element ? event.target.closest<HTMLElement>('[data-chat-text]') : null;
      const canvas = target?.closest<HTMLElement>('[data-story-overlay-canvas]'); const draft = currentDraft(ports.state);
      const node = ports.workingCanvasDocument()?.nodes.find(node => node.id === canvas?.dataset.storyOverlayNode);
      const path = ports.parsePropertyPath(canvas?.dataset.storyOverlayPath);
      if (!target || !canvas || !draft || canvas.dataset.storyOverlayDraft!==draft.draftId || !node || !path || !root.contains(canvas)) return;
      const rect=canvas.getBoundingClientRect();if(!rect.width||!rect.height)return;
      const positionX = target.style.getPropertyValue('--story-overlay-x');
      const pixels = positionX.endsWith('px');
      const x = Number.parseFloat(positionX) / (pixels ? 1 : 100);
      const y = Number.parseFloat(target.style.getPropertyValue('--story-overlay-y')) / (pixels ? 1 : 100);
      const baseX = (Number.parseFloat(target.style.getPropertyValue('--story-overlay-base-x')) || 0) / 100;
      const baseY = (Number.parseFloat(target.style.getPropertyValue('--story-overlay-base-y')) || 0) / 100;
      const pointX = Math.min(1, Math.max(0, baseX + (pixels ? x/rect.width : x)));
      const pointY = Math.min(1, Math.max(0, baseY + (pixels ? y/rect.height : y)));
      this.overlayDrag = { root,working: ports.workingTargetSource(), initial: JSON.stringify(valueAt(node, path)), moved: false, pointerId: event.pointerId, draftId: draft.draftId, nodeId: node.id, path, overlay: target, canvas, pixels, x, y, baseX, baseY,
        offsetX:(event.clientX-rect.left)/rect.width-pointX,
        offsetY:(rect.bottom-event.clientY)/rect.height-pointY };
      canvas.setPointerCapture(event.pointerId); target.classList.add('is-positioning'); event.preventDefault();
    };
    const overlayPointerMove = (event: PointerEvent): void => {
      const drag = this.overlayDrag; if (!drag || drag.pointerId !== event.pointerId) return;
      const rect = drag.canvas.getBoundingClientRect(); if (!rect.width || !rect.height) return;
      if(!drag.canvas.isConnected||currentDraft(ports.state)?.draftId!==drag.draftId) {this.overlayDrag=undefined;return;}
      const pointX = Math.min(1,Math.max(0,(event.clientX-rect.left)/rect.width-drag.offsetX));
      const pointY = Math.min(1,Math.max(0,(rect.bottom-event.clientY)/rect.height-drag.offsetY));
      drag.moved = true;
      drag.x = (pointX - drag.baseX) * (drag.pixels ? rect.width : 1);
      drag.y = (pointY - drag.baseY) * (drag.pixels ? rect.height : 1);
      drag.overlay.style.setProperty('--story-overlay-x', drag.pixels ? `${drag.x}px` : `${drag.x*100}%`);
      drag.overlay.style.setProperty('--story-overlay-y', drag.pixels ? `${drag.y}px` : `${drag.y*100}%`);
      event.preventDefault();
    };
    const overlayPointerEnd = (event: PointerEvent): void => {
      const drag = this.overlayDrag; if (!drag || drag.pointerId !== event.pointerId) return;
      this.overlayDrag = undefined; drag.overlay.classList.remove('is-positioning');
      if(drag.canvas.hasPointerCapture?.(event.pointerId))drag.canvas.releasePointerCapture(event.pointerId);
      const draft = currentDraft(ports.state);
      if (!draft || draft.draftId !== drag.draftId || !drag.canvas.isConnected) return;
      const source = ports.workingTargetSource();
      if (event.type === 'pointercancel' || !drag.moved || source?.id !== drag.working?.id
        || source?.copy.recordId !== drag.working?.copy.recordId) { ports.requestRefresh(); return; }
      const apply = (owner: StoryDraft, node: StoryDraftNode) => {
        if (JSON.stringify(valueAt(node, drag.path)) !== drag.initial) return false;
        editProperty(owner, node.id, [...drag.path, 'x'], drag.x);
        editProperty(owner, node.id, [...drag.path, 'y'], drag.y);
        return true;
      };
      if (source) ports.mutateWorkingNode(apply, node => hasStoryNodeOverlay(node), { nodeId: drag.nodeId, fileOnly: true });
      else if (!ports.writeBlocked) {
        const node = draft.document.nodes.find(node => node.id === drag.nodeId);
        if (node) apply(draft, node);
      }
      ports.state.notice = null; ports.requestRefresh();
    };
    const nodeKeydown = (event: KeyboardEvent): void => {
      if (event.key !== 'Enter' && event.key !== ' ') return;
      const target = event.target instanceof Element ? event.target.closest<HTMLElement>('[data-editor-node]') : null;
      if (!target || !root.contains(target) || event.target !== target) return;
      event.preventDefault();
      ports.selectNode(target.dataset.editorNode??null);
    };
    const doubleClick = (event: MouseEvent) => ports.handleSceneCard(root, event);
    const linkedStoryComposition = (event: CompositionEvent) => {
      const field = event.target;
      if (field instanceof HTMLInputElement && field.hasAttribute('data-linked-story-query')) ports.updateLinkedStoryInput(field);
    };
    const linkedStoryFocus = (event: FocusEvent) => {
      const field = event.target;
      if (field instanceof HTMLInputElement && field.hasAttribute('data-linked-story-query')
        && !ports.linkedStoryIsCurrent(field)) field.select();
    };

    return {select,contextMenu,dragStart,dragOver,dragLeave,drop,dragEnd,overlayPointerDown,overlayPointerMove,overlayPointerEnd,nodeKeydown,doubleClick,linkedStoryComposition,linkedStoryFocus,
      release:()=>{
        ports.nodeMenu.dismissBeforeMutation(root);
        // A detached canvas may still hold pointer capture; never publish a stale drag.
        const drag=this.overlayDrag;
        if(drag?.root===root){
          this.overlayDrag=undefined;drag.overlay.classList.remove('is-positioning');
          if(drag.canvas.hasPointerCapture?.(drag.pointerId))drag.canvas.releasePointerCapture(drag.pointerId);
        }
      }};
  }
}
