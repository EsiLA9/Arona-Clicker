import { validLegacyRevealTriggers } from '../../data-services/registry/world-reveal-validation';
import type { UIContext } from '../runtime/context';
import { storyReferenceOptions } from '../story-editor/property-options';
import { renderConditionField } from '../components/shared/conditions/dialog';
import { valueAt,setValueAt } from '../story-editor/structured-value';
import {neoAction,neoLine,neoSelectControl} from '../components/shared/neo-controls';
import type {ConditionPurpose} from '../components/shared/conditions/policy';
import type {OpenWorldCondition} from './world-edit-ports';

export const worldRevealTargets = [
  ['existence', '存在'], ['name', '名称'], ['condition', '条件'], ['utility', '用途'], ['unlock', '解锁'],
] as const;

export function initStartStoryOptions(ctx: UIContext) {
  const stories = storyReferenceOptions(ctx, 'story').map(option => ({ ...option, label: `Story · ${option.label}` }));
  const entries = storyReferenceOptions(ctx, 'activeEntry').map(option => ({ ...option, label: `主动入口 · ${option.label}` }));
  return [...new Map([...stories, ...entries].map(option => [option.value, option])).values()];
}

export function renderInitStartStory(ctx: UIContext, fieldAttributes: string, value: unknown): string {
  const e = ctx.escapeHtml;
  const current = String(value ?? '');
  const options = initStartStoryOptions(ctx);
  return `<select ${fieldAttributes}><option value="">未设置</option>
    ${current && !options.some(option => option.value === current) ? `<option disabled selected value="${e(current)}">${e(current)}（引用不存在）</option>` : ''}
    ${options.map(option => `<option value="${e(option.value)}"${option.disabled ? ' disabled' : ''}${option.value === current ? ' selected' : ''}>${e(option.label)}</option>`).join('')}</select>`;
}

export function renderWorkingRevealList(ctx: UIContext, value: unknown, pending: boolean, purpose: ConditionPurpose = 'world.reveal', readOnly=false): string {
  const e = ctx.escapeHtml;
  const rows = Array.isArray(value) ? value : [];
  return `<section class="neo-fields" data-editor-key="ias-reveals" data-world-reveal-list>
    ${pending ? '<p role="status">揭示规则有待修正的输入。</p>' : ''}
    ${value !== undefined && !Array.isArray(value) ? '<p role="status">揭示列表原文无法读取，请核对工作文件。</p>' : ''}
    ${rows.map((row, index) => {
      const target = valueAt(row, ['reveal']);
      const path = `revealTriggers:${index}`;
      return `<article class="neo-world-payment-option" data-world-reveal-row="${index}" data-editor-key="ias-reveal:${index}"><strong>规则 ${index + 1}</strong><div class="neo-fields">
        ${neoLine(ctx,path,'揭示内容',readOnly?'locked':'edit',neoSelectControl(ctx,'data-world-reveal-target'+(readOnly?' disabled':''),String(target??''),worldRevealTargets.map(([id,label])=>({id,label}))))}
        ${renderConditionField(ctx, path, '揭示条件', valueAt(row, ['condition']), { purpose, optional: true, readOnly })}
        ${readOnly?'':`<div class="editor-author-actions">${neoAction(ctx,'上移','data-world-reveal-action="up"'+(index?'':' disabled'))}${neoAction(ctx,'下移','data-world-reveal-action="down"'+(index+1<rows.length?'':' disabled'))}${neoAction(ctx,'删除规则','data-world-reveal-action="remove"',{danger:true})}</div>`}
      </div></article>`;
    }).join('')}
    ${readOnly?'':neoAction(ctx,'添加揭示规则','data-world-reveal-action="add"')}
  </section>`;
}

/** The shared row commands never own the source. The document supplies an exact
 * revision-checked commit of the list (including optional incomplete drafts). */
export function editWorkingRevealControl(control:HTMLButtonElement|HTMLSelectElement,original:unknown,options:{
 purpose:ConditionPurpose;commit:(rows:unknown[],incomplete:boolean)=>string|undefined;report:(message:string)=>void;
 openCondition?:OpenWorldCondition;conditionContext?:Pick<NonNullable<Parameters<OpenWorldCondition>[1]>,'availableInits'|'globalFlags'|'scope'>;allowIncomplete?:boolean;
}){
 if(original!==undefined&&!Array.isArray(original)||!control.isConnected||control.disabled)return;
 const rows=structuredClone(original??[]) as Record<string,unknown>[];
 const index=Number(control.closest<HTMLElement>('[data-world-reveal-row]')?.dataset.worldRevealRow);
 const commit=(incomplete=false)=>{
  const valid=validWorkingReveals(rows);
  if(!valid&&!options.allowIncomplete)return '揭示规则原文未通过校验。';
  return options.commit(rows,incomplete||!valid);
 };
 const mutateCondition=(condition:unknown,incomplete=false)=>setValueAt(rows,[index,'condition'],condition,condition===undefined)?commit(incomplete):'无法定位该揭示条件。';
 const action=control.dataset.worldRevealAction;
 if(action==='add')rows.push({reveal:'name'});
 else if(!Number.isInteger(index)||index<0||index>=rows.length)return;
 else if(control.hasAttribute('data-working-condition')){
  if(!rows[index]||typeof rows[index]!=='object')return;
  options.openCondition?.(control as HTMLButtonElement,{original:rows[index].condition,label:'揭示条件',purpose:options.purpose,...options.conditionContext,beforeRemove:()=>{},onClose:()=>{},commit:mutateCondition,...(options.allowIncomplete?{commitIncomplete:condition=>mutateCondition(condition,true)}:{})});return;
 }else if(control.hasAttribute('data-working-clear-condition')){const error=mutateCondition(undefined);if(error)options.report(error);return;}
 else if(control instanceof HTMLSelectElement){if(!worldRevealTargets.some(([key])=>key===control.value))return;rows[index]={...rows[index],reveal:control.value};}
 else if(action==='remove')rows.splice(index,1);
 else if(action==='up'||action==='down'){const adjacent=index+(action==='up'?-1:1);if(adjacent<0||adjacent>=rows.length)return;[rows[index],rows[adjacent]]=[rows[adjacent],rows[index]];}
 else return;
 const error=commit();if(error)options.report(error);
}

export function validWorkingReveals(rows: readonly unknown[]): boolean {
  return validLegacyRevealTriggers(rows);
}
