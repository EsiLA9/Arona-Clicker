import assert from 'node:assert/strict';
import {writeFile} from 'node:fs/promises';
import {execFileSync} from 'node:child_process';

export async function runGameAtlasProof(api){
 const {send,evaluate,wait,clickVisible}=api,q=JSON.stringify,stage=process.env.ARONA_ATLAS_STAGE??'after';assert.match(stage,/^[a-z0-9-]+$/);
 const prefix='.test-artifacts/game-atlas-'+stage,evidence=[],browser=await send('Browser.getVersion'),wide={width:1418,height:902,deviceScaleFactor:1,mobile:false},small={...wide,width:1280,height:720},office='base:init:schale_office',theme='base:init:theme_showcase';
 const report={stage,browser,viewports:[wide,small],version:execFileSync('git',['rev-parse','HEAD'],{encoding:'utf8'}).trim(),method:'actual isolated Base /game; real native pointer and UI actions only, no state injection. HUD baseline probe is a temporary zero-size inline span removed before screenshots.',evidence,comparisons:[]};
 const graph='[data-selector-graph-viewport]',view=id=>'[data-init='+q(id)+']:not([data-init-confirm])',confirm=id=>'[data-init='+q(id)+'][data-init-confirm]',purchase=id=>'[data-init-purchase='+q(id)+']';
 const available=s=>evaluate('Array.from(document.querySelectorAll('+q(s)+')).some(n=>!n.matches(":disabled,[aria-disabled=true]")&&n.checkVisibility()&&n.getBoundingClientRect().width>0)');
 const settle=()=>evaluate('new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))'),clean=()=>wait(()=>evaluate('!document.documentElement.dataset.nextPlayTransition&&!document.querySelector("[data-next-motion-active]")&&!document.getAnimations().some(a=>a.animationName?.startsWith("next-play-"))'),'native transition cleanup',5000);
 async function savePartial(){await writeFile(prefix+'.partial.json',JSON.stringify(report,null,2))}
 const state=()=>evaluate(`(()=>{const q=s=>document.querySelector(s),ui=__ui,g=ui.game,v=g.getView(),root=q('[data-next-selector-page]'),over=q('[data-selector-init-overview]'),graph=q('[data-selector-graph]'),viewport=q('[data-selector-graph-viewport]'),activeNode=q('[data-selector-node][aria-pressed=true]'),h=q('[data-next-game-hud]');const compact=x=>{if(!x)return x;const s=String(x);if(s.length<=1000&&!s.includes("data:"))return s;let h=2166136261;for(let i=0;i<s.length;i++)h=Math.imul(h^s.charCodeAt(i),16777619);return {length:s.length,prefix:s.split("data:")[0].slice(0,64),digest:(h>>>0).toString(16)}};const shape=e=>e?.getBoundingClientRect().toJSON();const point=e=>{const r=e.getBoundingClientRect();return{x:r.x+r.width/2,y:r.y+r.height/2,w:r.width,h:r.height,right:r.right}};let geometry=null;if(h){const title=h.querySelector('.next-hud-brand [data-next-hud-title]')??h.querySelector('.next-hud-brand h1'),round=h.querySelector('.next-hud-round'),tools=[...h.querySelectorAll('.next-hud-actions .next-hud-icon')].filter(e=>e.checkVisibility()),marker=document.createElement('span');let baseline=null;if(title){marker.style.cssText='display:inline-block;width:0;height:0;vertical-align:baseline;padding:0;margin:0;border:0;overflow:hidden';title.append(marker);baseline=marker.getBoundingClientRect().top;marker.remove()}const t=title&&getComputedStyle(title);geometry={bar:shape(h),round:round&&point(round),title:title&&{x:title.getBoundingClientRect().x,baseline,top:title.getBoundingClientRect().top,font:t.fontSize,lineHeight:t.lineHeight,weight:t.fontWeight,text:title.textContent},right:tools.length?Math.max(...tools.map(e=>e.getBoundingClientRect().right)):null,tools:Object.fromEntries(tools.map(e=>[e.hasAttribute('data-theme-lab')?'theme':e.hasAttribute('data-next-hud-menu-toggle')?'menu':e.getAttribute('data-service')??e.getAttribute('aria-label'),point(e)]))}}return{renderer:q('#app')?.dataset.gamePageRenderer,preference:q('#app')?.dataset.gamePagePreference,route:ui.workspaceLocation().route,contactsOwner:ui.panelState.conversationVariantId??null,contactsSummary:q('[data-next-contact-summary]')?.dataset.nextContactSummary??null,screen:root?(over&&!over.hidden?'overview':'atlas'):q('.selector-shell')?(over&&!over.hidden?'legacy-overview':'legacy-atlas'):'game',active:g.state.activeInit,run:g.state.worldProgressId,frames:g.state.totalFrames,blocked:g.story.isBlockingMovement(),sendMode:g.story.getSendState().mode,parked:g.state.initSnapshots?.[${q(office)}]?.worldProgressId??null,unlocked:[...g.state.unlockedInits],selected:activeNode?.dataset.initSelect??activeNode?.dataset.globalEnhSelect??null,graphId:graph?.dataset.selectorGraphId,graphCount:document.querySelectorAll('[data-selector-graph-viewport]').length,graphRect:shape(viewport),camera:q('[data-selector-graph-world]')?.getAttribute('transform'),zoom:q('[data-selector-zoom-readout]')?.textContent,graphRetained:window.__atlasViewport===viewport,overviewId:over&&!over.hidden?over.querySelector('[data-init-confirm]')?.dataset.init:null,overviewTitle:over&&!over.hidden?over.querySelector('[data-selector-init-overview-title]')?.textContent:null,overviewAction:over&&!over.hidden?over.querySelector('[data-init-confirm]')?.innerText:null,overviewRect:shape(over&&!over.hidden?over:null),background:{target:q('[data-next-selector-background]')?.dataset.nextSelectorTarget,ownLayers:[...document.querySelectorAll('[data-next-selector-layer]')].map(e=>({key:e.dataset.nextSelectorLayer,style:compact(e.getAttribute('style')),background:compact(getComputedStyle(e).backgroundImage)})),primary:(root??q('[data-next-page-root]'))?.style.getPropertyValue('--game-primary'),source:[...document.querySelectorAll('[data-next-image-part],[data-selector-scene-slot],[data-next-managed-layer]')].filter(e=>e.closest('[data-next-selector-page],.selector-shell')).map(e=>({part:e.dataset.nextImagePart,entity:e.dataset.nextImageEntity,slot:e.dataset.selectorSceneSlot,key:e.dataset.selectorTransitionKey,layer:e.dataset.nextManagedLayer,kind:e.dataset.nextLayerKind,background:compact(e.style.backgroundImage),style:compact(e.getAttribute('style'))})).slice(0,25)},hud:geometry,page:[innerWidth,innerHeight],document:[document.documentElement.scrollWidth,document.documentElement.scrollHeight]}})()`);
 async function snap(name){await clean();await send('Input.dispatchMouseEvent',{type:'mouseMoved',x:Math.round((await state()).page[0]/2),y:3});await evaluate('document.fonts.ready.then(()=>true)');await settle();const s=await state(),file=prefix+'-'+name+'.png';await writeFile(file,Buffer.from((await send('Page.captureScreenshot',{format:'png',captureBeyondViewport:false})).data,'base64'),{flag:'wx'});evidence.push({name,file,...s});await savePartial();console.log('ATLAS',name,JSON.stringify({screen:s.screen,renderer:s.renderer,active:s.active,run:s.run,selected:s.selected,overview:s.overviewId,graph:s.graphId,camera:s.camera,hud:s.hud}));return s}
 async function expect(screen){return wait(async()=>{const s=await state();return s.screen===screen&&s},'actual screen '+screen,12000)}
 async function prefer(mode){if(!await available('[data-theme-lab]'))await clickVisible('#theme-palette-btn');await clickVisible('[data-theme-lab]');await clickVisible('.theme-lab [data-pipeline='+mode+']');await clickVisible('.theme-lab [data-close]');await clean()}
 async function selectNode(id){const sel='[data-init-select='+q(id)+']';const point=await evaluate(`(()=>{const n=document.querySelector(${q(sel)}),r=n?.querySelector('.selector-node-hit')?.getBoundingClientRect();if(!n||!r)return null;for(const fx of [.5,.35,.65])for(const fy of [.5,.35,.65]){const x=r.x+r.width*fx,y=r.y+r.height*fy;if(document.elementFromPoint(x,y)?.closest('[data-init-select]')===n)return{x,y}}return null})()`);if(point){await send('Input.dispatchMouseEvent',{type:'mouseMoved',...point});await send('Input.dispatchMouseEvent',{type:'mousePressed',button:'left',clickCount:1,...point});await send('Input.dispatchMouseEvent',{type:'mouseReleased',button:'left',clickCount:1,...point})}else{await wait(()=>available(sel),'real graph node '+id);await evaluate('document.querySelector('+q(sel)+').focus()');for(const type of ['rawKeyDown','keyUp'])await send('Input.dispatchKeyEvent',{type,key:'Enter',code:'Enter',windowsVirtualKeyCode:13})}await wait(async()=> (await state()).selected===id,'actual graph selection '+id,8000);evidence.push({name:'select-node',id,method:point?'mouse':'keyboard'});await clean()}
 async function ensureUnlocked(id){if((await state()).unlocked.includes(id))return;await clickVisible(purchase(id));await wait(async()=> (await state()).unlocked.includes(id),'actual free purchase '+id,10000);await clean()}
 async function overview(id){await clickVisible(view(id));await wait(async()=> (await state()).overviewId===id,'actual overview '+id,10000);await clean()}
 async function backOverview(){await clickVisible('[data-next-game-hud] .next-hud-round[data-selector-level-back]');await expect('atlas');await clean()}
 async function backGame(){const s=await state();assert.equal(s.screen,'atlas');await clickVisible('[data-next-game-hud] .next-hud-round');await expect('game');await clean()}
 async function nativeMid(name,action,screen){await clickVisible(action);await expect(screen);let a;try{a=await wait(()=>evaluate(`document.getAnimations().some(a=>a.animationName==='next-play-root-reveal')`),'native root snapshot',1500)}catch{}if(a){const motion=await evaluate(`(()=>{const a=document.getAnimations().filter(a=>a.animationName?.startsWith('next-play-'));window.__atlasProofAnimations=a;a.forEach(x=>{x.pause();x.currentTime=250});return{root:a.filter(x=>x.animationName==='next-play-root-reveal').length,old:a.filter(x=>x.animationName==='next-play-piece-out').length,new:a.filter(x=>x.animationName==='next-play-piece-in').length,clip:getComputedStyle(document.documentElement,'::view-transition-new(root)').clipPath}})()`);assert.equal(motion.root,1);const file=prefix+'-'+name+'.png';await writeFile(file,Buffer.from((await send('Page.captureScreenshot',{format:'png',captureBeyondViewport:false})).data,'base64'),{flag:'wx'});evidence.push({name,file,motion});await savePartial();await evaluate('window.__atlasProofAnimations.forEach(a=>a.play())')}else{evidence.push({name,actualNativeRoot:false});await savePartial()}await clean()}
 function compare(name,base,...others){const b=base.hud;assert.ok(b?.round&&b.title&&b.right!==null,'game HUD geometry missing');for(const o of others){const h=o.hud;assert.ok(h?.round&&h.title&&h.right!==null,'HUD missing '+o.screen);const diffs={leftX:h.round.x-b.round.x,leftY:h.round.y-b.round.y,titleX:h.title.x-b.title.x,titleBaseline:h.title.baseline-b.title.baseline,rightEdge:h.right-b.right};for(const k of Object.keys(h.tools).filter(k=>k in b.tools)){diffs[k+'X']=h.tools[k].x-b.tools[k].x;diffs[k+'Y']=h.tools[k].y-b.tools[k].y}assert.ok(Object.hasOwn(diffs,'themeX')&&Object.hasOwn(diffs,'menuX'),'common game tools missing');report.comparisons.push({name,screen:o.screen,viewport:o.page,diffs,fonts:[b.title.font,h.title.font],lineHeight:[b.title.lineHeight,h.title.lineHeight]});}return report.comparisons.slice(-(others.length))}
 async function verifyCompare(rows){await savePartial();for(const row of rows)for(const [k,v] of Object.entries(row.diffs))assert.ok(Math.abs(v)<=1,`${row.name}/${row.screen} ${k} = ${v} CSS px`)}
 async function graphGestures(){const before=await state(),p=await evaluate(`(()=>{const s=document.querySelector('${graph}'),r=s.getBoundingClientRect();for(const fx of [.18,.75,.5,.35])for(const fy of [.18,.6,.3,.78]){const x=r.x+r.width*fx,y=r.y+r.height*fy,n=document.elementFromPoint(x,y);if(s.contains(n)&&!n.closest('[data-selector-node]')&&s.contains(document.elementFromPoint(x+28,y+18)))return{x,y}}return null})()`);assert.ok(p,'real blank graph position');await send('Input.dispatchMouseEvent',{type:'mouseWheel',...p,deltaX:0,deltaY:115});await settle();const zoom=await state();assert.notEqual(zoom.camera,before.camera,'graph wheel did not zoom');await send('Input.dispatchMouseEvent',{type:'mousePressed',button:'left',buttons:1,clickCount:1,...p});await send('Input.dispatchMouseEvent',{type:'mouseMoved',button:'left',buttons:1,x:p.x+28,y:p.y+18});await send('Input.dispatchMouseEvent',{type:'mouseReleased',button:'left',buttons:0,clickCount:1,x:p.x+28,y:p.y+18});await settle();const pan=await state();assert.notEqual(pan.camera,zoom.camera,'graph pointer drag did not pan');return pan}
 await send('Emulation.setDeviceMetricsOverride',wide);
 let revised;
 if(stage.includes('variant')){
   revised=await evaluate(`(async()=>{
     const p=__ui.host.packs,a=__ui.host.author,base=p.getRunningPackId('base'),r=await p.createAuthorEditingPack(base,'atlas-checked');
     if(!r.ok)throw Error(r.message);const copy=await a.openAuthoringWorkingView(r.packRecordId),changes=[];
     for(const f of copy.baseline){
       if(!f.path.includes('area-map')||!f.path.endsWith('.json'))continue;
       const raw=copy.changes[f.path]??(f.blob?await f.blob.text():typeof f.content==='string'?f.content:new TextDecoder().decode(f.content));
       const obj=JSON.parse(raw),m=obj.areaMaps?.[0];if(!m)continue;
       if(m.id==='base:graph:foundation'){m.nodes[0].position.x+=57;m.edges.shift();}
       else if(m.id==='base:graph:world'){const a=m.nodes.find(n=>n.appearance?.constellation).appearance;a.constellation.offset.x+=31;
         if(${stage.includes('motion-after')}){a.constellation.motion='glint';a.constellation.depth='flat';a.sourceBackdrop.motion='still';a.sourceBackdrop.depth='far';}}
       else if(m.id==='base:area-map:schale_office'){m.nodes.find(n=>n.id==='schale_library').position.x+=43;}
       else continue;
       changes.push({path:f.path,text:JSON.stringify(obj)});
     }
     if(changes.length!==3)throw Error('expected three author files, found '+changes.length+' '+copy.baseline.slice(0,3).map(f=>f.path));
     const edited=a.workingCopies.writeFrom(copy,changes);await a.workingCopies.flush(edited);
     const saved=await p.savePackWorkForRelease(r.packRecordId,a.workingCopies.workingStamp(edited));
     const converted=await p.convertAuthorPackToNormal(r.packRecordId,saved);if(!converted.ok)throw Error(converted.message);
     const cfg=p.getPackConfiguration();const applied=await __ui.host.adoption.saveAndApply({...cfg,enabledIds:cfg.enabledIds.map(x=>x===base?converted.packRecordId:x)},true);
     if(!applied.ok)throw Error(applied.message);__ui.render();
     return {record:converted.packRecordId,paths:changes.map(c=>c.path),head:saved.savedRevision};
   })()`);report.edited=revised;
 }
 if(stage.startsWith('1085-')){
   const out=prefix; const file=async(name)=>{await settle();await writeFile(out+'-'+name+'.png',Buffer.from((await send('Page.captureScreenshot',{format:'png'})).data,'base64'))};
   await evaluate("__ui.navigateToService('settings');__ui.render()");await clickVisible('#advanced-editor-launch');
   const record=await evaluate(`(async()=>{const p=__ui.host.packs,base=p.getRunningPackId('base'),r=await p.createAuthorEditingPack(base,'atlas-proof');if(!r.ok)throw Error(r.message);const cfg=p.getPackConfiguration(),a=await __ui.host.adoption.saveAndApply({...cfg,enabledIds:cfg.enabledIds.map(x=>x===base?r.packRecordId:x)},true);if(!a.ok)throw Error(a.message);await __ui.host.author.openAuthoringWorkingView(r.packRecordId);return r.packRecordId})()`);
   if(!await evaluate("document.querySelector('[data-editor-workspace-action=neo]')?.getAttribute('aria-pressed')==='true'"))await clickVisible('[data-editor-workspace-action=neo]');
   const seen=[];
   for(const id of ['base:area-map:millennium','base:graph:world','base:graph:foundation',...((revised||stage.includes('neo-map'))?['base:area-map:schale_office']:[])]){
     await wait(()=>evaluate(`__ui.editor.authoringProjectIndex()?.resolveContent({mod:'base',type:'areaMaps',id:${q(id)}},{ownerRecordId:${q(record)}}).kind==='unique'`),'source index ready before first click '+id);
     assert.equal(await evaluate(`__ui.editor.openAuthorDeclaration(${q(record)},'areaMaps',${q(id)})`),true,'single first open '+id);
     if(!await evaluate('!!document.querySelector(".neo-area-map")'))await clickVisible('[data-editor-workspace-action=neo]');
     await wait(()=>evaluate(`!!document.querySelector('[data-neo-map] [data-area-map-id="'+${q(id)}+'"]')`),'active map '+id,12000);
     if(stage.includes('first-open')&&id==='base:area-map:millennium'){
       await wait(()=>evaluate("!!document.querySelector('[data-map-field="+JSON.stringify('map:name')+"]')"),'map metadata editable on first open');
       await evaluate("document.querySelector('[data-neo-map] [data-area-map-node]').dispatchEvent(new MouseEvent('click',{bubbles:true}))");
       await wait(()=>evaluate("!!document.querySelector('[data-map-field=x]')"),'first node editable before any writes');
       assert.ok(await evaluate('!!document.querySelector('+q('[data-editor-key="field:nodeId"] [data-map-operation=rename]')+')'));
       await clickVisible('[data-column-action="map-node-content:interaction"]');
       assert.ok(await evaluate("!!document.querySelector('[data-map-field=action]')"));
       await clickVisible('[data-column-action="map-node-content:information"]');
       assert.ok(await evaluate("!!document.querySelector('[data-map-field^=reveal]')"));
       await clickVisible('[data-column-action="map-node-content:overview"]');
       await evaluate("document.querySelector('.neo-map-inspector [data-map-detail-header] [data-column-back]').click()");
       await clickVisible('[data-column-action="map-inspector:overview"]');

       await evaluate("(()=>{const input=document.querySelector('[data-map-field="+JSON.stringify('map:name')+"]');input.value='千禧年·验证';input.dispatchEvent(new Event('change',{bubbles:true}));})()");
       await wait(()=>evaluate("document.querySelector('.neo-area-map').innerText.includes('千禧年·验证')"),'updated map name');await file('map-overview');
       if(stage.includes('pic-navi')){
         const logStart=api.watched.length;
         const open=()=>clickVisible('[data-map-reference="map:backgroundPicId"]');
         const filter=async text=>evaluate("(()=>{const n=document.querySelector('.nv-picker input[type=search]');n.value="+q(text)+";n.dispatchEvent(new Event('input',{bubbles:true}));})()");
         await open();
         await wait(()=>evaluate("!!document.querySelector('.nv-picker [data-nv-tree] .editor-picture-art')&&!!document.querySelector('.nv-picker [data-nv-hits] .editor-picture-art')"),'left and center actual pictures');
         await filter('base:avatar(pic):hoshino');
         await clickVisible('.nv-picker .nv-hit-main');
         await wait(()=>evaluate("['[data-nv-tree]','[data-nv-hits]','[data-nv-review]'].every(p=>!!document.querySelector('.nv-picker '+p+' img'))"),'all three thumbnails loaded');
         const imageStatus=await evaluate("(async()=>{const parts=['[data-nv-tree]','[data-nv-hits]','[data-nv-review]'];return await Promise.all(parts.map(async p=>{const img=document.querySelector('.nv-picker '+p+' img');if(!img)return {width:0};await img.decode();return {width:img.naturalWidth,src:img.src.slice(0,30)};}));})()");
         assert.ok(imageStatus.every(p=>p.width>0),'all three author thumbnails must decode');
         await evaluate("window.__naviThumb=document.querySelector('.nv-picker [data-nv-hits] img')");
         await filter('base:avatar(pic):hoshino');
         assert.ok(await evaluate("window.__naviThumb===document.querySelector('.nv-picker [data-nv-hits] img')"));
         await filter('base:icon(pic):area_office');
         await clickVisible('.nv-picker .nv-hit-main');
         await wait(()=>evaluate("!!document.querySelector('.nv-picker [data-nv-review] [data-pic-theme]')"),'theme-capable SVG');
         await file('pic-navi');
         await clickVisible('.nv-picker [data-nv-cancel]');
         // Keep the game registry unchanged; alter one author-only Pic in this disposable profile.
         const changedPicture=await evaluate(`(async()=>{const copies=__ui.host.author.workingCopies,copy=copies.get(${q(record)}),id='base:avatar(pic):hoshino';
           const file=copy.baseline.find(f=>decodeURIComponent(f.path).includes(id)&&f.path.endsWith('.json'));
           const raw=copy.changes[file.path]??(typeof file.content==='string'?file.content:file.blob?await file.blob.text():new TextDecoder().decode(file.content));
           const data=JSON.parse(raw),pic=data.pics.find(v=>v.id===id);
           pic.src='data:image/svg+xml,'+encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="23" height="17"><rect width="23" height="17" fill="#F90"/></svg>');
           pic.tintable=false;
           const next=copies.writeFrom(copy,[{path:file.path,text:JSON.stringify(data)}]);await copies.flush(next);
           return {revision:next.revision,gameUnchanged:__ui.game.pics.urlOf(id)!==pic.src};
         })()`);
         assert.ok(changedPicture.gameUnchanged);
         await wait(()=>evaluate(`__ui.editor.authoringProjectIndex()?.resolveReference(${q(record)},['pics'],'base:avatar(pic):hoshino').row?.revision===${changedPicture.revision}`),'new author picture indexed');
         await open();
         await filter('base:avatar(pic):hoshino');
         await clickVisible('.nv-picker .nv-hit-main');
         await wait(()=>evaluate("document.querySelector('.nv-picker [data-nv-review] img')?.naturalWidth===23"),'reopened picker reads edited working image rather than unchanged game image');
         await clickVisible('.nv-picker [data-modal-action=apply]');
         await wait(()=>evaluate("!document.querySelector('.nv-picker')"),'picker confirmed');
         const logs=api.watched.slice(logStart).filter(x=>x.exceptionDetails||x.entry?.level==='error');
         assert.deepEqual(logs,[],'picker exception/console/network errors');
         seen.push({picNavi:{imageStatus,themeSvg:true,identityRetained:true,reopened:true,workingSourceNotGame:true,consoleErrors:logs.length}});
       }
       await wait(()=>evaluate(`!__ui.host.author.workingCopies.isDirty(${q(record)})`),'map edit saved');
     }
     const before=await evaluate(`__ui.host.author.workingCopies.get(${q(record)}).revision`);
     await evaluate("document.querySelector('[data-neo-map] [data-area-map-node]').dispatchEvent(new MouseEvent('click',{bubbles:true}))");
     const row=await evaluate(`(()=>{const s=document.querySelector('[data-neo-map] svg');return{count:s.querySelectorAll('[data-area-map-node]').length,pressed:s.querySelector('[aria-pressed=true]')?.getAttribute('data-area-map-node'),relations:document.querySelector('.neo-map-inspector')?.innerText.slice(0,380)}})()`);
     assert.ok(row.count>0);assert.ok(row.pressed);assert.equal(await evaluate(`__ui.host.author.workingCopies.get(${q(record)}).revision`),before);
     if(revised && id==='base:area-map:schale_office'){const pos=await evaluate("document.querySelector('[data-neo-map] [data-area-map-node=schale_library]').getAttribute('transform')");const x=await evaluate("__ui.game.registry.areaMaps.get('base:area-map:schale_office').nodes.find(n=>n.id==='schale_library').position.x");assert.ok(pos.startsWith('translate('+x+' '));}
     if(revised && id==='base:graph:world')assert.ok(await evaluate("!!document.querySelector('[data-neo-map] [data-preview]')"));
     if(revised && id==='base:graph:foundation')assert.equal(await evaluate("document.querySelector('[data-neo-map] [data-area-map-node]').getAttribute('transform')?.startsWith('translate(425 157.6)')"),true);
     seen.push({id,...row});await file(id.split(':').pop());     if(stage.includes('neo-map')&&id==='base:area-map:millennium'){
       await wait(()=>evaluate("!!document.querySelector('.neo-map-inspector [data-map-field=x]')"),'first node editable');
       assert.ok(await evaluate('!!document.querySelector('+q('[data-editor-key="field:nodeId"] [data-map-operation=rename]')+')'));
       if(stage.includes('map-art')){
         const set=async(k,v)=>evaluate("(()=>{const n=document.querySelector('[data-map-field='+ "+q(k)+" +']');if(!n)throw Error('missing '+ "+q(k)+");n.value="+q(v)+";n.dispatchEvent(new Event('change',{bubbles:true}));})()");
         const has=selector=>evaluate("!!document.querySelector("+q(selector)+")");
         const scope='[data-neo-map] [aria-pressed=true] ',selected=()=>evaluate("document.querySelector('[data-neo-map] [aria-pressed=true]')?.getAttribute('transform')");
         await evaluate("window.__artSvg=document.querySelector('[data-neo-map] svg')");
         await clickVisible('[data-column-action="map-node-designer:appearance"]');
         await wait(()=>has('[data-map-field=artKind]'),'appearance editor');
         await set('elevationMode','false');
         await wait(()=>evaluate("!document.querySelector('[data-map-field=elevation]')"),'height disabled');
         await set('artKind','shape');await wait(()=>has('[data-map-field=artShape]'),'shape mode mounted');await set('artShape','triangle');
         await set('size','55');
         await wait(()=>evaluate("!!document.querySelector('[data-neo-map] [aria-pressed=true] polygon[data-map-main-shape]')"),'triangle main art');
         await set('elevationMode','true');
         await wait(()=>evaluate("document.querySelector('[data-map-field=elevation]')?.value==='0'"),'explicit elevation zero');
         await wait(()=>has('[data-map-field=elevationStyle]'),'height style mounted');await set('elevationStyle','both');
         await wait(()=>has('[data-map-ground-projection]'),'zero projection exists');
         const beforeHeight=await selected();
         await set('elevation','26');await wait(async()=>await selected()!==beforeHeight,'positive height');
         await set('elevation','-18');await wait(()=>evaluate("document.querySelector('[data-map-field=elevation]')?.value==='-18'"),'negative height');
         await file('art-height');
         await set('elevationMode','false');
         await wait(()=>evaluate("!document.querySelector('[data-map-field=elevation]')"),'height off again');
         await set('artKind','picture');
         await wait(()=>has('.nv-picker [data-nv-hits]'),'actual shared picture Navi');
         await clickVisible('.nv-picker [data-nv-cancel]');
         assert.equal(await evaluate("document.querySelector('[data-map-field=artKind]').value"),'shape');
         await set('artKind','picture');
         await wait(()=>has('.nv-picker input[type=search]'),'open actual Pic picker again');
         await evaluate("(()=>{const input=document.querySelector('.nv-picker input[type=search]');input.value='base:avatar(pic):hoshino';input.dispatchEvent(new Event('input',{bubbles:true}));})()");
         await clickVisible('.nv-picker .nv-hit-main');
         await clickVisible('.nv-picker [data-modal-action=apply]');
         await wait(()=>has('[data-map-field=artKind]'),'picture selected');
         await wait(()=>evaluate("document.querySelector('[data-neo-map] [aria-pressed=true] [data-map-art-state=loaded]')!=null"),'PNG decoded in actual SVG');
         for(const [key,field] of [['plate','plateShape'],['ring','ringStyle'],['shadow','shadowWidth']]){
           if(await has('[data-map-field='+field+']')){
             await clickVisible('[data-map-decoration='+key+']');
             await wait(()=>evaluate("!document.querySelector('[data-map-field="+field+"]')"),'remove '+key);
           }
         }
         assert.ok(await evaluate("!!document.querySelector('[data-neo-map] [aria-pressed=true] .area-map-node__hit')&&!!document.querySelector('[data-neo-map] [aria-pressed=true] .map-node-feedback')&&!document.querySelector('[data-neo-map] [aria-pressed=true] :is([data-map-author-plate],[data-map-author-ring],.area-map-node__shadow)')"));
         await file('bare-png');
         const editSource=async(table,id,mutator)=>evaluate(`(async()=>{const copies=__ui.host.author.workingCopies,copy=copies.get(${q(record)});const file=copy.baseline.find(f=>decodeURIComponent(f.path).includes(${q(id)})&&f.path.endsWith('.json'));const raw=copy.changes[file.path]??(typeof file.content==='string'?file.content:file.blob?await file.blob.text():new TextDecoder().decode(file.content));const data=JSON.parse(raw),row=data[${q(table)}].find(r=>r.id===${q(id)});(${mutator})(row);const next=copies.writeFrom(copy,[{path:file.path,text:JSON.stringify(data)}]);await copies.flush(next);return raw;})()`);
         const mapId='base:area-map:millennium',picId='base:avatar(pic):hoshino';
         await editSource('areaMaps',mapId,"row=>row.nodes.find(n=>n.id==='millennium_lab').appearance.art={kind:'picture',picId:'base:icon(pic):missing-proof'}");
         await wait(()=>has('[data-map-art-missing="base:icon(pic):missing-proof"]'),'valid missing Pic fallback');
         await editSource('areaMaps',mapId,"row=>row.nodes.find(n=>n.id==='millennium_lab').appearance.art={kind:'picture',picId:'base:avatar(pic):hoshino'}");
         await wait(()=>has('[data-neo-map] [aria-pressed=true] [data-map-art-state=loaded]'),'missing declaration recovery');
         const rawPic=await editSource('pics',picId,"row=>{row.src='data:image/png;base64,AAAA';row.tintable=false;}");
         await wait(()=>has('[data-neo-map] [aria-pressed=true] [data-map-art-state=failed]'),'bad image bytes fallback');
         const priorPic=JSON.parse(rawPic).pics.find(row=>row.id===picId);
         await editSource('pics',picId,'row=>Object.assign(row,'+q(priorPic)+')');
         await wait(()=>has('[data-neo-map] [aria-pressed=true] [data-map-art-state=loaded]'),'recovered source decodes');
         seen.push({nodeArt:{explicitZero:true,negativeHeight:true,positiveHeight:true,transparentPic:true,missingPicRecovered:true,decodeFailureRecovered:true}});

         assert.ok(await evaluate("window.__artSvg===document.querySelector('[data-neo-map] svg')"));
         await clickVisible('[data-column-action="map-node-designer:content"]');
       }
       const position=()=>evaluate("document.querySelector('[data-neo-map] [aria-pressed=true]')?.getAttribute('transform')");
       const rev=()=>evaluate(`__ui.host.author.workingCopies.get(${q(record)}).revision`);
       const saved=()=>evaluate(`!__ui.host.author.workingCopies.isDirty(${q(record)})`);
       const type=async(k,text)=>evaluate(`(()=>{const n=document.querySelector('[data-map-field='+${q(k)}+']');n.focus();n.value=${q(text)};n.setSelectionRange(n.value.length,n.value.length);n.dispatchEvent(new Event('input',{bubbles:true}));})()`);
       assert.equal(await evaluate("!!document.querySelector('[data-map-operation=save]')"),false);
       await evaluate("window.__mapProofSvg=document.querySelector('[data-neo-map] svg');window.__mapProofX=document.querySelector('[data-map-field=x]')");
       const coordinateBefore=await rev();
       for(const partial of ['', '-', '.', 'NaN','1e'])await type('x',partial);
       assert.equal(await rev(),coordinateBefore);
       await type('x','-5.5');
       await wait(async()=>(await position())?.startsWith('translate(-5.5 '),'live location',15000);
       await wait(saved,'automatic persistence',15000);
       assert.deepEqual(await evaluate("({focus:document.activeElement?.dataset.mapField??document.activeElement?.tagName,input:window.__mapProofX===document.querySelector('[data-map-field=x]'),caret:window.__mapProofX.selectionStart,svg:window.__mapProofSvg===document.querySelector('[data-neo-map] svg')})"),{focus:'x',input:true,caret:4,svg:true});
       await type('x','-5.');
       assert.equal(await evaluate("document.activeElement.value"),'-5.');
       const editRevision=await rev();
       await type('y','19');await type('y','19.25');
       await wait(async()=>(await rev())>editRevision && await saved(),'consecutive edits saved');
       assert.equal(await evaluate("document.querySelector('[data-map-field=x]').value"),'-5.5');
       assert.equal(await evaluate("document.querySelector('[data-map-field=y]').value"),'19.25');
       await file('millennium-edited');
       const value=async(selector,text)=>evaluate(`(()=>{const n=document.querySelector(${q(selector)});if(!n)throw Error('missing '+${q(selector)});n.value=${q(text)};n.dispatchEvent(new Event('input',{bubbles:true}))})()`);
       await clickVisible('[data-map-operation=copy]');
       await value('[data-map-node-id]','proof_clone');
       await clickVisible('[data-modal-action=confirm-map-node-id]');
       await wait(()=>evaluate("!!document.querySelector('[data-neo-map] [data-area-map-node=proof_clone]')"),'copied node');
       assert.ok(await evaluate("!!document.querySelector('[data-neo-map] [data-area-map-node=millennium_lab]')"));
       await clickVisible('[data-map-operation=rename]');
       await value('[data-map-node-id]','proof_renamed');
       await clickVisible('[data-modal-action=confirm-map-node-id]');
       await wait(()=>evaluate("!!document.querySelector('[data-neo-map] [data-area-map-node=proof_renamed]')"),'renamed node');
       assert.equal(await evaluate("!!document.querySelector('[data-neo-map] [data-area-map-node=proof_clone]')"),false);
       await clickVisible('[data-map-operation=delete]');
       await clickVisible('[data-modal-action=confirm-map-node-delete]');
       await wait(()=>evaluate("!document.querySelector('[data-neo-map] [data-area-map-node=proof_renamed]')"),'deleted node');
       await clickVisible('[data-neo-gap]');
       await value('[data-map-create-id]','proof_new');
       await value('[data-map-create-x]','30');
       await value('[data-map-create-y]','-15');
       await clickVisible('[data-modal-action=confirm-map-node-create]');
       await wait(()=>evaluate("document.querySelector('[data-neo-map] [data-area-map-node=proof_new]')?.getAttribute('transform')?.startsWith('translate(30 -15')"),'created node');
       await wait(saved,'created node saved automatically');
       await file('millennium-created');
     }
   }
   if(stage.includes('neo-map')){
     await wait(()=>evaluate(`__ui.editor.openAuthorDeclaration(${q(record)},'stories','base:story:hoshino_selfie')`),'open NEO Story for comparison');
     await wait(()=>evaluate("!!document.querySelector('.neo-story-node')"),'Story node for comparison');
     await evaluate("document.querySelector('.neo-story-node').click()");
     await file('story-node-comparison');
     const epoch=await evaluate('performance.timeOrigin');await send('Page.reload');
     await wait(()=>evaluate(`performance.timeOrigin!==${epoch}&&!!globalThis.__ui&&!document.querySelector('#startup-shell')`),'fresh game after browser reload',30000);
     await evaluate(`__ui.host.author.openAuthoringWorkingView(${q(record)}).then(()=>true)`);
     if(!await evaluate("!!document.querySelector('[data-editor-workspace]')")){
       await evaluate("__ui.navigateToService('settings');__ui.render()");await clickVisible('#advanced-editor-launch');
     }
     await wait(()=>evaluate(`__ui.editor.openAuthorDeclaration(${q(record)},'areaMaps','base:area-map:millennium')`),'reopen saved map');
     await wait(()=>evaluate("!!document.querySelector('[data-neo-map] [data-area-map-node=proof_new]')"),'persisted new node after reload',15000);
     if(stage.includes('first-open'))assert.ok(await evaluate("document.querySelector('.neo-area-map').innerText.includes('千禧年·验证')"));

     await evaluate("document.querySelector('[data-neo-map] [data-area-map-node=millennium_lab]').dispatchEvent(new MouseEvent('click',{bubbles:true}))");
     await wait(()=>evaluate("document.querySelector('[data-map-field=x]')?.value==='-5.5'&&document.querySelector('[data-map-field=y]')?.value==='19.25'"),'persisted coordinates after reload');

     const history=await evaluate("['baseline','trial'].find(mode=>!!document.querySelector('.editor-workspace__ribbon [data-author-version='+mode+']:not(:disabled)'))");
     if(history){
       await clickVisible('.editor-workspace__ribbon [data-author-version='+history+']');
       await wait(()=>evaluate("!!document.querySelector('[data-neo-map] [data-area-map-node=millennium_lab]')&&!document.querySelector('.neo-map-inspector [data-map-field=x]')"),'historical map is read-only',15000);
       await evaluate("document.querySelector('[data-neo-map] [data-area-map-node=millennium_lab]').dispatchEvent(new MouseEvent('click',{bubbles:true}))");
       assert.equal(await evaluate("!!document.querySelector('.neo-map-inspector :is([data-map-field],[data-map-operation])')"),false);
       await clickVisible('.editor-workspace__ribbon [data-author-version=current]');
       await wait(()=>evaluate("document.querySelector('[data-map-field=x]')?.value==='-5.5'"),'returning to edit restores saved coordinates');
     }
     seen.push({autosave:{invalidKeptOut:true,inputFocusAndSvgRetained:true,restoredAfterReload:true,readOnlyMode:history??null}});
   }
   await writeFile(out+'.json',JSON.stringify({record,seen,revised},null,2));return;
 }
 if(stage.startsWith('1082-')){
   const f='base:enhancement:foundation',to='base:graph:foundation',landing='init:base:init:millennium';
   const has=selector=>evaluate('!!document.querySelector('+q(selector)+')');
   const selectedEnh='[data-global-enh-select="'+f+'"]',enter='[data-selector-graph-enter="'+to+'"]';
   const settledGraph=id=>wait(()=>evaluate('document.querySelector("[data-selector-graph]")?.dataset.selectorGraphId==='+q(id)+'&&!document.querySelector("[data-selector-navigation-direction]")'),'settled '+id,12000);
   const chooseEnh=async()=>{await evaluate('document.querySelector('+q(selectedEnh)+').focus()');for(const type of ['rawKeyDown','keyUp'])await send('Input.dispatchKeyEvent',{type,key:'Enter',code:'Enter',windowsVirtualKeyCode:13});await wait(async()=>(await state()).selected===f,'select foundation');};
   await expect('atlas');
   if(stage.includes('motion-after')){
     report.cold=await evaluate("(()=>{const e=document.querySelector('[data-area-map-empty]');return{nodes:document.querySelectorAll('[data-selector-node]').length,empty:getComputedStyle(e).display}})()");
     assert.ok(report.cold.nodes>0);assert.equal(report.cold.empty,'none');await snap('cold');
     report.emptyRefresh=await evaluate(`(async()=>{const {buildSelectorGraphView,renderAtlasScene}=await import('/src/ui/components/navigation/selector-graph.ts'),p=__ui.selectorPage,ctx=p.currentNextContext(),view=buildSelectorGraphView(ctx),svg=document.querySelector('[data-selector-graph-viewport]'),empty=()=>[svg.querySelectorAll('[data-selector-node]').length,getComputedStyle(svg.querySelector('[data-area-map-empty]')).display];
       renderAtlasScene(ctx,{...view,nodes:[],edges:[]},null,svg);const a=empty();
       renderAtlasScene(ctx,view,p.selectedNode,svg);p.repaintTheme();const b=empty();
       renderAtlasScene(ctx,{...view,nodes:[],edges:[]},null,svg);const c=empty();
       renderAtlasScene(ctx,view,p.selectedNode,svg);p.repaintTheme();return [a,b,c,empty()];
     })()`);
     assert.equal(report.emptyRefresh[0][0],0);assert.notEqual(report.emptyRefresh[0][1],'none');assert.deepEqual(report.emptyRefresh[0],report.emptyRefresh[2]);assert.deepEqual(report.emptyRefresh[1],report.emptyRefresh[3]);assert.equal(report.emptyRefresh[3][1],'none');
   }
   await selectNode(office);await ensureUnlocked(office);await overview(office);await clickVisible(confirm(office));await expect('game');await clean();
   const cheat='base:enhancement:test_pyroxene_cheat';
   for(let i=0;i<70;i++){const s=await state();if(!s.blocked)break;const choice='[data-story-choice]:not([disabled])',next='[data-send]:not([disabled])';if(await available(choice))await clickVisible(choice);else if(s.sendMode!=='idle'&&await available(next))await clickVisible(next);await new Promise(r=>setTimeout(r,125));}
   const receipt=await evaluate('__ui.commands.purchaseEnhancement('+q(cheat)+',"area")');report.funding=receipt;
   await wait(()=>evaluate("(__ui.game.getView().resources['base:resource:pyroxene']??0)>=50"),'earned funding '+JSON.stringify(receipt),20000);
   if(revised){
     await clickVisible('[data-area-workspace-open]');await clean();await clickVisible('[data-area-map-open="base:area:schale_main"]');
     const n='[data-area-map-node="schale_library"]';await wait(()=>available(n),'office map node');
     const node=await evaluate("(()=>{const n=document.querySelector('[data-area-map-node=schale_library]');return {transform:n.getAttribute('transform'),def:__ui.game.registry.areaMaps.get('base:area-map:schale_office').nodes.find(n=>n.id==='schale_library')}})()");
     assert.ok(node.transform.includes('translate('+node.def.position.x+' '));report.officeNode=node;await snap('office-map');
     await evaluate("document.querySelector('[data-area-map-node=schale_library]').dispatchEvent(new MouseEvent('click',{bubbles:true}))");await clickVisible('[data-area-map-action=travel][data-area-map-travel-node=schale_library]');
     await wait(()=>evaluate("__ui.game.state.currentAreaId==='base:area:schale_library'"),'actual area travel');await clean();
   }
   await clickVisible('[data-topbar-action=world-lines]');await expect('atlas');await clean();await chooseEnh();
   await evaluate('window.__atlasViewport=document.querySelector("[data-selector-graph-viewport]");window.__atlasSource=document.querySelector('+q(selectedEnh)+')');
   assert.equal(await has('[data-preview]'),false);assert.equal(await has(enter),false);await snap('before');
   await clickVisible('[data-global-enh-purchase="'+f+'"]');await wait(()=>has(enter),'root shows entry');
   assert.ok(await has('[data-preview]'));assert.ok(await evaluate('window.__atlasSource===document.querySelector('+q(selectedEnh)+')'));await snap('purchased');if(revised){
     const point=await evaluate("(()=>{const f=document.querySelector('[data-global-enh-select]'),s=document.querySelector('[data-preview] [data-constellation-body]');return [s?.getAttribute('data-anchor-x'),s?.getAttribute('data-anchor-y')]})()");
     assert.deepEqual(point,['836','277']);report.changedPreview=point;
   }
   if(stage.includes('motion-after')){
     report.selection=await evaluate(`(async()=>{const q=s=>document.querySelector(s),v=q('[data-selector-graph-viewport]'),star=q('[data-preview] .atlas-star-core'),owner=q('[data-preview]'),body=q('[data-selector-workbench]'),nodes=[...v.querySelectorAll('[data-selector-node]')],prev=owner.getAnimations({subtree:true})[0],before=prev?.currentTime;
       for(let i=0;i<20;i++){nodes[i%nodes.length].dispatchEvent(new MouseEvent('click',{bubbles:true}));}
       q('[data-global-enh-select="base:enhancement:foundation"]').dispatchEvent(new MouseEvent('click',{bubbles:true}));
       __ui.selectorPage.refreshEnhNode('base:enhancement:foundation');
       await new Promise(r=>setTimeout(r,400));
       return {sameOwner:owner===q('[data-preview]'),sameStar:star===q('[data-preview] .atlas-star-core'),sameWorkbench:body===q('[data-selector-workbench]'),sameAnimation:prev===owner.getAnimations({subtree:true})[0],phaseBefore:before,phaseAfter:prev?.currentTime,active:document.getAnimations().map(a=>a.animationName).filter(Boolean)};
     })()`);
     for(const key of ['sameOwner','sameStar','sameWorkbench','sameAnimation'])assert.equal(report.selection[key],true,key);
     await send('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:'reduce'}]});await settle();
     const reduced=await evaluate("(()=>{const b=document.querySelector('[data-constellation-body]');return{animations:b.getAnimations({subtree:true}).length,scale:b.dataset.displayScale,x:b.dataset.displayX,anchor:b.dataset.anchorX}})()");
     assert.equal(reduced.animations,0);assert.equal(reduced.scale,'1');assert.equal(reduced.x,reduced.anchor);report.reduced=reduced;
     await send('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:'no-preference'}]});await settle();
     await clickVisible('[data-selector-workbench-toggle]');
     for(const z of [40,100,220]){
       await evaluate(`(()=>{const s=document.querySelector('[data-selector-zoom-slider]');s.value=${z};s.dispatchEvent(new Event('input',{bubbles:true}))})()`);
       await settle();await snap('stars-'+z);
     }
     await clickVisible('[data-selector-zoom-reset]');
     if(stage.includes('cycles')){
       report.forwardCycles=await evaluate(`(async()=>{const b=document.querySelector('[data-preview] [data-constellation-body]'),a=b.getAnimations({subtree:true})[0],el=a.effect.target,samples=[];for(let i=0;i<27;i++){samples.push({time:a.currentTime,opacity:getComputedStyle(el).opacity,identity:a===b.getAnimations({subtree:true})[0]});await new Promise(r=>setTimeout(r,1000))}return {name:a.animationName,samples}})()`);
       assert.ok(report.forwardCycles.samples.every(v=>v.identity));assert.ok(report.forwardCycles.samples.at(-1).time-report.forwardCycles.samples[0].time>=24000);
       await evaluate("(()=>{const svg=document.querySelector('[data-selector-graph-viewport]');svg.style.backgroundColor='#152940';svg.style.setProperty('--ink-on-canvas','#effaff');svg.style.setProperty('--game-primary','#bde9ff')})()");
       await snap('stars-dark-contrast-probe');
       await evaluate("(()=>{const svg=document.querySelector('[data-selector-graph-viewport]');for(const p of ['background-color','--ink-on-canvas','--game-primary'])svg.style.removeProperty(p)})()");
     }
     await clickVisible('[data-selector-workbench-toggle]');
     await snap('stars');
   }
   await graphGestures();
   // Inject only a single target-paint failure, not gameplay data. A failed
   // navigation must leave the real shell, source selection and history intact.
   await evaluate("(()=>{const p=__ui.selectorPage,original=p.syncFocusedTheme;p.syncFocusedTheme=function(...args){if(this.graphId==='base:graph:foundation'){p.syncFocusedTheme=original;throw Error('test: target theme unavailable')}return original.apply(this,args)}})()");
   await clickVisible(enter);await wait(()=>has('[data-selector-navigation-direction]'),'failed paint motion started');await settledGraph('main');
   assert.ok(await has(enter));assert.equal(await has('[data-selector-graph-back]'),false);assert.equal(await evaluate('document.querySelectorAll("[data-selector-graph-world]").length'),1);report.themeRollback=true;
   if(stage.includes('motion-after')){
     await graphGestures();
     report.enterHandoff=await evaluate(`(()=>{const anchor=s=>document.querySelector(s)?.getScreenCTM();const before=anchor('[data-preview] .atlas-star--anchor');
       document.querySelector('[data-selector-graph-enter]').dispatchEvent(new MouseEvent('click',{bubbles:true}));
       const after=anchor('.atlas-preview-flight .atlas-star--anchor');return {before:[before.e,before.f],after:[after.e,after.f],error:Math.hypot(before.e-after.e,before.f-after.f)}})()`);
     assert.ok(report.enterHandoff.error<=1,'enter snapshot handoff >1 CSS px');
   }else await clickVisible(enter);
   await wait(()=>has('[data-selector-navigation-direction=enter] .atlas-preview-flight'),'forward preview is animated in the real viewport');
   const capturePhase=await evaluate("document.querySelector('[data-selector-navigation-direction]').dataset.selectorNavigationPhase");report.enterPhase=capturePhase;
   await writeFile(prefix+'-flight.png',Buffer.from((await send('Page.captureScreenshot',{format:'png'})).data,'base64'));
   await evaluate("document.querySelector('[data-selector-graph-enter]').dispatchEvent(new MouseEvent('click',{bubbles:true}))");
   await settledGraph(to);assert.ok(await has('[data-constellation-id]'));assert.equal(await evaluate('document.querySelector("[data-selector-node][aria-pressed=true]")?.dataset.nodeId'),landing);await snap('child');if(stage.includes('motion-after')){
       await clickVisible('[data-selector-workbench-toggle]');await settle();await snap('child-stars');
       const bounds=await evaluate("(()=>{const star=document.querySelector('.selector-graph-backdrop .atlas-star--anchor'),r=star.getBoundingClientRect();return {x:r.x,y:r.y,width:r.width,height:r.height}})()");
       assert.ok(bounds.x>=0&&bounds.y>=0&&bounds.x+bounds.width<=1418&&bounds.y+bounds.height<=902,'backdrop anchor visible');report.backdropBounds=bounds;
       if(stage.includes('cycles')&&!revised){
         report.backCycles=await evaluate(`(async()=>{const b=document.querySelector('.selector-graph-backdrop [data-constellation-body]'),a=b.getAnimations({subtree:true})[0],el=a.effect.target,samples=[];for(let i=0;i<19;i++){samples.push({time:a.currentTime,opacity:getComputedStyle(el).opacity,identity:a===b.getAnimations({subtree:true})[0]});await new Promise(r=>setTimeout(r,1000))}return {name:a.animationName,samples}})()`);
         assert.ok(report.backCycles.samples.every(v=>v.identity));assert.ok(report.backCycles.samples.at(-1).time-report.backCycles.samples[0].time>=16000);
       }
       if(revised){
         const mode=await evaluate("(()=>{const b=document.querySelector('.selector-graph-backdrop [data-constellation-body]');return{depth:b.dataset.depth,motion:b.classList.contains('atlas-stars--still'),animations:b.getAnimations({subtree:true}).length}})()");
         assert.deepEqual(mode,{depth:'far',motion:true,animations:0});report.variantBack=mode;
       }
       await clickVisible('[data-selector-workbench-toggle]');
     }if(revised){assert.equal(await evaluate("document.querySelector('[data-selector-node][aria-pressed=true]').getAttribute('data-node-x')"),'425');const edges=await evaluate("(()=>{const s=document.querySelector('[data-selector-graph-viewport]'),visible=new Set([...s.querySelectorAll('[data-area-map-node]')].map(n=>n.dataset.areaMapNode)),decl=__ui.game.registry.areaMaps.get('base:graph:foundation').edges;return {decl:decl.length,expected:decl.filter(e=>visible.has(e.fromNodeId)&&visible.has(e.toNodeId)).length,actual:s.querySelectorAll('[data-area-map-edge]').length}})()");
     assert.equal(edges.decl,3);assert.equal(edges.actual,edges.expected);report.childEdges=edges;}
   if(stage.includes('motion-after')){
     await graphGestures();
     report.returnHandoff=await evaluate(`(()=>{const anchor=s=>document.querySelector(s)?.getScreenCTM();const before=anchor('[data-selector-node][aria-pressed=true]');
       document.querySelector('[data-selector-graph-back]').dispatchEvent(new MouseEvent('click',{bubbles:true}));
       const after=anchor('.atlas-preview-flight .atlas-star--anchor');return {before:[before.e,before.f],after:[after.e,after.f],error:Math.hypot(before.e-after.e,before.f-after.f)}})()`);
     assert.ok(report.returnHandoff.error<=1,'return snapshot handoff >1 CSS px');
   }else await clickVisible('[data-selector-graph-back]');
   await settledGraph('main');assert.ok(await has('[data-preview]'));assert.equal(await has('[data-selector-graph-back]'),false,'one back clears exactly one entry even after a double click');assert.ok((await state()).graphRetained);
   await clickVisible(enter);await evaluate('__ui.commands.removeEnhancement('+q(f)+')');await settledGraph('main');assert.equal(await has(enter),false);assert.equal(await has('[data-preview]'),false);assert.equal(await has('[data-selector-graph-back]'),false);
   await snap('revoked');assert.equal(await evaluate('document.querySelectorAll("[data-selector-graph-world]").length'),1);
   await writeFile(prefix+'.json',JSON.stringify(report,null,2));return;
 }
 if(stage.startsWith('1075-')){
   await wait(()=>evaluate('!!document.querySelector("[data-selector-graph-viewport]")'),'formal world selector',15000);
   const root=await snap('root');
   const read=()=>evaluate(`(()=>{const s=document.querySelector('[data-selector-graph-viewport]');return {nodes:[...s.querySelectorAll('[data-selector-node]')].map(n=>({id:n.dataset.selectorNode,entity:n.dataset.initSelect??n.dataset.globalEnhSelect,state:n.getAttribute('class'),position:n.getAttribute('transform')})),edgeCount:s.querySelectorAll('.selector-graph-edge').length,preview:s.querySelectorAll('[data-constellation-id]').length}})()`);
   report.root=await read();
   await writeFile(prefix+'.json',JSON.stringify(report,null,2)); return;
 }
 await prefer('next');await expect('atlas');const startup=['contacts-return','visual-polish'].includes(stage)?await state():await snap('00-startup-atlas');assert.ok(!startup.active,'initial selector must not start a world');assert.equal(startup.graphCount,1);await selectNode(office);await ensureUnlocked(office);assert.ok(!(await state()).active);await overview(office);const first=['contacts-return','visual-polish'].includes(stage)?await state():await snap('01-first-overview');assert.ok(!first.active);assert.equal(first.overviewId,office);assert.equal(first.background.target,office);await clickVisible(confirm(office));await expect('game');await clean();const entered=['contacts-return','visual-polish'].includes(stage)?await state():await snap('02-first-game');assert.equal(entered.active,office);assert.ok(entered.run);
 // First welcome may be required to open the world-lines service. Advance only its real controls.
 for(let i=0;i<120;i++){const s=await state();if(!s.blocked&&await available('[data-topbar-action=world-lines]'))break;for(const c of ['[data-story-choice]:not([disabled])','[data-send]:not([disabled])']){if(!await available(c))continue;if(c.includes('data-send')&&s.sendMode==='idle')break;await clickVisible(c);break;}await new Promise(r=>setTimeout(r,250))}
 if(stage==='visual-polish'){
   const results=[];
   for(const [label,size] of [['wide',wide],['compact',small]]){
     await send('Emulation.setDeviceMetricsOverride',size);await settle();const game=await snap(label+'-01-game');await clickVisible('[data-topbar-action=world-lines]');await expect('atlas');await clean();
     const before=await state(),surface=await evaluate(`(()=>{const h=document.querySelector('[data-next-game-hud]'),r=h.getBoundingClientRect(),c=getComputedStyle(h),summary=document.querySelector('[data-selector-graph-summary]'),meta=document.querySelector('.selector-graph-meta'),at=document.elementFromPoint(r.x+r.width/2,r.y+r.height/2);return{summaryVisible:!!summary&&summary.checkVisibility()&&summary.getBoundingClientRect().height>0,metaVisible:!!meta&&meta.checkVisibility()&&meta.getBoundingClientRect().height>0,headerBackground:c.backgroundColor,headerImage:c.backgroundImage.slice(0,160),centerHit:at?.className?.baseVal??at?.className??at?.tagName,slider:document.querySelector('[data-selector-zoom-slider]')?.value}})()`);assert.equal(surface.summaryVisible,false,'old summary row remains visible');assert.equal(surface.metaVisible,false,'old graph meta remains visible');
     if(label==='wide'){
       const moved=await graphGestures();await clickVisible('[data-selector-zoom-slider]');await settle();const slid=await state();assert.notEqual(slid.camera,moved.camera,'native range track did not adjust camera');await clickVisible('[data-selector-zoom-reset]');await settle();const reset=await state();assert.equal(reset.camera,before.camera,'real reset did not restore camera');
       await clickVisible('[data-selector-workbench-toggle]');await wait(()=>evaluate('document.querySelector("[data-selector-workbench]")?.hidden===true'),'real detail collapse');const collapsed=await snap(label+'-02-collapsed');assert.equal(collapsed.camera,reset.camera);await verifyCompare(compare('wide-collapsed',game,collapsed));await clickVisible('[data-selector-workbench-toggle]');await wait(()=>evaluate('document.querySelector("[data-selector-workbench]")?.hidden===false'),'real card expansion');await clean();results.push({name:'wheel-drag-slider-reset',before:before.camera,dragged:moved.camera,slider:slid.camera,reset:reset.camera})
     }
     const atlas=await snap(label+'-03-atlas');assert.equal(atlas.run,entered.run);await selectNode(office);await overview(office);const over=await snap(label+'-04-overview');assert.equal(over.run,entered.run);await verifyCompare(compare(label+'-polished',game,atlas,over));await backOverview();await backGame();assert.equal((await state()).run,entered.run);results.push({name:label,surface});
   }
   assert.equal(api.watched.filter(r=>r.exceptionDetails).length,0);report.verdict={results,geometryMax:Math.max(...report.comparisons.flatMap(x=>Object.values(x.diffs).map(Math.abs))),run:entered.run};await writeFile(prefix+'.json',JSON.stringify(report,null,2),{flag:'wx'});return;
 }
 if(stage==='contacts-return'){
   const recruit='base:spot:abydos_student_recruitment';if(await available('[data-next-area-right] [data-upgrade='+q(recruit)+']')){await clickVisible('[data-next-area-right] [data-upgrade='+q(recruit)+']');await wait(()=>evaluate("__ui.game.rosterSystem.isOwned(__ui.game.state,'Serika')"),'real free recruit',10000)}
   const returns=[];
   for(const [label,size] of [['wide',wide],['compact',small]]){
     await send('Emulation.setDeviceMetricsOverride',size);await settle();const game=await snap(label+'-01-game-baseline');
     await clickVisible('[data-workspace-navigation=contacts]');await wait(async()=> (await state()).route.kind==='contacts','actual contacts');await clean();if(await available("[data-select-variant=\"base:variant:serika\"]")){await clickVisible("[data-select-variant=\"base:variant:serika\"]");await wait(async()=> (await state()).contactsOwner==="base:variant:serika",'actual student selected',8000);await clean()}
     const source=await state();await clickVisible('[data-topbar-action=world-lines]');await expect('atlas');const atlas=await snap(label+'-02-atlas');assert.equal(atlas.run,source.run);await selectNode(office);await overview(office);const over=await snap(label+'-03-overview');await verifyCompare(compare(label+'-true-title-baseline',game,atlas,over));await backOverview();
     await clickVisible('[data-next-game-hud] .next-hud-round[data-selector-level-back]');await wait(async()=> (await state()).route.kind==='contacts','real atlas returns to contacts',10000);const returned=await snap(label+'-04-contacts-return');assert.equal(returned.run,source.run);assert.equal(returned.contactsOwner,source.contactsOwner);assert.equal(returned.contactsSummary,source.contactsSummary);await verifyCompare(compare(label+'-contacts-return',game,returned));returns.push({viewport:returned.page,owner:returned.contactsOwner,summary:returned.contactsSummary,run:returned.run,selectedStudentProven:source.contactsOwner==="base:variant:serika"});
     if(label==='wide'){await clickVisible('[data-contacts-workspace-leave]');await wait(async()=> (await state()).route.kind==='game','back to actual main game');await clean()}
   }
   assert.equal(api.watched.filter(r=>r.exceptionDetails).length,0);report.verdict={returns,geometryMax:Math.max(...report.comparisons.flatMap(x=>Object.values(x.diffs).map(Math.abs)))};await writeFile(prefix+'.json',JSON.stringify(report,null,2),{flag:'wx'});return;
 }
 for(const [label,size] of [['wide',wide],['compact',small]]){
   await send('Emulation.setDeviceMetricsOverride',size);await settle();const game=await snap(label+'-03-game');assert.equal(game.run,entered.run);
   if(label==='wide')await nativeMid(label+'-04-game-atlas-mid','[data-topbar-action=world-lines]','atlas');else{await clickVisible('[data-topbar-action=world-lines]');await expect('atlas');await clean()}
   const atlas=await snap(label+'-05-atlas');assert.equal(atlas.graphCount,1);assert.equal(atlas.run,game.run);
   await evaluate('window.__atlasViewport=document.querySelector("[data-selector-graph-viewport]")'); if(label==='wide'){
    await graphGestures();
    const button=await evaluate(`(()=>{const b=document.querySelector('[data-next-hud-menu-toggle]'),r=b.getBoundingClientRect();return{x:r.x+r.width/2,y:r.y+r.height/2}})()`);await send('Input.dispatchMouseEvent',{type:'mouseMoved',...button});await wait(()=>evaluate('!!document.querySelector("[data-next-hud-menu-toggle] [data-next-hud-tip]:not([hidden])")'),'real atlas HUD tooltip',3000);
    const tip=await evaluate(`(()=>{const b=document.querySelector('[data-next-hud-menu-toggle]').getBoundingClientRect(),t=document.querySelector('[data-next-hud-menu-toggle] [data-next-hud-tip]').getBoundingClientRect();return{centerDelta:(t.x+t.width/2)-(b.x+b.width/2),gap:t.y-b.bottom,left:t.left,right:t.right,width:innerWidth}})()`);assert.ok(Math.abs(tip.centerDelta)<=1&&tip.gap>=0&&tip.left>=0&&tip.right<=tip.width);evidence.push({name:'atlas-menu-tooltip',tip});await clickVisible('[data-next-hud-menu-toggle]');const opened=await snap('wide-05b-menu-open');await verifyCompare(compare('wide-menu',game,opened));await clickVisible('[data-next-hud-menu-toggle]');await clean();
   }await selectNode(office);const pre=await state();await overview(office);const over=await snap(label+'-06-overview');assert.equal(over.run,game.run);assert.equal(over.overviewId,office);assert.ok(over.graphRetained);await verifyCompare(compare(label,game,atlas,over));
   await backOverview();const restored=await snap(label+'-07-overview-cancel');assert.equal(restored.selected,office);assert.equal(restored.camera,pre.camera);assert.equal(restored.graphId,pre.graphId);assert.ok(restored.graphRetained);assert.equal(restored.run,game.run);
   if(label==='wide'){
     await selectNode(theme);await ensureUnlocked(theme);assert.equal((await state()).run,game.run,'unlock must not enter');await overview(theme);const target=await snap('wide-08-other-overview');assert.equal(target.overviewId,theme);assert.equal(target.background.target,theme);assert.equal(target.run,game.run);assert.notEqual(JSON.stringify(target.background),JSON.stringify(over.background),'actual target background not changed');await verifyCompare(compare('wide-other',game,target));await backOverview();await nativeMid('wide-09-atlas-game-mid','[data-next-game-hud] .next-hud-round','game');
   }else{await backGame()}
   const final=await snap(label+'-10-back-game');assert.equal(final.run,game.run);await verifyCompare(compare(label+'-return',game,final));
 }
 // Park and resume the same already-created world via actual overview controls.
 await clickVisible('[data-topbar-action=world-lines]');await expect('atlas');await clean();await selectNode(office);await overview(office);await clickVisible('[data-park-current-init]');await wait(async()=>{const s=await state();return !s.active&&s.parked===entered.run},'real parked run',15000);await clean();const parked=await snap('11-parked-overview');assert.equal(parked.overviewId,office);await clickVisible(confirm(office));await expect('game');await clean();const resumed=await snap('12-resumed-game');assert.equal(resumed.run,entered.run);
 // Legacy remains the existing graph and its own safe return.
 await prefer('legacy');await clickVisible('[data-topbar-action=world-lines]');await wait(async()=> (await state()).screen.startsWith('legacy-'),'legacy original selector');await clean();const old=await snap('13-legacy-selector');assert.equal(old.renderer,'legacy');assert.equal(old.graphCount,1);if(old.screen==='legacy-overview')await clickVisible('[data-selector-init-overview-back]');await clickVisible('[data-back-to-game]');await expect('game');await prefer('next');await clean();assert.equal((await state()).run,entered.run);
 assert.equal(api.watched.filter(r=>r.exceptionDetails).length,0,'uncaught exception');report.verdict={firstRun:entered.run,resumed:resumed.run,geometryMax:Math.max(...report.comparisons.flatMap(x=>Object.values(x.diffs).map(Math.abs))),legacyGraph:old.graphId};await writeFile(prefix+'.json',JSON.stringify(report,null,2),{flag:'wx'});
}
