/** Pure positions relative to the prepared card layer; DOM measurement and application remain at the host. */
export interface LayoutRect {left:number;top:number;right:number;bottom:number;width:number;height:number}
export interface CardSize {width:number;height:number}
export interface LayerOrigin {left:number;top:number}
export interface CardPoint {left:number;top:number}
export function operationCurrentCardPoint(host:LayoutRect,owner:LayoutRect,origin:LayerOrigin,size:CardSize,inside:boolean):CardPoint {
  const insideLeft=owner.right-origin.left-size.width-8;
  const rightLeft=owner.right-origin.left+8;
  const leftLeft=owner.left-origin.left-size.width-8;
  const rightFits=rightLeft+size.width<=host.right-origin.left-4;
  const leftFits=leftLeft>=host.left-origin.left+4;
  return {left:inside?insideLeft:rightFits?rightLeft:leftFits?leftLeft:rightLeft,
    top:inside?owner.bottom-origin.top-size.height-8:owner.top-origin.top+9};
}
export function operationAlternativeCardPlan(host:LayoutRect,origin:LayerOrigin,current:CardPoint&CardSize,cardSizes:readonly CardSize[],clearAction:boolean) {
  const gap=8;
  const cardWidth=cardSizes.length?Math.max(...cardSizes.map(size=>size.width)):112;
  const availableRight=host.right-(origin.left+current.left+current.width+gap);
  const columns=cardSizes.length>0&&availableRight>=cardWidth*2+24?2:1;
  const rows=Math.ceil(cardSizes.length/columns);
  const rowHeights=Array.from({length:rows},(_,row)=>Math.max(...cardSizes.slice(row*columns,(row+1)*columns).map(size=>size.height)));
  const width=columns*cardWidth+(columns-1)*6+16;
  const height=28+rowHeights.reduce((sum,value)=>sum+value,0)+Math.max(0,rows-1)*8+12+(clearAction?34:0);
  let left=current.left+current.width+gap;
  const minLeft=host.left-origin.left+8,maxLeft=Math.max(minLeft,host.right-origin.left-width-8);
  if(availableRight<width){const candidate=current.left-width-gap;left=candidate>=minLeft?candidate:maxLeft;}
  left=Math.max(minLeft,Math.min(left,maxLeft));
  const top=Math.max(host.top-origin.top+4,Math.min(current.top-4,host.bottom-origin.top-height-4));
  const cards=cardSizes.map((size,index)=>{const column=index%columns,row=Math.floor(index/columns);
    const rowTop=rowHeights.slice(0,row).reduce((sum,value)=>sum+value+8,0);
    return {left:left+8+column*(cardWidth+6),top:top+27+rowTop,width:cardWidth,height:size.height};});
  return {left,top,width,height,cards};
}
