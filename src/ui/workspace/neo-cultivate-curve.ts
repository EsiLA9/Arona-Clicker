import {professionalLocalGroup} from './neo-professional-input';
import type { UIContext } from '../runtime/context';
import type { CultivateCurveDef } from '../../data-services/contracts/cultivate-curve';
import {DEFAULT_CURVE,resolveCurve} from '../../arona-clicker/services/progression/cultivate-system';
import {describeValueExpression} from '../../engine/effect/affector-text';
import {valueExpressionWithinLimit} from '../runtime-editor/dsl-editors';
import {neoAction,neoLine,neoTextControl,neoValue} from '../components/shared/neo-controls';
import '../css/neo-cultivate-curve.css';

type Field='maxLevel'|'starMax'|'expTable'|'starCost'|'levelBonusPerLevel';
type NumberTable='expTable'|'starCost';
type Commit=(field:Field,value:unknown,root?:HTMLElement,localGroup?:string)=>string|undefined;
const tableFields:readonly NumberTable[]=['expTable','starCost'];
const object=(value:unknown):value is Record<string,unknown>=>!!value&&typeof value==='object'&&!Array.isArray(value);
const integer=(n:number)=>Number.isSafeInteger(n)&&n>=0;
const nonnegative=(n:number)=>Number.isFinite(n)&&n>=0;
const number=(raw:string)=>raw.trim()!==''&&/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?$/.test(raw.trim())?Number(raw):NaN;
const label=(field:NumberTable,index:number)=>field==='expTable'?`Lv.${index+1} → Lv.${index+2}`:`${index}★ → ${index+1}★`;
const title=(field:NumberTable)=>field==='expTable'?'各级升级经验':'各星突破碎片';
const fallback=(field:NumberTable):readonly number[]=>DEFAULT_CURVE[field];
const validTable=(field:NumberTable,value:unknown):value is number[]=>Array.isArray(value)&&value.every(n=>typeof n==='number'&&(field==='starCost'?integer(n):nonnegative(n)));
function section(title:string,body:string){return `<section class="neo-document-section"><h3>${title}</h3><div class="neo-fields">${body}</div></section>`;}

/** A curve row is indexed by its actual progression step. No independent IDs or automatic resizing. */
export function renderNeoCultivateCurve(ctx:UIContext,value:Record<string,unknown>,editable:boolean,expressionEditor=false){
 const e=ctx.escapeHtml,mode=editable?'edit':'locked';
 const input=(field:Field,label:string,options:{placeholder?:string;clear?:boolean}={})=>neoLine(ctx,field,label,mode,
   neoTextControl(ctx,`data-neo-curve-field="${field}" inputmode="numeric"${editable?'':' disabled'}`,String(value[field]??''),{placeholder:options.placeholder})+
   (editable&&options.clear&&value[field]!==undefined?neoAction(ctx,'恢复默认',`data-neo-curve-clear="${field}"`):''),undefined,true);
 const curve=resolveCurve(value as unknown as CultivateCurveDef);
 const table=(field:NumberTable)=>{
   const raw=value[field],isDefault=raw===undefined,rows=isDefault?fallback(field):raw;
   if(!Array.isArray(rows))return section(title(field),'<p role="status">原声明无法识别，未覆盖。</p>');
   const readOnly=!editable||isDefault;
   const cap=field==='expTable'?curve.maxLevel-1:curve.starMax;
   const count=rows.length;
   const status=isDefault?'未声明 · 正在使用运行时默认值':'独立作者值 · '+count+' 项';
   const coverage=Number.isSafeInteger(cap)&&cap>=0?(count<cap?'当前表不完整，未覆盖的下一等级/星级不能继续提升。':count>cap?'表中超出当前上限的值保留，当前不会消耗。':'当前上限已覆盖。'):'';
   const lines=rows.map((n,i)=>neoLine(ctx,`${field}:${i}`,label(field,i),readOnly?'locked':'edit',neoTextControl(ctx,
    `data-neo-curve-table="${field}" data-neo-curve-index="${i}" inputmode="${field==='starCost'?'numeric':'decimal'}"${readOnly?' disabled':''}`,typeof n==='number'?String(n):'',{placeholder:'原值待修正'})));
   const actions=editable?(isDefault?neoAction(ctx,'采用当前默认值并编辑',`data-neo-curve-define="${field}"`):
    '<div class="editor-author-actions">'+neoAction(ctx,'恢复默认',`data-neo-curve-clear="${field}"`)+neoAction(ctx,'移除末项',`data-neo-curve-pop="${field}"${count?'':' disabled'}`)+'</div>'+
    neoLine(ctx,field+':append','追加 '+label(field,count),'edit',neoTextControl(ctx,`data-neo-curve-append-value="${field}" inputmode="${field==='starCost'?'numeric':'decimal'}"`,'',{placeholder:'填写实际消耗'})+neoAction(ctx,'添加',`data-neo-curve-append="${field}"`),undefined,true)):'';
   return section(title(field),'<p class="editor-author-hint">'+e(status)+(coverage?' · '+e(coverage):'')+'</p><div class="neo-curve-step-list">'+lines.join('')+'</div>'+(count?'':'<p class="story-editor-empty">空表</p>')+actions);
 };
 const bonus=value.levelBonusPerLevel;
 const constant=object(bonus)&&bonus.type==='const'&&typeof bonus.value==='number';
 const bonusControl=bonus===undefined||constant?neoLine(ctx,'levelBonusPerLevel','每级加成常量',mode,neoTextControl(ctx,
   'data-neo-curve-field="levelBonusPerLevel" inputmode="decimal"'+(editable?'':' disabled'),constant?String(bonus.value):'',{placeholder:'未声明'})+
   (editable&&bonus!==undefined?neoAction(ctx,'清除','data-neo-curve-clear="levelBonusPerLevel"'):''),undefined,true)
   :neoValue(ctx,'levelBonusPerLevel','表达式',valueExpressionWithinLimit(bonus)?describeValueExpression(bonus,(_kind,id)=>id):'原声明无法识别','reference','',expressionEditor?'可编辑现有计算表达式。':'目前仅支持常量编辑；保留完整表达式。');
 return '<div data-neo-cultivate-curve><p role="alert" class="editor-author-error" data-neo-curve-feedback hidden></p>'+section('培养上限',input('maxLevel','等级上限')+input('starMax','星级上限',{clear:true,placeholder:'默认 0'}))+
   table('expTable')+table('starCost')+section('每级加成',bonusControl+(editable&&expressionEditor&&(bonus===undefined||valueExpressionWithinLimit(bonus))?neoAction(ctx,'编辑表达式','data-neo-curve-expression')+(!constant&&bonus!==undefined?neoAction(ctx,'清除','data-neo-curve-clear="levelBonusPerLevel"'):''):'')+'<p class="editor-author-hint">此作者字段当前没有游戏运行消费者，不用于现行角色升级计算。</p>')+'</div>';
}

/** The document's existing commit owns exact revision, authorability, validation and persistence. */
export function bindNeoCultivateCurve(root:HTMLElement,signal:AbortSignal,value:Record<string,unknown>,commit:Commit){
 const owns=(element:Element)=>root.contains(element)&&!!element.closest('[data-neo-cultivate-curve]')&&!signal.aborted&&element.isConnected;
 const report=(el:HTMLElement,message:string|undefined)=>{const alert=el.closest('[data-neo-mode]')?.querySelector<HTMLElement>('[role="alert"]')??root.querySelector<HTMLElement>('[data-neo-curve-feedback]');if(alert){alert.textContent=message??'';alert.hidden=!message;}if(message)el.setAttribute('aria-invalid','true');else el.removeAttribute('aria-invalid');};
 const write=(el:HTMLElement,field:Field,v:unknown)=>report(el,commit(field,v,root,professionalLocalGroup(el)));
 const bad=(el:HTMLElement,message:string)=>report(el,message);
 const table=(key:string|undefined):NumberTable|undefined=>tableFields.find(f=>f===key);
 root.addEventListener('change',event=>{
   const el=event.target;if(!(el instanceof HTMLInputElement)||!owns(el)||el.disabled)return;
   const field=el.dataset.neoCurveField as Field|undefined;
   if(field==='maxLevel'||field==='starMax'||field==='levelBonusPerLevel'){
     const n=number(el.value),valid=field==='maxLevel'?integer(n)&&n>=1:field==='starMax'?integer(n):Number.isFinite(n);
     if(!valid){bad(el,field==='levelBonusPerLevel'?'请输入有限数值。':'请输入合法整数。');return;}
     write(el,field,field==='levelBonusPerLevel'?{type:'const',value:n}:n);return;
   }
   const name=table(el.dataset.neoCurveTable),index=Number(el.dataset.neoCurveIndex);
   if(!name||!Number.isSafeInteger(index)||index<0)return;
   const rows=value[name];if(!validTable(name,rows)||index>=rows.length)return;
   const n=number(el.value);if(!(name==='starCost'?integer(n):nonnegative(n))){bad(el,name==='starCost'?'碎片数量必须为非负整数。':'经验必须是有限非负数。');return;}
   const next=[...rows];next[index]=n;write(el,name,next);
 },{signal});
 root.addEventListener('click',event=>{
   const el=event.target instanceof Element?event.target.closest<HTMLButtonElement>('button'):null;
   if(!el||el.disabled||!owns(el))return;
   const clear=el.dataset.neoCurveClear as Field|undefined;
   if(clear==='starMax'||clear==='expTable'||clear==='starCost'||clear==='levelBonusPerLevel'){write(el,clear,undefined);return;}
   const define=table(el.dataset.neoCurveDefine);
   if(define&&value[define]===undefined){write(el,define,[...fallback(define)]);return;}
   const pop=table(el.dataset.neoCurvePop);
   if(pop&&validTable(pop,value[pop])&&value[pop].length){write(el,pop,value[pop].slice(0,-1));return;}
   const append=table(el.dataset.neoCurveAppend);
   if(append&&validTable(append,value[append])){
     const input=root.querySelector<HTMLInputElement>(`[data-neo-curve-append-value="${append}"]`);
     if(!input)return;
     const n=number(input.value);if(!(append==='starCost'?integer(n):nonnegative(n))){bad(input,append==='starCost'?'碎片数量必须为非负整数。':'经验必须是有限非负数。');return;}
     write(input,append,[...value[append],n]);
   }
 },{signal});
}
