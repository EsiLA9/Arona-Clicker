import type { AuthoringProjectIndex } from '../../data-services/authoring/authoring-project-index';
import type { SpotFunctionalityDef } from '../../data-services/contracts/world';
import { neoAction, neoLine } from '../components/shared/neo-controls';
import type { UIContext } from '../runtime/context';
import type { StoryReferenceKind } from '../story-editor/property-options';
import { valueExpressionWithinLimit } from '../runtime-editor/dsl-editors';
import { describeValueExpression } from '../../engine/effect/affector-text';

type Fmt=Pick<UIContext,'escapeHtml'>;
type Action={label:string;attrs:string};
type Choice={value:string;label:string;disabled?:boolean};
const object=(v:unknown):v is Record<string,unknown>=>typeof v==='object'&&v!==null&&!Array.isArray(v);
export const spotFunctionLabels={flow:'固定产出',clickYield:'点击采集',linearYield:'线性产出',parkInit:'停放世界线',retireInitRun:'彻底重开本轮',gacha:'招募',shop:'商店',mapEntry:'玩法地图'} as const satisfies Record<SpotFunctionalityDef['kind'],string>;

/** Choices from the same physical author source and its declared dependencies, never the live game. */
export function authorWorldAssetChoices(index:AuthoringProjectIndex|undefined, owner:string) {
  return (kind:StoryReferenceKind):Choice[]=>{
    const table=kind==='resource'?'resourceDefinitions':kind==='item'?'items':undefined;
    if(!index || !table)return [];
    const ids=new Set(index.candidates(table).map(row=>row.declaration.key).filter((id):id is string=>!!id));
    const result:Choice[]=[];
    for(const id of ids){
      const read=index.resolveReference(owner,[table],id);
      if(read.kind==='unique')result.push({value:id,label:read.row.declaration.name||id});
      else if(read.kind==='ambiguous')result.push({value:id,label:id+'（目标不唯一）',disabled:true});
    }
    return result;
  };
}

const text=(v:unknown)=>typeof v==='string'||typeof v==='number'?String(v):'';
function amountText(v:unknown):string {
  if(typeof v==='number'&&Number.isFinite(v))return String(v);
  if(valueExpressionWithinLimit(v))return describeValueExpression(v,(_kind,id)=>id);
  return v===undefined?'数量未填写':'无法识别的数量（保留原值）';
}

/** A function summary only. The caller owns the source identity, details, and commands. */
export function neoWorldFunctionRows(ctx:Fmt,value:unknown,sourceLabel:string,actionForIndex?:(i:number)=>string|undefined){
  const e=ctx.escapeHtml;
  if(!Array.isArray(value)||value.length===0)return '<p class="story-editor-empty">'+e(value===undefined||Array.isArray(value)?sourceLabel+'：暂无功能':sourceLabel+'：原声明不是功能列表')+'</p>';
  return '<div class="neo-fields" data-neo-world-functions>'+value.map((v,i)=>{
    const f=object(v)?v:{}, kind=text(f.kind);
    const label=Object.prototype.hasOwnProperty.call(spotFunctionLabels,kind)?spotFunctionLabels[kind as keyof typeof spotFunctionLabels]:kind||'未知功能';
    const target=text(f.resource??f.shopId??f.mapId);
    const sub=[sourceLabel,text(f.id),target,f.condition===undefined?'无附加条件':'有功能条件'].filter(Boolean).join(' · ');
    const attrs=actionForIndex?.(i);
    return neoLine(ctx,'function:'+i,label,'reference','<span class="neo-value">'+e(sub)+'</span>'
      +(attrs?neoAction(ctx,'查看',attrs):''),sourceLabel,true);
  }).join('')+'</div>';
}

/** ResourceAmount[] and ONE PaymentOption.costs[] share the row; owner retains all outer alternatives. */
export function neoWorldAmountRows(ctx:Fmt,value:unknown,shape:'resource-amount'|'payment-cost',caption:string,action?:Action){
  const e=ctx.escapeHtml;
  const edit=action?neoAction(ctx,action.label,'data-neo-world-amount '+action.attrs):'';
  const rows=Array.isArray(value)?value:[];
  const summary=rows.map(raw=>{
    if(!object(raw))return '无法识别的费用（保留原值）';
    const kind=shape==='payment-cost'&&raw.type==='item'?'物品':'资源';
    return kind+' '+(text(kind==='物品'?raw.itemId:raw.resourceId)||'未指定')+' × '+amountText(raw.amount);
  });
  return neoLine(ctx,'cost:'+caption,caption,action?'edit':'reference','<span class="neo-value">'+e(summary.join('；')||
    (value===undefined?'未设置':Array.isArray(value)?'无费用':'无法识别的费用（保留原值）'))+'</span>'+edit,undefined,true);
}
