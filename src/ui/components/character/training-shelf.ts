import {tripCardThemeSummary} from '../map/field-trip-page';
export type TrainingCopy={keys:string[];label:string;name:string;description:string;levels:{grade:string;effect:string}[];current:number;row:string;energy:string;target:string};
const copies=(tile:HTMLElement):TrainingCopy[]=>JSON.parse(tile.dataset.copies!);
const theme=(root:HTMLElement)=>root.querySelector<HTMLSelectElement>('[data-training-theme]')?.value??'';

function paint(node:HTMLElement,copy:TrainingCopy,level:number,family:string){
  const name=node.querySelector<HTMLElement>('.trip-card-name')!;
  name.textContent=name.title=copy.name;
  const description=node.querySelector<HTMLElement>('.preview-copy')!;
  description.textContent=description.title=copy.description;
  const effect=node.querySelector<HTMLElement>('.trip-card-effect')!,rank=copy.levels[level];
  node.dataset.grade=rank.grade;
  node.querySelector<HTMLElement>('.trip-card-face')!.dataset.grade=rank.grade;
  node.querySelector('.trip-card-band b')!.textContent=rank.grade;
  effect.title=rank.effect;
  effect.textContent=effect.title.split(' / ')[0];
  const cost=node.querySelector<HTMLElement>('.trip-card-cost')!;
  cost.setAttribute('aria-label',copy.energy+' '+(cost.textContent?.slice(1)||'0'));
  const row=node.querySelector<HTMLElement>('.training-rank-badge')!;row.textContent=copy.row;row.hidden=copy.row==='通用';
  const type=node.querySelector<HTMLElement>('.training-card-themes')!,target=node.querySelector<HTMLElement>('.trip-card-target')!;
  type.textContent=type.title=family;target.textContent=target.title=copy.target;
}

const projection=(tile:HTMLElement)=>JSON.stringify([tile.dataset.copies,tile.querySelector('.training-affinity')?.textContent,tile.querySelector('.preview-source')?.textContent]);
function close(root:HTMLElement){
  const zoom=root.querySelector<HTMLElement>('.training-zoom');
  if(zoom){zoom.hidden=true;delete zoom.dataset.cardKey;delete zoom.dataset.cardProjection;}
  root.querySelector('.training-card[aria-expanded=true]')?.setAttribute('aria-expanded','false');
}

export function refreshTrainingShelf(root:HTMLElement,preservePreview=false){
  const zoom=root.querySelector<HTMLElement>('.training-zoom');
  const key=preservePreview&&zoom&&!zoom.hidden?zoom.dataset.cardKey:undefined;
  let retained=false;
  if(!key)close(root);
  const filter=(key:string)=>root.querySelector<HTMLSelectElement>('[data-training-'+key+'-filter]')?.value;
  const id=theme(root),row=filter('row'),art=filter('effect'),kind=filter('kind');
  root.querySelectorAll<HTMLElement>('.training-card-group').forEach(group=>{
    group.hidden=!!kind&&kind!==group.dataset.trainingCardKind;
    let count=0;
    group.querySelectorAll<HTMLElement>('.training-card').forEach(tile=>{
      const copy=copies(tile).find(c=>c.keys.includes(id));
      tile.hidden=!copy||!!art&&tile.dataset.trainingCardArt!==art||!!row&&tile.dataset.trainingCardRow!==row;
      if(copy&&!tile.hidden){paint(tile,copy,copy.current,id?tripCardThemeSummary([id]):tile.dataset.trainingFamily!);count++;}
      // A retained render must not throw away a still-current card or its local trial rank.
      const keep=!!key&&!group.hidden&&!tile.hidden&&tile.dataset.uiKey===key&&projection(tile)===zoom?.dataset.cardProjection;
      tile.setAttribute('aria-expanded',String(keep));
      if(keep)retained=true;
    });
    group.querySelector('h4 small')!.textContent=count+' 张';
    group.querySelector<HTMLElement>('.training-empty')!.hidden=count>0;
  });
  if(key&&!retained)close(root);
}

export function bindTrainingShelf(root:HTMLElement){
  const shelf=root.querySelector<HTMLElement>('.training-card-shelf')!;
  const zoom=shelf.querySelector<HTMLElement>('.training-zoom')!;
  const preview=zoom.querySelector<HTMLButtonElement>('[data-preview-level]')!;
  let options:TrainingCopy[]=[],index=0,level=0,lastWheel=-Infinity;
  function display(){
    const copy=options[index];
    level=Math.min(level,copy.levels.length-1);
    paint(preview,copy,level,tripCardThemeSummary(copy.keys)||preview.dataset.trainingFamily!);
    const rank=copy.levels[level];
    preview.dataset.previewing=String(level!==copy.current);
    preview.querySelector('.trip-card-effect')!.textContent=rank.effect;
    const next=copy.levels[(level+1)%copy.levels.length];
    preview.setAttribute('aria-disabled',String(copy.levels.length<2));
    preview.title=copy.levels.length>1?('点击或滚轮向上试算 '+next.grade+' 阶，向下反向；不修改当前学生属性'):'固定效果，没有其他已定义等级';
    preview.querySelector<HTMLElement>('.trip-card-band b')!.title=(level!==copy.current?'预览等级：':'当前等级：')+(rank.grade||'固定');
  }
  function cycle(step:number){
    const count=options[index]?.levels.length??0;
    if(zoom.hidden||count<2)return;
    level=(level+step+count)%count;display();
  }
  function wheel(event:WheelEvent){
    if(zoom.hidden||!event.deltaY||event.ctrlKey||event.metaKey||!(options[index]?.levels.length>1))return;
    event.preventDefault();event.stopPropagation();
    const now=performance.now();
    if(now-lastWheel<100)return; // one step per wheel burst, not every trackpad delta
    lastWheel=now;cycle(event.deltaY<0?1:-1);
  }
  function click(event:MouseEvent){
    if(!(event.target instanceof Element))return;
    const target=event.target;
    const tile=target.closest<HTMLElement>('.training-card');
    if(tile&&shelf.contains(tile)){
      close(root);
      tile.setAttribute('aria-expanded','true');
      const all=copies(tile);
      const themed=all.filter(c=>c.keys.some(Boolean));
      options=themed.length?themed:all;
      index=Math.max(0,options.findIndex(c=>c.keys.includes(theme(root))));level=options[index].current;lastWheel=-Infinity;
      zoom.dataset.cardKey=tile.dataset.uiKey;
      zoom.dataset.cardProjection=projection(tile);
      preview.replaceChildren(...Array.from(tile.children,n=>n.cloneNode(true)));
      for(const key of ['grade','stat','secondary','trainingFamily'])preview.dataset[key]=tile.dataset[key];
      const tilt=(Math.random()<.5?-1:1)*(2+Math.random()*3);
      zoom.style.setProperty('--tilt',tilt+'deg');
      zoom.querySelectorAll<HTMLButtonElement>('[data-turn]').forEach(b=>b.hidden=options.length<2);
      display();zoom.hidden=false;
      const a=tile.getBoundingClientRect(),b=shelf.getBoundingClientRect();
      const place=(n:number,size:number,total:number)=>Math.max(0,Math.min(total-size,n-size/2))+'px';
      zoom.style.left=place(a.left+a.width/2-b.left,zoom.offsetWidth,shelf.clientWidth);
      zoom.style.top=place(a.top+a.height/2-b.top,zoom.offsetHeight,shelf.clientHeight);
      if(zoom.animate&&!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches){
        const dest=preview.getBoundingClientRect();
        const dx=a.left+a.width/2-dest.left-dest.width/2,dy=a.top+a.height/2-dest.top-dest.height/2;
        zoom.getAnimations?.().forEach(animation=>animation.cancel());
        const animation=zoom.animate([{transform:`translate(${dx}px,${dy}px) scale(${a.width/Math.max(1,preview.offsetWidth)})`},
          {transform:`rotate(${tilt}deg)`}],{duration:245,easing:'cubic-bezier(.18,.85,.25,1.12)'});
        void animation.finished.catch(()=>{});
      }
      return;
    }
    if(zoom.hidden)return;
    const turn=target.closest<HTMLElement>('[data-turn]');
    if(turn&&zoom.contains(turn)){index=(index+Number(turn.dataset.turn)+options.length)%options.length;display();}
    else if(target.closest('[data-close-preview]'))close(root);
    else if(preview.contains(target))cycle(1);
    else close(root);
  }
  const change=()=>refreshTrainingShelf(root);
  const dismiss=()=>close(root);
  const viewport=shelf.querySelector<HTMLElement>('[data-training-cards]')!;
  root.addEventListener('click',click);
  preview.addEventListener('wheel',wheel,{passive:false});
  shelf.addEventListener('change',change);
  viewport.addEventListener('scroll',dismiss);
  window.addEventListener('resize',dismiss);
  return ()=>{root.removeEventListener('click',click);preview.removeEventListener('wheel',wheel);shelf.removeEventListener('change',change);
    viewport.removeEventListener('scroll',dismiss);window.removeEventListener('resize',dismiss);};
}
