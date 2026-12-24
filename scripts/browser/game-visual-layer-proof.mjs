import assert from 'node:assert/strict';
import {writeFile} from 'node:fs/promises';
import {execFileSync} from 'node:child_process';
import {enterOffice} from './editor-theme-proof.mjs';

export async function runGameVisualLayerProof(api){
  const {send,evaluate,wait,clickVisible}=api;
  const stage=process.env.ARONA_VISUAL_LAYER_STAGE??'before';
  assert.ok(/^[a-z0-9-]+$/.test(stage));
  const base='.test-artifacts/game-visual-layer-'+stage,evidence=[];
  const viewport={width:1418,height:902,deviceScaleFactor:1,mobile:false};
  const browser=await send('Browser.getVersion');
  await send('Emulation.setDeviceMetricsOverride',viewport);
  const printer='base:spot:credit_printer',slot='[data-next-image-part='+JSON.stringify('spot:'+printer)+']';
  const settle=()=>evaluate('new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))');
  const available=s=>evaluate('(()=>{const e=document.querySelector('+JSON.stringify(s)+');if(!e||e.matches(":disabled,[aria-disabled=true]"))return false;const r=e.getBoundingClientRect();return r.width>0&&r.height>0;})()');
  const read=()=>evaluate(`(()=>{
    const root=document.querySelector('[data-next-page-root]'), all=Array.from(document.querySelectorAll('[data-next-image-part]'));
    return {renderer:document.querySelector('#app')?.dataset.gamePageRenderer,route:__ui.workspaceLocation().route,area:__ui.game.state.currentAreaId,
      frames:__ui.game.state.totalFrames,rootColor:root?.style.getPropertyValue('--game-primary'),
      spotColors:Object.fromEntries(Array.from(document.querySelectorAll('.next-area-facility'),row=>[row.querySelector('[data-next-spot-focus]')?.dataset.nextSpotFocus,getComputedStyle(row).getPropertyValue('--game-primary').trim()])),
      parts:Object.fromEntries(all.map(el=>{
        const rect=el.getBoundingClientRect().toJSON(),images=[...el.querySelectorAll('img')].map(img=>({src:img.getAttribute('src')?.startsWith('data:')?'data:image':img.getAttribute('src'),width:img.naturalWidth,height:img.naturalHeight,opacity:img.style.opacity}));
        return [el.dataset.nextImagePart,{entity:el.dataset.nextImageEntity,rect,ready:el.hasAttribute('data-next-image-ready'),images,
          stackOpacity:el.querySelector('[data-next-managed-stack]')?.style.opacity??null,paint:el.hasAttribute('data-next-author-paint'),cleared:el.hasAttribute('data-next-author-cleared'),
          descendants:Array.from(el.querySelectorAll('[data-next-managed-layer]')).map(n=>({tag:n.tagName,key:n.dataset.nextManagedLayer,kind:n.dataset.nextLayerKind,pic:n.dataset.nextLayerPic??null,url:n.dataset.nextLayerUrl?.startsWith('data:')?'data:image':n.dataset.nextLayerUrl??null,style:n.getAttribute('style'),fill:getComputedStyle(n).backgroundColor,opacity:getComputedStyle(n).opacity,position:getComputedStyle(n).backgroundPosition,size:getComputedStyle(n).backgroundSize,repeat:getComputedStyle(n).backgroundRepeat,blend:getComputedStyle(n).mixBlendMode,transform:getComputedStyle(n).transform}))}];
      }))};
  })()`);
  async function capture(name){
    await settle();
    const state=await read(),file=base+'-'+name+'.png';
    const image=await send('Page.captureScreenshot',{format:'png',captureBeyondViewport:false});
    await writeFile(file,Buffer.from(image.data,'base64'),{flag:'wx'});
    const part=state.parts['spot:'+printer];
    let rgb=null;
    if(part){
      const x=Math.round(part.rect.x+part.rect.width/2),y=Math.round(part.rect.y+part.rect.height/2);
      // Sample the actual Chrome PNG, not a separately generated canvas render.
      rgb=await evaluate(`(async()=>{const bitmap=new Image();bitmap.src='data:image/png;base64,${image.data}';await bitmap.decode();const c=document.createElement('canvas');c.width=bitmap.naturalWidth;c.height=bitmap.naturalHeight;const g=c.getContext('2d');g.drawImage(bitmap,0,0);return Array.from(g.getImageData(${x},${y},1,1).data);})()`);
    }
    evidence.push({name,file,rgb,...state});console.log('LAYER',name,JSON.stringify({rgb,parts:Object.fromEntries(Object.entries(state.parts).map(([k,v])=>[k,{images:v.images.length,descendants:v.descendants.length}]))}));
    return {rgb,state};
  }
  await enterOffice(api);
  await clickVisible('#theme-palette-btn');await clickVisible('[data-theme-lab]');await clickVisible('.theme-lab [data-pipeline=next]');await clickVisible('.theme-lab [data-close]');
  for(let i=0;i<100;i++){
    if(await available('[data-area-workspace-open]')&&!await evaluate('__ui.game.story.isBlockingMovement()'))break;
    for(const action of ['[data-story-choice]:not([disabled])','[data-send]:not([disabled])']){
      if(!await available(action))continue;
      if(action.includes('data-send')&&await evaluate('document.querySelector("[data-send]")?.classList.contains("idle")'))break;
      await clickVisible(action);break;
    }
    await new Promise(r=>setTimeout(r,250));
  }
  await clickVisible('[data-area-workspace-open]');
  if(stage==='position'){
    const key='area:base:area:schale_main';
    const layer='[data-next-image-part="area-panorama"] [data-next-managed-layer][data-next-layer-pic="base:icon(pic):layer_fixture_campus"]';
    const selector=JSON.stringify(layer);
    const choose=async option=>{
      assert.ok(await evaluate('__ui.commands.setEntityPresentationSelection('+JSON.stringify(key)+','+JSON.stringify(option)+')'));
      await settle();
    };
    await choose('layer-position');
    await wait(()=>evaluate('!!document.querySelector('+selector+')?.dataset.nextLayerPic'),'position layer ready');
    // Only set the actual host geometry; remove captions/gradient overlay from the
    // screenshot so the real painter's image bounds can be sampled directly.
    await evaluate(`(()=>{
      const css=document.createElement('style');css.id='__positionProof';
      css.textContent='.next-area-page .next-area-mast{width:400px!important;height:150px!important;min-height:0!important;box-sizing:border-box!important;border:0!important;padding:0!important;border-radius:0!important}.next-area-page .next-area-mast::after,.next-area-page .next-area-mast-caption,.next-area-page .next-area-mast-tools{display:none!important}';
      document.head.append(css);
      const node=document.querySelector(${selector}), url=node.dataset.nextLayerUrl, decode=HTMLImageElement.prototype.decode;
      window.__positionProof={node,url,decode,decodeCount:0};
      HTMLImageElement.prototype.decode=function(...args){if(this.src===url)window.__positionProof.decodeCount++;return decode.apply(this,args)};
    })()`);
    const probe=async(name,width,x,y)=>{
      await settle();
      const receipt=await evaluate(`(()=>{const n=document.querySelector(${selector}),r=n.getBoundingClientRect().toJSON(),c=getComputedStyle(n);return{rect:r,position:c.backgroundPosition,size:c.backgroundSize,identity:n===window.__positionProof.node,urlUnchanged:n.dataset.nextLayerUrl===window.__positionProof.url,decodeCount:window.__positionProof.decodeCount,ready:n.closest('[data-next-image-part]').hasAttribute('data-next-image-ready')}})()`);
      assert.ok(Math.abs(receipt.rect.width-width)<.1,'actual width was '+receipt.rect.width);
      assert.equal(receipt.size,'100px 100px');assert.ok(receipt.ready&&receipt.identity&&receipt.urlUnchanged);
      const file=base+'-'+name+'.png',image=await send('Page.captureScreenshot',{format:'png',captureBeyondViewport:false});
      await writeFile(file,Buffer.from(image.data,'base64'),{flag:'wx'});
      const {rect:r}=receipt;
      const bounds=await evaluate(`(async()=>{const i=new Image();i.src='data:image/png;base64,${image.data}';await i.decode();const c=document.createElement('canvas');c.width=i.naturalWidth;c.height=i.naturalHeight;const g=c.getContext('2d');g.drawImage(i,0,0);const w=${Math.round(r.width)},h=${Math.round(r.height)},data=g.getImageData(${Math.round(r.x)},${Math.round(r.y)},w,h).data;let x0=w,y0=h,x1=-1,y1=-1;for(let y=0;y<h;y++)for(let x=0;x<w;x++){const p=(y*w+x)*4;if(data[p]>245&&data[p+1]<8&&data[p+2]<8){x0=Math.min(x0,x);y0=Math.min(y0,y);x1=Math.max(x1,x);y1=Math.max(y1,y)}}return{x0,y0,x1,y1}})()`);
      assert.ok(Math.abs(bounds.x0-x)<=1&&Math.abs(bounds.y0-Math.max(y,0))<=1&&Math.abs(bounds.x1-(x+99))<=1&&Math.abs(bounds.y1-(y+99))<=1,'wrong painted bounds '+JSON.stringify(bounds));
      evidence.push({name,file,...receipt,bounds});console.log('POSITION',name,JSON.stringify({...receipt,bounds}));
    };
    await probe('01-400px',400,150,12);
    await evaluate(`document.querySelector('.next-area-mast').style.setProperty('width','500px','important')`);
    await probe('02-500px',500,200,12);
    await choose('layer-position-moved');await wait(()=>evaluate('getComputedStyle(document.querySelector('+selector+')).backgroundPosition==="25% -4px"'),'moved layer position');
    await probe('03-moved',500,100,-4);
    assert.equal(evidence.at(-1).decodeCount,0,'position change redecoded actual image');
    await evaluate('HTMLImageElement.prototype.decode=window.__positionProof.decode;delete window.__positionProof;document.querySelector("#__positionProof").remove()');
    assert.equal(api.watched.filter(r=>r.exceptionDetails).length,0,'uncaught exception');
    await writeFile(base+'.json',JSON.stringify({stage,version:execFileSync('git',['rev-parse','HEAD'],{encoding:'utf8'}).trim(),browser,viewport,fixture:'authored mixed position through real Next AreaHero; test CSS fixes only host geometry/visibility of captions; pixel bounds from Chrome PNG; actual layer ID and image decode retained',evidence},null,2),{flag:'wx'});
    return;
  }
  if(stage==='decorative'){
    // Actual authored selection through canonical commands; this fixture intentionally
    // has no corresponding player picker in Next yet.
    for(const key of ['area:base:area:schale_main','spot:'+printer]){
      const accepted=await evaluate('__ui.commands.setEntityPresentationSelection('+JSON.stringify(key)+',"layer-decorative")');
      assert.ok(accepted,'decorative presentation selection refused: '+key);
    }
    await wait(async()=>{
      const state=await read();
      return ['area-cover','area-panorama','spot:'+printer].every(part=>{
        const layers=state.parts[part]?.descendants??[];
        return layers.length===5&&layers.filter(l=>l.pic?.includes('layer_decorative_')).length===3;
      });
    },'three decorative layer stacks not ready',7000);
    const result=await capture('01-campus-detail');
    for(const part of ['area-cover','area-panorama','spot:'+printer]){
      const layers=result.state.parts[part].descendants;
      const grid=layers.find(l=>l.pic?.includes('layer_decorative_grid')),petals=layers.find(l=>l.pic?.includes('layer_decorative_petals'));
      const light=layers.find(l=>l.kind==='gradient');
      assert.ok(grid&&petals&&light,'required decorative layers missing');
      assert.equal(grid.repeat,'repeat');assert.equal(grid.size,'36px 36px');
      assert.equal(grid.blend,'multiply');assert.equal(light.blend,'screen');
      assert.ok(Math.abs(Number(grid.opacity)-.24)<.01&&Math.abs(Number(petals.opacity)-.9)<.01);
      assert.notEqual(petals.transform,'none','declared petal rotation not applied');
    }
    await clickVisible('[data-area-workspace-leave]');
    await wait(()=>evaluate('!!document.querySelector(".chat-stream")'),'returned chat');
    await capture('02-campus-chat');
    assert.equal(api.watched.filter(r=>r.exceptionDetails).length,0,'uncaught exception');
    await writeFile(base+'.json',JSON.stringify({stage,version:execFileSync('git',['rev-parse','HEAD'],{encoding:'utf8'}).trim(),browser,viewport,
      fixture:'test-only deterministic campus/transparent tiled grid/petals SVG + paper/reflection; authored entity variants selected by canonical command, actual screenshot and CSS',evidence},null,2),{flag:'wx'});
    return;
  }
  if(stage==='before')await wait(()=>evaluate('Array.from(document.querySelectorAll('+JSON.stringify(slot+' img')+')).some(i=>i.naturalWidth>0)'),'actual printer image failed to load');
  else await wait(()=>evaluate('document.querySelectorAll('+JSON.stringify(slot+' [data-next-managed-layer][data-next-layer-pic]')+').length>=3'),'all three actual image layers must be ready');
  await new Promise(r=>setTimeout(r,350));
  const initial=await capture('01-five-authored-layers');
  if(stage==='before'){
    assert.equal(initial.state.parts['spot:'+printer].images.length,1,'expected known single-winner implementation at baseline');
  } else {
    const near=(actual,expect,tol=12)=>expect.every((v,i)=>Math.abs(actual[i]-v)<=tol);
    assert.ok(near(initial.rgb,[0,0,255]),'five layer composition top pixel is not blue plate');
    const first=initial.state.parts['spot:'+printer];assert.equal(first.descendants.length,5,'five authored layers must coexist');assert.equal(first.descendants.filter(l=>l.pic).length,3);
    for(const part of ['area-cover','area-panorama'])assert.equal(initial.state.parts[part].descendants.length,5,part+' did not compose five layers');
    await evaluate(`window.__layerNodes={root:document.querySelector('[data-next-page-root]'),row:document.querySelector('[data-next-area-right] [data-next-spot-focus="base:spot:credit_printer"]'),layers:Array.from(document.querySelectorAll('[data-next-image-part="spot:base:spot:credit_printer"] [data-next-managed-layer]'))};true`);
    const change=async option=>{
      const key='spot:'+printer;
      const accepted=await evaluate(option===null?'__ui.commands.clearEntityPresentationSelection('+JSON.stringify(key)+')':'__ui.commands.setEntityPresentationSelection('+JSON.stringify(key)+','+JSON.stringify(option)+')');
      assert.ok(accepted,'fixture authored presentation command refused: '+option);
      await settle();await new Promise(r=>setTimeout(r,450));
    };
    await change('layer-half');
    const half=await capture('02-half-petals');assert.ok(near(half.rgb,[0,128,128]),'50% blue over green composition does not match expected');
    await change('layer-recolor');const colored=await capture('02b-local-color-and-half');assert.ok(near(colored.rgb,[0,128,128]));
    assert.notEqual(colored.state.spotColors[printer],half.state.spotColors[printer],'actual authored local recolor did not apply');
    assert.equal(colored.state.spotColors['base:spot:comms_terminal'],half.state.spotColors['base:spot:comms_terminal'],'local recolor escaped its owner');assert.equal(colored.state.rootColor,half.state.rootColor);
    await change('layer-reorder');const reordered=await capture('03-grid-last');assert.ok(near(reordered.rgb,[0,255,0]),'layer order did not change visible result');
    await change('layer-remove');const removed=await capture('04-remove-petals');assert.ok(near(removed.rgb,[0,255,0]),'removed upper image still covered grid');
    const retained=await evaluate(`({root:window.__layerNodes.root.isConnected,row:window.__layerNodes.row.isConnected,remaining:window.__layerNodes.layers.map(n=>n.isConnected)})`);
    assert.ok(retained.root&&retained.row,'layer reorder/removal changed business nodes');
    evidence.push({name:'retained-layer-identities',retained});
    await change('layer-empty');const empty=await capture('05-explicit-empty');
    assert.ok(empty.state.parts['spot:'+printer].cleared,'explicit empty did not clear the owned stack');
    await change('layer-group-half');const groupHalf=await capture('05b-group-half');
    const mix=empty.rgb.slice(0,3).map((v,i)=>Math.round(v*.5+[0,0,255][i]*.5));
    assert.ok(near(groupHalf.rgb,mix,15),'group alpha incorrectly transmitted occluded bottom layers');
    await change(null);await capture('06-restored');
    const register=(id,src)=>evaluate('__visualPicFixture('+JSON.stringify('base:icon(pic):layer_fixture_'+id)+','+JSON.stringify(src)+')');
    await register('petals','/__visual-runtime-fixture__/bad-petals.svg');
    await new Promise(r=>setTimeout(r,600));const failed=await capture('07-bad-petals');
    assert.ok(near(failed.rgb,[0,255,0]),'failed decoration did not reveal unaffected sibling');
    await register('petals','/__visual-runtime-fixture__/petals-blue.svg');
    await new Promise(r=>setTimeout(r,600));const recovery=await capture('08-recovery');
    assert.ok(near(recovery.rgb,[66,101,168]),'restored upper Pic was not painted');
    const requests=await evaluate('fetch("/__visual-runtime-fixture__/stats").then(r=>r.json())');
    assert.equal(requests['petals-blue.svg'],1,'same address reused by cover/panorama/facility generated duplicate network requests');
    evidence.push({name:'shared-layer-url',requests});
    await register('petals','/__visual-runtime-fixture__/late-petals-green.svg?delay=900');
    await register('petals','/__visual-runtime-fixture__/petals-blue.svg');
    await new Promise(r=>setTimeout(r,1050));
    const latest=await capture('09-latest-layer');assert.ok(near(latest.rgb,[66,101,168]),'late prior Pic response overwrote current layer');
    assert.ok(await evaluate('window.__layerNodes.root.isConnected&&window.__layerNodes.row.isConnected'),'dynamic picture update replaced business elements');
  }
  assert.equal(api.watched.filter(r=>r.exceptionDetails).length,0,'uncaught exception');
  await writeFile(base+'.json',JSON.stringify({stage,version:execFileSync('git',['rev-parse','HEAD'],{encoding:'utf8'}).trim(),browser,viewport,
    fixture:'actual default-datapack adoption via isolated Vite transform; five authored paper/campus/light/grid/petals layers and authored variants; actual page PNG pixel samples',evidence},null,2),{flag:'wx'});
}
