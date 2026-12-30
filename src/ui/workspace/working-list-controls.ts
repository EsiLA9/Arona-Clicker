import { neoAction,neoLine,neoSelectControl,neoTextControl } from '../components/shared/neo-controls';
import { bindNeoCollection, neoInsertionPoint, neoRowActions } from '../story-editor/neo-collection';
import { describeEffect } from '../../engine/effect/affector-text';
import { describeEffectOperation } from '../../engine/contracts/effect-runtime';
import type { Effect } from '../../engine/types/expression';
import { AuthorJsonRewriteError, parseAuthorJsonForRewrite } from '../../data-services/authoring/json-source';
import { validateEffectList, validateResourceAmountList } from '../../data-services/authoring/content-policy-dsl';
import type { EffectOp } from '../../engine/types/expression';
import { ModalManager } from '../interaction/modal';
import { openNeoValueExpression,valueExpressionReferences } from './neo-value-expression';
import { authorWorldAssetChoices } from './neo-world-service-rows';
import { referenceTables } from '../components/shared/navi-entity-presentation';
import type { AuthoringProjectIndex } from '../../data-services/authoring/authoring-project-index';
import type { FuncletDef,ValueExpression } from '../../engine/contracts/expression';
import type { UIContext } from '../runtime/context';
import { EFFECT_OP_LABELS, valueExpressionWithinLimit } from '../runtime-editor/dsl-editors';
import { openStoryEditorDialog } from '../story-editor/editor-dialog';
import { storyReferenceOptions, type StoryReferenceKind } from '../story-editor/property-options';

type ListKind = 'effect' | 'resource-amount' | 'payment-cost';
type Row = { fields: Record<string, unknown>; rawValue?: string };
type WorkingListOptions = {
  kind: ListKind;
  label: string;
  path: string;
  original: unknown;
  commit: (value: unknown[], unresolved: boolean) => string | undefined;
  onClose?: () => void;
  allowIncomplete?: boolean;
  neo?: boolean;
  /** An author editor may restrict choices to one source/dependency set. */
  choices?: (kind:StoryReferenceKind)=>ReturnType<typeof storyReferenceOptions>;
  rewardOnly?: boolean;
  milestoneOnly?: boolean;
  scope?:string;
  currentIndex?:()=>AuthoringProjectIndex|undefined;
};

const effectReferences: Partial<Record<EffectOp, StoryReferenceKind>> = {
  setResource: 'resource', addResource: 'resource', setSpotLevel: 'spot', addSpotLevel: 'spot',
  setSpotMaxLevel: 'spot', removeSpotMaxLevel: 'spot', addEnhancement: 'enhancement', addItem: 'item', unlockInit: 'init',
  grantCharacter: 'variant', addAffectionExp: 'variant', travelToArea: 'area', triggerStory: 'entry',
};

const effectReference = (op: unknown) => typeof op === 'string' && Object.prototype.hasOwnProperty.call(effectReferences, op) ? effectReferences[op as EffectOp] : undefined;

const numericEffectOps = new Set(['setResource', 'addResource', 'setSpotLevel', 'addSpotLevel', 'setSpotMaxLevel', 'addItem', 'addAffectionExp', 'addExtra']);

const effectOptions = [...EFFECT_OP_LABELS,
  { value: 'setEntityPresentation', label: '切换实体表现' },
  { value: 'clearEntityPresentation', label: '清理实体表现' },
];

function object(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function decimal(text: string): number | string {
  const value = Number(text);
  return /^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?$/.test(text.trim()) && Number.isFinite(value) ? value : text;
}

export function renderWorkingListButton(ctx: UIContext, field: string, label: string, value: unknown, disabled = false, neo = false): string {
  const e = ctx.escapeHtml;
  const button = `<button type="button" class="mini-action" data-working-list="${e(field)}"${disabled || value !== undefined && !Array.isArray(value) ? ' disabled' : ''}>${e(label)} · ${Array.isArray(value) ? value.length + ' 项' : value === undefined ? '未设置' : '需修正原文'}</button>`;
  if (!neo) return button;
  const summaries = Array.isArray(value) ? value.map(effect => {
    try { return object(effect) && typeof effect.op === 'string' ? describeEffect(effect as unknown as Effect,ctx.nameOf) : '待修正的效果'; }
    catch { return '待修正的效果'; }
  }) : [];
  return `<div class="neo-effect-summary"><header><strong>${e(label)}</strong>${button}</header>${summaries.length ? `<ul>${summaries.map(summary=>`<li>${e(summary)}</li>`).join('')}</ul>` : '<p class="editor-author-hint">暂无效果</p>'}</div>`;
}

export function openWorkingListDialog(modal: ModalManager, ctx: UIContext, trigger: HTMLElement, options: WorkingListOptions): HTMLElement {
  const effect = options.kind === 'effect';
  const allowedEffect=(op:unknown)=>options.rewardOnly?op==='addResource'||op==='addItem':options.milestoneOnly?!!describeEffectOperation(op)?.milestone:true;
  const spot = options.kind === 'payment-cost';
  const valueField = effect ? 'value' : 'amount';
  const raw = Array.isArray(options.original) ? options.original : [];
  const rows: (Row | null)[] = raw.map(item => object(item) ? { fields: { ...item } } : null);
  const tokens: string[] = rows.map(() => crypto.randomUUID());
  const signature=()=>JSON.stringify(rows);const initial=signature();
  let releaseCollection: (()=>void)|undefined;
  let expressionModal:ModalManager|undefined;
  const seed = ():Row=>({ fields: effect ? { op: 'addResource', target: '', value: 0 } : spot ? { type: 'resource', resourceId: '', amount: { type: 'const', value: 0 } } : { resourceId: '', amount: 0 } });
  const e = ctx.escapeHtml;
  const choicesByKind = new Map<StoryReferenceKind, ReturnType<typeof storyReferenceOptions>>();
  const getOptions = (kind: StoryReferenceKind) => {
    const result = choicesByKind.get(kind) ?? (options.choices ? options.choices(kind)
      : options.scope&&ctx.authoringProjectIndex ? authorWorldAssetChoices(ctx.authoringProjectIndex,options.scope)(kind) : storyReferenceOptions(ctx, kind));
    choicesByKind.set(kind, result);
    return result;
  };
  const expressionKind={resourceDefinitions:'resource',spots:'spot',areas:'area',funcletDefs:'funclet'} as const;
  const witness=(index:AuthoringProjectIndex|undefined,kind:StoryReferenceKind,id:string)=>{
    if(!options.scope||!index)return;
    const read=index.resolveReference(options.scope,referenceTables(kind),id);
    if(read.kind==='unique')return JSON.stringify([read.row.recordId,read.row.revision,read.row.declaration.record.source.path,read.row.declaration.record.occurrenceId]);
  };
  const referenceAllowed=(kind:StoryReferenceKind,id:unknown):id is string=>{
    if(typeof id!=='string'||!getOptions(kind).some(option=>option.value===id&&!option.disabled))return false;
    if(!options.currentIndex||!options.scope)return true;
    const opened=witness(ctx.authoringProjectIndex,kind,id);
    return !!opened&&opened===witness(options.currentIndex(),kind,id);
  };
  const checkExpressionReferences=(value:unknown,path:string)=>{
    if(options.currentIndex&&options.scope&&valueExpressionWithinLimit(value))for(const {table,id} of valueExpressionReferences(value)){
      if(!referenceAllowed(expressionKind[table],id))throw new Error(`${path}：数值来源 ${id} 已不可用或来源版本变化，请重新选择。`);
    }
  };
  const choice = (field: string, label: string, value: unknown, items: readonly { value: string; label: string; disabled?: boolean }[]) => {
    const current = typeof value === 'string' ? value : '';
    const control=neoSelectControl(ctx,`data-working-list-field="${field}"`,current,
      [{id:'',label:'请选择',disabled:field==='op'||field==='type'},...items.map(item=>({id:item.value,label:item.label,disabled:item.disabled}))],
      {missingLabel:`${current}（原值）`});
    return options.neo ? neoLine(ctx,field,label,'edit',control) : `<label class="editor-author-property">${e(label)}${control}</label>`;
  };
  const text = (field: string, label: string, value: unknown) => {
    const control=neoTextControl(ctx,`data-working-list-field="${field}"`,String(value??''));
    return options.neo ? neoLine(ctx,field,label,'edit',control) : `<label class="editor-author-property">${e(label)}${control}</label>`;
  };
  const reference = (field: string, label: string, value: unknown, kind: StoryReferenceKind) => choice(field, label, value, getOptions(kind));
  const permitsExpression=(row:Row)=>!!options.neo&&!options.rewardOnly&&(spot||effect&&numericEffectOps.has(String(row.fields.op)));
  const expressionButton=(row:Row)=>permitsExpression(row)?neoLine(ctx,'expression','数值运算','edit',neoAction(ctx,'编辑数值表达式','data-working-list-expression'),undefined,true):'';
  const renderFields = (row: Row) => {
    const { fields } = row;
    const value = fields[valueField];
    const rawValue = row.rawValue ?? (typeof value === 'string' && (!effect || numericEffectOps.has(String(fields.op))) ? value : JSON.stringify(value ?? 0));
    if (!effect) {
      const item = spot && fields.type === 'item';
      return (spot ? choice('type', '资产类型', fields.type, [{ value: 'resource', label: '资源' }, { value: 'item', label: '物品' }]) : '')
        + reference(item ? 'itemId' : 'resourceId', item ? '物品' : '资源', item ? fields.itemId : fields.resourceId, item ? 'item' : 'resource')
        + text(valueField, spot ? '金额或表达式' : '金额', rawValue)+expressionButton(row);
    }
    const ref = effectReference(fields.op);
    return choice('op', '效果操作', fields.op, effectOptions.filter(op=>allowedEffect(op.value)))
      + (ref ? reference('target', '目标', fields.target, ref) : text('target', '目标', fields.target))
      + text('value', options.neo && typeof value === 'number' ? '数值' : '效果值', rawValue)+expressionButton(row)
      + (fields.op === 'triggerStory' ? reference('owner', '接收角色', fields.owner, 'variant') : '')
      + (fields.op === 'travelToArea' ? choice('notice', '展示移动通知', fields.notice === undefined ? '' : String(fields.notice),
        [{ value: 'true', label: '展示' }, { value: 'false', label: '隐藏' }]) : '');
  };
  const renderRows = () => options.neo ? rows.map((row,index)=>`${neoInsertionPoint(ctx,tokens[index])}<fieldset class="neo-effect-row" data-working-list-row="${index}" data-neo-collection-row="${tokens[index]}" data-editor-key="list:${tokens[index]}"><legend>第 ${index+1} 项</legend><div class="neo-fields neo-effect-fields">${row?renderFields(row):'<p class="editor-author-error">条目必须是对象。</p>'}</div>${neoRowActions(index===0,index===rows.length-1)}</fieldset>`).join('')+neoInsertionPoint(ctx,null,!rows.length)
    : rows.map((row, index) => `<fieldset data-working-list-row="${index}"><legend>第 ${index + 1} 项</legend>
    ${row ? renderFields(row) : '<p class="editor-author-error">条目必须是对象。</p>'}
    <div class="editor-author-actions"><button type="button" class="mini-action" data-working-list-action="up"${index === 0 ? ' disabled' : ''}>上移</button>
    <button type="button" class="mini-action" data-working-list-action="down"${index === rows.length - 1 ? ' disabled' : ''}>下移</button>
    <button type="button" class="mini-action mini-action--danger" data-working-list-action="remove">移除</button></div></fieldset>`).join('');
  const compile = (incomplete: boolean) => {
    const value = rows.map((row, index) => {
      const path = `${options.path}[${index}]`;
      if (!row) throw new Error(`${path}：条目必须是对象。`);
      const fields = { ...row.fields };
      if (effect) {
        if (row.rawValue !== undefined) {
          try { fields.value = parseAuthorJsonForRewrite(row.rawValue, path + '.value'); }
          catch (error) {
            if (!incomplete && error instanceof AuthorJsonRewriteError && error.code !== 'syntax') throw error;
            if (!incomplete) throw new Error(`${path}.value：请输入有效的 JSON。`);
            fields.value = row.rawValue;
          }
        }
        const kind = effectReference(fields.op);
        const op = String(fields.op);
        if(!incomplete&&!allowedEffect(op))throw new Error(path+'.op：该领域不允许这个效果。');
        if (!incomplete && kind && !referenceAllowed(kind,fields.target)) {
          throw new Error(`${path}.target：请选择可用的引用。`);
        }
        if(!incomplete&&op==='triggerStory'&&fields.owner!==undefined&&!referenceAllowed('variant',fields.owner))throw new Error(`${path}.owner：接收角色来源已不可用。`);
        if (!incomplete && numericEffectOps.has(op) && (row.rawValue !== undefined || options.allowIncomplete) && typeof fields.value !== 'number'
          && !valueExpressionWithinLimit(fields.value)) throw new Error(`${path}.value：必须是有限数值或数值表达式。`);
        if(!incomplete&&numericEffectOps.has(op))checkExpressionReferences(fields.value,path+'.value');
        if (typeof fields.value === 'number' && !Number.isFinite(fields.value)) {
          if (!incomplete) throw new Error(`${path}.value：数值必须有限。`);
          fields.value = row.rawValue;
        }
      } else {
        if (row.rawValue !== undefined) {
          const amount = decimal(row.rawValue);
          if (!spot) fields.amount = amount;
          else if (typeof amount === 'number' && amount >= 0) fields.amount = { type: 'const', value: amount };
          else try { fields.amount = parseAuthorJsonForRewrite(row.rawValue, path + '.amount'); }
          catch (error) {
            if (!incomplete && error instanceof AuthorJsonRewriteError && error.code !== 'syntax') throw error;
            if (!incomplete) throw new Error(`${path}.amount：请输入非负金额或数值表达式 JSON。`);
            fields.amount = row.rawValue;
          }
        }
        if (spot && !incomplete) {
          if (fields.type !== 'resource' && fields.type !== 'item') throw new Error(`${path}.type：请选择资产类型。`);
          const key = fields.type === 'item' ? 'itemId' : 'resourceId';
          if (!referenceAllowed(fields.type==='item'?'item':'resource',fields[key])) throw new Error(`${path}.${key}：请选择可用的引用。`);
          if ((row.rawValue !== undefined || typeof fields.amount === 'string') && (!valueExpressionWithinLimit(fields.amount)
            || fields.amount.type === 'const' && fields.amount.value < 0)) {
            throw new Error(`${path}.amount：数值表达式无效，常量金额必须非负。`);
          }
          checkExpressionReferences(fields.amount,path+'.amount');
        }
      }
      return fields;
    });
    const resources=new Set(getOptions('resource').filter(option=>referenceAllowed('resource',option.value)).map(option=>option.value));
    const problem = effect ? validateEffectList(value, options.path)
      : spot ? undefined : validateResourceAmountList(value, options.path, { resourceIds: resources });
    if ((effect || options.choices || options.scope) && problem && !incomplete) throw new Error(`${problem.path}：${problem.message}`);
    return { value, unresolved: incomplete || Boolean(problem) };
  };
  const panel = openStoryEditorDialog(modal, {
    authorInput:{recordId:options.scope,pending:()=>signature()!==initial},
    title: options.label,
    body: `<div class="editor-author-fields${options.neo ? ' neo-effect-list' : ''}" data-working-list-rows${options.neo ? ' data-neo-collection="effect"' : ''}>${renderRows()}</div>
      ${options.neo ? '' : '<button type="button" class="mini-action" data-working-list-action="add">添加</button>'}
      <p data-working-list-error class="editor-author-error" role="alert" hidden></p>`,
    footer: '<button type="button" class="modal-close">取消</button>'
      + (options.allowIncomplete ? '<button type="button" class="mini-action" data-modal-action="retain-working-list" hidden>保存待修正原文</button>' : '')
      + '<button type="button" class="primary-button" data-modal-action="commit-working-list">保存</button>',
    onClose: () => {expressionModal?.dispose();expressionModal=undefined;releaseCollection?.(); options.onClose?.(); },
    onAction: action => {
      if (action !== 'commit-working-list' && action !== 'retain-working-list') return;
      try {
        const { value, unresolved } = compile(action === 'retain-working-list');
        const error = options.commit(value, unresolved);
        if (error) throw new Error(error);
        modal.close();
      } catch (error) {
        const message = panel.querySelector<HTMLElement>('[data-working-list-error]')!;
        message.textContent = error instanceof Error ? error.message : String(error);
        message.hidden = false;
        const retain = panel.querySelector<HTMLButtonElement>('[data-modal-action="retain-working-list"]');
        if (retain) retain.hidden = false;
      }
    },
  }, trigger);
  const refresh = () => { panel.querySelector('[data-working-list-rows]')!.innerHTML = renderRows(); };
  if (options.neo) releaseCollection = bindNeoCollection(panel,{
    insert(before) {
      const at = before === null ? rows.length : tokens.indexOf(before);
      if (at < 0) return;
      rows.splice(at,0,seed()); tokens.splice(at,0,crypto.randomUUID()); refresh();
    },
    rowAction(id,action) {
      const at=tokens.indexOf(id); if(at<0)return;
      if(action==='copy') { rows.splice(at+1,0,structuredClone(rows[at]));tokens.splice(at+1,0,crypto.randomUUID()); }
      else if(action==='delete'){rows.splice(at,1);tokens.splice(at,1);}
      else { const next=at+(action==='up'?-1:1);if(next<0||next>=rows.length)return;[rows[at],rows[next]]=[rows[next],rows[at]];[tokens[at],tokens[next]]=[tokens[next],tokens[at]]; }
      refresh();
    },
    move(id,before) {
      const from=tokens.indexOf(id), at=before===null?tokens.length:tokens.indexOf(before);
      if(from<0||at<0||from===at||from+1===at)return;
      const [row]=rows.splice(from,1);tokens.splice(from,1);const destination=from<at?at-1:at;
      rows.splice(destination,0,row);tokens.splice(destination,0,id);refresh();
    }
  });
  panel.addEventListener('click', event => {
    const exprButton=event.target instanceof Element?event.target.closest<HTMLButtonElement>('[data-working-list-expression]'):null;
    if(exprButton&&!exprButton.disabled){
      const row=rows[Number(exprButton.closest<HTMLElement>('[data-working-list-row]')?.dataset.workingListRow)];
      if(!row||!permitsExpression(row)||expressionModal)return;
      const error=panel.querySelector<HTMLElement>('[data-working-list-error]')!;
      let current=row.fields[valueField];
      if(row.rawValue!==undefined){
        const n=decimal(row.rawValue);
        try{current=typeof n==='number'?n:parseAuthorJsonForRewrite(row.rawValue,options.path+'.'+valueField);}
        catch{error.hidden=false;error.textContent='请先修正无效原文，再编辑数值表达式。';return;}
      }
      const expr:unknown=typeof current==='number'?{type:'const',value:current}:current;
      if(!valueExpressionWithinLimit(expr)){error.hidden=false;error.textContent='原表达式暂不可编辑，保留原文。';return;}
      const choose=(table:'resourceDefinitions'|'spots'|'areas'|'funcletDefs')=>{
        const kind=expressionKind[table];
        const index=options.currentIndex?options.currentIndex():ctx.authoringProjectIndex,scope=options.scope;
        const available=getOptions(kind).filter(x=>referenceAllowed(kind,x.value));
        if(!scope)return available;
        if(!index)return options.choices?available:[];
        return available.flatMap(x=>{const r=index.resolveReference(scope,[table],x.value);return r.kind==='unique'?[{value:x.value,label:r.row.declaration.name||x.value}]:[];});
      };
      const rowToken=tokens[rows.indexOf(row)],beforeRow=JSON.stringify([row.fields.op,row.fields.type,row.fields[valueField],row.rawValue]);
      const child=new ModalManager();expressionModal=child;
      openNeoValueExpression(ctx,exprButton,expr,{modal:child,scope:options.scope,choices:choose,
        funclet(id){const index=options.currentIndex?options.currentIndex():ctx.authoringProjectIndex,scope=options.scope;
          if(!referenceAllowed('funclet',id))return;
          if(scope&&index){const r=index.resolveReference(scope,['funcletDefs'],id);return r.kind==='unique'?r.row.declaration.record.value as FuncletDef:undefined;}
          return scope?undefined:ctx.game?.registry.funcletDefs.get(id);
        },
        commit(value:ValueExpression){if(!panel.isConnected||!rows.includes(row)||tokens[rows.indexOf(row)]!==rowToken||JSON.stringify([row.fields.op,row.fields.type,row.fields[valueField],row.rawValue])!==beforeRow)return '列表位置或原值已变化，请重新打开。';row.fields[valueField]=effect&&value.type==='const'?value.value:value;row.rawValue=undefined;error.hidden=true;refresh();return undefined;},
        onClose(){expressionModal=undefined;child.dispose();}
      });return;
    }
    const button = event.target instanceof Element ? event.target.closest<HTMLButtonElement>('[data-working-list-action]') : null;
    if (!button || button.disabled) return;
    const index = Number(button.closest<HTMLElement>('[data-working-list-row]')?.dataset.workingListRow);
    const action = button.dataset.workingListAction;
    if (action === 'add') rows.push({ fields: effect ? { op: 'addResource', target: '', value: 0 }
      : spot ? { type: 'resource', resourceId: '', amount: { type: 'const', value: 0 } } : { resourceId: '', amount: 0 } });
    else if (action === 'remove') rows.splice(index, 1);
    else {
      const next = index + (action === 'up' ? -1 : 1);
      [rows[index], rows[next]] = [rows[next], rows[index]];
    }
    refresh();
  });
  const update = (event: Event) => {
    const input = event.target;
    if (!(input instanceof HTMLInputElement || input instanceof HTMLSelectElement)) return;
    const row = rows[Number(input.closest<HTMLElement>('[data-working-list-row]')?.dataset.workingListRow)];
    const field = input.dataset.workingListField;
    if (!row || !field) return;
    if (field === valueField) { row.rawValue = input.value; return; }
    if (input instanceof HTMLSelectElement && event.type !== 'change') return;
    const previous = row.fields[field];
    if (field === 'op' && input.value && input.value !== previous) {
      const reference = effectReference(input.value);
      const target = reference && effectReference(previous) === reference ? row.fields.target : '';
      const keepValue = numericEffectOps.has(String(previous)) && numericEffectOps.has(input.value);
      row.fields = { op: input.value, target, value: keepValue ? row.fields.value : 0 };
      if (!keepValue) row.rawValue = undefined;
      refresh();
    } else if (field === 'type' && input.value && input.value !== previous) {
      row.fields = { type: input.value, amount: row.fields.amount };
      refresh();
    } else if (field === 'owner' || field === 'notice') {
      if (!input.value) delete row.fields[field];
      else row.fields[field] = field === 'notice' ? input.value === 'true' : input.value;
    } else if (field !== 'op' && field !== 'type') row.fields[field] = input.value;
  };
  panel.addEventListener('input', update);
  panel.addEventListener('change', update);
  return panel;
}
