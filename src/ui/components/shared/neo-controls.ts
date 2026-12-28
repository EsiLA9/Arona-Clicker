import type { UIContext } from '../../runtime/context';

type Formatting=Pick<UIContext,'escapeHtml'>;
export type NeoLineMode='edit'|'locked'|'fixed'|'reference';
const pin='<svg class="neo-pin" aria-hidden="true" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M7 4h10M9 4v7l-4 4h14l-4-4V4M12 15v6"/></svg>';

/** The field wraps controls, not domain state or write commands. */
export function neoLine(ctx:Formatting,key:string,label:string,mode:NeoLineMode,control:string,reason?:string,group=false):string{
  const e=ctx.escapeHtml;
  const hint=mode==='locked'?reason||'当前来源只读。':mode==='fixed'?reason||'创建后固定，无法更改。'
    :mode==='reference'?reason||'仅供参考，由当前来源提供。':'';
  const tag=group?'div':'label';
  return `<${tag} data-editor-key="field:${e(key)}" data-neo-mode="${mode}"${hint?` data-neo-hint="${e(hint)}" aria-description="${e(hint)}"`:''}>
    <span>${e(label)}</span><span class="line">${control}</span>${group?'':'<small role="alert"></small>'}</${tag}>`;
}

export interface NeoSelectOption {id:string;label:string;disabled?:boolean}
/** Keep an actual unrecognized value visible; a selector never silently substitutes another choice. */
export function neoSelectControl(ctx:Formatting,attrs:string,value:string,options:readonly NeoSelectOption[],
  config:{missingLabel?:string;missingReference?:boolean}={}):string{
  const e=ctx.escapeHtml,known=options.some(option=>option.id===value);
  const rows=known?options:[{id:value,label:config.missingLabel??(value||'请选择')},...options];
  return `<select ${attrs}>${rows.map(o=>`<option value="${e(o.id)}"${value===o.id?' selected':''}${o.disabled?' disabled':''}${!known&&o.id===value&&config.missingReference?' data-reference-missing':''}>${e(o.label)}</option>`).join('')}</select>`;
}

export function neoTextControl(ctx:Formatting,attrs:string,value:string,options:{multiline?:boolean;rows?:number;placeholder?:string}={}):string{
  const e=ctx.escapeHtml;
  const placeholder=options.placeholder===undefined?'':` placeholder="${e(options.placeholder)}"`;
  return options.multiline?`<textarea rows="${options.rows??3}" ${attrs}${placeholder}>${e(value)}</textarea>`
    :`<input ${attrs} value="${e(value)}"${placeholder}>`;
}
/** Standard editor action; optional SVG and danger are visual choices, not command ownership. */
export function neoAction(ctx:Formatting,label:string,attrs:string,options:{icon?:string;danger?:boolean}={}):string{
  return `<button type="button" class="mini-action${options.danger?' mini-action--danger':''}${options.icon?' neo-action-icon':''}" ${attrs}>${options.icon??''}${ctx.escapeHtml(label)}</button>`;
}
export function neoValue(ctx:Formatting,key:string,label:string,value:string,mode:NeoLineMode,button='',reason?:string){
  const identifier=key==='mod'||key==='id'||key.endsWith('Id');
  return neoLine(ctx,key,label,mode,`<span class="neo-value"${identifier?' data-field-type="id"':''}><span>${ctx.escapeHtml(value||'—')}</span>${mode==='fixed'?pin:''}</span>${button}`,reason,true);
}