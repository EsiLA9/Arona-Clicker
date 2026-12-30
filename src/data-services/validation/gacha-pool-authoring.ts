import type { GachaPoolDef } from '../contracts/gacha-pool';
import { isWorldCondition } from '../registry/world-reveal-validation';

/** The stored pool must be usable by the existing ba-classic economy service.
 * Validate author references without consulting the player's unlocked roster. */
export function invalidGachaPool(pool:GachaPoolDef,field:string,scope?:{resourceIds?:ReadonlySet<string>;variantIds?:ReadonlySet<string>}):string|undefined {
  const amount=(n:number)=>typeof n==='number'&&Number.isFinite(n)&&n>=0&&(n===0||n>=0.0000005);
  if(pool.mode!=='ba-classic')return '卡池模式目前只支持经典招募。';
  if(!pool.name.trim())return '卡池名称不能为空。';
  if(!pool.currency||field==='currency'&&scope?.resourceIds?.has(pool.currency)===false||!amount(pool.costPerPull))return '招募货币或费用无效。';
  const weight=pool.rates.reduce((n,r)=>n+r.weight,0);
  if(!Number.isFinite(weight)||weight<=0||pool.rates.some(r=>!['common','rare','super_rare'].includes(r.rarity)||!Number.isFinite(r.weight)||r.weight<0))return '稀有度权重必须非负且合计大于 0。';
  if(!pool.members.length||new Set(pool.members).size!==pool.members.length||pool.members.some(id=>!id||field==='members'&&scope?.variantIds?.has(id)===false))return '至少保留一位成员，成员身份必须存在且唯一。';
  if(pool.featured&&(new Set(pool.featured).size!==pool.featured.length||pool.featured.some(id=>!id||field==='featured'&&scope?.variantIds?.has(id)===false)))return '精选成员必须是唯一、有效的角色变体。';
  if(pool.pity&&(!pool.featured?.length||!Number.isSafeInteger(pool.pity.guaranteedAt)||pool.pity.guaranteedAt<1))return '保底需要精选成员和正整数抽取次数。';
  if(pool.dupRewards&&(!Number.isSafeInteger(pool.dupRewards.shards)||pool.dupRewards.shards<0||Object.entries(pool.dupRewards.bonusResources??{}).some(([id,n])=>field==='dupRewards'&&scope?.resourceIds?.has(id)===false||!amount(n))))return '重复奖励的碎片、资源或数量无效。';
  if(pool.closeWhen!==undefined&&!isWorldCondition(pool.closeWhen))return '关闭条件无效。';
}
