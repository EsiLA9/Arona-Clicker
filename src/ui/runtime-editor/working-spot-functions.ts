import { isClickYieldAmount } from '../../data-services/contracts/click-yield';
import { functionalityIdIssue } from '../../engine/contracts/functionality-identity';
import { valueExpressionWithinLimit } from './dsl-editors';
import { isWorldCondition } from '../../data-services/registry/world-reveal-validation';
import type { UIContext } from '../runtime/context';
import type { AuthoringProjectIndex } from '../../data-services/authoring/authoring-project-index';
import { neoAction, neoLine, neoTextControl } from '../components/shared/neo-controls';
import { isWorkingReferenceNamespace, storyReferenceOptions } from '../story-editor/property-options';
import { renderConditionField } from '../components/shared/conditions/dialog';
import { valueAt } from '../story-editor/structured-value';
import {neoWorldFunctionRows,spotFunctionLabels as functionLabels} from '../workspace/neo-world-service-rows';

import {spotFunctionalityKinds} from '../../data-services/contracts/world';
const functionKinds=spotFunctionalityKinds.map(kind=>[kind,functionLabels[kind]] as const);
type FunctionKind = typeof functionKinds[number][0];
type SpotReference = 'resource' | 'shops' | 'maps' | 'gachaPools';
export type SpotAuthorScope={index?:AuthoringProjectIndex;owner:string};
export type SpotFunctionSelection={index:number;id:string};

export function spotFunctionKind(value: unknown): value is FunctionKind { return functionKinds.some(([key]) => value === key); }

export function spotReferenceOptions(ctx: UIContext, table: SpotReference,scope?:SpotAuthorScope) {
  if(scope){
    const index=scope.index;if(!index)return [];
    const kind=table==='resource'?'resourceDefinitions':table;
    const keys=new Set(index.candidates(kind).map(row=>row.declaration.key).filter((key):key is string=>!!key));
    return [...keys].flatMap(id=>{const result=index.resolveReference(scope.owner,[kind],id);
      return result.kind==='unique'?[{value:id,label:result.row.declaration.name||id,disabled:false}]:[];});
  }
  if (table === 'resource') return storyReferenceOptions(ctx, 'resource');
  const options = new Map<string, { value: string; label: string; disabled?: boolean }>();
  for (const row of ctx.game.registry[table].values()) {
    if (isWorkingReferenceNamespace(ctx, row.id)) continue;
    options.set(row.id, { value: row.id, label: ('name' in row && typeof row.name === 'string' && row.name) || row.id });
  }
  for (const row of ctx.authoringProjectIndex?.candidates(table) ?? []) {
    const { key, name, state } = row.declaration;
    if (key) options.set(key, { value: key, label: name, disabled: state === 'duplicate' || options.has(key) });
  }
  return [...options.values()];
}

export function switchedSpotFunction(row: Record<string, unknown>, kind: FunctionKind): Record<string, unknown> {
  const next = { ...row, kind } as Record<string, unknown>;
  for (const key of ['resource', 'amount', 'amountPerLevel', 'startLevel', 'shopId', 'mapId', 'mapEntryLabel', 'productionLane']) delete next[key];
  if (kind === 'flow' || kind === 'clickYield') { next.resource = row.resource ?? ''; next.amount = 1; }
  if (kind === 'linearYield') { next.resource = row.resource ?? ''; next.amountPerLevel = 1; }
  if (kind === 'shop') next.shopId = '';
  if (kind === 'mapEntry') next.mapId = '';
  return next;
}

const fieldReferences: Readonly<Record<string, SpotReference>> = { resource: 'resource', shopId: 'shops', mapId: 'maps' };

export function spotFunctionIssue(ctx: UIContext, value: unknown,scope?:SpotAuthorScope): string | undefined {
  if (value === undefined) return;
  if (!Array.isArray(value)) return '功能必须是数组。';
  const identityIssue=functionalityIdIssue(value as {id:string}[]);
  if(identityIssue)return `functionalities[${identityIssue.index}].id：功能 ID 必须有效且唯一。`;
  for (const [index, row] of value.entries()) {
    const prefix = `functionalities[${index}]`;
    const kind = valueAt(row, ['kind']);
    if (!spotFunctionKind(kind)) return `${prefix}.kind：功能类型无效。`;
    const required = kind === 'flow' || kind === 'linearYield' || kind === 'clickYield' ? 'resource'
      : kind === 'shop' ? 'shopId' : kind === 'mapEntry' ? 'mapId' : undefined;
    if (required && !spotReferenceOptions(ctx, fieldReferences[required],scope).some(option => option.value === valueAt(row, [required]) && !option.disabled)) {
      return `${prefix}.${required}：请选择可用引用。`;
    }
    const numeric = (key: string, integer = false) => {
      const number = valueAt(row, [key]);
      return typeof number === 'number' && Number.isFinite(number) && number >= 0 && (!integer || Number.isInteger(number));
    };
    const amount = valueAt(row, ['amount']);
    if (kind === 'clickYield' && !isClickYieldAmount(amount)) return `${prefix}.amount：请输入有上限的正数。`;
    if (kind === 'flow' && !numeric('amount') && (typeof amount !== 'object' || !valueExpressionWithinLimit(amount))) return `${prefix}.amount：请输入有效数量或表达式。`;
    if (kind === 'linearYield' && !numeric('amountPerLevel')) return `${prefix}.amountPerLevel：请输入非负数字。`;
    if (kind === 'linearYield' && valueAt(row, ['startLevel']) !== undefined && !numeric('startLevel', true)) return `${prefix}.startLevel：请输入非负整数。`;
    const condition = valueAt(row, ['condition']);
    if (condition !== undefined && !isWorldCondition(condition)) {
      const conditions = valueAt(condition, ['conditions']);
      if (!Array.isArray(conditions) || conditions.length || !['AND', 'OR'].includes(String(valueAt(condition, ['type'])))) return `${prefix}.condition：条件有待修正。`;
    }
  }
}

export function renderWorkingSpotFunctions(ctx: UIContext, functions: unknown, pools: unknown, pending: boolean,
  historicalReference?: (tables: readonly string[], id: string) => string, navigation?: (tables:readonly string[],id:string)=>string, neo=false,scope?:SpotAuthorScope): string {
  if(!neo)return renderSpotFunctionContent(ctx,functions,pools,pending,historicalReference,navigation);
  const rows=Array.isArray(functions)?functions:[];
  return '<section data-neo-spot-functions data-editor-key="spot-functions"><h3>设施原生功能</h3>'
    +(pending?'<p role="status">功能有待修正的原文。</p>':'')
    +neoWorldFunctionRows(ctx,functions,'设施原生',index=>{
      const id=valueAt(rows[index],['id']);
      if(typeof id!=='string'||!id||rows.filter(row=>valueAt(row,['id'])===id).length!==1)return;
      return 'data-spot-function-open="'+index+'" data-spot-function-id="'+ctx.escapeHtml(id)+'"';
    })
    +(!historicalReference?neoAction(ctx,'添加功能','data-spot-function-command="add"'):'')+'</section>';
}

export function renderWorkingSpotFunctionDetail(ctx:UIContext,functions:unknown,selected:SpotFunctionSelection,pending:boolean,
  historicalReference?:(tables:readonly string[],id:string)=>string,navigation?:(tables:readonly string[],id:string)=>string,scope?:SpotAuthorScope):string{
  const rows=Array.isArray(functions)?functions:[];
  const eligible=Number.isInteger(selected.index)&&valueAt(rows[selected.index],['id'])===selected.id
    &&rows.filter(row=>valueAt(row,['id'])===selected.id).length===1;
  return '<section data-neo-spot-functions>'+neoAction(ctx,'返回属性','data-spot-function-back')+
    (eligible?renderSpotFunctionContent(ctx,functions,undefined,pending,historicalReference,navigation,scope,selected)
      :'<p role="status">原功能已变化，返回并重新选择。</p>')+'</section>';
}

export function renderWorkingSpotPools(ctx:UIContext,pools:unknown,
  historicalReference?:(tables:readonly string[],id:string)=>string,navigation?:(tables:readonly string[],id:string)=>string,scope?:SpotAuthorScope):string{
  return renderSpotFunctionContent(ctx,undefined,pools,false,historicalReference,navigation,scope,undefined,true);
}

function renderSpotFunctionContent(ctx: UIContext, functions: unknown, pools: unknown, pending: boolean,
  historicalReference?: (tables: readonly string[], id: string) => string, navigation?: (tables:readonly string[],id:string)=>string,
  scope?:SpotAuthorScope,selection?:SpotFunctionSelection,poolsOnly=false):string {
  const e = ctx.escapeHtml;
  const rows = Array.isArray(functions) ? functions : [];
  const poolIds = Array.isArray(pools) ? pools : [];
  const poolChoices = historicalReference ? [] : spotReferenceOptions(ctx, 'gachaPools',scope);
  const issue = historicalReference ? undefined : spotFunctionIssue(ctx, functions,scope);
  const neo=Boolean(scope||selection||poolsOnly);
  const group=(title:string,body:string,attrs='')=>neo?`<section class="neo-document-section" ${attrs}><h3>${e(title)}</h3><div class="neo-fields">${body}</div></section>`:`<fieldset ${attrs}><legend>${e(title)}</legend>${body}</fieldset>`;
  const field=(key:string,label:string,control:string)=>neo?neoLine(ctx,key,label,historicalReference?'locked':'edit',control):`<label>${label}${control}</label>`;
  const options = (values: readonly { value: string; label: string; disabled?: boolean }[], current: unknown) =>
    `<option value="">请选择</option>
      ${current && !values.some(item => item.value === current) ? `<option value="${e(String(current))}" selected disabled>${e(String(current))}（引用不存在）</option>` : ''}
      ${values.map(item => `<option value="${e(item.value)}"${item.value === current ? ' selected' : ''}${item.disabled ? ' disabled' : ''}>${e(item.label)}</option>`).join('')}`;
  const input = (label: string, key: string, value: unknown, number = false) => field(key,label,neoTextControl(ctx,`data-spot-function-field="${key}"${historicalReference ? ' readonly' : ''}${number ? ' inputmode="decimal"' : ''}`,typeof value==='object'?JSON.stringify(value):String(value??'')));
  const reference = (label: string, key: string, row: unknown) => {
    const value = valueAt(row, [key]);
    const table = fieldReferences[key] === 'resource' ? 'resourceDefinitions' : fieldReferences[key];
    if (!historicalReference) return field(key,label,`<select data-spot-function-field="${key}">${options(spotReferenceOptions(ctx, fieldReferences[key],scope), value)}</select>`)+(navigation&&typeof value==='string'&&value?navigation([table],value):'');
    return `<div>${label} ${typeof value === 'string' && value ? historicalReference([table], value) : ''}</div>`;
  };
  const order = (scope: 'function' | 'pool', index: number, size: number) => historicalReference ? '' : `<div class="editor-author-actions">
      <button type="button" class="mini-action" data-spot-${scope}-command="up"${index ? '' : ' disabled'}>上移</button>
      <button type="button" class="mini-action" data-spot-${scope}-command="down"${index + 1 < size ? '' : ' disabled'}>下移</button>
      <button type="button" class="mini-action" data-spot-${scope}-command="remove">移除</button></div>`;
  return `<section data-editor-key="spot-functions"${scope||selection||poolsOnly?' data-neo-spot-functions':''}>
    ${pending || issue ? `<p role="status" data-spot-function-issue>${e(issue ?? '功能有待修正的原文。')}</p>` : ''}
    ${poolsOnly?'':group(selection?'功能详情':'设施功能',rows.map((row, index) => {
        if(selection&&selection.index!==index)return '';
        const id = valueAt(row, ['id']), kind = valueAt(row, ['kind']);
        return group(String(id??'新功能'),`
          ${selection?input('局部 ID','id',id):''}
          ${selection&&valueAt(row,['productionLane'])!==undefined?'<p>产出归属：'+e(String(valueAt(row,['productionLane'])))+'（保留原声明）</p>':''}
          ${field('kind','类型',`<select data-spot-function-field="kind"${historicalReference?' disabled':''}>${options(functionKinds.map(([value,label])=>({value,label})),kind)}</select>`)}
          ${field('requiresOwned','持有要求',`<select data-spot-function-field="requiresOwned"${historicalReference ? ' disabled' : ''}><option value="">默认</option>
            <option value="true"${valueAt(row, ['requiresOwned']) === true ? ' selected' : ''}>需要持有</option>
            <option value="false"${valueAt(row, ['requiresOwned']) === false ? ' selected' : ''}>无需持有</option></select>`)}
          ${kind === 'flow' || kind === 'linearYield' || kind === 'clickYield' ? reference('产出资源', 'resource', row) : ''}
          ${kind === 'flow' ? input('产出量或表达式 JSON', 'amount', valueAt(row, ['amount']), true) : ''}
          ${kind === 'clickYield' ? input('每次采集量', 'amount', valueAt(row, ['amount']), true) : ''}
          ${kind === 'linearYield' ? input('每级产出', 'amountPerLevel', valueAt(row, ['amountPerLevel']), true)
            + input('起算等级', 'startLevel', valueAt(row, ['startLevel']), true) : ''}
          ${kind === 'shop' ? reference('商店', 'shopId', row) : ''}
          ${kind === 'mapEntry' ? reference('出发路线', 'mapId', row) + input('入口名称（可选）', 'mapEntryLabel', valueAt(row, ['mapEntryLabel'])) : ''}
          ${renderConditionField(ctx, `spotFunction:${index}`, '功能条件', valueAt(row, ['condition']), { purpose:'spot.function', optional: true, readOnly: Boolean(historicalReference) })}
          ${order('function', index, rows.length)}`,`data-spot-function-row="${index}" data-spot-function-id="${e(String(id??''))}" data-editor-key="spot-function:${e(String(id))}:${index}"`);
      }).join('')+(historicalReference||selection?'':neoAction(ctx,'添加功能','data-spot-function-command="add"')))}
    ${selection?'':group('关联卡池',`
      ${poolIds.map((id, index) => `<div data-spot-pool-index="${index}" data-spot-pool-id="${e(String(id))}">${(historicalReference??navigation) ? (historicalReference??navigation)!(['gachaPools'], String(id)) : e(poolChoices.find(item => item.value === id)?.label ?? `${id}（引用不存在）`)}${order('pool', index, poolIds.length)}</div>`).join('')}
      ${historicalReference ? '' : field('pool-add','添加卡池',`<select data-spot-pool-add>${options(poolChoices.filter(item=>!poolIds.includes(item.value)),undefined)}</select>`)}`)}</section>`;
}
