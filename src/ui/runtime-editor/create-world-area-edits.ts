import { isWorldCondition } from '../../data-services/registry/world-reveal-validation';
import type { UIContext } from '../runtime/context';
import type { AuthoringProjectIndex } from '../../data-services/authoring/authoring-project-index';
import { isNeoAreaNeighbor } from './neo-world-area';
import { valueAt } from '../story-editor/structured-value';
import { areaRevealTargets,prepareAreaConnection,validAreaInformation,worldAreaChoices } from './working-area';
import { worldConditionContext,worldFieldValue } from "./world-edit-model";
import type { OpenWorldAction,OpenWorldCondition,WorldEditAccess } from "./world-edit-ports";

export function createWorldAreaEdits(ctx: UIContext, root: HTMLElement, access: WorldEditAccess, openCondition?: OpenWorldCondition, openAction?: OpenWorldAction, freshIndex?:()=>AuthoringProjectIndex|undefined) {
  const { copies, signal, workingFields, editWorkingDefinitions, report } = access;
  const editAreaEdge = (button: HTMLButtonElement) => {
    const opened = workingFields();
    if (opened?.table !== 'areas' || opened.hasPending('adjacentAreaIds')) return;
    const action = button.dataset.areaEdgeAction;
    const status = root.querySelector<HTMLElement>('[data-area-edge-status]');
    const explain = (message: string) => { if (status) status.textContent = message; };
    const id = button.closest<HTMLElement>('[data-area-edge-id]')?.dataset.areaEdgeId
      ?? root.querySelector<HTMLSelectElement>('[data-area-edge-target]')?.value;
    const neo=Boolean(button.closest('[data-neo-area-topology]'));
    if(neo && action!=='add' && action!=='remove'){explain('这里只能编辑当前区域的出边。');return;}
    if(neo&&action==='add'&&(!id||!isNeoAreaNeighbor(freshIndex?.(),opened.copy.recordId,opened.value,id,opened.copy.revision))){
      explain('当前作者来源无法确认同世界线相邻区域。');return;
    }
    const plan=prepareAreaConnection(opened,id,action,(init,target)=>neo
      ?isNeoAreaNeighbor(freshIndex?.(),opened.copy.recordId,opened.value,target,opened.copy.revision)
      :worldAreaChoices(ctx,init).some(option=>option.value===target&&!option.disabled));
    if(plan.kind==='notice'){explain(plan.message);return;}
    if(plan.kind==='unchanged')return;
    const {edits,both,origin,add}=plan;
    const commit = () => {
      const current = workingFields();
      if (signal.aborted || !button.isConnected || current?.copy !== opened.copy) throw new Error('拓扑已变化，请重新核对。');
      editWorkingDefinitions(copies, opened.copy.recordId, opened.copy.revision, edits);
    };
    if (both && openAction) {
      const e = ctx.escapeHtml;
      const panel = openAction(button, {
        title: add ? '添加双向连接' : '移除双向连接',
        body: `<p>${e(origin)} ↔ ${e(plan.target)}</p><p role="alert" data-area-edge-error hidden></p>`,
        footer: '<button type="button" class="modal-close">取消</button><button type="button" class="primary-button" data-modal-action="commit-area-edge">确认</button>',
        onAction: action => {
          if (action !== 'commit-area-edge') return;
          try { commit(); panel.querySelector<HTMLButtonElement>('.modal-close')?.click(); }
          catch (error) {
            const message = panel.querySelector<HTMLElement>('[data-area-edge-error]')!;
            message.textContent = error instanceof Error ? error.message : String(error);
            message.hidden = false;
          }
        },
      });
    } else if (!both) try { commit(); } catch (error) { report(error); }
  };

  const editAreaInformation = (control: HTMLInputElement | HTMLButtonElement | HTMLSelectElement) => {
    const opened = workingFields();
    if (opened?.table !== 'areas') return;
    const field = control.hasAttribute('data-area-visit-key') || control.hasAttribute('data-area-visit-reset') ? 'onVisitReveal' : 'reveal';
    const original = worldFieldValue(opened, field);
    const commit = (next: unknown, unresolved = false): string | undefined => {
      const current = workingFields();
      if (signal.aborted || !control.isConnected || !current || current.copy.recordId !== opened.copy.recordId || current.copy.revision !== opened.copy.revision
        || current.path !== opened.path || current.pointer !== opened.pointer || current.value.id !== opened.value.id
        || JSON.stringify(worldFieldValue(current, field)) !== JSON.stringify(original)) return '区域信息已变化，请重新打开。';
      try {
        editWorkingDefinitions(copies, current.copy.recordId, current.copy.revision, [{ kind: 'field', field,
          table: 'areas', path: current.path, id: current.value.id, pointer: current.pointer,
          raw: JSON.stringify(next ?? null), unset: next === undefined, unresolved }]);
      } catch (error) { return error instanceof Error ? error.message : String(error); }
    };
    const notify = (error: string | undefined) => { if (error) report(error); };
    if (field === 'onVisitReveal') {
      if (!(control instanceof HTMLInputElement)) { notify(commit(undefined)); return; }
      const key = control.dataset.areaVisitKey;
      if (!key || !areaRevealTargets.some(([target]) => target === key)) return;
      const values = Array.isArray(original) ? original : ['existence', 'name'];
      notify(commit(control.checked ? [...new Set([...values, key])] : values.filter(item => item !== key)));
      return;
    }
    const key = control.closest<HTMLElement>('[data-area-reveal-key]')?.dataset.areaRevealKey;
    if (!key || !areaRevealTargets.some(([target]) => target === key)
      || original !== undefined && (!original || typeof original !== 'object' || Array.isArray(original))) return;
    const rules = { ...original as Record<string, unknown> };
    const apply = (condition: unknown, incomplete = false) => {
      rules[key] = { mode: 'condition', condition };
      return commit(rules, incomplete || !validAreaInformation(rules));
    };
    if (control instanceof HTMLSelectElement) {
      if (!control.value) {
        delete rules[key];
        notify(commit(Object.keys(rules).length ? rules : undefined, !validAreaInformation(rules)));
      } else if (control.value === 'explicit') {
        rules[key] = { mode: 'explicit' };
        notify(commit(rules, !validAreaInformation(rules)));
      } else if (control.value === 'condition') notify(apply({ type: 'AND', conditions: [] }, true));
    } else {
      openCondition?.(control as HTMLButtonElement, {
        original: valueAt(rules, [key, 'condition']), label: '区域揭示条件', purpose: 'area.reveal',
        ...worldConditionContext(ctx,opened),
        beforeRemove: () => {}, onClose: () => {}, commit: condition => {
          if (!isWorldCondition(condition)) return '揭示条件必须包含有效条件。';
          return apply(condition);
        },
        commitIncomplete: condition => apply(condition, true),
      });
    }
  };

  return { editAreaEdge, editAreaInformation };
}
