import type { StoryDraft,StoryDraftNode,StoryEditorState,StoryEditorTarget } from './model';
import { currentDraft,currentNode,composer,renameStory,editNode,editNodeFlag,renameStoryLocalFlag,setInsertionPoint,unbindStoryNodeFromChoiceOption } from './model';
import { addRow,editProperty,editStoryNodeBody,readProperty,removeProperty,selectBranch,selectDiscriminant,selectLiteralKind,selectNodeType,selectThemeScope,toggleOptional,type Discriminator,type PropertyPath } from './property-model';
import { hasStoryNodeOverlay } from './property-fields';
import { valueAt } from './structured-value';
import { constructStructuredValue } from './authoring-model';
import { paintFromLabel } from '../../engine/theme-next/palette-document';
import { storySenders } from './view';
import { DISCRIMINATORS } from './property-inspector';
import type { BindingState,StoryInput,WorkingNodeBinding,StoryReadBinding,PropertyBinding } from './binding-contracts';

export function writeThemeContentValue(root: unknown,path: readonly (string|number)[],value: unknown,remove=false): boolean {
  if(!path.length||path.some(part=>typeof part==='string'&&['__proto__','constructor','prototype'].includes(part)))return false;
  let current=root as Record<string|number,unknown>;
  for(let i=0;i<path.length-1;i++){
    const key=path[i]!;let child=current[key];
    if(!child||typeof child!=='object'){child=typeof path[i+1]==='number'?[]:{};Object.defineProperty(current,key,{value:child,writable:true,enumerable:true,configurable:true});}
    current=child as Record<string|number,unknown>;
  }
  const key=path.at(-1)!;if(Array.isArray(current)&&typeof key==='number'){if(remove)current.splice(key,1);else current[key]=value;return true;}
  if(typeof key==='string'){if(remove)delete current[key];else Object.defineProperty(current,key,{value,writable:true,enumerable:true,configurable:true});return true;}
  return false;
}

export interface InspectorGuardPorts{
  readonly writeBlocked:boolean;
  selectedWorkingNode(target:Element):StoryDraftNode|undefined;
  acceptsWorkingInspectorProperty(target:HTMLElement,node:StoryDraftNode):boolean;
}
export function blockedInspectorClick(event:Event,ports:InspectorGuardPorts):boolean{
      const guardedInspector = event.target instanceof Element ? event.target.closest<HTMLElement>(
        '[data-story-row-action], [data-story-init-branch], [data-story-init-condition], [data-story-init-object], [data-story-init-value], [data-story-remove-readonly], [data-story-rename-node-id], [data-story-rename-option-id], [data-story-choice-flag-unbind], [data-story-flag-import], [data-story-theme-content-open], [data-theme-content-action], [data-column-action^="story-editor-node-type:"]') : null;
      if (guardedInspector && ports.writeBlocked) {
        const workingNode = ports.selectedWorkingNode(guardedInspector);
        if (!workingNode || !(ports.acceptsWorkingInspectorProperty(guardedInspector, workingNode)
          || guardedInspector.dataset.columnAction?.startsWith('story-editor-node-type:')
          || workingNode.type === 'click' && guardedInspector.matches('[data-story-rename-option-id], [data-story-choice-flag-unbind]'))) return true;
      }

  return false;
}
export interface DesignerClickPorts extends BindingState,WorkingNodeBinding,StoryReadBinding,PropertyBinding{
  browseTarget(target:StoryEditorTarget):void;
  themeContentClick(target:HTMLElement):Promise<void>;
  workingCanvasDocument():StoryDraft['document']|undefined;
  select(event:Event):void;
  applyPositionTool(button:HTMLButtonElement):void;
}
export function designerClick(root:HTMLElement,event:Event,ports:DesignerClickPorts):boolean{
      const designerTarget=event.target instanceof Element?event.target.closest<HTMLElement>('[data-column-action^="story-editor-designer:"], [data-story-reset-design], [data-story-display-target]'):null;
      if(designerTarget&&root.contains(designerTarget)&&!(designerTarget instanceof HTMLButtonElement&&designerTarget.disabled)) {
        const draft=currentDraft(ports.state),node=currentNode(ports.state);
        const group = designerTarget.dataset.storyResetDesign;
        if (group === 'appearance' || group === 'performance') {
          const reset = (owner: StoryDraft, selected: StoryDraftNode) => {
            removeProperty(owner, selected.id, [group]);
            const prefix = `${selected.id}|[${JSON.stringify(group)}`;
            for (const bucket of [owner.editorState?.branches, owner.editorState?.optionals, owner.editorState?.optionalPaths,
              owner.editorState?.optionalBranches, owner.editorState?.rawInputs]) {
              if (bucket) for (const key of Object.keys(bucket)) if (key.startsWith(prefix)) delete bucket[key];
            }
            return true;
          };
          if (ports.mutateWorkingNode(reset, node => node.type === 'talklet' || node.type === 'click', { fileOnly: true }) === undefined
            && draft && node && !ports.writeBlocked) reset(draft, node);
        } else if(designerTarget.dataset.storyDisplayTarget) {
          ports.browseTarget({kind:'story',id:designerTarget.dataset.storyDisplayTarget});ports.state.selectedNodeId=designerTarget.dataset.storyDisplayNode??null;ports.state.inspectorView='node';
        } else {const page=designerTarget.dataset.columnAction?.slice('story-editor-designer:'.length);if(page==='basic'||page==='appearance'||page==='performance')ports.state.nodeDesignerTab=page;}
        ports.requestRefresh();return true;
      }
      const contentTarget=event.target instanceof Element?event.target.closest<HTMLElement>('[data-story-theme-content-open], [data-theme-content-action]'):null;
      if(contentTarget&&root.contains(contentTarget)&&!(contentTarget instanceof HTMLButtonElement&&contentTarget.disabled)){ports.themeContentClick(contentTarget);ports.requestRefresh();return true;}
      const performanceToggle=event.target instanceof Element?event.target.closest<HTMLButtonElement>('[data-story-performance-toggle]'):null;
      if(performanceToggle&&root.contains(performanceToggle)) {
        const draft=currentDraft(ports.state),id=performanceToggle.dataset.storyPerformanceToggle;
        const document = ports.workingCanvasDocument();
        const node = document?.nodes.find(node => node.id === id);
        if (draft && node && !performanceToggle.disabled && hasStoryNodeOverlay(node)) {
          const sessions=ports.state.performanceEditing??={};
          const editing=sessions[draft.draftId]??[];
          if(editing.includes(node.id)) {
            sessions[draft.draftId]=editing.filter(id=>id!==node.id);
            ports.requestRefresh();
          } else {
            sessions[draft.draftId]=[...editing,node.id];
            if(node.type==='talklet'||node.type==='click') ports.state.nodeDesignerTab='performance';
            ports.select(event);
          }
        }
        return true;
      }
      const positionTool = event.target instanceof Element ? event.target.closest<HTMLButtonElement>('[data-story-position-x], [data-story-position-y], [data-story-position-unit]') : null;
      if (positionTool && root.contains(positionTool)) {
        if (!positionTool.disabled) ports.applyPositionTool(positionTool);
        return true;
      }
      const overlayPreset=event.target instanceof Element?event.target.closest<HTMLElement>('[data-story-overlay-preset]'):null;
      if(overlayPreset&&root.contains(overlayPreset)&&!(overlayPreset instanceof HTMLButtonElement&&overlayPreset.disabled)){
        const placements:Record<string,readonly[number,number,'left'|'center'|'right']>={'top-left':[.08,.9,'left'],'top-center':[.5,.9,'center'],'top-right':[.92,.9,'right'],'bottom-left':[.08,.1,'left'],'bottom-center':[.5,.1,'center'],'bottom-right':[.92,.1,'right']};
        const placement=placements[overlayPreset.dataset.storyOverlayPreset??''];
        const apply=(draft:StoryDraft,node:StoryDraftNode)=>{const path=ports.parsePropertyPath(overlayPreset.dataset.storyOverlayPath);if(path&&placement){editProperty(draft,node.id,[...path,'x'],placement[0]);editProperty(draft,node.id,[...path,'y'],placement[1]);editProperty(draft,node.id,[...path,'align'],placement[2]);return true;}return false;};
        if(ports.mutateWorkingOperation(apply)===undefined){const draft=currentDraft(ports.state);const node=currentNode(ports.state);if(draft&&node)apply(draft,node);}
        ports.requestRefresh();return true;
      }
      const themeTarget = event.target instanceof Element ? event.target.closest<HTMLElement>('[data-story-theme-add], [data-story-theme-remove], [data-story-theme-add-key], [data-story-theme-add-palette], [data-story-theme-add-background]') : null;
      if (themeTarget && root.contains(themeTarget) && !(themeTarget instanceof HTMLButtonElement && themeTarget.disabled)) {
        const apply=(draft:StoryDraft,node:StoryDraftNode)=>{
          const path=ports.parsePropertyPath(themeTarget.dataset.storyThemeAdd ?? themeTarget.dataset.storyThemeRemove ?? themeTarget.dataset.storyThemeAddKey ?? themeTarget.dataset.storyThemeAddPalette ?? themeTarget.dataset.storyThemeAddBackground);
          if(path&&themeTarget.dataset.storyThemeAdd) {editProperty(draft,node.id,path,themeTarget.dataset.storyThemeValue ?? '');return true;}
          else if(path&&themeTarget.dataset.storyThemeRemove) {removeProperty(draft,node.id,path);return true;}
          else if(path&&themeTarget.dataset.storyThemeAddKey) {
            const name=themeTarget.parentElement?.querySelector<HTMLInputElement>('[data-story-theme-key]')?.value.trim() ?? '';
            if(!name||['__proto__','constructor','prototype'].includes(name)||readProperty(draft,node.id,[...path,name])!==undefined) ports.state.error='请输入未重复的合法键名。';
            else { editProperty(draft,node.id,[...path,name],''); ports.state.error=null; }
            return true;
          } else if(path&&themeTarget.dataset.storyThemeAddPalette) {
            const theme=valueAt(node,path.slice(0,-1)) as {colorGroupId?:string;palette?:unknown[]} | undefined;
            const group=theme?.colorGroupId?ports.registry.colorGroups.get(theme.colorGroupId):undefined;
            const inherited=group?.slots.map(slot=>slot.color).slice(0,6) ?? [];
            const colors=readProperty(draft,node.id,path);
            if(!Array.isArray(colors)) editProperty(draft,node.id,path,inherited);
            else addRow(draft,node.id,path,inherited[colors.length] ?? inherited.at(-1) ?? '');
            return true;
          } else if(path&&themeTarget.dataset.storyThemeAddBackground) {
            if(!Array.isArray(readProperty(draft,node.id,path))) editProperty(draft,node.id,path,[]);
            addRow(draft,node.id,path,{id:`story-bg-${crypto.randomUUID().replace(/-/g,'')}`,kind:'solid',value:'var(--bg)'});
            return true;
          }
          return false;
        };
        if(ports.mutateWorkingOperation(apply)===undefined){const draft=currentDraft(ports.state);const node=currentNode(ports.state);if(draft&&node)apply(draft,node);}
        ports.requestRefresh(); return true;
      }

  return false;
}
export interface InspectorClickPorts extends BindingState,WorkingNodeBinding,StoryReadBinding{
  select(event:Event):void;
  openNodeIdPrompt(nodeId:string,value:string):void;
  openChoiceOptionIdPrompt(element:HTMLElement):void;
  removeReadonlyProperty(element:HTMLElement):void;
  propertyAction(element:HTMLElement):void;
  action(name:string,element:HTMLElement):void;
}
export function inspectorClick(root:HTMLElement,event:Event,ports:InspectorClickPorts):void{
      const element = event.target instanceof Element ? event.target.closest<HTMLElement>('[data-editor-resource-provider], [data-story-insertion-before], [data-story-insertion-end], [data-editor-action], [data-editor-entry-target], [data-editor-sender], [data-column-action^="story-editor-entry-tab:"], [data-column-action^="story-editor-inspector-tab:"], [data-column-action^="story-editor-sidebar:"], [data-column-action^="story-editor-node-type:"], [data-story-row-action], [data-story-init-branch], [data-story-init-condition], [data-story-init-object], [data-story-init-value], [data-story-remove-readonly], [data-story-rename-node-id], [data-story-rename-option-id], [data-story-choice-flag-unbind]') : null;
      if (!element || !root.contains(element) || element instanceof HTMLButtonElement && element.disabled) { ports.select(event); return; }
      if (element.hasAttribute('data-editor-resource-provider')) return;
      if (element.hasAttribute('data-story-insertion-before') || element.hasAttribute('data-story-insertion-end')) {
        const beforeNodeId = element.hasAttribute('data-story-insertion-end') ? null : element.dataset.storyInsertionBefore ?? null;
        if (element.closest('[data-story-working-order]')) {
          ports.state.insertionBeforeNodeId = beforeNodeId;
          ports.requestRefresh();
        } else if (setInsertionPoint(ports.state, beforeNodeId)) ports.requestRefresh();
        return;
      }
      const sender = element.dataset.editorSender;
      const nodeTypeTab = element.dataset.columnAction?.slice('story-editor-node-type:'.length);
      if (element.dataset.storyRenameNodeId) ports.openNodeIdPrompt(element.dataset.storyRenameNodeId, element.dataset.storyRenameNodeId);
      else if (element.hasAttribute('data-story-rename-option-id')) ports.openChoiceOptionIdPrompt(element);
      else if (element.hasAttribute('data-story-choice-flag-unbind')) {
        const draft=currentDraft(ports.state); const optionIndex=Number(element.dataset.storyOptionIndex);
        const choiceNodeId=element.dataset.storyChoiceNode, optionId=element.dataset.storyOptionId;
        const flagName=element.dataset.storyFlagName, targetNodeId=element.dataset.storyNodeId;
        let removed = false;
        if (Number.isInteger(optionIndex) && choiceNodeId && optionId && flagName && targetNodeId) {
          const unbind = (owner: StoryDraft) => {
            removed = unbindStoryNodeFromChoiceOption(owner, choiceNodeId, optionIndex, optionId, flagName, targetNodeId);
            return removed;
          };
          if (ports.mutateWorkingNode(unbind, node => node.type === 'click' && node.id === choiceNodeId) === undefined && draft) unbind(draft);
        }
        ports.state.error=removed?null:'该局部标记关联已变化，请刷新后重试。';
      }
      else if (nodeTypeTab && ['talklet', 'click', 'operation', 'transfer', 'moveToArea', 'moveToCharaspace'].includes(nodeTypeTab)) {
        const working = ports.mutateWorkingNode((draft, node) => {
          const changed = selectNodeType(draft, node.id, nodeTypeTab as import('./property-model').StoryNodeType);
          if (changed && node.type !== nodeTypeTab) {
            ports.state.nodeDesignerTab = 'basic';
            if (nodeTypeTab === 'transfer' || nodeTypeTab === 'moveToArea' || nodeTypeTab === 'moveToCharaspace') {
              removeProperty(draft, node.id, ['appearance']);
              removeProperty(draft, node.id, ['performance']);
              if (nodeTypeTab === 'transfer' && !readProperty(draft, node.id, ['transfer'])) {
                editProperty(draft, node.id, ['transfer'], { mode: 'goto', storyId: '' });
              }
            }
          }
          return changed;
        }, () => true);
        if (working === undefined) {
          const draft = currentDraft(ports.state);
          const node = currentNode(ports.state);
          if (draft && node && selectNodeType(draft, node.id, nodeTypeTab as import('./property-model').StoryNodeType)) {
          const next = currentNode(ports.state);
          if (next?.type !== node.type) {
            ports.state.nodeDesignerTab = 'basic';
            if (ports.state.performanceEditing && (!next || !hasStoryNodeOverlay(next) || next.type === 'operation' || node.type === 'operation')) {
              ports.state.performanceEditing[draft.draftId] = ports.state.performanceEditing[draft.draftId]?.filter(id => id !== node.id) ?? [];
            }
          }
          }
        }
      }
      if (sender) {
        const draft = currentDraft(ports.state);
        if (draft && storySenders(ports.editorContext()).some(item => item.id === sender)) composer(ports.state).sender = sender;
      } else if (element.hasAttribute('data-story-remove-readonly')) ports.removeReadonlyProperty(element);
      else if (element.dataset.storyRowAction || element.dataset.storyConditionAdd || element.dataset.storyInitBranch || element.dataset.storyInitCondition || element.dataset.storyInitObject !== undefined || element.dataset.storyInitValue) ports.propertyAction(element);
      else {
        element.closest('details.story-editor-sidebar-ops')?.removeAttribute('open');
        ports.action(element.dataset.editorAction ?? '', element);
      }
      ports.requestRefresh();
}
export interface InspectorInputPorts extends BindingState,StoryReadBinding,PropertyBinding{
  editWorkingStartContext(target:HTMLSelectElement):boolean;
  editWorkingEntryOutcomeControl(target:HTMLElement):boolean;
  editWorkingEntryInput(target:StoryInput,eventType:string):void;
  editWorkingInspectorInput(target:StoryInput,eventType:string):boolean;
  editWorkingTravelInput(target:StoryInput,eventType:string):boolean;
  authoringInput(target:StoryInput,eventType:string):boolean;
  editStoryProperty(target:StoryInput):void;
}
export function inspectorInput(target:StoryInput,event:Event,ports:InspectorInputPorts):void{
      if(target.hasAttribute('data-theme-content-path')){
        const edit=ports.state.themeContentEdit;const path=ports.parsePropertyPath(target.dataset.themeContentPath);if(!edit||!path)return;
        let value:unknown=target.value;
        if(target.dataset.themeContentKind==='paint'){
          if(!target.value.trim()&&path[0]==='roleColors'){writeThemeContentValue(edit.draft,path,undefined,true);edit.error=undefined;ports.requestRefresh();return;}
          value=paintFromLabel(target.value.trim());
        }else if(target.dataset.themeContentKind==='boolean')value=target.value==='true';
        else if(target.dataset.themeContentKind==='number'&&target.value.trim()&&/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?$/.test(target.value)&&Number.isFinite(Number(target.value)))value=Number(target.value);
        writeThemeContentValue(edit.draft,path,value);edit.error=undefined;ports.requestRefresh();return;
      }
      if (target instanceof HTMLSelectElement && event.type === 'change' && ports.editWorkingStartContext(target)) { ports.requestRefresh(); return; }
      if (target.dataset.valueScope === '$working-entry') {
        if (ports.editWorkingEntryOutcomeControl(target)) ports.requestRefresh();
        return;
      }
      if (target.hasAttribute('data-working-entry-field')) {
        ports.editWorkingEntryInput(target, event.type);
        ports.requestRefresh();
        return;
      }
      if (ports.editWorkingInspectorInput(target, event.type)) { ports.requestRefresh(); return; }
      if (ports.editWorkingTravelInput(target, event.type)) { ports.requestRefresh(); return; }
      if (ports.writeBlocked) return;
      const draft = currentDraft(ports.state); const node = currentNode(ports.state);
      if (ports.authoringInput(target, event.type)) { ports.requestRefresh(); return; }
      if (draft && target.hasAttribute('data-story-body-node')) {
        const nodeId = target.dataset.storyBodyNode;
        if (nodeId && node?.id === nodeId) editStoryNodeBody(draft, nodeId, target.value);
        ports.requestRefresh(); return;
      }
      const senders = storySenders(ports.editorContext());
      if (target.hasAttribute('data-editor-composer-text')) composer(ports.state).text = target.value;
      else if (target.dataset.editorField === 'name') renameStory(ports.state, target.value);
      else if (draft && target.dataset.editorField === 'story-context-type' && event.type === 'change') {
        const previous = draft.document.startContext;
        draft.document = { ...draft.document, startContext: target.value === 'chara'
          ? { type: 'chara', characterId: previous?.type === 'chara' ? previous.characterId : '' }
          : { type: 'area', areaId: previous?.type === 'area' ? previous.areaId : '' } };
        draft.dirty = true;
      } else if (draft && target.dataset.editorField === 'story-init' && event.type === 'change') {
        if (target.value && !ports.registry.inits.has(target.value)) return;
        if ((draft.document.initId ?? '') === target.value) return;
        const { initId, directoryId, ...document } = draft.document;
        draft.document = target.value ? { ...document, initId: target.value } : document;
        draft.dirty = true;
      } else if (draft && target.dataset.editorField === 'story-context-area' && event.type === 'change') {
        draft.document = { ...draft.document, startContext: { type: 'area', areaId: target.value } };
        draft.dirty = true;
      } else if (draft && target.dataset.editorField === 'story-context-character' && event.type === 'change') {
        draft.document = { ...draft.document, startContext: { type: 'chara', characterId: target.value } };
        draft.dirty = true;
      }
      else if (target.dataset.editorField === 'text' || target.dataset.editorField === 'sender') editNode(ports.state, target.dataset.editorField, target.value, senders);
      else if (target.dataset.editorField === 'local-flag-name') {
        if (event.type !== 'change') return;
        const action = node?.type === 'operation' && node.action?.kind === 'localFlag' ? node.action : undefined;
        if (!draft || !node || !action) return;
        if (action.name) {
          const result = renameStoryLocalFlag(draft, action.name, target.value.trim());
          ports.state.error = result.ok ? null : result.reason;
        } else {
          ports.state.error = editNodeFlag(ports.state, 'local-flag-name', target.value.trim()) ? null : '标记名称不能为空。';
        }
      }
      else if (target.dataset.editorField && ['requires-flag', 'local-flag-op', 'local-flag-type', 'local-flag-value'].includes(target.dataset.editorField)) editNodeFlag(ports.state, target.dataset.editorField, target.value);
      else if (target instanceof HTMLSelectElement && target.hasAttribute('data-story-theme-scope-path')) {
        const path = ports.parsePropertyPath(target.dataset.storyThemeScopePath);
        if (draft && node && path && (target.value === 'ephemeral' || target.value === 'area' || target.value === 'student')) selectThemeScope(draft, node.id, path, target.value);
      } else if (target instanceof HTMLSelectElement && target.hasAttribute('data-story-branch-path')) {
        const path = ports.parsePropertyPath(target.dataset.storyBranchPath);
        const field = target.dataset.storyBranchField;
        if (draft && node && path) {
          if (DISCRIMINATORS.includes(field ?? '')) selectDiscriminant(draft, node.id, path, field as Discriminator, target.value);
          else selectBranch(draft, node.id, path, target.value);
        }
      } else if (target instanceof HTMLSelectElement && target.hasAttribute('data-story-literal-kind-path')) {
        const path = ports.parsePropertyPath(target.dataset.storyLiteralKindPath);
        if (!draft || !node || !path || event.type !== 'change') return;
        if (target.value === 'string' || target.value === 'number' || target.value === 'boolean') selectLiteralKind(draft, node.id, path, target.value);
        else if (target.value) constructStructuredValue(draft, node.id, path, target.value);
      } else if (target instanceof HTMLInputElement && target.hasAttribute('data-story-optional-path')) {
        const path = ports.parsePropertyPath(target.dataset.storyOptionalPath);
        if (draft && node && path) toggleOptional(draft, node.id, path, target.checked);
      } else if (target.hasAttribute('data-story-property-path')) ports.editStoryProperty(target);
      else return;
      if (target.dataset.editorField) ports.state.notice = null;
      ports.requestRefresh();
}
