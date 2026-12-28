import type { UIContext } from '../runtime/context-contracts';
import type { ModalManager } from '../interaction/modal';
import { currentDraft,currentNode,editNode,editNodeFlag,renameStoryLocalFlag,type StoryDraft,type StoryDraftNode,type StoryEditorState } from './model';
import { addRow,editProperty,moveRowBy,readProperty,removeProperty,removeRow,selectBranch,selectDiscriminant,selectLiteralKind,selectThemeScope,toggleOptional,rowIdAt,type Discriminator,type PropertyPath } from './property-model';
import { constructStructuredValue,editStructuredValue,structuredKey } from './authoring-model';
import { valueAt } from './structured-value';
import { storySenders } from './view';
import { parseLocalFlagInput } from './flag-fields';
import { currentStoryFlagCatalog } from './flag-catalog-view';
import { storyFlagNames } from './flag-catalog';
import { openConditionDialog } from '../components/shared/conditions/dialog';

export const DISCRIMINATORS:readonly string[]=['kind','command','op','entryType','mode','valueKind','type','entityKind'];
/** Source owner retains transaction/lease and draft commit; inspector specifies only the actual mutation. */
interface WorkingNodePort {
  mutateWorkingNode(mutate:(draft:StoryDraft,node:StoryDraftNode,state:StoryEditorState)=>boolean,accepts:(node:StoryDraftNode)=>boolean,
    options?:{nodeId?:string|null;fileOnly?:boolean}):boolean|undefined;
}
interface PropertyInspectorHost extends WorkingNodePort {
  readonly state:StoryEditorState;
  context():UIContext;
}
export function parsePropertyPath(raw?: string): PropertyPath | null {
    if (!raw) return null;
    try { const value: unknown = JSON.parse(raw); return Array.isArray(value) && value.every(part => typeof part === 'string' || typeof part === 'number') ? value as PropertyPath : null; }
    catch { return null; }
  }
export function acceptsWorkingInspectorProperty(target: HTMLElement, node: StoryDraftNode): boolean {
    if (node.type === 'operation') return true;
    const path = parsePropertyPath(target.dataset.storyPropertyPath ?? target.dataset.storyBranchPath ?? target.dataset.storyOptionalPath
      ?? target.dataset.storyRowPath ?? target.dataset.storyPath ?? target.dataset.valuePath);
    if (node.type === 'talklet') return target.dataset.editorField === 'sender'
      || path?.[0] === 'appearance' || path?.[0] === 'performance'
      || path?.[0] === 'content' && path[1] !== 'text';
    return node.type === 'click' && (path?.[0] === 'interaction' || path?.[0] === 'requiresFlag'
      || path?.[0] === 'appearance' && path[1] === 'style' || path?.[0] === 'performance' && path[1] === 'layout');
  }

export function editStoryPropertyInDraft(target: HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement, draft: StoryDraft | undefined,
    node: StoryDraftNode | undefined, path = parsePropertyPath(target.dataset.storyPropertyPath)): void {
    if(!draft||!node||!path)return;
    if (target.hasAttribute('data-story-omit-empty') && target.value === '') {
      removeProperty(draft,node.id,path);
      const parentPath=path.slice(0,-1), parent=readProperty(draft,node.id,parentPath);
      if (parent && typeof parent==='object' && !Array.isArray(parent) && Object.keys(parent).length===0) removeProperty(draft,node.id,parentPath);
      return;
    }
    if (!target.value && (path[0] === 'appearance' || path[0] === 'performance') && target instanceof HTMLSelectElement) {
      removeProperty(draft, node.id, path);
      const parentPath = path.slice(0, -1);
      const parent = readProperty(draft, node.id, parentPath);
      if (parent && typeof parent === 'object' && Object.keys(parent).length === 0) removeProperty(draft, node.id, parentPath);
      return;
    }
    if (path[path.length - 1] === 'displayName' && !target.value.trim()) { removeProperty(draft, node.id, path); return; }
    if (path[path.length - 1] === 'requiresFlag' && !target.value.trim()) { removeProperty(draft, node.id, path); return; }
    if(target instanceof HTMLSelectElement) {
      // An empty enumeration choice means "keep the runtime default": delete the field instead of writing ''.
      if(!target.value) { removeProperty(draft,node.id,path); return; }
      if(path[path.length-1] === 'op' && target.value === 'remove') removeProperty(draft,node.id,[...path.slice(0,-1),'value']);
      if(target.value==='__global__') { editProperty(draft,node.id,path,null); return; }
      if(target.value==='true') { editProperty(draft,node.id,path,true); return; }
      if(target.value==='false') { editProperty(draft,node.id,path,false); return; }
    }
    editProperty(draft,node.id,path,target.value);
  }

export class StoryPropertyInspector{
  constructor(private readonly host:PropertyInspectorHost){}
  editWorkingInspectorInput(target: HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement, eventType: string): boolean {
    const propertyHost = target.closest<HTMLElement>('[data-story-node-properties]');
    if (!propertyHost || propertyHost.dataset.storyNodeProperties !== this.host.state.selectedNodeId) return false;
    const path = parsePropertyPath(target.dataset.storyPropertyPath ?? target.dataset.storyBranchPath);
    const fileOnly = target.dataset.editorField === 'sender' || path?.[0] === 'content' || path?.[0] === 'performance' || path?.[0] === 'appearance';
    const handled = this.host.mutateWorkingNode((draft, node, scopedState) => {
      if (target instanceof HTMLSelectElement && target.selectedOptions[0]?.disabled) return true;
      const field = target.dataset.editorField;
      if (field === 'sender' && node.type === 'talklet') {
        const ctx = this.host.context();
        return editNode(scopedState, 'sender', target.value, storySenders(ctx, draft.document));
      }
      if (field && ['requires-flag', 'local-flag-op', 'local-flag-name', 'local-flag-type', 'local-flag-value'].includes(field)) {
        if (field === 'local-flag-name' && eventType !== 'change') return false;
        if (field === 'local-flag-name' && node.type === 'operation' && node.action?.kind === 'localFlag' && node.action.name) {
          const result = renameStoryLocalFlag(draft, node.action.name, target.value.trim());
          this.host.state.error = result.ok ? null : result.reason;
        } else {
          const changed = editNodeFlag(scopedState, field, field === 'local-flag-name' ? target.value.trim() : target.value);
          if (field === 'local-flag-name' && !changed) this.host.state.error = '标记名称不符合当前规则。';
        }
        if ((field === 'local-flag-value' || field === 'local-flag-type') && draft.localFlagInputs?.[node.id]
          && !parseLocalFlagInput(draft.localFlagInputs[node.id]!).ok) {
          const current = draft.document.nodes.find(item => item.id === node.id);
          if (current?.type === 'operation' && current.action?.kind === 'localFlag' && current.action.op === 'set') {
            delete (current.action as unknown as Record<string, unknown>).value;
          }
        }
        return true;
      }
      if (target instanceof HTMLSelectElement && target.hasAttribute('data-story-theme-scope-path')) {
        const path = parsePropertyPath(target.dataset.storyThemeScopePath);
        return Boolean(path && (target.value === 'ephemeral' || target.value === 'area' || target.value === 'student')
          && selectThemeScope(draft, node.id, path, target.value));
      }
      if (target instanceof HTMLSelectElement && target.hasAttribute('data-story-branch-path')) {
        const path = parsePropertyPath(target.dataset.storyBranchPath);
        const discriminator = target.dataset.storyBranchField;
        if (!path) return false;
        if (path[0] === 'performance' && path[1] === 'layout' && (target.value === 'flow' || target.value === 'positioned')) {
          return editProperty(draft, node.id, path, target.value === 'flow' ? { mode: 'flow' }
            : { mode: 'positioned', x: 0, y: 0, anchor: { x: 'center', y: 'center' } });
        }
        return DISCRIMINATORS.includes(discriminator ?? '')
          ? selectDiscriminant(draft, node.id, path, discriminator as Discriminator, target.value)
          : selectBranch(draft, node.id, path, target.value);
      }
      if (target instanceof HTMLSelectElement && target.hasAttribute('data-story-literal-kind-path')) {
        if (eventType !== 'change') return true;
        const path = parsePropertyPath(target.dataset.storyLiteralKindPath);
        if (!path) return true;
        if (target.value === 'string' || target.value === 'number' || target.value === 'boolean') selectLiteralKind(draft, node.id, path, target.value);
        else if (target.value) constructStructuredValue(draft, node.id, path, target.value);
        return true;
      }
      if (target instanceof HTMLInputElement && target.hasAttribute('data-story-optional-path')) {
        const path = parsePropertyPath(target.dataset.storyOptionalPath);
        return Boolean(path && toggleOptional(draft, node.id, path, target.checked));
      }
      const scope = target.dataset.valueScope;
      const structuredPath = parsePropertyPath(target.dataset.valuePath);
      if (scope === node.id && structuredPath) {
        if (target.hasAttribute('data-value-type')) {
          if (eventType === 'change') constructStructuredValue(draft, scope, structuredPath, target.value);
        } else if (target.hasAttribute('data-value-input')) {
          editStructuredValue(draft, scope, structuredPath, target.dataset.valueInput!, target.value);
          const key = structuredKey(draft, scope, structuredPath);
          if (target.dataset.valueInput === 'number' && draft.structuredInputs?.[key]?.error) editProperty(draft, node.id, structuredPath, target.value);
        }
        else if (target.hasAttribute('data-value-key')) {
          draft.structuredInputs ??= {};
          draft.structuredInputs[structuredKey(draft, scope, structuredPath) + ':new-key'] = { text: target.value };
        }
        return true;
      }
      const path = parsePropertyPath(target.dataset.storyPropertyPath);
      if (!path) return false;
      editStoryPropertyInDraft(target, draft, node, path);
      if (target instanceof HTMLInputElement && target.inputMode === 'decimal' && target.value.trim()
        && /^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?$/.test(target.value) && Number.isFinite(Number(target.value))) {
        editProperty(draft, node.id, path, Number(target.value));
      }
      return true;
    }, node => acceptsWorkingInspectorProperty(target, node), { fileOnly });
    return handled !== undefined;
  }
  removeReadonlyProperty(element: HTMLElement): void {
    const apply=(draft:StoryDraft,node:StoryDraftNode)=>{
      const path=parsePropertyPath(element.dataset.storyOptionalPath);
      if(!path)return false;
      const parent=path.length>1?readProperty(draft,node.id,path.slice(0,-1)):undefined;
      if(typeof path.at(-1)==='number'&&Array.isArray(parent)) {
        const rowId=rowIdAt(draft,node.id,path.slice(0,-1),Number(path.at(-1)));
        if(rowId){removeRow(draft,node.id,path.slice(0,-1),rowId);return true;}
      }
      removeProperty(draft,node.id,path);return true;
    };
    if (this.host.mutateWorkingNode(apply, node => acceptsWorkingInspectorProperty(element, node)) === undefined) {
      const draft = currentDraft(this.host.state); const node = currentNode(this.host.state);
      if (draft && node) apply(draft, node);
    }
  }
  propertyAction(element: HTMLElement): void {
    const apply = (draft: StoryDraft, node: StoryDraftNode): boolean => {
      const path=parsePropertyPath(element.dataset.storyRowPath ?? element.dataset.storyPath);
      if(element.dataset.storyInitBranch&&path) { toggleOptional(draft,node.id,path,true); selectBranch(draft,node.id,path,element.dataset.storyInitBranch); return true; }
      if(element.dataset.storyInitCondition&&path) { toggleOptional(draft,node.id,path,true); if(readProperty(draft,node.id,path)===undefined) editProperty(draft,node.id,path,{type:'AND',conditions:[]}); return true; }
      if(element.dataset.storyInitObject!==undefined&&path) { toggleOptional(draft,node.id,path,true); if(readProperty(draft,node.id,path)===undefined) editProperty(draft,node.id,path,{}); return true; }
      if(element.dataset.storyInitValue&&path) { toggleOptional(draft,node.id,path,true); editProperty(draft,node.id,path,{}); return true; }
      const action=element.dataset.storyRowAction; const rowPath=parsePropertyPath(element.dataset.storyRowPath);
      if(!action||!rowPath)return false;
      if(action==='add') {
        if(!Array.isArray(readProperty(draft,node.id,rowPath)))editProperty(draft,node.id,rowPath,[]);
        const choice=node.type==='click'&&node.interaction.kind==='choice';
        const choiceMarks=choice&&rowPath[0]==='interaction'&&rowPath[1]==='options'&&rowPath.at(-1)==='marks';
        const row=rowPath.at(-1)==='options'?{id:`option_${crypto.randomUUID().replace(/-/g,'')}`,text:''}:choiceMarks||rowPath.at(-1)==='returnFlags'?'':{};
        addRow(draft,node.id,rowPath,row); return true;
      }
      const rowId=element.dataset.storyRowId;
      if(action==='remove'&&rowId)removeRow(draft,node.id,rowPath,rowId);
      if((action==='up'||action==='down')&&rowId)moveRowBy(draft,node.id,rowPath,rowId,action==='up'?-1:1);
      return true;
    };
    if (this.host.mutateWorkingNode(apply, node => acceptsWorkingInspectorProperty(element, node)) !== undefined) return;
    const draft=currentDraft(this.host.state); const node=currentNode(this.host.state);
    if(draft&&node)apply(draft,node);
  }
}
interface WorkingChoiceIdentity{recordId:string;path:string;rowId:string;revision:number}
interface ChoiceConditionHost extends WorkingNodePort{
  readonly state:StoryEditorState;
  modal:ModalManager;
  context():UIContext;
  writeBlocked():boolean;
  canWrite?():boolean;
  isOpen():boolean;
  selection(trigger:HTMLElement):{working?:WorkingChoiceIdentity;fileNode?:StoryDraftNode};
  currentWorking():WorkingChoiceIdentity|undefined;
  directory?:(ctx:UIContext)=>NonNullable<Parameters<typeof openConditionDialog>[3]['directory']>;
  browseReference?:Parameters<typeof openConditionDialog>[3]['browseReference'];
  refresh():void;
  beforeRemove(element:HTMLElement):void;
  onClose():void;
}
/** One local condition tree draft. Commit checks the same source, option identity
 * and original condition; cancelled/invalid dialogs never call the owner write port. */
export function editChoiceCondition(host:ChoiceConditionHost,trigger:HTMLButtonElement):HTMLElement|undefined {
    const {working,fileNode}=host.selection(trigger);
    const draft=currentDraft(host.state);
    const node = fileNode ?? currentNode(host.state);
    const path = parsePropertyPath(trigger.dataset.choiceCondition);
    if (!draft || node?.type !== 'click' || node.interaction.kind !== 'choice' || !path || host.writeBlocked() && !fileNode) return;
    const listPath = ['interaction', 'options'];
    const rowId = trigger.dataset.choiceConditionRow;
    const neoOptionId = trigger.dataset.neoChoiceCondition;
    const optionId = neoOptionId ?? (fileNode ? node.interaction.options[Number(path[2])]?.id : undefined);
    if(neoOptionId && node.interaction.options.filter(option=>option.id===neoOptionId).length!==1)return;
    if (fileNode && !optionId) return;
    const original = fileNode ? valueAt(fileNode, path) : readProperty(draft, node.id, path);
    const signature = JSON.stringify(original);
    const ctx = host.context();
    const writeWorkingChoice = (condition: unknown): string | undefined => {
      const now = host.currentWorking();
      if (!host.isOpen() || !trigger.isConnected || !now || !working || now.recordId !== working.recordId
        || now.path !== working.path || now.rowId !== working.rowId || now.revision !== working.revision || host.canWrite?.() === false) return '条件所属的选项已变化。';
      let written = false;
      const result = host.mutateWorkingNode((owner, fresh) => {
        if (fresh.type !== 'click' || fresh.interaction.kind !== 'choice') return false;
        const matches = fresh.interaction.options.filter(option => option.id === optionId);
        if (matches.length !== 1 || JSON.stringify(matches[0].showWhen) !== signature) return false;
        const nextPath=[...listPath,fresh.interaction.options.indexOf(matches[0]),'showWhen'];
        written=condition===undefined?removeProperty(owner,fresh.id,nextPath):editProperty(owner,fresh.id,nextPath,condition);
        return written;
      }, fresh => fresh.id === node.id && fresh.type === 'click');
      if (!written || result === false) return '条件已变化，请重新打开。';
      host.refresh();
    };
    const writeChoice = (condition:unknown):string|undefined => {
        if (fileNode) return writeWorkingChoice(condition);
        const current=currentNode(host.state);
        if(!host.isOpen()||!trigger.isConnected||host.writeBlocked()||currentDraft(host.state)!==draft||current?.id!==node.id||current.type!=='click'||current.interaction.kind!=='choice')return '条件所属选项已变化。';
        const index=current.interaction.options.findIndex((option,index)=>neoOptionId?option.id===neoOptionId:rowIdAt(draft,node.id,listPath,index)===rowId);
        if(neoOptionId&&current.interaction.options.filter(option=>option.id===neoOptionId).length!==1)return '条件所属选项已不唯一。';
        const nextPath=[...listPath,index,'showWhen'];
        if(index<0||JSON.stringify(readProperty(draft,node.id,nextPath))!==signature)return '条件已变化，请重新打开。';
        const changed=condition===undefined?removeProperty(draft,node.id,nextPath):editProperty(draft,node.id,nextPath,condition);
        if(!changed)return '无法写入出现条件。';
        host.state.error=null;host.refresh();
    };
    if(trigger.hasAttribute('data-neo-clear-condition')){
      const error=writeChoice(undefined);
      if(error){host.state.error=error;host.refresh();}
      return;
    }
    return openConditionDialog(host.modal, ctx, trigger, {
      original,
      label: '出现条件',
      purpose: 'story.choice',
      currentContext:()=>host.context(),
      scope: working?.recordId,
      state: host.state, directory:host.directory?.(ctx), browseReference:host.browseReference,
      availableInits: draft.document.initId ? [draft.document.initId] : [],
      globalFlags: storyFlagNames(currentStoryFlagCatalog(ctx, host.state), 'global'),
      pendingValue: suffix => {
        const value = valueAt(original, suffix);
        return typeof value === 'string' ? value : undefined;
      },
      beforeRemove: host.beforeRemove,
      onClose: host.onClose,
      commitIncomplete: fileNode ? writeWorkingChoice : undefined,
      commit: writeChoice,
    });
  }
