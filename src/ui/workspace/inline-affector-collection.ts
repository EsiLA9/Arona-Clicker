import type { UIContext } from '../runtime/context';
import { bindNeoCollection, neoInsertionPoint, neoRowActions } from '../story-editor/neo-collection';
import { parseAuthorJsonForRewrite } from '../../data-services/authoring/json-source';
import { describeCondition } from '../components/tooltip/tooltip-enhancement';
import { validateAffectorBundle } from '../../engine/contracts/affector-validation';
import { describeAffectorBundle } from '../../engine/effect/affector-text';
import { openConditionDialog, renderConditionSummary } from '../components/shared/conditions/dialog';
import { openWorkingListDialog } from './working-list-controls';
import type { ModalManager } from '../interaction/modal';
import type { AffectorBundle } from '../../engine/contracts/affector';

const labelOf = (field: string) => field === 'whileEquipped' ? '穿戴持续效果' : '持有持续效果';
function rowsFrom(text: string): string[] | undefined {
  try {
    const value = parseAuthorJsonForRewrite(text, 'inline-affector');
    if (Array.isArray(value)) return value.map(bundle => JSON.stringify(bundle, null, 2));
  } catch { /* Preserve invalid text as-is; the owner document will reject invalid input on save. */ }
}
function renderRows(ctx: UIContext, rows: readonly string[], editable: boolean): string {
  return rows.map((text,index) => {
    let summary = '', entries = '', label = '', valid = false;
    try {
      const bundle = JSON.parse(text) as AffectorBundle;
      if (Array.isArray(bundle.entries)) {
        try { validateAffectorBundle(bundle); valid=true; } catch { /* Invalid raw fields stay expanded for repair. */ }
        summary = [...describeAffectorBundle(bundle,ctx.nameOf,{describeCondition:condition=>describeCondition(condition,ctx.nameOf)}),...(bundle.capabilities?.length?['服务与图谱能力 '+bundle.capabilities.length+' 项']:[])].filter(Boolean).join(' · ');
        label=editable?`<label class="editor-author-property">备注（可选）<input data-inline-affector-label value="${ctx.escapeHtml(bundle.label??'')}"></label>`:bundle.label?`<p><strong>${ctx.escapeHtml(bundle.label)}</strong></p>`:'';
        if (editable) entries = bundle.entries.map((entry,i) => `<div class="editor-author-actions"><small>${ctx.escapeHtml(entry.label??('第 '+(i+1)+' 条'))} · ${renderConditionSummary(ctx,entry.condition,{purpose:'affector.entry',optional:true})}</small>${['condition','effects','copy','delete'].map((op,index)=>`<button type="button" class="mini-action" data-inline-entry="${i}" data-inline-entry-op="${op}"${op==='delete'&&bundle.entries.length===1?' disabled':''}>${['条件','效果','复制条目','删除条目'][index]}</button>`).join('')}</div>`).join('')+'<button type="button" class="mini-action" data-inline-entry-op="add">添加条目</button>';
      }
    } catch { /* Raw field remains editable; invalid input stays visible. */ }
    return (editable ? neoInsertionPoint(ctx,String(index)) : '') +
      `<fieldset class="neo-effect-row" data-neo-collection-row="${index}"><legend>第 ${index+1} 组</legend>${label}${summary ? '<p>'+ctx.escapeHtml(summary)+'</p>' : ''}${entries}<details${valid?'':' open'}><summary>${valid?(editable?'编辑原文':'查看原文'):'待修正原文'}</summary><label class="editor-author-property">本实体内联效果组（JSON）<textarea rows="8" data-inline-affector-row${editable ? '' : ' readonly'}>${ctx.escapeHtml(text)}</textarea></label></details>${editable ? neoRowActions(index===0,index===rows.length-1):''}</fieldset>`;
  }).join('')+(editable?neoInsertionPoint(ctx,null,rows.length===0):'');
}

/** The source is a field of the displayed owner, never a separate declaration. */
export function renderInlineAffectorCollection(ctx: UIContext, field: string, text: string, editable: boolean): string {
  const rows = rowsFrom(text), e=ctx.escapeHtml;
  if (!rows) return `<label class="editor-author-property">${labelOf(field)} · 待修正原文<textarea data-entity-field="${e(field)}" rows="8"${editable?'':' readonly'}>${e(text)}</textarea></label>`;
  return `<section class="neo-effect-list" data-inline-affectors="${e(field)}"><h3>${labelOf(field)} · ${rows.length} 组</h3><p class="editor-author-hint">效果组随本声明保存；复制会复制全部条件、效果及扩展数据。</p><textarea hidden aria-hidden="true" tabindex="-1" data-entity-field="${e(field)}"${editable?'':' readonly'}>${e(text)}</textarea><div data-inline-affector-rows data-neo-collection="inline-affector">${renderRows(ctx,rows,editable)}</div></section>`;
}

export function bindInlineAffectorCollections(root: HTMLElement, ctx: UIContext, signal: AbortSignal, writable: () => boolean, modal?: ModalManager, scope?: string): void {
  for (const section of root.querySelectorAll<HTMLElement>('[data-inline-affectors]')) {
    const field = section.querySelector<HTMLTextAreaElement>('[data-entity-field]')!;
    const group = section.querySelector<HTMLElement>('[data-inline-affector-rows]')!;
    const read = () => Array.from(group.querySelectorAll<HTMLTextAreaElement>('[data-inline-affector-row]'), input=>input.value);
    const publish = (rows: readonly string[]) => {
      field.value = '['+rows.join(',')+']';
      field.dispatchEvent(new Event('input',{bubbles:true}));
    };
    const replace = (rows: readonly string[]) => {
      if (!writable()) return;
      group.innerHTML=renderRows(ctx,rows,true);
      section.querySelector('h3')!.textContent=labelOf(section.dataset.inlineAffectors??'')+' · '+rows.length+' 组';
      publish(rows);
    };
    group.addEventListener('input',event=>{
      if (!writable()) return;
      if (event.target instanceof HTMLTextAreaElement && event.target.hasAttribute('data-inline-affector-row')) publish(read());
      if (event.target instanceof HTMLInputElement && event.target.hasAttribute('data-inline-affector-label')) {
        const row=event.target.closest<HTMLElement>('[data-neo-collection-row]');
        const source=row?.querySelector<HTMLTextAreaElement>('[data-inline-affector-row]');
        if(!source)return;
        try {
          const bundle=parseAuthorJsonForRewrite(source.value,'inline-affector') as AffectorBundle;
          if(event.target.value)bundle.label=event.target.value;else delete bundle.label;
          source.value=JSON.stringify(bundle,null,2); publish(read());
        } catch { /* Raw invalid input must not be replaced by a note edit. */ }
      }
    },{signal});
    group.addEventListener('click',event=>{
      const button=event.target instanceof Element?event.target.closest<HTMLButtonElement>('[data-inline-entry-op]'):null;
      const row=button?.closest<HTMLElement>('[data-neo-collection-row]');
      if (!button||!row||!writable()||button.disabled) return;
      const at=Number(row.dataset.neoCollectionRow), index=Number(button.dataset.inlineEntry), op=button.dataset.inlineEntryOp;
      const opened=read(), fingerprint=JSON.stringify(opened);
      let bundle:AffectorBundle;
      try { bundle=parseAuthorJsonForRewrite(opened[at],'inline-affector') as AffectorBundle; }
      catch { return; }
      if(!Array.isArray(bundle.entries))return;
      const entry=bundle.entries[index];
      const commit=()=>{
        if(signal.aborted||!writable()||JSON.stringify(read())!==fingerprint)return '作者输入已变化，请重新打开。';
        opened[at]=JSON.stringify(bundle,null,2); replace(opened);
      };
      if(op==='add'){bundle.entries.push({effects:[]});commit();}
      else if(entry&&op==='copy'){bundle.entries.splice(index+1,0,structuredClone(entry));commit();}
      else if(entry&&op==='delete'&&bundle.entries.length>1){bundle.entries.splice(index,1);commit();}
      else if(entry&&modal&&op==='condition')openConditionDialog(modal,ctx,button,{
        purpose:'affector.entry', original:entry.condition, label:'内联效果条件',scope,beforeRemove:()=>{},onClose:()=>{},
        commit:value=>{entry.condition=value;return commit();}
      });
      else if(entry&&modal&&op==='effects')openWorkingListDialog(modal,ctx,button,{
        kind:'effect', label:'内联效果', path:'entries['+index+'].effects',original:entry.effects,neo:true,
        commit:value=>{entry.effects=value as AffectorBundle['entries'][number]['effects'];return commit();}
      });
    },{signal});
    const release=bindNeoCollection(group,{
      insert(before) {
        if(!writable())return;
        const rows=read(), at=before===null?rows.length:Number(before);
        rows.splice(at,0,JSON.stringify({entries:[{effects:[]}]},null,2)); replace(rows);
      },
      rowAction(id,action) {
        if(!writable())return;
        const rows=read(), at=Number(id);
        if(at<0||at>=rows.length)return;
        if(action==='copy') rows.splice(at+1,0,rows[at]); // independent JSON values; no shared object identity
        else if(action==='delete') rows.splice(at,1);
        else {
          const next=at+(action==='up'?-1:1);
          if(next<0||next>=rows.length)return;
          [rows[at],rows[next]]=[rows[next],rows[at]];
        }
        replace(rows);
      },
      move(id,before) {
        if(!writable())return;
        const rows=read(), at=Number(id), to=before===null?rows.length:Number(before);
        if(at<0||at>=rows.length||to<0||to>rows.length||at===to||at+1===to)return;
        const [row]=rows.splice(at,1); rows.splice(at<to?to-1:to,0,row); replace(rows);
      }
    });
    signal.addEventListener('abort',release,{once:true});
  }
}
