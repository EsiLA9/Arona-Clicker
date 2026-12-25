import type { StoryDocumentSession } from './document-session';

import type { WorkingNodeBinding } from './binding-contracts';

import { parsePropertyPath, acceptsWorkingInspectorProperty } from './property-inspector';

import type { StoryPreviewSession } from './preview-session';

import { defaultEntryActivation, type EntryActivation } from './entry-activation';
import { type StoryEntryDef } from '../../data-services/contracts/story-entry';
import { STORY_AUTHORING_TABLES } from '../../data-services/authoring/story-authoring';

import { storyEditingMod } from './identity';

import { hydrateStoryAuthoring, structuredKey, structuredRoot, editStructuredValue, writeStructuredValue, constructStructuredValue, compileStoryAuthoring, copyStoryIdentity, addStoryAuthoringRow } from './authoring-model';
import { ENTRY_FIELD_SEEDS } from './entry-field-seeds';

import { currentAuthoringDraft, storyEntries, type StoryDraft } from './model';

import { workingDefinitionFiles, type WorkingDefinition } from '../../data-services/datapack/working-definitions';

import { valueAt } from './structured-value';

import type { StoryEditorHost } from './host';

import { currentDraft, storyDefinitionFromDraft } from './model';

import { moveRowBy, rowIdAt } from './property-model';

import type { StoryEntryActions } from './entry-actions';
import type { StoryIdentityActions } from './identity-actions';



interface StoryAuthoringFieldPorts{
  documents:StoryDocumentSession;game:StoryEditorHost['game'];commands:Pick<StoryEditorHost['commands'],'validateStoryAuthoring'|'applyStoryAuthoring'|'saveStoryAuthoringToPack'>;
  runtime():StoryEditorHost['workbenchContentRuntime'];preview:Pick<StoryPreviewSession,'advance'|'restart'>;writeBlocked():boolean;refresh():void;
  entry:Pick<StoryEntryActions,'reviewEntryActivation'|'editWorkingEntryOutcomeControl'>;
  identity:Pick<StoryIdentityActions,'addWorkingStoryDeclaration'>;
  editCatalog(trigger:HTMLElement,draft:StoryDraft):void;closePreview():void;closeTheme():void;mutateNode:WorkingNodeBinding['mutateWorkingNode'];
}
/** Generic structured values and legacy draft forms; node and Entry field
 * semantics are delegated to their owning mutation paths. */
export class StoryAuthoringFields {
  constructor(private readonly port:StoryAuthoringFieldPorts){}
  get state(){return this.port.documents.state;}
  authoringInput(target: HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement, eventType: string): boolean {
    if(!this.port.documents.authorViewWritable||this.port.writeBlocked())return false;
    const draft = currentAuthoringDraft(this.state);
    if (!draft) return false;
    if (target.dataset.entryActivationPart) {
      if(eventType!=='change') return true;
      const table=target.dataset.entryTable as 'activeStories'|'passiveStories',row=draft.authoring?.[table][Number(target.dataset.entryIndex)];
      if(!row)return true;
      const part=target.dataset.entryActivationPart,previous=row.activation;
      let next:EntryActivation;
      if(part==='kind') next=defaultEntryActivation(target.value as EntryActivation['kind']);
      else if(part==='fallback'&&previous.kind==='active') next={kind:'active',...(target.value==='none'?{}:{fallback:target.value==='current-area'?{kind:'current-area'}:{kind:'fixed-area',areaId:this.port.game.state.currentAreaId ?? ''}})};
      else if(part==='when'&&previous.kind==='affection') next={...previous,when:target.value==='level'?{kind:'level',level:1}:{kind:'after-story',storyId:draft.document.id}};
      else return true;
      target.value=part==='kind'?previous.kind:part==='when'&&previous.kind==='affection'?previous.when.kind:previous.kind==='active'?previous.fallback?.kind ?? 'none':'';
      this.port.entry.reviewEntryActivation(draft,next,row);return true;
    }
    if (target.hasAttribute('data-authoring-copy-id')) { this.state.copyStoryId = target.value; return true; }
    if (target.hasAttribute('data-authoring-target')) {
      const bound=currentAuthoringDraft(this.state)?.targetPackId;
      if (bound && target.value!==bound) {this.state.error='此 Story 已归属指定编辑态 Mod；跨 Mod 请另存为新身份。';return true;}
      if(this.state.targetPackId!==target.value)this.port.closeTheme();this.state.targetPackId = target.value; return true;
    }
    if (target.hasAttribute('data-authoring-field')) {
      if (eventType === 'change' && ENTRY_FIELD_SEEDS[target.value]) {
        const path = [target.dataset.authoringField!, Number(target.dataset.authoringIndex), target.value];
        writeStructuredValue(draft,'$authoring',path,structuredClone(ENTRY_FIELD_SEEDS[target.value].value));
      }
      return true;
    }
    const scope = target.dataset.valueScope; const path = parsePropertyPath(target.dataset.valuePath);
    if (scope === undefined || !path) return false;
    if (target.hasAttribute('data-public-description')) {
      const text = target.value;
      const key = structuredKey(draft, scope, path);
      if (text.trim()) editStructuredValue(draft, scope, path, 'string', text);
      else {
        writeStructuredValue(draft, scope, path, undefined, true);
        draft.structuredInputs ??= {};
        draft.structuredInputs[key] = { text };
      }
    } else if (target.hasAttribute('data-value-type')) {
      if (eventType === 'change') constructStructuredValue(draft,scope,path,target.value);
    } else if (target.hasAttribute('data-entry-replay-policy') && target.value === '') {
      if (eventType === 'change') writeStructuredValue(draft, scope, path, undefined, true);
    } else if (target.hasAttribute('data-value-input')) {
      editStructuredValue(draft,scope,path,target.dataset.valueInput!,target.value);
      if (this.state.target?.kind === 'entry' && scope === '$authoring' && path.length === 3 && (path[0] === 'activeStories' || path[0] === 'passiveStories') && path[2] === 'id') {
        this.state.target = { kind: 'entry', id: String(valueAt(draft.authoring, path)) };
        if (draft.entryOnly) draft.entryOnly = this.state.target.id;
      }
    }
    else if (target.hasAttribute('data-value-key')) {
      draft.structuredInputs ??= {}; draft.structuredInputs[structuredKey(draft,scope,path) + ':new-key'] = { text: target.value };
    }
    return true;
  }

  authoringClick(target: HTMLElement): void {
    if (target.hasAttribute('data-authoring-preview-option') || target.dataset.authoringAction === 'advance') {
      this.port.preview.advance(target.dataset.authoringPreviewOption,target.dataset.previewToken);return;
    }
    if (target.dataset.authoringAction === 'restart-preview') {
      this.port.preview.restart();return;
    }
    if(!this.port.documents.authorViewWritable)return;
    if (target.dataset.valueScope === '$working-entry') { this.port.entry.editWorkingEntryOutcomeControl(target); return; }
    if (target.hasAttribute('data-value-action') && this.applyWorkingNodeValueAction(target)) return;
    const draft = currentAuthoringDraft(this.state); if (!draft) return;
    const fileCopyAction = target.hasAttribute('data-authoring-copy') && Boolean(draft.targetPackId
      && this.port.runtime()?.workingCopies.owns(draft.targetPackId));
    if (this.port.writeBlocked() && !fileCopyAction) return;
    hydrateStoryAuthoring(draft,this.port.documents.registry);
    this.state.error = null; this.state.notice = null;
    try {
      if(this.entryDraftClick(target,draft))return;
      if (target.hasAttribute('data-authoring-copy')) {
        const id = this.state.copyStoryId?.trim() ?? '';
        if (draft.packSource && !id.startsWith(`${draft.packSource.modName}:story:`)) throw new Error('请输入当前编辑态 Mod 下的新 Story ID。');
        if (!copyStoryIdentity(this.state,draft,id,new Set(this.port.documents.registry.stories.keys()))) throw new Error('请输入尚未使用的完整 Story ID：mod:story:name。');
        if (draft.packSource) {
          const copy = currentDraft(this.state)!;
          copy.packSource = draft.packSource;
          copy.targetPackId = draft.targetPackId;
          if (draft.targetPackId && this.port.runtime()?.workingCopies.owns(draft.targetPackId)) {
            const projected = storyDefinitionFromDraft(copy);
            if (!projected.ok) throw new Error(projected.message);
            const sourceLocations = workingDefinitionFiles(this.port.runtime()!.workingCopies.get(draft.targetPackId)!, ['stories'])
              .filter(file => file.rows.some(row => row.id === (draft.sourceId ?? draft.document.id)));
            if (sourceLocations.length !== 1) throw new Error('无法唯一确定副本所属 Story 文件。');
            this.port.identity.addWorkingStoryDeclaration(draft.targetPackId, projected.story as unknown as WorkingDefinition, sourceLocations[0].path,
              () => {
                this.state.drafts = this.state.drafts.filter(item => item !== copy);
                this.state.parkedDrafts = this.state.parkedDrafts?.filter(item => item !== copy);
                this.state.sourceSelection = `pack:${draft.targetPackId}`;
                this.state.targetPackId = draft.targetPackId;
              });
            this.port.closePreview();
            return;
          }
        }
        this.port.closePreview(); return;
      }
      if (target.dataset.authoringCatalog) {
        this.port.editCatalog(target, draft);
        return;
      }
      if(this.structuredDraftClick(target,draft))return;
      this.submitDraft(target,draft);
    } catch (error) { this.state.error = error instanceof Error ? error.message : String(error); }
  }

  applyWorkingNodeValueAction(target: HTMLElement): boolean {
    let handled = false;
    this.port.mutateNode(draft => {
      const scope = target.dataset.valueScope;
      const path = parsePropertyPath(target.dataset.valuePath);
      const action = target.dataset.valueAction;
      if (!scope || scope !== this.state.selectedNodeId || !path || !action) return false;
      const root = structuredRoot(draft, scope);
      const current = valueAt(root, path);
      if (action === 'remove') writeStructuredValue(draft, scope, path, undefined, true);
      else if (action === 'up' || action === 'down') {
        const parentPath = path.slice(0, -1); const parent = valueAt(root, parentPath);
        const from = Number(path.at(-1)); const to = from + (action === 'up' ? -1 : 1);
        if (Array.isArray(parent) && Number.isInteger(from) && to >= 0 && to < parent.length) {
          const next = [...parent]; [next[from], next[to]] = [next[to], next[from]];
          const key = structuredKey(draft, scope, parentPath); const ids = draft.structuredRows?.[key];
          if (ids) [ids[from], ids[to]] = [ids[to]!, ids[from]!];
          writeStructuredValue(draft, scope, parentPath, next);
        }
      } else if (action === 'add') {
        if (Array.isArray(current)) writeStructuredValue(draft, scope, [...path, current.length], '');
        else {
          const key = structuredKey(draft, scope, path);
          const name = draft.structuredInputs?.[`${key}:new-key`]?.text.trim() ?? '';
          if (!name || ['__proto__', 'constructor', 'prototype'].includes(name) || valueAt(current, [name]) !== undefined) {
            this.state.error = '请输入未重复的合法键名。';
          } else writeStructuredValue(draft, scope, [...path, name], '');
        }
      }
      handled = true;
      return true;
    }, node => acceptsWorkingInspectorProperty(target, node));
    if (handled) { this.port.refresh(); return true; }
    return false;
  }
  private entryDraftClick(target:HTMLElement,draft:StoryDraft):boolean{
      const add = target.dataset.authoringAdd;
      if(target.hasAttribute('data-authoring-init-rewards')){
        const id=this.state.target?.kind==='entry'?this.state.target.id:undefined;
        const table=draft.authoring!.activeStories.some(item=>item.id===id)?'activeStories':'passiveStories';
        const index=draft.authoring![table].findIndex(item=>item.id===id);
        if(index<0)throw new Error('Entry 已不存在。');
        writeStructuredValue(draft,'$authoring',[table,index,'completionReward'],{first:[],repeat:[]});
        return true;
      }
      if(target.hasAttribute('data-authoring-add-condition-reward')){
        const id=this.state.target?.kind==='entry'?this.state.target.id:undefined;
        const table=draft.authoring!.activeStories.some(item=>item.id===id)?'activeStories':'passiveStories';
        const index=draft.authoring![table].findIndex(item=>item.id===id);
        if(index<0)throw new Error('Entry 已不存在。');
        const rows=(draft.authoring![table][index] as StoryEntryDef).conditionalRewards??[];
        writeStructuredValue(draft,'$authoring',[table,index,'conditionalRewards'],[...rows,{condition:{type:'AND',conditions:[]},effects:[]}]);
        structuredKey(draft,'$authoring',[table,index,'conditionalRewards',rows.length]);
        return true;
      }
      if(add==='affection'){this.port.entry.reviewEntryActivation(draft,defaultEntryActivation('affection'));return true;}
      if (add === 'activeStories' || add === 'passiveStories' || add === 'passivePools') {
        const entry=this.state.target?.kind==='entry'?storyEntries(this.state,this.port.documents.registry.storyEntries).get(this.state.target.id):undefined;
        if(add==='passivePools'&&entry&&entry.activation.kind!=='random')throw new Error('只有随机入口可以加入抽取池。');
        addStoryAuthoringRow(draft,add);
        if(add==='passivePools'&&entry)draft.authoring!.passivePools.at(-1)!.children.push({id:entry.id,weight:1});
        return true;
      }

    return false;
  }
  private structuredDraftClick(target:HTMLElement,draft:StoryDraft):boolean{
      const action = target.dataset.valueAction;
      if (action) {
        const scope = target.dataset.valueScope!; const path = parsePropertyPath(target.dataset.valuePath); if (!path) return true;
        const current = valueAt(structuredRoot(draft,scope),path);
        if (action === 'remove') {
          if (scope === '$authoring' && path.length === 2 && typeof path[0] === 'string' && ['activeStories','passiveStories','passivePools'].includes(path[0]) && current && typeof current === 'object' && 'id' in current) {
            draft.authoring!.removed ??= {}; const table = path[0] as 'activeStories' | 'passiveStories' | 'passivePools';
            (draft.authoring!.removed[table] ??= []).push(String(current.id));
          }
          const key = structuredKey(draft,scope,path);
          for (const input of Object.keys(draft.structuredInputs ?? {})) if (input === key || input.startsWith(key.slice(0,-1)+',')) delete draft.structuredInputs![input];
          writeStructuredValue(draft,scope,path,undefined,true);
          if (!draft.entryOnly && scope === '$authoring' && path.length === 2 && (path[0] === 'activeStories' || path[0] === 'passiveStories') && this.state.target?.kind === 'entry') this.port.documents.browseTarget({ kind: 'story', id: draft.document.id });
        } else if (action === 'up' || action === 'down') {
          const parentPath = path.slice(0,-1); const parent = valueAt(structuredRoot(draft,scope),parentPath); const from = Number(path[path.length-1]); const to = from + (action === 'up' ? -1 : 1);
          if (Array.isArray(parent) && to >= 0 && to < parent.length) {
            if (!scope.startsWith('$')) moveRowBy(draft,scope,parentPath,rowIdAt(draft,scope,parentPath,from)!,action === 'up' ? -1 : 1);
            else {
              const key = structuredKey(draft,scope,parentPath); const next = [...parent]; [next[from],next[to]]=[next[to],next[from]];
              const ids = draft.structuredRows?.[key]; if(ids) [ids[from],ids[to]]=[ids[to],ids[from]];
              writeStructuredValue(draft,scope,parentPath,next);
            }
          }
        } else if (action === 'add') {
          const key = draft.structuredInputs?.[structuredKey(draft,scope,path)+':new-key']?.text.trim() ?? '';
          if (Array.isArray(current)) writeStructuredValue(draft,scope,[...path,current.length],'');
          else if (current && typeof current === 'object' && key && !Object.prototype.hasOwnProperty.call(current,key)) {
            if (!writeStructuredValue(draft,scope,[...path,key],'')) throw new Error('字段名称非法。');
          } else throw new Error('请输入未重复的字段名称。');
        }
        return true;
      }

    return false;
  }
  private submitDraft(target:HTMLElement,draft:StoryDraft):void{
      const kind = target.dataset.authoringAction;
      const ownerPackId = draft.targetPackId;
      const previousDigest = draft.packSource?.digest;
      const compiled = compileStoryAuthoring(this.state, this.state.sourceOptions
        ? item => item.targetPackId === ownerPackId && this.port.documents.draftSaveAllowed(item) : undefined);
      if (!compiled.ok) throw new Error(compiled.message);
      if (kind==='apply' && draft.renamedFromId && draft.renamedFromId!==draft.document.id && this.port.documents.registry.stories.has(draft.renamedFromId)) throw new Error('此 Story 已在 Mod 中更改 ID，请先重新载入该 Mod。');
      if (kind==='pack') {
        const id=draft.targetPackId ?? this.state.targetPackId;
        if (!id) throw new Error('请选择允许编辑的目标包。');
        const {record}=storyEditingMod(this.port.game,id);
        if (!draft.sourceId && record.datapack.stories?.some(story=>story.id===draft.document.id)) throw new Error('目标 Mod 已出现同名 Story，请更改 ID，避免覆盖。');
        this.state.targetPackId=id;
      }
      if (ownerPackId && this.state.sourceOptions && kind !== 'copy') {
        const pack = storyEditingMod(this.port.game, ownerPackId).record;
        for (const table of STORY_AUTHORING_TABLES) {
          const rows = compiled.patch[table] as { id: string }[];
          for (let index = rows.length - 1; index >= 0; index--) {
            const row = rows[index];
            const existing = this.port.documents.registry[table].get(row.id);
            if ((pack.datapack[table] ?? []).some(item => item.id === row.id) || !existing && row.id.startsWith(`${pack.manifest.modName}:`)) continue;
            if (JSON.stringify(existing) !== JSON.stringify(row)) throw new Error(`${row.id} 属于其他 Mod，请打开其编辑态记录。`);
            rows.splice(index, 1);
          }
        }
      }
      const hasDirectoryPlacement = compiled.patch.stories.some(story => story.directoryId || story.hierarchyString)
        || [...compiled.patch.activeStories, ...compiled.patch.passiveStories].some(entry => entry.directoryPlacements?.length);
      const result = kind === 'check' ? this.port.commands.validateStoryAuthoring(compiled.patch, this.state.sourceOptions || hasDirectoryPlacement ? ownerPackId : undefined)
        : kind === 'apply' ? this.port.commands.applyStoryAuthoring(compiled.patch, ownerPackId)
        : kind === 'pack' && this.state.targetPackId && this.port.commands.saveStoryAuthoringToPack ? this.port.commands.saveStoryAuthoringToPack(this.state.targetPackId,compiled.patch)
        : { ok: false, message: '请选择允许编辑的目标包。' };
      if (!result.ok) throw new Error(result.message);
      if (kind==='pack') for (const item of this.state.drafts) if (!item.entryOnly && compiled.patch.stories.some(story=>story.id===item.document.id)) {
        item.targetPackId=this.state.targetPackId;item.sourceId ??= item.document.id;item.dirty=true;
        if (this.state.sourceOptions && item.targetPackId) item.packSource = this.port.documents.packSource(item.targetPackId);
      }
      if (kind === 'pack' && this.state.sourceOptions && ownerPackId) this.port.documents.refreshPackSource(ownerPackId, previousDigest);
      this.port.documents.save(false,false); this.state.notice = result.message;

  }

}
