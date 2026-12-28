// @vitest-environment happy-dom
import {describe,expect,it} from 'vitest';
import {readFileSync} from 'node:fs';
import {svgDataUrl} from '../../../src/data-services/builtin-svg';
import {areaFallback,spotFallback,enhancementFallback,fallbackArtCatalog,renderFallbackArt,renderFallbackIconSlot,renderPreparedFallback} from '../../../src/ui/components/world/entity-fallback-art';
import {GameInstance} from '../../../src/arona-clicker/runtime/runtime-game-instance';
import {defaultDatapack} from '../../../src/arona-clicker/content/default-datapack';
import {UIController} from '../../../src/ui/controller/controller';
import {createNextUIContext,createUIContext} from '../../../src/ui/runtime/context';
import {ConsumerThemeCache} from '../../../src/ui/presentation/next-consumer-bindings';
import {buildNextAreaModel} from '../../../src/ui/components/world/next-area-model';
import type {NextVisualLayer,NextVisualStack} from '../../../src/ui/components/world/next-visual-layers';
import {applyNextVisualLayerPaint,prepareNextVisualLayerPaint,refreshNextVisualLayerTint} from '../../../src/ui/workspace/next-visual-layer-paint';
import {NextAreaVisualRuntime} from '../../../src/ui/workspace/next-area-visual';
import {isZipPicSrc,zipPathOf} from '../../../src/data-services/contracts/pic';
import '../../../src/ui/runtime/service-definitions';

describe('Next type-specific SVG fallbacks',()=>{
  it('uses semantic tags and real functions, generic names only as a last visual hint',()=>{
    expect(areaFallback({name:'教学楼',tags:[['extension:research']]})).toBe('area:research');
    expect(areaFallback({name:'某废弃泳池'})).toBe('area:ruins');
    expect(areaFallback({name:'完全无关的地点'})).toBe('area:generic');
    expect(spotFallback({name:'交易点',tags:[],functionalities:[{id:'x',kind:'shop'}]})).toBe('spot:shop');
    expect(spotFallback({name:'多用途制造机',tags:[['base:credit']],functionalities:[{id:'x',kind:'flow'},{id:'y',kind:'gacha'}]})).toBe('spot:production');
    expect(spotFallback(undefined)).toBe('spot:generic');
    expect(enhancementFallback({name:'匿名强化',effects:[],tags:[['base:field','medical']]})).toBe('enhancement:medical');
    expect(enhancementFallback({name:'匿名强化',effects:[{op:'unlockInit',target:'any',value:true}]})).toBe('enhancement:unlock');
    expect(enhancementFallback({name:'匿名强化',effects:[]},[{label:'any',entries:[{label:'flow',effects:[],flows:[{resource:'r',value:1}]}]}])).toBe('enhancement:economy');
    expect(enhancementFallback(undefined)).toBe('enhancement:generic');
    const areaKinds=new Set(defaultDatapack.areas.map(areaFallback));
    const spotKinds=new Set(defaultDatapack.spots.map(def=>spotFallback(def)));
    expect(areaKinds.size).toBeGreaterThanOrEqual(7);
    expect(spotKinds.size).toBeGreaterThanOrEqual(8);
    expect(Object.keys(fallbackArtCatalog)).toHaveLength(31);
    const markup=Object.keys(fallbackArtCatalog).map(key=>renderFallbackArt(key as keyof typeof fallbackArtCatalog)).join('');
    const template=document.createElement('template');template.innerHTML=markup;
    expect(template.content.querySelectorAll('svg[data-fallback-kind]')).toHaveLength(31);
    expect(template.content.querySelectorAll('[id], [href], image, script, foreignObject')).toHaveLength(0);
    expect(new Set([...template.content.querySelectorAll('svg')].map(svg=>svg.innerHTML)).size).toBe(31);
    // Every displayed fallback has exactly one selectable, theme-marked Pic.
    const pics=new Map((defaultDatapack.pics??[]).map(pic=>[pic.id,pic]));
    for(const picture of Object.values(fallbackArtCatalog)){
      const definition=pics.get(picture.id);
      expect(definition?.tintable).toBe(true);
      expect(definition?.role).toBe('icon');
      expect(picture.svg).toMatch(/<svg xmlns="http:\/\/www.w3.org\/2000\/svg"/);
    }

  });

  it('also colors a custom one-ink Pic inside the composed AreaHero banner',()=>{
    const src=svgDataUrl('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 8 8"><circle cx="4" cy="4" r="3"/></svg>');
    const pic={id:'custom:icon(pic):round',src,tintable:true};
    const result=renderPreparedFallback('area:office','banner',pic,src);
    expect(result).toContain('<rect data-pic-theme=""');
    expect(result).not.toContain('<circle cx="4"');
    expect(renderPreparedFallback('area:office','banner',{...pic,tintable:false},src)).toContain('<image href=');
  });

  it('uses shared artwork in the actual mounted AreaHero, the ledger and enhancement list without revealing hidden Spot types',()=>{
    localStorage.clear();
    const game=new GameInstance();game.init([structuredClone(defaultDatapack)]);
    game.inits.startNewGame('base:init:schale_office');game.storyService.resetPlayback();
    const host=document.body.appendChild(document.createElement('main')),ui=new UIController(game,host);
    try{
      ui.mount();ui.commands.stop();ui.render();
      const q=(selector:string)=>{const node=host.querySelector<HTMLElement>(selector);expect(node,selector).not.toBeNull();return node!;};
      const shell=q('[data-next-area-page]');
      expect(q('[data-next-image-part="area-cover"]').dataset.nextImageFallback).toBe('area:office');
      const areaIcon=q('[data-area="base:area:schale_main"] .next-area-entity-icon');
      expect(areaIcon.dataset.nextImagePart).toBe('area-icon:base:area:schale_main');
      expect(areaIcon.querySelector('svg[data-fallback-kind]')?.getAttribute('data-fallback-kind')).toBe('area:office');
      expect(areaIcon.querySelector('svg[data-fallback-kind]')?.getAttribute('data-fallback-pic')).toBe(fallbackArtCatalog['area:office'].id);
      const areaIconModel=buildNextAreaModel(createUIContext(game),ui.panelState);
      expect(areaIconModel.sources.find(row=>row.part==='area-icon:base:area:schale_main')?.layers).toEqual(areaIconModel.sources.find(row=>row.part==='area-cover')?.layers);
      const printer='base:spot:credit_printer';
      const ledger=q('[data-next-image-part="spot:'+printer+'"]');
      const geometry=ledger.querySelector('svg[data-fallback-kind]');
      expect(geometry?.getAttribute('data-fallback-kind')).toBe('spot:production');
      const model=buildNextAreaModel(createUIContext(game),ui.panelState);
      const hidden=model.spots.filter(row=>!row.utilityKnown);
      expect(hidden.length).toBeGreaterThan(0);
      expect(hidden.every(row=>row.fallbackArt===undefined)).toBe(true);
      for(const row of hidden)expect(host.querySelector('[data-ui-key="spot:'+row.id+'"] [data-fallback-kind]')).toBeNull();
      ui.refreshPanels(['left','right']);
      expect(q('[data-next-image-part="area-icon:base:area:schale_main"]')).toBe(areaIcon);
      expect(q('[data-next-image-part="spot:'+printer+'"]').querySelector('svg[data-fallback-kind]')).toBe(geometry);
      q('[data-area-workspace-open]').click();
      expect(q('[data-next-image-part="area-panorama"]').dataset.nextImageFallback).toBe('area:office');
      expect(q('[data-next-image-part="spot-gallery:'+printer+'"]').dataset.nextImageFallback).toBe('spot:production');
      q('[data-next-area-right] [data-next-spot-focus="'+printer+'"]').click();
      expect(q('[data-next-image-part="spot-detail:'+printer+'"]').dataset.nextImageFallback).toBe('spot:production');
      q('[data-next-area-right-tab="enh"]').click();
      expect(shell.querySelector('[data-next-enhancement-row] svg[data-fallback-kind^="enhancement:"]')).not.toBeNull();
      expect(q('[data-next-area-page]')).toBe(shell);
    }finally{ui.destroy();game.dispose();host.remove();localStorage.clear();}
  });

  it('keeps the existing Picture drawing group and placeholder identity; missing or failed image shows fallback, real image or explicit clear wins',()=>{
    const game=new GameInstance();game.init([structuredClone(defaultDatapack)]);
    game.inits.startNewGame('base:init:schale_office');game.storyService.resetPlayback();
    const input=game.colorSystem.selectThemeInput({viewId:'test-fallback',mode:'game',contentRevision:'1',sessionRevision:1});
    const ctx=createNextUIContext(game,input,undefined,undefined,undefined,new ConsumerThemeCache());
    const mount=document.body.appendChild(document.createElement('main'));mount.className='next-area-page';
    const stylesheet=document.head.appendChild(document.createElement('style'));
    stylesheet.textContent=readFileSync('src/ui/css/next-area-page.css','utf8');
    const shape={opacity:1,scale:1,rotation:0,repeat:'no-repeat',attachment:'scroll',size:'cover',position:[.5,.5],blendMode:'normal'} as const;
    const color:NextVisualLayer={...shape,key:'color',paint:{kind:'solid',color:{kind:'literal',hex:'#f2f7fb'}}};
    const picture:NextVisualLayer={...shape,key:'photo',paint:{kind:'image',picId:'pic:photo',fit:'cover',position:[.5,.5]}};
    const stack:NextVisualStack={part:'spot:sample',entity:{kind:'spot',id:'base:spot:credit_printer'},source:'cover',hostId:'card',opacity:1,cleared:false,layers:[color,picture],issues:[]};
    const make=()=>{
      const slot=document.createElement('span');slot.className='next-area-facility-symbol next-area-image-slot';
      slot.setAttribute('data-next-typed-fallback','');slot.dataset.nextImagePart=stack.part;
      slot.innerHTML='<span data-next-image-placeholder>'+renderFallbackArt('spot:production')+'</span>';
      mount.append(slot);return slot;
    };
    try{
      const failed=make(),ready=make(),cleared=make(),missing=make();
      const failurePlan=prepareNextVisualLayerPaint(ctx,stack);
      const readyPlan=prepareNextVisualLayerPaint(ctx,stack,new Map([['photo',{picId:'pic:photo',url:'data:image/png;base64,AAAA'}]]));
      applyNextVisualLayerPaint(failed,failurePlan);
      applyNextVisualLayerPaint(ready,readyPlan);
      applyNextVisualLayerPaint(cleared,prepareNextVisualLayerPaint(ctx,{...stack,cleared:true,layers:[]}));
      applyNextVisualLayerPaint(missing,prepareNextVisualLayerPaint(ctx,{...stack,source:'none',layers:[]}));
      const placeholder=(slot:HTMLElement)=>slot.querySelector<HTMLElement>('[data-next-image-placeholder]')!;
      expect(failed.hasAttribute('data-next-author-paint')).toBe(true);
      expect(failed.hasAttribute('data-next-image-ready')).toBe(false);
      expect(ready.hasAttribute('data-next-image-ready')).toBe(true);
      expect(cleared.hasAttribute('data-next-author-cleared')).toBe(true);
      expect(getComputedStyle(placeholder(missing)).display).not.toBe('none');
      expect(getComputedStyle(placeholder(failed)).display).not.toBe('none');
      expect(getComputedStyle(placeholder(ready)).display).toBe('none');
      expect(getComputedStyle(placeholder(cleared)).display).toBe('none');
      const original=placeholder(failed).firstElementChild;
      applyNextVisualLayerPaint(failed,readyPlan);
      expect(placeholder(failed).firstElementChild).toBe(original);
      expect(failed.querySelectorAll('[data-next-managed-stack]')).toHaveLength(1);
      applyNextVisualLayerPaint(failed,failurePlan);
      expect(placeholder(failed).firstElementChild).toBe(original);
      expect(failed.hasAttribute('data-next-image-ready')).toBe(false);

      const asset=fallbackArtCatalog['spot:production'];
      const svgUrl=svgDataUrl(asset.svg);
      const themeStack:NextVisualStack={...stack,layers:[{...picture,repeat:'repeat-x',size:'contain',paint:{...picture.paint,kind:'image',picId:asset.id,fit:'contain',position:[.5,.5]}}]};
      const tinted=make();
      tinted.style.setProperty('--fallback-accent','#35aacf');
      const tintPlan=prepareNextVisualLayerPaint(ctx,themeStack,new Map([['photo',{picId:asset.id,url:svgUrl}]]));
      expect(tintPlan.layers[0].tintPic?.id).toBe(asset.id);
      applyNextVisualLayerPaint(tinted,tintPlan);
      const retained=tinted.querySelector<HTMLElement>('[data-next-managed-layer]')!;
      const before=retained.style.backgroundImage;
      expect(before).not.toBe('');
      tinted.style.setProperty('--fallback-accent','#de9a31');
      refreshNextVisualLayerTint(tinted);
      expect(tinted.querySelector('[data-next-managed-layer]')).toBe(retained);
      expect(retained.style.backgroundImage).not.toBe(before);
      expect(retained.style.backgroundRepeat).toBe('repeat-x');
      expect(retained.style.backgroundSize).toBe('contain');
    }finally{stylesheet.remove();mount.remove();game.dispose();}
  });
  it('the managed fallback follows replaced asset bytes and retires to the original art when missing or failed',async()=>{
    const game=new GameInstance();game.init([structuredClone(defaultDatapack)]);
    game.inits.startNewGame('base:init:schale_office');game.storyService.resetPlayback();
    const ctx=createNextUIContext(game,game.colorSystem.selectThemeInput({viewId:'test-fallback-replace',mode:'game',contentRevision:'1',sessionRevision:1}),undefined,undefined,undefined,new ConsumerThemeCache());
    const mount=document.body.appendChild(document.createElement('main')),id='base:spot:credit_printer',part='spot:'+id;
    mount.innerHTML=renderFallbackIconSlot('spot:production','next-area-facility-symbol',{part,entity:'spot:'+id},game.pics);
    const slot=mount.firstElementChild as HTMLElement;
    const stack:NextVisualStack={part,entity:{kind:'spot',id},source:'none',hostId:'card',opacity:1,cleared:false,layers:[],issues:[]};
    const runtime=new NextAreaVisualRuntime(mount,{}, {load:async url=>!url.includes('/bad.svg')});
    const pic=fallbackArtCatalog['spot:production'],definition=game.pics.defOf(pic.id)!;
    const path=isZipPicSrc(definition.src)?zipPathOf(definition.src):definition.src;
    const flush=async()=>{for(let i=0;i<12;i++)await Promise.resolve();};
    try{
      runtime.update(ctx,{sources:[stack]},{immediate:true});
      expect(slot.querySelector('svg[data-pic-id]')?.getAttribute('data-pic-id')).toBe(pic.id);
      game.pics.register('base',[{path,url:'/replacement.png'}]);await flush();
      expect(mount.firstElementChild).toBe(slot);
      expect(slot.querySelector('img')?.getAttribute('src')).toBe('/replacement.png');
      game.pics.register('base',[{path,url:'/bad.svg'}]);await flush();
      expect(mount.firstElementChild).toBe(slot);
      expect(slot.querySelector('svg[data-pic-id]')?.getAttribute('data-pic-id')).toBe(pic.id);
    }finally{runtime.dispose();mount.remove();game.dispose();}
  });

});