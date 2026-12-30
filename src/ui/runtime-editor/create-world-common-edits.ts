import { validateNeoSpotAreaField } from './neo-world-spot';
import {visualReferenceTable} from '../workspace/entity-document';
import { isPicRef } from '../../data-services/contracts/pic';
import { parseEntityId } from '../../engine/core/entity-id';
import { isNumericAuthoringKind,requireContentPolicy } from '../../data-services/authoring/content-policy';
import { encodeTagList,validateTagList } from '../../data-services/authoring/content-policy-dsl';
import { workingDefinitionFiles } from '../../data-services/datapack/working-definitions';
import { isWorldCondition } from '../../data-services/registry/world-reveal-validation';
import type { UIContext } from '../runtime/context';
import type { AuthorFileView } from '../workspace/author-view-contracts';
import type {AuthoringProjectIndex} from '../../data-services/authoring/authoring-project-index';
import {validateNeoAreaField} from './neo-world-area';
import { setValueAt } from '../story-editor/structured-value';
import { areaNeighbors,worldAreaChoices } from './working-area';
import { invalidSpotPayment } from './working-spot-payments';
import { authorWorldAssetChoices } from '../workspace/neo-world-service-rows';
import { validWorkingReveals,worldRevealTargets } from './working-world-reveal';
import { type WorldEntityRef } from './world-browser-provider';
import { worldConditionContext,worldDefaultIds,worldFieldValue,worldTables,worldTagInputs,worldWorkingLists } from "./world-edit-model";
import type { OpenWorldCondition,OpenWorldList,WorldEditAccess } from "./world-edit-ports";

export function createWorldCommonEdits(ctx: UIContext, access: WorldEditAccess, targetKind: () => WorldEntityRef['kind'] | undefined, openCondition?: OpenWorldCondition, openList?: OpenWorldList, freshAuthorView?:()=>AuthorFileView,freshIndex?:()=>AuthoringProjectIndex|undefined) {
  const { copies, signal, workingFields, editWorkingDefinitions, report } = access;
  const editTags = (edit: { kind: 'add' } | { kind: 'remove'; index: number } | { kind: 'input'; index: number; text: string }) => {
    const current = workingFields();
    if (!current) return;
    const tags = worldTagInputs(current);
    if (!tags || 'index' in edit && (!Number.isInteger(edit.index) || edit.index < 0 || edit.index >= tags.length)) return;
    if (edit.kind === 'add') tags.push('');
    else if (edit.kind === 'remove') tags.splice(edit.index, 1);
    else tags[edit.index] = edit.text;
    const { copy, table, path, value } = current;
    const invalid = Boolean(validateTagList(tags, 'tags'));
    try {
      editWorkingDefinitions(copies, copy.recordId, copy.revision, [
        { kind: 'field', table, path, id: value.id, field: 'tags',
          raw: JSON.stringify(invalid ? tags : encodeTagList(tags)), unresolved: invalid },
      ]);
    } catch (error) { report(error); }
  };
  const editDefaults = (edit: { add: string } | { index: number; id: string; direction?: -1 | 1 }) => {
    const current = workingFields();
    if (!current?.defaults) return;
    const ids = worldDefaultIds(current);
    if (!ids) return;
    const { copy, table, path, pointer, value, defaults } = current;
    let nextIds: string[];
    if ('add' in edit) {
      if (!edit.add || ids.includes(edit.add)) return;
      nextIds = [...ids, edit.add];
    } else {
      if (ids[edit.index] !== edit.id) return;
      nextIds = [...ids];
      if (edit.direction) {
        const adjacent = edit.index + edit.direction;
        if (adjacent < 0 || adjacent >= nextIds.length) return;
        [nextIds[adjacent], nextIds[edit.index]] = [nextIds[edit.index], nextIds[adjacent]];
      } else nextIds.splice(edit.index, 1);
    }
    try {
      editWorkingDefinitions(copies, copy.recordId, copy.revision,
        [{ kind: 'field', table, path, pointer, id: value.id, field: defaults.field, raw: JSON.stringify(nextIds) }]);
    } catch (error) { report(error); }
  };
  const editEnterCondition = (button: HTMLButtonElement) => {
    const opened = workingFields();
    if (opened?.table !== 'areas' || opened.hasPending('enterCondition')) return;
    const original = opened.value.enterCondition;
    const commit = (condition: unknown): string | undefined => {
      const current = workingFields();
      if (signal.aborted || !button.isConnected || !current || current.copy.recordId !== opened.copy.recordId || current.copy.revision !== opened.copy.revision
        || current.path !== opened.path || current.pointer !== opened.pointer || current.value.id !== opened.value.id || current.hasPending('enterCondition')
        || JSON.stringify(current.value.enterCondition) !== JSON.stringify(original)) {
        return '进入条件已变化，请关闭后重新打开。';
      }
      if (condition !== undefined && !isWorldCondition(condition)) return '进入条件必须包含有效条件。';
      const { copy, table, path, value, pointer } = current;
      try {
        editWorkingDefinitions(copies, copy.recordId, copy.revision, [{ kind: 'field', table, path, id: value.id,
          pointer, field: 'enterCondition', raw: JSON.stringify(condition ?? null), unset: condition === undefined }]);
      } catch (error) { return error instanceof Error ? error.message : String(error); }
    };
    if (button.hasAttribute('data-working-clear-condition')) {
      const error = commit(undefined);
      if (error) report(error);
      return;
    }
    openCondition?.(button, { original, label: '进入条件', purpose: 'area.enter',
      ...worldConditionContext(ctx,opened), beforeRemove: () => {}, onClose: () => {}, commit });
  };
  const editWorkingList = (button: HTMLButtonElement) => {
    const opened = workingFields();
    if (!opened) return;
    const list = worldWorkingLists(opened).find(list => JSON.stringify(list.path) === button.dataset.workingList);
    if (!list) return;
    const field = String(list.path[0]);
    const original = worldFieldValue(opened, field);
    const pending = opened.hasPending(field);
    const neoAmount=button.hasAttribute('data-neo-world-amount') && list.kind!=='effect';
    const openedView=neoAmount?freshAuthorView?.():undefined;
    openList?.(button, { kind: list.kind, label: list.label,
      path: list.path.map((part, index) => typeof part === 'number' ? `[${part}]` : index ? `.${part}` : part).join(''),
      original: list.value, allowIncomplete: opened.table === 'spots',
      ...(neoAmount
        ? {neo:true,choices:authorWorldAssetChoices(ctx.authoringProjectIndex,opened.copy.recordId)} : {}),
      commit: (value, unresolved) => {
        const live = workingFields();
        if (signal.aborted || !button.isConnected || !live || live.copy.recordId !== opened.copy.recordId
          || live.path !== opened.path || live.pointer !== opened.pointer || live.value.id !== opened.value.id
          || JSON.stringify(live.hasPending(field)) !== JSON.stringify(pending) || JSON.stringify(worldFieldValue(live, field)) !== JSON.stringify(original)) {
          return '列表已变化，请关闭后重新打开。';
        }
        if (neoAmount) {
          const latest=freshAuthorView?.();
          if (!openedView || !latest?.canWrite() || latest.generation!==openedView.generation
            || !latest.semanticReference) return '作者来源已变化或尚未就绪，请重新打开。';
          for(const raw of value) {
            if(!raw || typeof raw!=='object') return '费用条目不完整，请修正后重试。';
            const row=raw as Record<string,unknown>;
            const item=list.kind==='payment-cost'&&row.type==='item';
            const id=item?row.itemId:row.resourceId;
            if(typeof id!=='string'||latest.semanticReference.resolve([item?'items':'resourceDefinitions'],id).kind!=='one')
              return '当前作者来源无法唯一定位费用：'+String(id??'未指定')+'；请重新选择。';
          }
        }
        const edited = { [field]: structuredClone(original) };
        if (!setValueAt(edited, list.path, value)) return '无法定位列表。';
        if (field === 'purchaseOptions' || field === 'levelUpgrades') {
          unresolved ||= Boolean(invalidSpotPayment(field, edited[field], live.value.maxLevel));
        }
        const { copy, table, path, pointer } = live;
        try {
          editWorkingDefinitions(copies, copy.recordId, copy.revision, [
            { kind: 'field', table, path, id: live.value.id, pointer, field, raw: JSON.stringify(edited[field]), unresolved },
          ]);
        } catch (error) { return error instanceof Error ? error.message : String(error); }
      },
    });
  };
  const editReveal = (control: HTMLButtonElement | HTMLSelectElement) => {
    const opened = workingFields();
    if (!opened || opened.table !== 'inits' && opened.table !== 'spots') return;
    const field = 'revealTriggers';
    const original = worldFieldValue(opened, field);
    if (original !== undefined && !Array.isArray(original)) return;
    const rows = structuredClone(original ?? []) as Record<string, unknown>[];
    const index = Number(control.closest<HTMLElement>('[data-world-reveal-row]')?.dataset.worldRevealRow);
    const commit = (incomplete = false): string | undefined => {
      const current = workingFields();
      if (signal.aborted || !control.isConnected || !current || current.copy.recordId !== opened.copy.recordId || current.copy.revision !== opened.copy.revision
        || current.path !== opened.path || current.pointer !== opened.pointer || current.value.id !== opened.value.id
        || JSON.stringify(worldFieldValue(current, field)) !== JSON.stringify(original)) return '揭示规则已变化，请重新打开。';
      const { copy, table, path, pointer, value } = current;
      try {
        editWorkingDefinitions(copies, copy.recordId, copy.revision, [{ kind: 'field', table, path, pointer, id: value.id,
          field, raw: JSON.stringify(rows), unresolved: incomplete || !validWorkingReveals(rows) }]);
      } catch (error) { return error instanceof Error ? error.message : String(error); }
    };
    const mutateCondition = (condition: unknown, incomplete = false) => {
      if (!setValueAt(rows, [index, 'condition'], condition, condition === undefined)) return '无法定位该揭示条件。';
      return commit(incomplete);
    };
    const action = control.dataset.worldRevealAction;
    if (action === 'add') rows.push({ reveal: 'name' });
    else if (!Number.isInteger(index) || index < 0 || index >= rows.length) return;
    else if (control.hasAttribute('data-working-condition')) {
      if (!rows[index] || typeof rows[index] !== 'object') return;
      openCondition?.(control as HTMLButtonElement, {
        original: rows[index].condition, label: '揭示条件', purpose: opened.table === 'inits' ? 'world.reveal' : 'spot.reveal',
        ...worldConditionContext(ctx,opened),
        beforeRemove: () => {}, onClose: () => {}, commit: mutateCondition,
        commitIncomplete: condition => mutateCondition(condition, true),
      });
      return;
    } else if (control.hasAttribute('data-working-clear-condition')) {
      const error = mutateCondition(undefined);
      if (error) report(error);
      return;
    } else if (control instanceof HTMLSelectElement) {
      if (!worldRevealTargets.some(([key]) => key === control.value)) return;
      rows[index] = { ...rows[index], reveal: control.value };
    } else if (action === 'remove') rows.splice(index, 1);
    else {
      const adjacent = index + (action === 'up' ? -1 : 1);
      if (adjacent < 0 || adjacent >= rows.length) return;
      [rows[index], rows[adjacent]] = [rows[adjacent], rows[index]];
    }
    const error = commit();
    if (error) report(error);
  };

  const editField = (event: Event) => {
    const field = event.target;
    if (!(field instanceof HTMLInputElement || field instanceof HTMLTextAreaElement || field instanceof HTMLSelectElement)) return;
    if (field.hasAttribute('data-runtime-collection-input') && field.closest('[data-runtime-collection="tag-list"]')) {
      editTags({ kind: 'input', index: Number(field.closest<HTMLElement>('[data-runtime-collection-row]')?.dataset.runtimeCollectionIndex), text: field.value });
      return;
    }
    const name = field.dataset.iasWorkingField;
    if (event.type === 'change' && !(field instanceof HTMLSelectElement)) return;
    if (field instanceof HTMLSelectElement && (event.type !== 'change' || field.selectedOptions[0]?.disabled)) return;
    if(!editScalar(name??'',field.value) && freshAuthorView && field instanceof HTMLSelectElement) {
      const current=workingFields(); if(current)field.value=String(current.value[name??'']??'');
    }
  };
  const editScalar=(name:string,raw:string):boolean=>{
    const kind = targetKind();
    if (!name || !kind || name === 'idName') return false;
    const spec = requireContentPolicy(worldTables[kind]).fields.find(candidate => candidate.key === name);
    const visual = visualReferenceTable(worldTables[kind],name);
    if (!spec && !visual) return false;
    const current = workingFields();
    if (!current) return false;
    try {
      const { copy, table, path, pointer, value } = current;
      if(freshAuthorView&&table==='inits'&&name==='startStoryId'&&raw&&freshAuthorView().semanticReference?.resolve(['stories','activeStories'],raw).kind!=='one')
        throw Error('此起始剧情没有唯一作者声明，请重新选择。');
      if(table==='spots'&&freshIndex&&name==='areaId'){
        const issue=validateNeoSpotAreaField(freshIndex(),copy.recordId,value,raw,copy.revision);
        if(issue)throw Error(issue);
      }else if(table==='areas'&&freshIndex&&(name==='initId'||name==='navigationMapId')){
        const issue=validateNeoAreaField(freshIndex(),copy.recordId,value,name,raw,copy.revision);
        if(issue)throw Error(issue);
      }else if (table === 'areas' && name === 'initId' && raw !== value.initId) {
        if (!raw) throw new Error('请选择有效的所属 Init。');
        const id = value.id;
        const local = workingDefinitionFiles(copy, ['areas', 'inits']).flatMap(file => file.rows);
        const mismatch = local.find(row => row.table === 'inits' && row.id !== raw && areaNeighbors(row.value.defaultAreas)?.includes(id)
          || row.table === 'areas' && row.value.initId !== raw
            && (areaNeighbors(row.value.adjacentAreaIds)?.includes(id) || areaNeighbors(value.adjacentAreaIds)?.includes(row.id)));
        const neighbors = areaNeighbors(value.adjacentAreaIds);
        if (mismatch || neighbors?.some(neighbor => !worldAreaChoices(ctx, raw).some(candidate => candidate.value === neighbor && !candidate.disabled))) {
          throw new Error(`迁移会使默认区域或相邻关系失效：${mismatch?.id ?? id}`);
        }
      }
      if (visual && raw) {
        if (visual === 'pics' ? !isPicRef(raw) : visual==='themes'&&parseEntityId(raw)?.type !== 'theme') throw new Error('无效的资源引用');
        if (visual === 'themes' && value.theme !== undefined) throw new Error('请先移除源文件的内联主题，再选择共享主题。');
        const index=ctx.authoringProjectIndex;
        if(freshAuthorView?freshAuthorView().semanticReference?.resolve([visual],raw).kind!=='one':index&&index.resolveReference(copy.recordId,[visual],raw).kind!=='unique')throw new Error('当前包或依赖中无法唯一定位资源：'+raw);
      }
      const number = !!spec && isNumericAuthoringKind(spec.kind);
      const typed = number || spec?.kind === 'boolean';
      const unset = raw === '' && (Boolean(visual)||spec?.required === false && (typed || spec.kind === 'ref'));
      editWorkingDefinitions(copies, copy.recordId, copy.revision,
        [{ kind: 'field', table, path, pointer, id: value.id, field: name, raw: raw, asText: !typed, unset,
          unresolved: number && (!/^-?(0|[1-9]\d*)$/.test(raw) || !Number.isSafeInteger(Number(raw))
            || table === 'spots' && name === 'maxLevel' && Boolean(invalidSpotPayment('levelUpgrades',
              worldFieldValue(current, 'levelUpgrades') ?? [], Number(raw)))) }]);
      return true;
    } catch (error) {report(error);return false;}
  };
  return { editTags, editDefaults, editEnterCondition, editWorkingList, editReveal, editField,editScalar };
}
