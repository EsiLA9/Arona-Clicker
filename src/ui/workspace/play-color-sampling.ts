/** Bounded, stable RGB histogram. Transparent pixels never contribute.
 * The author's confirmation stores only the chosen anchor, never these bins. */
export function samplePlayColors(pixels:Uint8ClampedArray):readonly {name:string;color:string}[]{
 const bins=new Map<number,{count:number;r:number;g:number;b:number}>();
 for(let i=0;i+3<pixels.length;i+=4){
  const r=pixels[i],g=pixels[i+1],b=pixels[i+2];if(pixels[i+3]<128)continue;
  const key=(r>>5)*64+(g>>5)*8+(b>>5),bin=bins.get(key)??{count:0,r:0,g:0,b:0};
  bin.count++;bin.r+=r;bin.g+=g;bin.b+=b;bins.set(key,bin);
 }
 const base=[...bins.entries()].sort((a,b)=>b[1].count-a[1].count||a[0]-b[0])[0]?.[1];if(!base)return [];
 const v=[base.r/base.count,base.g/base.count,base.b/base.count];
 const hex=(mix:number,target:number)=>'#'+v.map(n=>Math.round(n*(1-mix)+target*mix).toString(16).padStart(2,'0')).join('');
 return [{name:'原色',color:hex(0,0)},{name:'明亮',color:hex(.23,255)},{name:'夜间',color:hex(.42,0)}];
}
export async function samplePlayPicture(url:string,doc:Document){
 const image=doc.createElement('img');image.src=url;await image.decode();
 const canvas=doc.createElement('canvas');canvas.width=48;canvas.height=48;
 const context=canvas.getContext('2d',{willReadFrequently:true});if(!context)throw Error('无法读取图像。');
 context.drawImage(image,0,0,48,48);return samplePlayColors(context.getImageData(0,0,48,48).data);
}
