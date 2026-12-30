import type { FuncletDef, ValueExpression, ValueSource } from '../../engine/contracts/expression';
import { describeValueExpression } from '../../engine/effect/affector-text';
import type { UIContext } from '../runtime/context';
import type { ModalManager } from '../interaction/modal';
import { neoAction, neoLine, neoSelectControl, neoTextControl, neoValue } from '../components/shared/neo-controls';
import { openStoryEditorDialog } from '../story-editor/editor-dialog';
import { MAX_VALUE_EXPRESSION_DEPTH, valueExpressionWithinLimit } from '../runtime-editor/dsl-editors';

const operators = [
  ['const','常数'],['value','读取数值'],['add','加'],['sub','减'],['mul','乘'],['div','除'],
  ['min','最小值'],['max','最大值'],['pow','乘方'],['floor','向下取整'],['ceil','向上取整'],
  ['round','四舍五入'],['clamp','限制范围'],
].map(([id,label])=>({id:id!,label:label!}));
const sources = [
  ['const','常数'],['res','资源'],['spotLevel','设施等级'],['areaSpotCount','区域设施数'],
  ['funclet','函数'],['data','附加数据路径'],
].map(([id,label])=>({id:id!,label:label!}));
const binary=new Set(['add','sub','mul','div','min','max','pow']);
const unary=new Set(['floor','ceil','round']);
type SourceTable='resourceDefinitions'|'spots'|'areas'|'funcletDefs';
type Choice={value:string;label:string};
type Ports={
  modal:Pick<ModalManager,'open'|'close'>;
  scope?:string;
  choices(table:SourceTable):readonly Choice[];
  funclet(id:string):Pick<FuncletDef,'params'>|undefined;
  commit(value:ValueExpression):string|undefined;
  onClose?:()=>void;
};
type Node={type:string;value?:number|string|{type:'value';source:ValueSource;params:Record<string,string|number>};left?:Node;right?:Node;expr?:Node;min?:Node;max?:Node};
const zero=():Node=>({type:'const',value:0});
function nodeOf(type:string,old:Node):Node {
  if(type==='const')return zero();
  if(type==='value')return {type,value:{type:'value',source:'const',params:{value:0}}};
  if(binary.has(type))return {...(binary.has(old.type)?{left:old.left,right:old.right}:{left:zero(),right:zero()}),type};
  if(type==='clamp')return {type,expr:old.expr??zero(),min:zero(),max:{type:'const',value:1}};
  return {type,expr:old.expr??zero()};
}
function sourceField(source:ValueSource):[string,string,SourceTable?]{
  switch(source){
    case 'res':return ['resource','资源','resourceDefinitions'];
    case 'spotLevel':return ['spot','设施','spots'];
    case 'areaSpotCount':return ['area','区域','areas'];
    case 'funclet':return ['funclet','函数','funcletDefs'];
    case 'data':return ['path','附加数据路径'];
    case 'const':return ['value','数值'];
  }
}
const numeric=(raw:string)=>raw.trim()!==''&&Number.isFinite(Number(raw))?Number(raw):raw;
const children=(n:Node):[keyof Node,string,Node][]=>binary.has(n.type)?[['left','左侧',n.left!],['right','右侧',n.right!]]:unary.has(n.type)?[['expr','输入',n.expr!]]:n.type==='clamp'?[['expr','输入',n.expr!],['min','下限',n.min!],['max','上限',n.max!]]:[];
function check(node:Node,ports:Ports):string|undefined{
  if(!valueExpressionWithinLimit(node))return '计算表达式的数值或结构无效，深度或节点数量可能超出限制。';
  function visit(n:Node):string|undefined{
    if(n.type==='value'&&typeof n.value==='object'){
      const {source,params}=n.value;
      if(!sources.some(s=>s.id===source))return '数值来源无效。';
      const [key,label,table]=sourceField(source),value=params[key];
      if(table&&!ports.choices(table).some(c=>c.value===value))return label+'引用不可用。';
      if(source==='const'&&(typeof value!=='number'||!Number.isFinite(value)))return '数值必须是有限数字。';
      if(source==='data'&&(typeof value!=='string'||!value.trim()))return '请输入附加数据路径。';
      if(source==='funclet'){
        const target=ports.funclet(String(value));
        if(!target)return '函数定义不可用。';
        for(const p of target.params){
          const arg=params[p.name];
          if(p.type==='number'&&arg!==undefined&&(typeof arg!=='number'||!Number.isFinite(arg)))return '参数 '+p.name+' 必须是有限数字。';
        }
      }
    }
    for(const [,label,child] of children(n)){const problem=visit(child);if(problem)return label+'：'+problem;}
  }
  return visit(node);
}
/** Direct author references in the existing AST, using the same source keys as the editor. */
export function valueExpressionReferences(expr:ValueExpression):{table:SourceTable;id:string}[]{
  const out:{table:SourceTable;id:string}[]=[];
  function read(node:Node){
    if(node.type==='value'&&typeof node.value==='object'){
      const {source,params}=node.value,[key,,table]=sourceField(source);
      if(table)out.push({table,id:String(params[key]??'')});
    }
    for(const [,,child] of children(node))read(child);
  }
  read(expr as Node);return out;
}
/** This edits the existing ValueExpression tree, not a second expression language.
 * The modal holds a private candidate until the exact owning document accepts it. */
export function openNeoValueExpression(ctx:UIContext,trigger:HTMLElement,original:ValueExpression,ports:Ports):HTMLElement{
  let draft=structuredClone(original) as Node;
  const initial=JSON.stringify(draft);
  const e=ctx.escapeHtml;
  const nodeAt=(path:string)=>path==='root'?draft:path.split('.').slice(1).reduce((n,key)=>n[key as keyof Node] as Node,draft);
  const field=(path:string,key:string)=>'data-neo-expr-path="'+e(path)+'" data-neo-expr-field="'+e(key)+'"';
  const select=(path:string,key:string,value:string,opts:readonly {id:string;label:string}[])=>neoSelectControl(ctx,field(path,key),value,opts);
  const line=(path:string,key:string,label:string,control:string)=>neoLine(ctx,path+':'+key,label,'edit',control,undefined,true);
  function render(n:Node,path:string,label:string,depth:number):string{
    const typeChoices=depth===MAX_VALUE_EXPRESSION_DEPTH?operators.filter(o=>o.id==='const'||o.id==='value'):operators;
    let body=line(path,'type',label,select(path,'type',n.type,typeChoices));
    if(n.type==='const')body+=line(path,'value','数值',neoTextControl(ctx,field(path,'value'),String(n.value??'')));
    else if(n.type==='value'&&typeof n.value==='object'){
      const {source,params}=n.value;
      body+=line(path,'source','来源',select(path,'source',source,sources));
      if(sources.some(s=>s.id===source)){
        const [key,title,table]=sourceField(source),raw=String(params[key]??'');
        body+=line(path,key,title,table?select(path,key,raw,[{id:'',label:'请选择'},...ports.choices(table).map(c=>({id:c.value,label:c.label}))]):neoTextControl(ctx,field(path,key),raw));
        if(source==='funclet')for(const param of ports.funclet(raw)?.params??[]){
          // "funclet" is the engine's reserved target key, not an argument control.
          if(param.name!=='funclet')body+=line(path,'arg:'+param.name,param.name,neoTextControl(ctx,field(path,'arg:'+param.name),String(params[param.name]??'')));
        }
      }
    }
    for(const [key,title,child] of children(n))body+=render(child,path+'.'+key,title,depth+1);
    return '<fieldset class="neo-fields" data-neo-expr-node="'+e(path)+'" style="margin:.5rem 0;padding:.5rem;min-width:0;border:1px solid var(--line);border-radius:6px">'+body+'</fieldset>';
  }
  const supported=valueExpressionWithinLimit(original);
  const panel=openStoryEditorDialog(ports.modal,{
    title:'编辑数值表达式',authorInput:{recordId:ports.scope,pending:()=>JSON.stringify(draft)!==initial},onClose:()=>ports.onClose?.(),body:'<div data-neo-expr-body>'+(supported?render(draft,'root','运算',1):'<p>当前表达式超过编辑限度，原值不会改写。</p>')+'</div><p role="alert" data-neo-expr-error hidden></p>',
    footer:'<button class="modal-close" type="button">取消</button>'+(supported?'<button class="primary-button" data-modal-action="accept-expression" type="button">保存</button>':''),
    onAction(action){if(action!=='accept-expression')return;
      const error=check(draft,ports)??ports.commit(draft as ValueExpression);
      if(!error){ports.modal.close();return;}
      const status=panel.querySelector<HTMLElement>('[data-neo-expr-error]')!;status.hidden=false;status.textContent=error;
    }
  },trigger);
  const clearError=()=>{const status=panel.querySelector<HTMLElement>('[data-neo-expr-error]');if(status){status.hidden=true;status.textContent='';}};
  const refresh=()=>{clearError();panel.querySelector('[data-neo-expr-body]')!.innerHTML=render(draft,'root','运算',1);};
  panel.addEventListener('input',event=>{
    const input=event.target;
    if(!(input instanceof HTMLInputElement)||!input.dataset.neoExprPath)return;
    clearError();const n=nodeAt(input.dataset.neoExprPath),key=input.dataset.neoExprField!;
    if(n.type==='const'&&key==='value')n.value=numeric(input.value);
    else if(n.type==='value'&&typeof n.value==='object'){
      const {source,params}=n.value;
      if(key.startsWith('arg:')){
        const name=key.slice(4);
        if(input.value==='')delete params[name];
        else params[name]=ports.funclet(String(params.funclet))?.params.find(p=>p.name===name)?.type==='number'?numeric(input.value):input.value;
      }else params[key]=source==='const'?numeric(input.value):input.value;
    }
  });
  panel.addEventListener('change',event=>{
    const input=event.target;if(!(input instanceof HTMLSelectElement)||!input.dataset.neoExprPath)return;
    const path=input.dataset.neoExprPath,n=nodeAt(path),key=input.dataset.neoExprField!;
    if(key==='type'){
      const replacement=nodeOf(input.value,n);if(path==='root')draft=replacement;else{const split=path.lastIndexOf('.');Object.assign(nodeAt(path.slice(0,split)),{[path.slice(split+1)]:replacement});}
      refresh();
    }else if(n.type==='value'&&typeof n.value==='object'){
      if(key==='source'){const source=input.value as ValueSource;const [param]=sourceField(source);n.value={type:'value',source,params:{[param]:source==='const'?0:''}};refresh();}
      else if(key==='funclet'){n.value.params={funclet:input.value};refresh();}
      else n.value.params[key]=input.value;
    }
  });
  return panel;
}
export function renderNeoFuncletExpression(ctx:UIContext,calc:ValueExpression|undefined,editable:boolean):string{
  let summary='—';
  try{if(calc)summary=describeValueExpression(calc,(_kind,id)=>id);}catch{summary='待修正的表达式';}
  return neoValue(ctx,'calc','表达式',summary,'reference',editable&&calc?neoAction(ctx,'编辑表达式','data-neo-funclet-expression'):'');
}
