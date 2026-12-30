import { editNode, editNodeFlag, senderForNode, type StoryDraft, type StoryDraftNode, type StoryEditorState, type StorySender } from './model';
import { editProperty, editStoryNodeBody, liftLegacyStoryDesign, removeProperty, resetStoryDesign, selectDiscriminant, storyNodeBodyPath, type PropertyPath } from './property-model';
import { localFlagInput, parseLocalFlagInput, type LocalFlagInputs } from './flag-fields';
import type { UIContext } from '../runtime/context';
import type { NeoRowAction } from './neo-collection';
import type { NeoLocation } from './neo-relations';
import { storyNodeDisplay } from '../../data-services/authoring/story-content-display';

import { neoReferenceKind } from './neo-reference';
import type { FieldRenderer, ReferenceProvider } from './neo-navi';
import type { NaviField } from '../components/shared/navi';
import { renderConditionField } from '../components/shared/conditions/dialog';
import { neoAction,neoLine,neoSelectControl,neoTextControl,neoValue } from '../components/shared/neo-controls';
import type { StoryNeoPendingField } from './workspace-session';

type Page = NonNullable<StoryEditorState['nodeDesignerTab']>;
type Field = {
  key: string; label: string; value: string; path?: PropertyPath;
  options?: readonly StorySender[]; placeholder?: string;
  multiline?: boolean; numeric?: boolean; required?: boolean; reference?: boolean;
  branch?: 'kind' | 'mode' | 'command' | 'entryType'; optionalNumber?: boolean;
};

function choice(key: string, label: string, path: PropertyPath, value: string | undefined,
  choices: Record<string, string>, branch?: Field['branch']): Field {
  const options = Object.entries(choices).map(([id, label]) => ({ id, label }));
  if (!options.some(option => option.id === (value ?? ''))) options.unshift({ id: value ?? '', label: value || '请选择' });
  return { key, label, path, value: value ?? '', options, branch, required: !('' in choices) };
}

function numberField(key: string, label: string, path: PropertyPath, value?: number, required = false): Field {
  return { key, label, path, value: String(value ?? ''), numeric: true, optionalNumber: !required, required };
}

function designFields(node: Extract<StoryDraftNode, { type: 'talklet' | 'click' }>, page: Page): Field[] {
  const rows: Field[] = [];
  const visual = storyNodeDisplay(node);
  const presentation = node.type === 'talklet' ? node.appearance?.presentation ?? node.presentation : undefined;
  if (page === 'appearance') {
    if (node.type === 'talklet') {
      const path = ['appearance', 'presentation'];
      rows.push(choice('template', '正文模板', ['appearance','template'], visual?.template,
        { '': '沿用默认', message: '对话 / 旁白', default: '纯文字', title: '标题', badge: '徽标', note: '注记' }));
      if (node.content?.kind === 'narration') {
        rows.push(choice('align', '文字对齐', [...path,'align'], presentation?.align, { '': '沿用默认', left: '左对齐', center: '居中', right: '右对齐' }));
      } else {
        rows.push(choice('side', '气泡位置', [...path,'side'], presentation?.side, { '': '沿用默认', left: '左侧', right: '右侧' }),
          choice('avatarMode', '头像显示', [...path,'avatarMode'], presentation?.avatarMode, { '': '沿用默认', auto: '自动', hide: '隐藏', show: '显示' }),
          { key: 'avatar', path: [...path,'avatar'], label: '头像引用', value: presentation?.avatar ?? '', reference: true });
      }
    }
    const style = visual?.style;
    const path = ['appearance','style'];
    rows.push(choice('font', '字型', [...path,'font'], style?.font, { '': '沿用默认', default: '默认字型', serif: '衬线', sans: '无衬线', mono: '等宽', handwritten: '手写' }),
      { key: 'fontSize', label: '字号', path: [...path,'fontSize'], value: style?.fontSize ?? '', placeholder: '沿用默认' },
      { key: 'color', label: '文字颜色', path: [...path,'color'], value: style?.color ?? '', placeholder: '沿用默认' },
      choice('background', '背景显示', [...path,'background'], String(style?.background ?? ''), { '': '沿用默认', true: '显示背景', false: '透明背景' }),
      { key: 'backgroundColor', label: '背景颜色', path: [...path,'backgroundColor'], value: style?.backgroundColor ?? '', placeholder: '沿用默认' });
  } else if (page === 'performance') {
    const layout = node.performance?.layout;
    const path = ['performance','layout'];
    rows.push(choice('layout', '展示方式', path, layout?.mode ?? 'flow', { flow: '随流排列', positioned: '定位展示' }, 'mode'));
    if (layout?.mode === 'positioned') {
      const unit = layout.unit === 'px' ? 'px' : '比例';
      rows.push(numberField('x', 'X（' + unit + '）', [...path,'x'], layout.x, true),
        numberField('y', 'Y（' + unit + '）', [...path,'y'], layout.y, true));
      if (layout.anchor) {
        rows.push(choice('anchorX', '水平锚点', [...path,'anchor','x'], layout.anchor.x, { left: '左', center: '中', right: '右' }),
          choice('anchorY', '垂直锚点', [...path,'anchor','y'], layout.anchor.y, { top: '上', center: '中', bottom: '下' }));
      } else rows.push(choice('align', '定位锚点', [...path,'align'], layout.align, { '': '沿用默认', left: '左', center: '中', right: '右' }));
    }
    if (node.type === 'talklet' && node.content?.kind === 'talk' && presentation?.side !== 'right') {
      const pacing = node.performance?.pacing ?? node.pacing;
      rows.push(numberField('typing', '打字时长（秒）', ['performance','pacing','typing'], pacing?.typing),
        numberField('thinking', '思考时长（秒）', ['performance','pacing','thinking'], pacing?.thinking));
    }
  }
  return rows;
}

// Resolve addresses against the current row on every write. Choice identities survive reordering.
function fields(node: StoryDraftNode, senders: readonly StorySender[], page: Page = 'basic', inputs?: LocalFlagInputs): Field[] {
  if (page !== 'basic' && (node.type === 'talklet' || node.type === 'click')) return designFields(node, page);
  const rows: Field[] = [];
  const body = storyNodeBodyPath(node);
  if (node.type === 'talklet') {
    const content = node.content;
    const value = !content?.kind ? '' : content.kind === 'talk' && !content.speaker ? 'anonymous' : senderForNode(node, senders);
    rows.push({ key: 'sender', label: '发出方', value: value === 'original' && content.kind === 'talk' ? content.speaker ?? '' : value, reference: true },
      { key: 'body', label: '正文', value: content?.text ?? '', multiline: true });
    if (content?.kind === 'talk') {
      rows.push({ key: 'displayName', label: '显示名', path: ['content','displayName'], value: content.displayName ?? '', placeholder: '沿用发言者名称' },
        { key: 'image', label: '附图', reference: true, path: ['content','image'], value: content.image ?? '', placeholder: '不附图' });
    }
  } else if (node.type === 'click') {
    const interaction = node.interaction;
    rows.push(choice('interaction', '交互形式', ['interaction'], interaction?.kind,
      { button: '按钮', choice: '选项组', entryCard: '剧情入口卡', areaContinue: '到地点继续' }, 'kind'));
    if (!interaction) return rows;
    if (interaction.kind === 'areaContinue') rows.push({ key: 'area', path: ['interaction','areaId'], label: '续播地点', reference: true, value: interaction.areaId ?? '' });
    if (interaction.kind === 'choice') {
      for (const [i, option] of (interaction.options ?? []).entries()) {
        if (!option?.id) continue;
        const path = ['interaction','options',i];
        rows.push({ key: 'choice:' + option.id, label: '选项 ' + (i + 1), value: option.text ?? '', path: [...path,'text'], required: true },
          { key: 'gate:' + option.id, reference: true, label: option.id + ' · 所需 Flag', value: option.requiresFlag ?? '', path: [...path,'requiresFlag'], placeholder: '无条件' });
      }
    } else if (body) {
      if (interaction.kind === 'entryCard') {
        rows.push({key:'entry',reference:true,label:'关联入口',value:interaction.card?.request?.entryId ?? '',path:['interaction','card','request','entryId'],required:true});
        for(const [i,name] of (interaction.card?.continuation?.returnFlags??[]).entries()) rows.push({key:'returnFlag:'+i,reference:true,label:'回传 Flag',value:name,path:['interaction','card','continuation','returnFlags',i],required:true});
      }
      const value = interaction.kind === 'button' ? interaction.text : interaction.kind === 'entryCard'
        ? interaction.card?.buttonText : interaction.kind === 'areaContinue' ? interaction.buttonText : '';
      rows.push({ key: 'body', label: '按钮文案', value: value ?? '', required: interaction.kind === 'button' });
      if (interaction.kind === 'button') rows.push(
        numberField('base', '基础次数', ['interaction','press','base'], interaction.press?.base),
        numberField('rand', '随机增量上限', ['interaction','press','rand'], interaction.press?.rand));
    }
  } else if (node.type === 'operation') {
    const action = node.action;
    rows.push(choice('action', '操作类型', ['action'], action?.kind, {
      clearNode: '清除节点展示', state: '状态动作', travel: '移动', entryRequest: '请求剧情入口',
      overlay: '覆盖层演出', presentation: '表现演出', localFlag: '局部标记',
    }, 'kind'));
    if (action?.kind === 'clearNode') rows.push(
      { key: 'story', path: ['action','storyId'], label: '目标 Story', reference: true, value: action.storyId ?? '' },
      { key: 'targetNode', path: ['action','nodeId'], label: '目标节点', reference: true, value: action.nodeId ?? '' });
    if (action?.kind === 'entryRequest') {
      const request = action.request;
      const path = ['action','request'];
      rows.push(choice('entryType', '入口类型', path, request?.entryType, { active: '主动', passive: '被动' }, 'entryType'),
        { key: 'entry', path: ['action','request','entryId'], label: '剧情入口', reference: true, value: request?.entryId ?? '' },
        choice('intent', '请求意图', [...path,'intent'], request?.intent,
          { ordinary: '普通', system: '系统', ...(request?.entryType === 'active' ? { card: '入口卡' } : {}) }));
    }
    if (action?.kind === 'overlay') {
      const command = action.command;
      rows.push(choice('overlay', '覆盖层命令', ['action','command'], command?.command,
        { show: '显示', clearId: '按 ID 清除', clearAllTexts: '清除全部覆盖文本', clearFlow: '清除当前聊天流' }, 'command'));
      if (command?.command === 'show' || command?.command === 'clearId') rows.push({
        key: 'overlayId', label: '覆盖层 ID', value: command.id ?? '', path: ['action','command','id'],
        reference: command.command === 'clearId', required: true });
    }
    if (action?.kind === 'presentation') rows.push(choice('presentation', '表现命令', ['action','command'], action.command?.command,
      { theme: '临时主题', setEntityPresentation: '设置实体表现', clearEntityPresentation: '清除实体表现', openingTitle: '开幕标题' }, 'command'));
    if (action?.kind === 'state') action.effects?.forEach((effect, i) => {
      const prefix = ['action','effects',i];
      const key = effect.op + ':' + i;
      if ('amount' in effect && typeof effect.amount === 'number') rows.push({ key, label: '数量 · ' + (i + 1),
        path: [...prefix,'amount'], numeric: true, value: String(effect.amount) });
      if (effect.op === 'setFlag') rows.push({ key, reference: true, label: '全局标记 · ' + (i + 1), path: [...prefix,'flagId'], value: effect.flagId ?? '', required: true });
    });
    if (action?.kind === 'localFlag') {
      rows.push(choice('localOp', '标记操作', ['action','op'], action.op, { set: '写入 / 覆盖', remove: '移除' }),
        { key: 'localName', label: '局部标记', value: action.name ?? '', path: ['action','name'], required: true, reference: action.op === 'remove' });
      if (action.op === 'set') {
        const input = localFlagInput(node, inputs);
        const type = input?.type;
        if (type !== 'structured') rows.push(choice('localType', '值类型', ['action','value'], type,
          { string: '文本', number: '数字', boolean: '布尔值', null: '空值' }));
        if (type === 'boolean') rows.push(choice('localValue', '标记值', ['action','value'], input?.text, { true: '真', false: '假' }));
        if (type === 'string' || type === 'number') rows.push({ key: 'localValue', label: '标记值', value: input?.text ?? '', numeric: type === 'number' });
      }
    }
    if (action?.kind === 'travel') rows.push(
      { key: 'area', reference: true, label: '目标区域', path: ['action','areaId'], value: action.areaId ?? '', required: true },
      choice('notice', '移动通知', ['action','notice'], String(action.notice ?? ''), { '': '沿用默认', true: '显示', false: '隐藏' }));
    if (action?.kind === 'presentation' && action.command?.command === 'openingTitle')
      rows.push({ key: 'title', label: '开幕标题', path: ['action','command','title'], value: action.command.title ?? '' });
  } else if (node.type === 'transfer') {
    rows.push(choice('transferMode', '转移方式', ['transfer','mode'], node.transfer?.mode, { goto: '跳转到', insert: '插入并返回' }));
    rows.push({ key: 'destination', reference: true, label: '目标 Story', path: ['transfer','storyId'], value: node.transfer?.storyId ?? '', required: true });
  } else if (node.type === 'moveToArea' || node.type === 'moveToCharaspace') {
    const area = node.type === 'moveToArea';
    rows.push({ key: node.type, reference: true, label: area ? '区域' : '角色空间', path: [area ? 'areaId' : 'characterId'],
      value: (area ? node.areaId : node.characterId) ?? '', required: true });
  } else return [];
  return rows;
}

export function neoFieldKeyForPath(node:StoryDraftNode, path:string) {
  const relative=path.replace(/^\$\.nodes\[\d+\]/,'');
  const parts=[...relative.matchAll(/\.([^.[\]]+)|\[(\d+)\]/g)].map(match=>match[1]??Number(match[2]));
  if(parts[0]==='requiresFlag')return 'requiresFlag';
  const match=fields(node,[]).find(row=>row.path&&JSON.stringify(row.path)===JSON.stringify(parts));
  return match?.key ?? (parts[0]==='content'&&parts[1]==='speaker'?'sender':undefined);
}
export function renderNeoFields(ctx: UIContext, node: StoryDraftNode, senders: readonly StorySender[], writable: boolean, reason?: string, page: Page = 'basic', tabs = '', inputs?: LocalFlagInputs, navi?: FieldRenderer, pending?: (key:string)=>StoryNeoPendingField|undefined) {
  const e = ctx.escapeHtml;
  const rows = fields(node, senders, page, inputs);
  const rename = writable;
  const identity = neoValue(ctx, 'nodeId', '节点 ID', node.id, rename ? 'edit' : 'locked',
    rename ? neoAction(ctx,'更改 ID','data-neo-rename') : '',
    reason);
  const reference = (key: string, label: string, value: string) => {
    const action=node.type==='operation'?node.action:undefined;
    const kind = key==='entry' && action?.kind==='entryRequest' && action.request?.entryType==='passive' ? 'passiveEntry'
      : key==='targetNode'?'node':key==='overlayId'?'overlay':key.startsWith('setFlag:')?'globalFlag':neoReferenceKind(key)??'localFlag';
    const optional = key==='character'||key==='requiresFlag'||key.startsWith('gate:')||key==='image'||key==='avatar';
    return navi?.(key,label,kind,value,!optional,action?.kind==='clearNode'?action.storyId:undefined)
      ?? neoValue(ctx,key,label,value,'locked','',reason);
  };
  const reset = page !== 'basic' && writable && (node.type === 'talklet' || node.type === 'click') && node[page]
    ? `<button type="button" class="mini-action neo-design-reset" data-neo-reset="${page}">恢复默认${page === 'appearance' ? '外观' : '演出'}</button>` : '';
  return `<div class="neo-fields" data-neo-fields="${e(node.id)}" data-neo-field-page="${page}" data-editor-key="fields:${e(node.id)}">${identity}${reference('requiresFlag', '所需 Flag', node.requiresFlag ?? '')}
    ${tabs}${rows.map(row => {
    if (row.reference) {
      const referenceMarkup=reference(row.key,row.label,row.value);
      if (page === 'basic' && row.key.startsWith('gate:') && node.type==='click' && node.interaction.kind==='choice') {
        const optionId=row.key.slice('gate:'.length);
        const index=node.interaction.options.findIndex(option=>option.id===optionId);
        const option=node.interaction.options[index];
        if (option && node.interaction.options.filter(row=>row.id===optionId).length===1) {
          return referenceMarkup+renderConditionField(ctx,JSON.stringify(['interaction','options',index,'showWhen']),'出现条件',option.showWhen,{
            purpose:'story.choice',readOnly:!writable,optional:true,editAttribute:'data-choice-condition',
            editAttrs:{'data-neo-choice-condition':optionId},clearAttribute:'data-choice-condition',
            clearAttrs:{'data-neo-choice-condition':optionId,'data-neo-clear-condition':'true'},
          });
        }
      }
      return referenceMarkup;
    }
    const held=writable?pending?.(row.key):undefined;
    const error=held&&(held.accepted!==row.value?'源字段已变化，请核对当前值或按 Esc 撤回。':held.error);
    const attrs = `data-neo-field="${e(row.key)}" data-accepted="${e(row.value)}"${held?' aria-invalid="true" data-pending-accepted="'+e(held.accepted)+'"':''}${writable ? '' : row.options ? ' disabled' : ' readonly'}${row.required && writable ? ' required' : ''}`;
    const text=held?.raw??row.value;
    const control = row.options ? neoSelectControl(ctx,attrs,text,row.options)
      : neoTextControl(ctx,attrs+(row.numeric?' inputmode="decimal"':'')+(row.optionalNumber?' data-optional-number':''),text,{multiline:row.multiline,placeholder:row.placeholder});
    const line=neoLine(ctx, row.key, row.label, writable ? 'edit' : 'locked', control, reason);
    return held?line.replace('<label ','<label data-editor-pending ').replace('<small role="alert"></small>','<small role="alert">'+e(error??'')+'</small>'):line;
  }).join('')}${reset}</div>`;
}

export function applyNeoField(draft: StoryDraft, node: StoryDraftNode, state: StoryEditorState, senders: StorySender[], key: string, value: string, reference?: NaviField) {
  const page = state.nodeDesignerTab ?? 'basic';
  if ((node.type === 'talklet' || node.type === 'click') && page !== 'basic') {
    liftLegacyStoryDesign(node as unknown as Record<string, unknown>);
    if (key === 'reset' && value === page) return resetStoryDesign(draft, node.id, page);
  }
  if (reference && key === 'requiresFlag') return (node.requiresFlag ?? '') === (reference.values[0] ?? '') && editNodeFlag(state,'requires-flag',value);
  const matches = fields(node, senders, page, draft.localFlagInputs).filter(row => row.key === key);
  if (matches.length !== 1 || !!matches[0].reference !== !!reference || reference && (reference.values[0] ?? '') !== matches[0].value) return false;
  const field = matches[0];
  if (field.required && !value.trim() || field.options && !field.options.some(item => item.id === value)) return false;
  if (field.numeric && !(field.optionalNumber && !value.trim()) && !parseLocalFlagInput({ type: 'number', text: value }).ok) return false;
  if (field.branch && field.path) return selectDiscriminant(draft, node.id, field.path, field.branch, value);
  if (key === 'sender') {
    if (node.type === 'talklet' && !node.content) {
      if (!selectDiscriminant(draft, node.id, ['content'], 'kind', value === 'narrator' ? 'narration' : 'talk')) return false;
    }
    return editNode(state, 'sender', value || 'anonymous', senders);
  }
  if (key === 'body') return editStoryNodeBody(draft, node.id, value);
  if (key === 'localOp') return editNodeFlag(state, 'local-flag-op', value);
  if (key === 'localType') return editNodeFlag(state, 'local-flag-type', value);
  if (key === 'localValue') return editNodeFlag(state, 'local-flag-value', value);
  // The optional press object is meaningful only with a positive base.
  // Keep incomplete/invalid text in the existing local input mechanism.
  if (node.type === 'click' && node.interaction?.kind === 'button' && (key === 'base' || key === 'rand')) {
    const press = node.interaction.press;
    if (!value.trim()) {
      return removeProperty(draft, node.id, key === 'base' ? ['interaction','press'] : ['interaction','press','rand']);
    }
    const base = key === 'base' ? Number(value) : press?.base;
    const rand = key === 'rand' ? Number(value) : press?.rand;
    if (base === undefined || !Number.isSafeInteger(base) || base < 1
      || rand !== undefined && (!Number.isSafeInteger(rand) || rand < 0 || !Number.isSafeInteger(base + Math.max(rand - 1, 0)))) return false;
  }
  if (!field.path) return false;
  if (!value.trim() && !field.required && (!field.numeric || field.optionalNumber)) {
    removeProperty(draft, node.id, field.path);
    return true;
  }
  return editProperty(draft, node.id, field.path, field.numeric ? Number(value) : key === 'background' || key === 'notice' ? value === 'true' : value);
}

export interface NeoActions {
  writable: boolean;
  navi?: ReferenceProvider;
  naviModal?: ReferenceProvider['modal'];
  entryReference?(field: NaviField, values: string[]): boolean;
  sendText?(): boolean;
  nodeType?(id: string, type: import('./property-model').StoryNodeType): void;
  placeCursor?(before: string | null): void;
  select(id: string | null): void;
  editCast?(key: string): void;
  renameNode(id: string): void;
  designerTab?(page: Page): void;
  inspectorTab?(tab: Exclude<StoryEditorState['storyInspectorTab'], 'tools'>): void;
  entryTab?(tab: NonNullable<StoryEditorState['entryEditorTab']>): void;
  rowAction(id: string, action: NeoRowAction): void;
  move(id: string, before: string | null): void;
  navigate(location: NeoLocation,rendered?:StoryEditorState): void;
  renameFlag(name:string,kind:'local'|'global',scope:string):void;
  lockReason?: string;
  bindDocument?: (root: HTMLElement) => () => void;
  condition?(trigger:HTMLButtonElement):void;
  write(id: string, key: string, value: string, reference?: NaviField): StoryDraftNode | undefined;
  pendingField?(id:string,page:Page,key:string):StoryNeoPendingField|undefined;
  retainPendingField?(id:string,page:Page,key:string,input?:StoryNeoPendingField):void;
}

type Control = HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement;
export function bindNeoFields(root: HTMLElement, actions: NeoActions, preview: (node: StoryDraftNode) => string) {
  const abort = new AbortController();
  const options = { signal: abort.signal };
  const frame = () => root.closest('[data-workspace-frame]') ?? root;
  root.addEventListener('click', event => {
    const target = event.target;
    if (!(target instanceof Element)) return;
    if (target.closest('.neo-composer')) return;
    const condition=target.closest<HTMLButtonElement>('[data-neo-choice-condition],[data-nc-readonly]');
    if(condition){actions.condition?.(condition);return;}
    const navigation=target.closest<HTMLElement>('[data-neo-navigation]');
    if(navigation){try{actions.navigate(JSON.parse(navigation.dataset.neoNavigation!));}catch{} return;}
    const cast = target.closest<HTMLElement>('[data-neo-cast]');
    if (cast && actions.writable) { actions.editCast?.(cast.dataset.neoCast ?? ''); return; }
    const flag=target.closest<HTMLElement>('[data-neo-flag-rename]');
    if(flag&&actions.writable){try{const {name,kind,scope}=JSON.parse(flag.dataset.neoFlagRename!);actions.renameFlag(name,kind,scope);}catch{} return;}
    const reset = target.closest<HTMLElement>('[data-neo-reset]');
    const id = reset?.closest<HTMLElement>('[data-neo-fields]')?.dataset.neoFields;
    if (id && reset?.dataset.neoReset && actions.writable) actions.write(id, 'reset', reset.dataset.neoReset);
    const rename = target.closest('[data-neo-rename]')?.closest<HTMLElement>('[data-neo-fields]')?.dataset.neoFields;
    if (rename && actions.writable) actions.renameNode(rename);
    if (target.closest('[data-neo-fields]')) return;
    const row = target.closest<HTMLElement>('[data-neo-node]');
    if (row || target.closest('.story-editor-center .neo-story')) actions.select(row?.dataset.neoNode || null);
  }, options);
  function feedback(control: Control, error = '') {
    control.closest('label')!.toggleAttribute('data-editor-pending', !!error);
    control.setAttribute('aria-invalid', String(!!error));
    control.closest('label')!.querySelector('small[role="alert"]')!.textContent = error;
  }
  function retain(control:Control,error?:string,composing=false){
    const owner=control.closest<HTMLElement>('[data-neo-fields]'),id=owner?.dataset.neoFields,key=control.dataset.neoField;
    const page=owner?.dataset.neoFieldPage as Page|undefined;
    if(id&&key&&page)actions.retainPendingField?.(id,page,key,error===undefined?undefined:{raw:control.value,accepted:control.dataset.pendingAccepted??control.dataset.accepted??'',error,composing});
  }
  function reject(control:Control,error:string){retain(control,error);feedback(control,error);return false;}
  function commit(control: Control): boolean {
    const id = control.closest<HTMLElement>('[data-neo-fields]')?.dataset.neoFields;
    const key = control.dataset.neoField;
    if (!id || !key || !actions.writable || control.disabled || control.hasAttribute('readonly') || control.dataset.composing) return false;
    const value = control.value;
    if (value === control.dataset.accepted) { delete control.dataset.pendingAccepted;retain(control);feedback(control); return true; }
    if(control.dataset.pendingAccepted!==undefined&&control.dataset.pendingAccepted!==control.dataset.accepted)return reject(control,'原字段已变化，请核对当前值或按 Esc 撤回，不能覆盖。');
    if (control.inputMode === 'decimal' && !(control.hasAttribute('data-optional-number') && !value.trim()) && !parseLocalFlagInput({ type: 'number', text: value }).ok)
      return reject(control, '请输入有效数字，按 Esc 撤回。');
    if (control.required && !value.trim()) return reject(control, '不能为空，按 Esc 撤回。');
    const node = actions.write(id, key, value);
    if (!node) return reject(control, '未写入，请检查来源和节点。');
    control.dataset.accepted = value;delete control.dataset.pendingAccepted;
    retain(control);
    feedback(control);
    const summary = frame().querySelector<HTMLElement>('.neo-story-node.is-selected [data-neo-preview]');
    if (summary) summary.innerHTML = preview(node);
    return true;
  }
  for (const type of ['compositionstart','compositionend','input','change','keydown'] as const) {
    root.addEventListener(type, event => {
      const field = event.target;
      if (!(field instanceof HTMLInputElement || field instanceof HTMLTextAreaElement || field instanceof HTMLSelectElement) || !field.dataset.neoField) return;
      if (type === 'compositionstart') {
        if(!actions.writable||field.disabled||field.hasAttribute('readonly'))return;
        field.dataset.composing = 'true';field.setAttribute('data-author-composing','');
        retain(field,'当前输入尚未结束组字，恢复后可继续修改或按 Esc 撤回。',true);
        field.closest('label')!.setAttribute('data-editor-pending', '');
        return;
      }
      if (type === 'compositionend') {delete field.dataset.composing;field.removeAttribute('data-author-composing');}
      if (field.dataset.composing || ('isComposing' in event && event.isComposing)) {
        if(actions.writable&&!field.disabled&&!field.hasAttribute('readonly'))retain(field,'当前输入尚未结束组字，恢复后可继续修改或按 Esc 撤回。',true);
        return;
      }
      if (event instanceof KeyboardEvent) {
        if (event.key === 'Escape' && field.getAttribute('aria-invalid') === 'true') {
          event.preventDefault(); event.stopPropagation();
          field.value = field.dataset.accepted ?? '';delete field.dataset.pendingAccepted;retain(field); feedback(field);
        }
        return;
      }
      if (field instanceof HTMLSelectElement && type !== 'change') return;
      commit(field);
    }, options);
  }
  return () => {abort.abort();};
}
