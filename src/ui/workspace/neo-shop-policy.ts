import type {ShopEntryDef, ShopPurchasePolicy, ShopPurchaseScope} from '../../data-services/contracts/shop';
import type {UIContext} from '../runtime/context';
import {neoAction,neoLine,neoSelectControl,neoTextControl} from '../components/shared/neo-controls';
import {renderWorkingListButton} from './working-list-controls';

/** User edits just the chosen purchase rule; omitted fields retain the runtime defaults. */
export function changedShopPurchase(entry:ShopEntryDef,field:string,value:string):ShopPurchasePolicy|undefined{
  if(field==='clear')return undefined;
  const next={...entry.purchase};
  if(field==='scopeLifetime'||field==='scopeOwner'){
    if(!value){delete next.scope;}
    else {
      const scope:ShopPurchaseScope={lifetime:next.scope?.lifetime??'init',owner:next.scope?.owner??'shop'};
      if(field==='scopeLifetime')scope.lifetime=value as ShopPurchaseScope['lifetime'];else scope.owner=value as ShopPurchaseScope['owner'];
      next.scope=scope;
    }
  }else if(field==='quantity'){
    if(value)next.quantity=value as ShopPurchasePolicy['quantity'];else delete next.quantity;
  }else if(field==='min'||field==='maxPerCheckout'){
    if(value.trim()==='')delete next[field];else next[field]=Number(value);
  }
  return Object.keys(next).length?next:undefined;
}
export function renderNeoShopPolicy(ctx:UIContext,entry:ShopEntryDef,index:number,editable:boolean):string{
  const policy=entry.purchase;
  const attrs=(key:string)=>'data-neo-shop-policy="'+key+'" data-index="'+index+'"'+(editable?'':' disabled');
  const line=(key:string,label:string,input:string)=>neoLine(ctx,'shop-policy-'+index+':'+key,label,editable?'edit':'locked',input,undefined,true);
  const pick=(key:string,label:string,value:string,options:readonly {id:string;label:string}[])=>line(key,label,neoSelectControl(ctx,attrs(key),value,options));
  const text=(key:string,label:string,value:number|undefined,placeholder:string)=>line(key,label,neoTextControl(ctx,attrs(key),String(value??''),{placeholder}));
  return '<section class="neo-fields"><h3>购买规则</h3>'
    +text('min','最少数量',policy?.min,'默认 1')+text('maxPerCheckout','单笔上限',policy?.maxPerCheckout,'默认不限')
    +pick('quantity','购买方式',policy?.quantity??'',[{id:'',label:'默认'},{id:'single',label:'仅单件'},{id:'multiple',label:'可多件'}])
    +pick('scopeLifetime','库存记录寿命',policy?.scope?.lifetime??'',[{id:'',label:'默认（当前轮次）'},{id:'global',label:'全局'},{id:'init',label:'当前轮次'}])
    +(policy?.scope?pick('scopeOwner','库存记录所属',policy.scope.owner,[{id:'shop',label:'共享商店'},{id:'spot',label:'各设施'}]):'')
    +(policy&&editable?neoAction(ctx,'清除购买规则',attrs('clear')):'')
    +renderWorkingListButton(ctx,'onPurchase','购买后一次性奖励',entry.onPurchase,!editable,true).replace('data-working-list=', 'data-domain-parent="entries" data-index="'+index+'" data-domain-nested=')
    +(entry.onPurchase!==undefined&&editable?neoAction(ctx,'清除奖励声明','data-neo-shop-policy="clear-reward" data-index="'+index+'"'):'')
    +'</section>';
}
