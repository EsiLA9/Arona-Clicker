// @vitest-environment happy-dom
import {expect,it,vi} from 'vitest';
import {GameInstance} from '../../../src/arona-clicker/runtime/runtime-game-instance';
import {defaultDatapack} from '../../../src/arona-clicker/content/default-datapack';
import {createNextUIContext} from '../../../src/ui/runtime/context';
import {ConsumerThemeCache} from '../../../src/ui/presentation/next-consumer-bindings';
import type {NextVisualLayer,NextVisualStack} from '../../../src/ui/components/world/next-visual-layers';
import {applyNextVisualLayerPaint,clearNextVisualLayerPaint,nextVisualLayerPaintChanged,prepareNextVisualLayerPaint,resolveNextVisualLayerScheme} from '../../../src/ui/workspace/next-visual-layer-paint';

const shape={opacity:1,scale:1,rotation:0,repeat:'no-repeat',attachment:'scroll',size:'cover',position:[.5,.5],blendMode:'normal'} as const;
const layer=(key:string,paint:NextVisualLayer['paint'],styles:Partial<NextVisualLayer>={}):NextVisualLayer=>({...shape,key,paint,...styles});
const solid=(hex:string):NextVisualLayer['paint']=>({kind:'solid',color:{kind:'literal',hex}});
const image=(picId:string):NextVisualLayer['paint']=>({kind:'image',picId,fit:'cover',position:[.5,.5]});
const areaId='base:area:schale_main';
function fixture(){
  const game=new GameInstance();game.init([structuredClone(defaultDatapack)]);game.inits.startNewGame('base:init:schale_office');
  game.storyService.resetPlayback();
  const input=game.colorSystem.selectThemeInput({viewId:'test-layer-paint',mode:'game',contentRevision:'1',sessionRevision:1});
  const ctx=createNextUIContext(game,input,undefined,undefined,undefined,undefined,new ConsumerThemeCache());
  const stack=(layers:NextVisualLayer[],extra:Partial<NextVisualStack>={}):NextVisualStack=>({
    part:'area-cover',entity:{kind:'area',id:areaId},source:'cover',hostId:'left.panel',opacity:.5,cleared:false,layers,issues:[],...extra,
  });
  return {game,ctx,stack};
}
it('author group and individual paint are independent, safe and ordered; reorder keeps real owned elements',()=>{
  const {game,ctx,stack}=fixture();
  const slot=document.createElement('span');slot.innerHTML='<span data-next-image-placeholder>neutral</span><button>content not owned</button>';
  const placeholder=slot.firstElementChild,button=slot.querySelector('button');
  try{
    const paper=layer('paper',solid('#0000ff'));
    const grid=layer('grid',image('pic:grid'),{opacity:.6,scale:1.3,rotation:14,position:[.25,.7],repeat:'repeat',size:'12px 8px',attachment:'fixed',blendMode:'multiply'});
    const red=layer('red',solid('#ff0000'),{size:'50% 30%',position:[0,1],blendMode:'screen'});
    const light=layer('light',{kind:'gradient',geometry:{kind:'linear',angle:45},stops:[{at:0,color:{kind:'literal',hex:'#00000000'}},{at:1,color:{kind:'role',role:'primary'}}]},{opacity:.3});
    const authored=stack([paper,grid,red,light],{roles:{primary:{kind:'literal',hex:'#e50203'}}});
    const bad=new Map([['grid',{picId:'pic:grid',url:'javascript:alert(0)'}]]);
    const pending=prepareNextVisualLayerPaint(ctx,authored,bad);
    expect(pending.hasImage).toBe(false);expect(pending.layers.map(l=>l.key)).toEqual(['paper','red','light']);
    expect(pending.layers[2].styles['background-image']).toContain('229, 2, 3');
    expect(applyNextVisualLayerPaint(slot,pending)).toBe(true);
    expect(slot.hasAttribute('data-next-author-paint')).toBe(true);
    expect(slot.hasAttribute('data-next-image-ready')).toBe(false);
    const group=slot.querySelector<HTMLElement>('[data-next-managed-stack]')!;
    const paperNode=group.children[0],redNode=group.children[1],lightNode=group.children[2];
    expect(group.style.opacity).toBe('0.5');
    expect(group.getAttribute('aria-hidden')).toBe('true');
    const ready=new Map([['grid',{picId:'pic:grid',url:'data:image/png;base64,AAAA'}]]);
    const plan=prepareNextVisualLayerPaint(ctx,authored,ready);
    expect(plan.hasImage).toBe(true);expect(plan.opacity).toBe(.5);expect(plan.layers.map(l=>l.key)).toEqual(['paper','grid','red','light']);
    const gridPaint=plan.layers[1].styles;
    expect(gridPaint['background-size']).toBe('12px 8px');expect(gridPaint['background-position']).toBe('25% 70%');
    expect(gridPaint['background-repeat']).toBe('repeat');expect(gridPaint['mix-blend-mode']).toBe('multiply');
    expect(gridPaint['background-attachment']).toBe('scroll');
    expect(gridPaint.opacity).toBe('0.6');expect(gridPaint.transform).toBe('scale(1.3) rotate(14deg)');
    expect(plan.layers[2].styles['background-image']).toContain('linear-gradient');
    expect(plan.layers[2].styles['background-color']).toBe('transparent');
    expect(applyNextVisualLayerPaint(slot,plan)).toBe(true);
    expect(group.children[0]).toBe(paperNode);expect(group.children[2]).toBe(redNode);expect(group.children[3]).toBe(lightNode);
    const gridNode=group.children[1] as HTMLElement;
    expect(gridNode.dataset.nextLayerPic).toBe('pic:grid');
    expect(gridNode.dataset.nextLayerUrl).toBe('data:image/png;base64,AAAA');
    expect(group.querySelector('img')).toBeNull();expect(slot.hasAttribute('data-next-image-ready')).toBe(true);
    expect(nextVisualLayerPaintChanged(slot,plan)).toBe(false);
    const unchangedPaper=vi.spyOn((paperNode as HTMLElement).style,'setProperty');
    const reordered=prepareNextVisualLayerPaint(ctx,stack([light,{...grid,opacity:.8},paper,red],{roles:authored.roles}),ready);
    applyNextVisualLayerPaint(slot,reordered);
    expect(unchangedPaper).not.toHaveBeenCalled();unchangedPaper.mockRestore();
    expect([...group.children]).toEqual([lightNode,gridNode,paperNode,redNode]);expect(gridNode.style.opacity).toBe('0.8');
    expect(slot.firstElementChild).toBe(placeholder);expect(slot.querySelector('button')).toBe(button);
    const captured=resolveNextVisualLayerScheme(ctx,authored);
    const changed=prepareNextVisualLayerPaint(ctx,{...authored,roles:{primary:{kind:'literal',hex:'#00ff00'}}},ready,captured);
    expect(changed.layers[3].styles['background-image']).toBe(plan.layers[3].styles['background-image']);
    // A different source may legitimately reuse the same layer ID.
    applyNextVisualLayerPaint(slot,prepareNextVisualLayerPaint(ctx,{...authored,source:'other'},ready));
    expect(group.children[0]).not.toBe(paperNode);
    clearNextVisualLayerPaint(slot);
    expect(slot.querySelector('[data-next-managed-stack]')).toBeNull();
    expect(slot.hasAttribute('data-next-author-paint')).toBe(false);expect(slot.firstElementChild).toBe(placeholder);
  }finally{game.dispose();}
});
it('explicit clear uses neutral base, absent/failed image keeps geometry, translucent authored paint suppresses it',()=>{
  const {game,ctx,stack}=fixture();
  const slot=document.createElement('span');
  try{
    const empty=prepareNextVisualLayerPaint(ctx,stack([],{source:'none'}));
    applyNextVisualLayerPaint(slot,empty);
    expect(slot.hasAttribute('data-next-author-cleared')).toBe(false);
    const missing=prepareNextVisualLayerPaint(ctx,stack([layer('missing',image('pic:missing'))]));
    applyNextVisualLayerPaint(slot,missing);
    expect(slot.hasAttribute('data-next-author-paint')).toBe(false);
    const transparent=prepareNextVisualLayerPaint(ctx,stack([layer('overlay',solid('#ffffff66'))]));
    applyNextVisualLayerPaint(slot,transparent);
    expect(slot.hasAttribute('data-next-author-paint')).toBe(true);
    expect(slot.hasAttribute('data-next-image-ready')).toBe(false);
    const cleared=prepareNextVisualLayerPaint(ctx,stack([],{cleared:true}));
    applyNextVisualLayerPaint(slot,cleared);
    expect(slot.hasAttribute('data-next-author-cleared')).toBe(true);
    expect(slot.hasAttribute('data-next-author-paint')).toBe(false);
    expect(slot.querySelector('[data-next-managed-stack]')).toBeNull();
  }finally{game.dispose();}
});

it('updates mixed-unit position without replacing the named picture or changing its scale origin',()=>{
  const {game,ctx,stack}=fixture();
  const slot=document.createElement('span');
  try{
    const photo=layer('photo',image('pic:photo'),{size:'100px 60px',position:[.5,'12px'],scale:1.2,rotation:4});
    const ready=new Map([['photo',{picId:'pic:photo',url:'data:image/png;base64,AAAA'}]]);
    const prepared=prepareNextVisualLayerPaint(ctx,stack([photo]),ready);
    expect(prepared.layers[0].styles['background-position']).toBe('50% 12px');
    expect(prepared.layers[0].styles['background-size']).toBe('100px 60px');
    expect(prepared.layers[0].styles.transform).toBe('scale(1.2) rotate(4deg)');
    applyNextVisualLayerPaint(slot,prepared);
    const node=slot.querySelector<HTMLElement>('[data-next-managed-layer]')!;
    const writes=vi.spyOn(node.style,'setProperty');
    const changed=prepareNextVisualLayerPaint(ctx,stack([{...photo,position:['-2.5px',.75]}]),ready);
    applyNextVisualLayerPaint(slot,changed);
    expect(slot.querySelector('[data-next-managed-layer]')).toBe(node);
    expect(writes.mock.calls).toEqual([['background-position','-2.5px 75%']]);
    expect(node.dataset.nextLayerPic).toBe('pic:photo');
    expect(node.dataset.nextLayerUrl).toBe(ready.get('photo')!.url);
  }finally{game.dispose();}
});
