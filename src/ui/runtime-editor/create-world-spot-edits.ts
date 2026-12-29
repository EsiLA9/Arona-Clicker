import { parseEntityId } from '../../engine/core/entity-id';
import { functionalityIdIssue } from '../../engine/contracts/functionality-identity';
import type { UIContext } from '../runtime/context';
import type { AuthoringProjectIndex } from '../../data-services/authoring/authoring-project-index';
import { setValueAt,valueAt,type ValuePath } from '../story-editor/structured-value';
import { spotFunctionIssue,spotFunctionKind,spotReferenceOptions,switchedSpotFunction,type SpotFunctionSelection } from './working-spot-functions';
import { invalidSpotPayment,type SpotPaymentField } from './working-spot-payments';
import { worldConditionContext,worldFieldValue } from "./world-edit-model";
import type { OpenWorldCondition,WorldEditAccess } from "./world-edit-ports";

export function createWorldSpotEdits(ctx: UIContext, access: WorldEditAccess, openCondition?: OpenWorldCondition,freshIndex?:()=>AuthoringProjectIndex|undefined,onSelection?:(selection:SpotFunctionSelection|undefined)=>void) {
  const { copies, signal, workingFields, editWorkingDefinitions, report } = access;
  const editSpotCollection = (control: HTMLButtonElement | HTMLInputElement | HTMLSelectElement) => {
    const opened = workingFields();
    if (opened?.table !== 'spots') return;
    const poolRow = control.closest<HTMLElement>('[data-spot-pool-index]');
    const pool = Boolean(poolRow || control.hasAttribute('data-spot-pool-add'));
    const field = pool ? 'gachaPools' : 'functionalities';
    const original = worldFieldValue(opened, field);
    if (original !== undefined && !Array.isArray(original)) return;
    const rows: unknown[] = structuredClone(original ?? []);
    const index = Number(poolRow?.dataset.spotPoolIndex ?? control.closest<HTMLElement>('[data-spot-function-row]')?.dataset.spotFunctionRow);
    const row = rows[index];
    const neo=Boolean(control.closest('[data-neo-spot-functions]'));
    const scope=()=>neo?{owner:opened.copy.recordId,index:freshIndex?.()}:undefined;
    const functionRow=control.closest<HTMLElement>('[data-spot-function-row]');
    const id=valueAt(row,['id']);
    if(neo&&functionRow&&(typeof id!=='string'||id!==functionRow.dataset.spotFunctionId
      ||rows.filter(item=>valueAt(item,['id'])===id).length!==1)){report('功能已变化，请重新选择。');return;}
    const prior=neo&&functionRow&&typeof id==='string'?{index,id}:undefined;
    let nextSelection:SpotFunctionSelection|null|undefined;
    const commit = (incomplete = false): string | undefined => {
      const current = workingFields();
      if (signal.aborted || !control.isConnected || !current || current.copy.recordId !== opened.copy.recordId || current.copy.revision !== opened.copy.revision
        || current.path !== opened.path || current.pointer !== opened.pointer || current.value.id !== opened.value.id
        || JSON.stringify(worldFieldValue(current, field)) !== JSON.stringify(original)) return '设施集合已变化，请重新打开。';
      const { copy, table, path, pointer, value } = current;
      try {
        if(nextSelection!==undefined)onSelection?.(nextSelection??undefined);
        editWorkingDefinitions(copies, copy.recordId, copy.revision, [{ kind: 'field', table, path, pointer, id: value.id,
          field, raw: JSON.stringify(rows), unresolved: incomplete || (!pool && Boolean(spotFunctionIssue(ctx, rows,scope()))) }]);
      } catch (error) { if(nextSelection!==undefined)onSelection?.(prior);return error instanceof Error ? error.message : String(error); }
    };
    const changeCondition = (condition: unknown, incomplete = false) => {
      if (!setValueAt(rows, [index, 'condition'], condition, condition === undefined)) return '无法定位该功能条件。';
      return commit(incomplete);
    };
    const action = pool ? control.dataset.spotPoolCommand : control.dataset.spotFunctionCommand;
    if (pool && control instanceof HTMLSelectElement) {
      if (rows.includes(control.value) || !spotReferenceOptions(ctx, 'gachaPools',scope()).some(option => option.value === control.value && !option.disabled)) return;
      rows.push(control.value);
    } else if (action === 'add') {
      const identity = parseEntityId(opened.value.id);
      if (!identity) return;
      let suffix = 1;
      const id = () => `${identity.mod}:flow:${opened.value.id.split(':').at(-1)}_function_${suffix}`;
      while (rows.some(item => valueAt(item, ['id']) === id())) suffix++;
      rows.push({ id: id(), kind: 'gacha' });
    } else if (!Number.isInteger(index) || index < 0 || index >= rows.length || poolRow && row !== poolRow.dataset.spotPoolId) return;
    else if (action === 'remove') {rows.splice(index, 1);if(prior)nextSelection=null;}
    else if (action === 'up' || action === 'down') {
      const adjacent = index + (action === 'up' ? -1 : 1);
      if (adjacent < 0 || adjacent >= rows.length) return;
      [rows[index], rows[adjacent]] = [rows[adjacent], rows[index]];
      if(prior)nextSelection={index:adjacent,id:prior.id};
    } else if (row && typeof row === 'object' && !Array.isArray(row)) {
      const definition = row as Record<string, unknown>;
      if (control instanceof HTMLButtonElement) {
        if (control.hasAttribute('data-working-clear-condition')) {
          const error = changeCondition(undefined);
          if (error) report(error);
        } else openCondition?.(control, {
          original: definition.condition, label: '功能条件', purpose: 'spot.function', ...worldConditionContext(ctx,opened),
          beforeRemove: () => {}, onClose: () => {}, commit: changeCondition,
          commitIncomplete: condition => changeCondition(condition, true),
        });
        return;
      }
      const key = control.dataset.spotFunctionField;
      if (!key) return;
      const raw = control.value;
      if(neo&&key==='id') {
        if(functionalityIdIssue([{id:raw}])||rows.some((item,i)=>i!==index&&valueAt(item,['id'])===raw)){
          control.value=String(id??'');report('功能 ID 必须有效且唯一。');return;
        }
        if(raw===id)return;
        definition.id=raw;nextSelection={index,id:raw};
      } else if(neo&&['resource','shopId','mapId'].includes(key)) {
        const table=key==='resource'?'resource':key==='shopId'?'shops':'maps';
        if(!spotReferenceOptions(ctx,table,scope()).some(option=>option.value===raw&&!option.disabled)){
          control.value=String(definition[key]??'');report('当前作者来源无法唯一定位该功能目标。');return;
        }
        definition[key]=raw;
      } else if (key === 'kind') {
        if (!spotFunctionKind(raw) || definition.kind === raw) return;
        rows[index] = switchedSpotFunction(definition, raw);
      } else if (!raw && ['requiresOwned', 'startLevel', 'mapEntryLabel'].includes(key)) delete definition[key];
      else if (key === 'requiresOwned') definition[key] = raw === 'true';
      else if (['amount', 'amountPerLevel', 'startLevel'].includes(key)) {
        try { definition[key] = JSON.parse(raw); } catch { definition[key] = raw; }
      } else definition[key] = raw;
    } else return;
    const error = commit();
    if (error) report(error);
  };

  const editSpotPayment = (control: HTMLInputElement | HTMLButtonElement) => {
    const opened = workingFields();
    if (opened?.table !== 'spots') return;
    let path: ValuePath;
    try {
      const raw = control.dataset.spotPath ?? (control.dataset.workingCondition ?? control.dataset.workingClearCondition)?.slice('spotRule:'.length);
      const value: unknown = JSON.parse(raw ?? 'null');
      if (!Array.isArray(value) || !value.every(part => typeof part === 'string' || Number.isInteger(part))) return;
      path = value;
    } catch { return; }
    const field = path[0] as SpotPaymentField;
    if (field !== 'purchaseOptions' && field !== 'levelUpgrades') return;
    const original = worldFieldValue(opened, field);
    const state = { [field]: structuredClone(original ?? []) };
    const commit = (incomplete = false): string | undefined => {
      const current = workingFields();
      if (signal.aborted || !control.isConnected || !current || current.copy.recordId !== opened.copy.recordId || current.copy.revision !== opened.copy.revision
        || current.path !== opened.path || current.pointer !== opened.pointer || current.value.id !== opened.value.id
        || JSON.stringify(worldFieldValue(current, field)) !== JSON.stringify(original)) return '支付或升级已变化，请重新打开。';
      try {
        editWorkingDefinitions(copies, current.copy.recordId, current.copy.revision, [
          { kind: 'field', field, table: 'spots', path: current.path, id: current.value.id, pointer: current.pointer,
            raw: JSON.stringify(state[field]), unresolved: incomplete || Boolean(invalidSpotPayment(field, state[field], current.value.maxLevel)) },
        ]);
      } catch (error) { return error instanceof Error ? error.message : String(error); }
    };
    const condition = (value: unknown, incomplete = false) => setValueAt(state, path, value, value === undefined)
      ? commit(incomplete) : '无法定位支付条件。';
    if (control.hasAttribute('data-working-condition')) {
      openCondition?.(control as HTMLButtonElement, {
        original: valueAt(state, path), label: '支付或升级条件', purpose: field === 'purchaseOptions' ? 'spot.purchase' : 'spot.upgrade', ...worldConditionContext(ctx,opened),
        beforeRemove: () => {}, onClose: () => {}, commit: condition, commitIncomplete: value => condition(value, true),
      });
      return;
    }
    if (control.hasAttribute('data-working-clear-condition')) {
      const error = condition(undefined);
      if (error) report(error);
      return;
    }
    if (control instanceof HTMLInputElement) {
      const key = path.at(-1);
      const raw = control.value.trim();
      const value = key === 'level' && /^\d+$/.test(raw) ? Number(raw) : control.value;
      if (!setValueAt(state, path, value, key === 'label' && !raw)) return;
    } else {
      const action = control.dataset.spotCommand;
      if (action === 'add-option' || action === 'add-upgrade') {
        const rows = valueAt(state, path);
        if (!Array.isArray(rows)) return;
        if (action === 'add-option') {
          let suffix = rows.length + 1;
          while (rows.some(row => valueAt(row, ['id']) === `option_${suffix}`)) suffix++;
          rows.push({ id: `option_${suffix}`, costs: [] });
        } else {
          let level = 1;
          while (rows.some(row => valueAt(row, ['level']) === level)) level++;
          rows.push({ level, paymentOptions: [{ id: 'standard', costs: [] }], effects: [] });
        }
      } else {
        const rows = valueAt(state, path.slice(0, -1));
        const index = path.at(-1);
        if (!Array.isArray(rows) || typeof index !== 'number' || index < 0 || index >= rows.length) return;
        if (action === 'remove') rows.splice(index, 1);
        else if (action === 'up' || action === 'down') {
          const adjacent = index + (action === 'up' ? -1 : 1);
          if (adjacent < 0 || adjacent >= rows.length) return;
          [rows[index], rows[adjacent]] = [rows[adjacent], rows[index]];
        } else return;
      }
    }
    const error = commit();
    if (error) report(error);
  };

  return { editSpotCollection, editSpotPayment };
}
