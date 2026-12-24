import type { StoryDraft, StoryEditorState } from './model';
import { currentAuthoringDraft, composer } from './model';
import { storyNodeBodyPath } from './property-model';
import { valueAt,setValueAt } from './structured-value';
import type { PackWorkingCopy } from '../../data-services/datapack/working-copy';
import type { WorkingDefinition, WorkingDefinitionChange } from '../../data-services/datapack/working-definitions';
import type { changeWorkingDefinitions } from '../../data-services/datapack/working-definitions';
import type { StoryInput, BindingState } from './binding-contracts';
import type { storyEditingMods } from './identity';

export interface DocumentClickPorts extends BindingState{
  readonly appRoot:HTMLElement;
  browseDocumentClick(root:HTMLElement,event:Event,state:StoryEditorState):boolean;
  beforeLeave():boolean;
  openPackManager():void;
  copyRecovery(trigger:HTMLElement):void;
  reviewRecoveryDraft():void;
  editingMods():ReturnType<typeof storyEditingMods>;
  packSource(id:string):StoryDraft['packSource'];
  selectSource(selection:string):void;
}
export function documentClick(root:HTMLElement,event:Event,ports:DocumentClickPorts):boolean{
      if (ports.browseDocumentClick(root, event, ports.state)) {
        ports.requestRefresh(); return true;
      }
      if (event.target instanceof Element && event.target.closest('[data-story-working-entry-default]')) {
        const title = root.querySelector<HTMLInputElement>('[data-story-working-field="openingTitle"]');
        if (title && !title.readOnly) {
          title.value = '';
          title.dispatchEvent(new Event('input', { bubbles: true }));
        }
        return true;
      }
      const menu = ports.appRoot.querySelector<HTMLDetailsElement>('.story-editor-sidebar-ops[open]');
      if (menu && event.target instanceof Node && !menu.contains(event.target)) menu.open = false;
      const intent = event.target instanceof Element ? event.target.closest<HTMLElement>('[data-editor-action], [data-column-action], [data-authoring-action], [data-editor-directory]') : null;
      if (intent?.dataset.editorAction === 'open-pack-manager') {
        if (ports.beforeLeave()) { ports.openPackManager(); }
        return true;
      }
      if (intent?.dataset.editorAction === 'copy-recovery') { ports.copyRecovery(intent); return true; }
      if (intent?.dataset.editorAction === 'review-recovery') { ports.reviewRecoveryDraft(); return true; }
      if (intent?.dataset.editorAction === 'recover-source') {
        const source = currentAuthoringDraft(ports.state)?.packSource;
        const editable = source && ports.editingMods().some(pack => (pack.packRecordId ?? pack.id) === source.packRecordId);
        const current = editable && source ? ports.packSource(source.packRecordId) : undefined;
        if (current && source?.digest && current.digest !== source.digest) {
          ports.state.error = '原编辑包已有其他改动，草稿仍保留。可在包库查看新版本，或将正文另存。';
          ports.requestRefresh();
        } else if (current) ports.selectSource(`pack:${current.packRecordId}`);
        else if (ports.beforeLeave()) { ports.openPackManager(); }
        return true;
      }

  return false;
}
export interface EntryClickPorts extends BindingState{
  editEntryCondition(trigger:HTMLButtonElement):void;
  editWorkingEntryTrigger(trigger:HTMLButtonElement):void;
  reviewWorkingEntryCreation(trigger:HTMLButtonElement):void;
  reviewWorkingEntryIdentity(trigger:HTMLButtonElement):void;
  editWorkingPool(trigger:HTMLButtonElement):void;
  editWorkingEntryOutcomeDialog(trigger:HTMLButtonElement):void;
  editChoiceCondition(trigger:HTMLButtonElement):void;
  authoringClick(trigger:HTMLElement):void;
}
export function entryClick(root:HTMLElement,event:Event,ports:EntryClickPorts):boolean{
      const conditionTrigger = event.target instanceof Element ? event.target.closest<HTMLButtonElement>('[data-entry-condition]') : null;
      if (conditionTrigger && root.contains(conditionTrigger)) {
        if (!conditionTrigger.disabled) ports.editEntryCondition(conditionTrigger);
        return true;
      }
      const fileCondition = event.target instanceof Element
        ? event.target.closest<HTMLButtonElement>('[data-working-condition="triggerCondition"]') : null;
      if (fileCondition && !fileCondition.disabled && root.contains(fileCondition)) {
        ports.editWorkingEntryTrigger(fileCondition);
        return true;
      }
      const entryAction = event.target instanceof Element ? event.target.closest<HTMLButtonElement>('[data-working-entry-action], [data-working-entry-create]') : null;
      if (entryAction && !entryAction.disabled && root.contains(entryAction)) {
        if (entryAction.dataset.workingEntryCreate) ports.reviewWorkingEntryCreation(entryAction);
        else ports.reviewWorkingEntryIdentity(entryAction);
        return true;
      }
      const poolAction = event.target instanceof Element ? event.target.closest<HTMLButtonElement>('[data-working-pool-action]') : null;
      if (poolAction && root.contains(poolAction)) {
        if (!poolAction.disabled) ports.editWorkingPool(poolAction);
        return true;
      }
      const rewardList = event.target instanceof Element
        ? event.target.closest<HTMLButtonElement>('[data-working-list^="completionReward."], [data-working-list^="entry:"], [data-working-entry-condition]') : null;
      if (rewardList && !rewardList.disabled && root.contains(rewardList)) {
        ports.editWorkingEntryOutcomeDialog(rewardList);
        return true;
      }
      const choiceCondition = event.target instanceof Element ? event.target.closest<HTMLButtonElement>('[data-choice-condition]') : null;
      if (choiceCondition && root.contains(choiceCondition)) {
        if (!choiceCondition.disabled) ports.editChoiceCondition(choiceCondition);
        return true;
      }
      const authorTarget = event.target instanceof Element ? event.target.closest<HTMLElement>('[data-value-action], [data-authoring-add], [data-authoring-init-rewards], [data-authoring-add-condition-reward], [data-authoring-copy], [data-authoring-catalog], [data-authoring-action], [data-authoring-preview-option]') : null;
      if (authorTarget && root.contains(authorTarget)) { ports.authoringClick(authorTarget); ports.requestRefresh(); return true; }

  return false;
}
type WorkingTargetInput={copies:Parameters<typeof changeWorkingDefinitions>[0];copy:PackWorkingCopy;path:string;
  row:{table:WorkingDefinitionChange['table'];id:string;value:WorkingDefinition};hasPending(field:string):boolean|undefined};
export interface DocumentInputPorts extends BindingState{
  readonly advanced:boolean;
  updateLinkedStoryInput(target:HTMLInputElement):void;
  noteInput():void;
  readWorkingTarget():WorkingTargetInput|undefined;
  changeWorkingDefinitions(...args:Parameters<typeof changeWorkingDefinitions>):PackWorkingCopy;
  report(error:unknown):void;
  selectSource(selection:string):void;
}
export function documentInput(target:StoryInput,event:Event,ports:DocumentInputPorts):boolean{
      if (target instanceof HTMLInputElement && target.hasAttribute('data-linked-story-query')) {
        if (event.type === 'input' && !(event instanceof InputEvent && event.isComposing)) ports.updateLinkedStoryInput(target);
        return true;
      }
      if (target instanceof HTMLSelectElement && target.hasAttribute('data-story-working-sender')) {
        composer(ports.state).sender = target.value;
        return true;
      }
      const field = target.dataset.storyWorkingField;
      const nodeId = target.hasAttribute('data-story-working-node-body') ? target.dataset.storyBodyNode : undefined;
      if (nodeId || field === 'name' || field === 'publicDescription' || field === 'openingTitle') {
        ports.noteInput();
        const working = ports.readWorkingTarget();
        if (!working || ports.state.storageBlocked) return true;
        const { copies, copy, path, row } = working;
        if (field === 'name' && row.table !== 'stories' || field === 'openingTitle' && row.table === 'stories') return true;
        try {
          const address = { kind: 'field', table: row.table, path, id: row.id } as const;
          let change: WorkingDefinitionChange;
          if (nodeId) {
            if (row.table !== 'stories' || nodeId !== ports.state.selectedNodeId || !Array.isArray(row.value.nodes)) return true;
            if (working.hasPending('nodes')) {
              throw new Error('节点列表有待修正的文件输入，请先处理该输入。');
            }
            const nodes: unknown[] = structuredClone(row.value.nodes);
            const matches = nodes.filter(node => valueAt(node, ['id']) === nodeId);
            const bodyPath = storyNodeBodyPath(matches[0]);
            if (matches.length !== 1 || !bodyPath || JSON.stringify(bodyPath) !== target.dataset.storyPropertyPath
              || !setValueAt(matches[0], bodyPath, target.value, !target.value && bodyPath.at(-1) === 'buttonText')) {
              throw new Error('工作文件中的节点已变化，请刷新后重试。');
            }
            change = { ...address, field: 'nodes', raw: JSON.stringify(nodes) };
          } else {
            if (!field) return true;
            change = { ...address, field, raw: target.value, asText: true,
              unset: field === 'openingTitle' && target.value === '' };
          }
          ports.changeWorkingDefinitions(copies, copy.recordId, copy.revision, [change]);
        } catch (error) { ports.report(error); }
        return true;
      }
      if (target.hasAttribute('data-editor-source')) {
        if (!ports.advanced) ports.selectSource(target.value);
        return true;
      }

  return false;
}
