import { isNumericAuthoringKind,requireContentPolicy } from '../../data-services/authoring/content-policy';
import { encodeTagList,validateTagList } from '../../data-services/authoring/content-policy-dsl';
import { workingDefinitionFiles } from '../../data-services/datapack/working-definitions';
import { isWorldCondition } from '../../data-services/registry/world-reveal-validation';
import type { UIContext } from '../runtime/context';
import { STORY_CONDITION_TARGETS } from '../story-editor/condition-fields';
import { setValueAt } from '../story-editor/structured-value';
import { areaNeighbors,worldAreaChoices } from './working-area';
import { invalidSpotPayment } from './working-spot-payments';
import { validWorkingReveals,worldRevealTargets } from './working-world-reveal';
import { type WorldEntityRef } from './world-browser-provider';
import { worldDefaultIds,worldFieldValue,worldTables,worldTagInputs,worldWorkingLists } from "./world-edit-model";
import type { OpenWorldCondition,OpenWorldList,WorldEditAccess } from "./world-edit-ports";

export function createWorldCommonEdits(ctx: UIContext, access: WorldEditAccess, targetKind: () => WorldEntityRef['kind'] | undefined, openCondition?: OpenWorldCondition, openList?: OpenWorldList) {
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
    const { copy, table, path, value, defaults } = current;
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
        [{ kind: 'field', table, path, id: value.id, field: defaults.field, raw: JSON.stringify(nextIds) }]);
    } catch (error) { report(error); }
  };
  const editEnterCondition = (button: HTMLButtonElement) => {
    const opened = workingFields();
    if (opened?.table !== 'areas' || opened.hasPending('enterCondition')) return;
    const original = opened.value.enterCondition;
    const commit = (condition: unknown): string | undefined => {
      const current = workingFields();
      if (signal.aborted || !button.isConnected || !current || current.copy.recordId !== opened.copy.recordId
        || current.path !== opened.path || current.value.id !== opened.value.id || current.hasPending('enterCondition')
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
    openCondition?.(button, { original: original ?? { type: 'AND', conditions: [] }, label: '进入条件', plainRoot: true,
      targets: [...STORY_CONDITION_TARGETS, ['hasAreaMap', '已收录区域地图']],
      availableInits: typeof opened.value.initId === 'string' ? [opened.value.initId] : [],
      globalFlags: [], beforeRemove: () => {}, onClose: () => {}, commit });
  };
  const editWorkingList = (button: HTMLButtonElement) => {
    const opened = workingFields();
    if (!opened) return;
    const list = worldWorkingLists(opened).find(list => JSON.stringify(list.path) === button.dataset.workingList);
    if (!list) return;
    const field = String(list.path[0]);
    const original = worldFieldValue(opened, field);
    const pending = opened.hasPending(field);
    openList?.(button, { kind: list.kind, label: list.label,
      path: list.path.map((part, index) => typeof part === 'number' ? `[${part}]` : index ? `.${part}` : part).join(''),
      original: list.value, allowIncomplete: opened.table === 'spots',
      commit: (value, unresolved) => {
        const live = workingFields();
        if (signal.aborted || !button.isConnected || !live || live.copy.recordId !== opened.copy.recordId
          || live.path !== opened.path || live.pointer !== opened.pointer || live.value.id !== opened.value.id
          || JSON.stringify(live.hasPending(field)) !== JSON.stringify(pending) || JSON.stringify(worldFieldValue(live, field)) !== JSON.stringify(original)) {
          return '列表已变化，请关闭后重新打开。';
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
      if (signal.aborted || !control.isConnected || !current || current.copy.recordId !== opened.copy.recordId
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
        original: rows[index].condition ?? { type: 'AND', conditions: [] }, label: '揭示条件', plainRoot: true,
        targets: [...STORY_CONDITION_TARGETS, ['hasAreaMap', '已收录区域地图']],
        availableInits: opened.table === 'inits' ? [opened.value.id] : [], globalFlags: [],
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
    const kind = targetKind();
    if (!name || !kind || name === 'idName') return;
    const spec = requireContentPolicy(worldTables[kind]).fields.find(candidate => candidate.key === name);
    if (!spec) return;
    const current = workingFields();
    if (!current) return;
    try {
      const { copy, table, path, value } = current;
      if (table === 'areas' && name === 'initId' && field.value !== value.initId) {
        if (!field.value) throw new Error('请选择有效的所属 Init。');
        const id = value.id;
        const local = workingDefinitionFiles(copy, ['areas', 'inits']).flatMap(file => file.rows);
        const mismatch = local.find(row => row.table === 'inits' && row.id !== field.value && areaNeighbors(row.value.defaultAreas)?.includes(id)
          || row.table === 'areas' && row.value.initId !== field.value
            && (areaNeighbors(row.value.adjacentAreaIds)?.includes(id) || areaNeighbors(value.adjacentAreaIds)?.includes(row.id)));
        const neighbors = areaNeighbors(value.adjacentAreaIds);
        if (mismatch || neighbors?.some(neighbor => !worldAreaChoices(ctx, field.value).some(candidate => candidate.value === neighbor && !candidate.disabled))) {
          throw new Error(`迁移会使默认区域或相邻关系失效：${mismatch?.id ?? id}`);
        }
      }
      const number = isNumericAuthoringKind(spec.kind);
      const typed = number || spec.kind === 'boolean';
      const unset = spec.required === false && field.value === '' && (typed || spec.kind === 'ref');
      editWorkingDefinitions(copies, copy.recordId, copy.revision,
        [{ kind: 'field', table, path, id: value.id, field: name, raw: field.value, asText: !typed, unset,
          unresolved: number && (!/^-?(0|[1-9]\d*)$/.test(field.value) || !Number.isSafeInteger(Number(field.value))
            || table === 'spots' && name === 'maxLevel' && Boolean(invalidSpotPayment('levelUpgrades',
              worldFieldValue(current, 'levelUpgrades') ?? [], Number(field.value)))) }]);
    } catch (error) { report(error); }
  };
  return { editTags, editDefaults, editEnterCondition, editWorkingList, editReveal, editField };
}
