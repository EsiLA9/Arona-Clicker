import {expect,it} from 'vitest';
import {operationCurrentCardPoint,operationAlternativeCardPlan} from '../../src/ui/controller/operation-card-layout-plan';
const rect=(left:number,top:number,width:number,height:number)=>({left,top,width,height,right:left+width,bottom:top+height});
it('preserves measured card coordinates, overflow clamp and alternative row layout',()=>{
 const host=rect(10,20,600,500),origin={left:10,top:20},owner=rect(100,100,180,110),size={width:112,height:62};
 expect(operationCurrentCardPoint(host,owner,origin,size,true)).toEqual({left:150,top:120});
 expect(operationCurrentCardPoint(host,owner,origin,size,false)).toEqual({left:278,top:89});
 const right=operationCurrentCardPoint(host,rect(540,180,62,90),origin,size,false);
 expect(right).toEqual({left:410,top:169});
 const plan=operationAlternativeCardPlan(host,origin,{left:150,top:120,...size},[{width:112,height:62},{width:100,height:70},{width:98,height:50}],true);
 expect(plan).toEqual({left:270,top:116,width:246,height:202,cards:[{left:278,top:143,width:112,height:62},{left:396,top:143,width:112,height:70},{left:278,top:221,width:112,height:50}]});
 const narrow=operationAlternativeCardPlan(rect(10,20,260,200),origin,{left:150,top:150,...size}, [{width:112,height:70}],false);
 expect(narrow.left).toBe(14);expect(narrow.top).toBe(86);expect(narrow.cards).toEqual([{left:22,top:113,width:112,height:70}]);
});
