// @vitest-environment happy-dom
import {expect,it} from 'vitest';
import {PackWorkingCopies,workingFileText,type PackWorkingCopy} from '../../../src/data-services/datapack/working-copy';
import {changeWorkingMember} from '../../../src/data-services/datapack/working-members';
import {changedShopPurchase,renderNeoShopPolicy} from '../../../src/ui/workspace/neo-shop-policy';
import type {UIContext} from '../../../src/ui/runtime/context';
import type {ShopEntryDef} from '../../../src/data-services/contracts/shop';

it('edits real checkout rules and grant lists, keeps unspecified defaults and rejects unusable transaction grants',async()=>{
 const id='test:shop:a',product:ShopEntryDef={id:'product',name:'商品',offer:{type:'item',itemId:'test:item:abc',amount:1},price:{unitCosts:[]}};
 const sibling={...product,id:'other',name:'另一个商品'},shop={id,name:'Test',entries:[product,sibling]};
 const file={path:'shop.json',content:JSON.stringify({shops:[shop]})};let stored:PackWorkingCopy|undefined;
 const io={loadWorkingCopies:async()=>[stored??{baseline:[file],originalId:'base',recordId:'edit',source:'generated' as const,revision:1,changes:{}}],saveWorkingCopy:async(c:PackWorkingCopy)=>{stored=c;}};
 const copies=new PackWorkingCopies();await copies.restore(io);const get=()=>copies.get('edit')!;
 const read=(copy=get())=>JSON.parse(workingFileText(copy,file)).shops[0];
 const path={table:'shops' as const,path:file.path,id};const context={resourceIds:new Set(['credit']),itemIds:new Set(['test:item:abc'])};
 const update=(entry:ShopEntryDef)=>changeWorkingMember(copies,get(),path,{kind:'set',field:'entries',value:[entry,sibling]},context);
 const set=(field:string,value:string)=>{const entry=read().entries[0];const policy=changedShopPurchase(entry,field,value);if(policy===undefined)delete entry.purchase;else entry.purchase=policy;update(entry);};
 set('quantity','multiple');expect(read().entries[0].purchase).toEqual({quantity:'multiple'});
 set('min','2');set('maxPerCheckout','4');set('scopeLifetime','global');set('scopeOwner','spot');
 expect(read().entries[0].purchase).toEqual({quantity:'multiple',min:2,maxPerCheckout:4,scope:{lifetime:'global',owner:'spot'}});
 const before=get();expect(()=>set('quantity','single')).toThrow(/矛盾/);expect(()=>set('min','0')).toThrow(/正整数/);expect(()=>set('maxPerCheckout','1')).toThrow(/矛盾/);expect(get()).toBe(before);
 const current=read().entries[0];
 for(const bad of [{op:'addResource',target:'missing',value:1},{op:'addResource',target:'credit',value:-1},{op:'addItem',target:product.offer.type==='item'?product.offer.itemId:'',value:1.2},{op:'setResource',target:'credit',value:1},{op:'addResource',target:'credit',value:{type:'const',value:2}}]){
    expect(()=>update({...current,onPurchase:[bad]} as ShopEntryDef)).toThrow(/购买后/);expect(get()).toBe(before);
 }
 update({...current,onPurchase:[{op:'addResource',target:'credit',value:0},{op:'addItem',target:'test:item:abc',value:2}]});expect(read().entries[0].onPurchase).toHaveLength(2);
 const ctx={escapeHtml:(s:unknown)=>String(s),nameOf:(_kind:string,id:string)=>id} as UIContext;
 const root=document.createElement('div');root.innerHTML=renderNeoShopPolicy(ctx,read().entries[0],0,false);
 expect(root.querySelector<HTMLInputElement>('[data-neo-shop-policy=min]')?.disabled).toBe(true);expect(root.querySelector('[data-neo-shop-policy=clear],[data-neo-shop-policy=clear-reward]')).toBeNull();
 set('clear','');expect(read().entries[0]).not.toHaveProperty('purchase');expect(read().entries[0].onPurchase).toHaveLength(2);expect(read().entries[1]).toEqual(sibling);
 await copies.flush(get());const reopened=new PackWorkingCopies();await reopened.restore(io);expect(read(reopened.get('edit')!)).toEqual(read());
});
