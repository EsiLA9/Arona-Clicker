import type { UIContext } from '../runtime/context';
import type { EntityPresentationDef, EntityPresentationValue } from '../../data-services/contracts/entity-presentation';
import type { DatapackListField } from '../../data-services/datapack/fragment-parser';
import { neoAction, neoLine, neoSelectControl, neoTextControl, neoValue } from '../components/shared/neo-controls';

interface Ports {
  value:Record<string,unknown>;
  editable:boolean;
  commit(value:EntityPresentationDef|undefined,root:HTMLElement):string|undefined;
  rowsFor(table:DatapackListField):readonly {value:string;label:string}[];
}

/** Entity's own authored name/description/theme variants; not a player's active appearance. */
export function neoEntityPresentation(ctx:UIContext,p:Ports){
  const original=p.value.presentation as EntityPresentationDef|undefined;
  const e=ctx.escapeHtml,mode=p.editable?'edit':'locked',disabled=p.editable?'':' disabled';
  const attrs=(index:number,field:string)=>`data-neo-presentation-index="${index}" data-neo-presentation-field="${field}"${disabled}`;
  const input=(index:number,field:string,value:string,multiline=false)=>neoTextControl(ctx,attrs(index,field),value,{multiline});
  const line=(key:string,label:string,body:string)=>neoLine(ctx,'presentation-'+key,label,mode,body,undefined,true);
  const action=(field:string,label:string)=>p.editable?neoAction(ctx,label,`data-neo-presentation-action="${field}"`):'';
  const values=(index:number,v:EntityPresentationValue)=>line(index+'-name','名称覆盖',input(index,'name',v.name??''))+line(index+'-description','描述覆盖',input(index,'description',v.description??'',true))+
    (v.theme!==undefined?neoValue(ctx,index+'-theme','内联主题','已有内联主题（原件保留）','locked','','可引用独立主题；不自动替换已存在的内联声明'):
      line(index+'-themeId','主题引用',neoSelectControl(ctx,attrs(index,'themeId'),v.themeId??'',[{id:'',label:'继承默认主题'},...(p.editable?p.rowsFor('themes'):[]).map(row=>({id:row.value,label:row.label}))])));
  const html=`<section class="neo-fields" data-neo-entity-presentation><h3>实体表现</h3><p role="status" data-neo-presentation-status></p>${original?'<h4>默认表现</h4>'+values(-1,original.default)+(original.additions??[]).map((option,i)=>`<h4>${e(option.label)}</h4>`+neoValue(ctx,'presentation-'+i+'-id','局部 ID',option.id,'fixed')+line(i+'-label','选项名',input(i,'label',option.label))+values(i,option.override)+neoValue(ctx,'presentation-'+i+'-condition','开放条件',option.availableWhen?'已有条件（保留原件）':'无条件','locked')).join('')+action('add','新增表现选项'):action('create','创建默认表现')||'<p>未声明独立表现</p>'}</section>`;
  return {html,bind(root:HTMLElement,signal:AbortSignal){
    const report=(m:string)=>{const node=root.querySelector<HTMLElement>('[data-neo-presentation-status]');if(node)node.textContent=m;};
    const commit=(value:EntityPresentationDef)=>{const error=p.commit(value,root);if(error)report(error);};
    root.addEventListener('change',event=>{
      const target=event.target;if(!p.editable||signal.aborted||!root.isConnected||!(target instanceof HTMLInputElement||target instanceof HTMLSelectElement||target instanceof HTMLTextAreaElement))return;
      const field=target.dataset.neoPresentationField,index=Number(target.dataset.neoPresentationIndex);if(!field||!original||!Number.isInteger(index))return;
      const next=structuredClone(original),option=next.additions?.[index],v=index===-1?next.default:option?.override;if(!v)return;
      const value=target.value.trim();
      if(field==='label'&&option){if(!value){report('选项名不可为空');return;}option.label=value;}
      else if(field==='name'||field==='description'||field==='themeId'){
        if(field==='themeId'&&(v.theme!==undefined||value&&!p.rowsFor('themes').some(row=>row.value===value))){report('当前作者来源无该主题，或已存在内联主题');return;}
        if(value)v[field]=value;else delete v[field];
        if(option&&!Object.keys(v).length){report('表现选项至少需要一项覆盖');return;}
      }else return;
      commit(next);
    },{signal});
    root.addEventListener('click',event=>{
      const target=event.target;if(!p.editable||signal.aborted||!root.isConnected||!(target instanceof HTMLElement))return;
      const button=target.closest<HTMLButtonElement>('button[data-neo-presentation-action]');if(!button||!root.contains(button))return;
      if(button.dataset.neoPresentationAction==='create'&&!original){commit({default:{}});return;}
      if(button.dataset.neoPresentationAction==='add'&&original){const next=structuredClone(original);next.additions??=[];let n=1;while(next.additions.some(row=>row.id===`presentation-${n}`))n++;const label=`新表现 ${n}`;next.additions.push({id:`presentation-${n}`,label,override:{name:label}});commit(next);}
    },{signal});
  }};
}
