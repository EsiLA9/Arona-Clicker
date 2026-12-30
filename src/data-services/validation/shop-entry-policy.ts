import type {ShopEntryDef} from '../contracts/shop';
import type {AuthoringValidationContext} from '../authoring/content-policy-types';

/** Keep author validation aligned with the purchase transaction's accepted grants. */
export function invalidShopEntryPolicy(entry:ShopEntryDef, context?:AuthoringValidationContext):string|undefined{
  const policy=entry.purchase;
  if(policy){
    const positive=(v:number)=>Number.isSafeInteger(v)&&v>=1;
    if(policy.min!==undefined&&!positive(policy.min)||policy.maxPerCheckout!==undefined&&!positive(policy.maxPerCheckout))return '购买数量限制必须为正整数。';
    const min=policy.min??1,max=policy.maxPerCheckout;
    if(max!==undefined&&min>max||policy.quantity==='single'&&min>1)return '购买数量规则互相矛盾。';
  }
  for(const effect of entry.onPurchase??[]){
    if(effect.owner!==undefined||effect.notice!==undefined||!['addResource','addItem'].includes(effect.op)||typeof effect.value!=='number'||!Number.isFinite(effect.value)||effect.value<0)return '购买后奖励仅允许非负的物品、资源常数奖励。';
    const value=effect.value;
    if(effect.op==='addItem'&&(!Number.isSafeInteger(value)||context?.itemIds?.has(effect.target)===false))return '购买后物品及数量无效。';
    if(effect.op==='addResource'&&(value>0&&value<0.0000005||context?.resourceIds?.has(effect.target)===false))return '购买后资源或数量无效。';
  }
}
