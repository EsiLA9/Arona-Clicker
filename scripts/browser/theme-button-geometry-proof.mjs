/** Real topbar shape proof. Only a disposable Base clone changes author declarations. */
import assert from 'node:assert/strict';
import {writeFile} from 'node:fs/promises';
import {execFileSync} from 'node:child_process';
const pick='#theme-palette-btn';
const settle=async ({evaluate})=>{await evaluate('new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))');await new Promise(r=>setTimeout(r,230));};
async function mount(config){
  const [{defaultDatapack},{GameInstance},{UIController}]=await Promise.all([
    import('/src/arona-clicker/content/default-datapack.ts'),import('/src/arona-clicker/runtime/runtime-game-instance.ts'),import('/src/ui/controller/controller.ts')]);
  const prev=globalThis.__geometryProof;if(prev){prev.ctrl.destroy();prev.game.dispose();}else __ui.destroy();
  const root=document.querySelector('#app');root.replaceChildren();const base=structuredClone(defaultDatapack);
  const declaration={id:'header.button',shape:config.skew?'rounded-parallelogram':'rounded-rectangle',cornerRadius:0,skewXDeg:config.skew,
    layers:[{id:'geometry-proof',kind:'solid',value:'#12304a'}],...(config.author?{decoration:{color:'#ee00ee',width:3,inset:0,opacity:1,style:'solid'}}:{})};
  function update(node){
    if(!node||typeof node!=='object')return;
    if(Array.isArray(node.presentation?.hosts))node.presentation.hosts=node.presentation.hosts.flatMap(row=>row.id!=='header.button'?[row]:config.plain?[]:[structuredClone(declaration)]);
    for(const value of Object.values(node))update(value);
  }
  if(!config.original)update(base);
  const game=new GameInstance();game.init([base]);game.inits.startNewGame('base:init:schale_office');game.storyService.resetPlayback();
  game.mutations.addEnhancement('base:enhancement:user-theme-editor');
  const ctrl=new UIController(game,root);ctrl.mount();ctrl.commands.stop();ctrl.render();
  globalThis.__geometryProof={game,ctrl};return config.original?'Base original':config.plain?'Base without header.button':declaration;
}
function read(){
  const el=document.querySelector('#theme-palette-btn'),receipt=__geometryProof.ctrl.themeSession.receipt(el),plan=receipt?.effectivePlan??receipt?.plan;
  const measure=node=>{
    const r=node.getBoundingClientRect(),s=getComputedStyle(node),m=new DOMMatrix(s.transform==='none'?undefined:s.transform);
    return {box:[r.x,r.y,r.width,r.height],transform:s.transform,skew:m.c,opacity:Number(s.opacity),border:s.borderLeftColor,borderWidth:parseFloat(s.borderLeftWidth),
      borderStyle:s.borderLeftStyle,background:s.backgroundColor,shadow:s.boxShadow,outline:s.outline,display:s.display,
      color:s.color,marker:node.getAttribute('data-next-decoration')??node.className,visibility:s.visibility};
  };
  const layer=[...el.querySelectorAll(':scope > [data-next-decoration],:scope > .presentation-host-background')].map(measure).filter(x=>x.display!=='none');
  const body=el.querySelector('[data-next-ink=body]'),b=body.getBoundingClientRect();
  const resolved=plan?.vars['--next-surface-edge-ink'];
  const canvas=document.createElement('canvas').getContext('2d');canvas.fillStyle=resolved??'#000000';
  const r=el.getBoundingClientRect();
  return {host:measure(el),body:[b.x,b.y,b.width,b.height],layers:layer,edge:resolved,edgeNormalized:canvas.fillStyle,
    key:receipt?.control?.key,driver:receipt?.stateDriver,state:receipt?.currentState??el.dataset.themeState,
    authority:plan?.authority,planChildren:plan?.children?.map(x=>({id:x.layerId,styles:x.styles})),
    focus:document.activeElement===el,focusVisible:el.matches(':focus-visible'),disabled:el.disabled,layout:[el.offsetWidth,el.offsetHeight],
    hit:document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)?.closest('button')===el};
}
const delta=(a,b)=>Math.max(...a.map((v,i)=>Math.abs(v-b[i])));
function rgb(s){
  if(/^#[\da-f]{6}$/i.test(s))return [1,3,5].map(i=>parseInt(s.slice(i,i+2),16));
  const out=s?.match(/[\d.]+/g)?.map(Number);return out?.length>=3?out.slice(0,3):undefined;
}
const clipOf=([x,y,w,h])=>({x:Math.floor(x-13),y:Math.floor(y-5),width:Math.ceil(w+26),height:Math.ceil(h+10),scale:1});
function points(row,config){
  const [x,y,w,h]=row.host.box,skew=Math.tan(config.skew*Math.PI/180);
  const strokes=row.layers.filter(c=>c.borderWidth>0&&c.borderStyle!=='none'&&(rgb(c.border)||[]).length===3);
  const slant=strokes.find(s=>Math.abs(s.skew-skew)<.025);
  const edge=slant??(!config.skew?strokes[0]??row.host:undefined);
  const result={rect:[],slanted:[]};
  for(const dy of [6,8,h-8,h-6]){
    const at=y+dy,dx=skew*(dy-h/2);
    if(Math.abs(dx)>=2.2){const rectX=dx>0?x+.55:x+w-.55;result.rect.push([rectX,at]);}
    for(const side of [0,1]){
      const b=edge?.box??row.host.box;
      const left=edge?b[0]+(edge.skew>0?edge.skew*(at-b[1]):edge.skew*(at-b[1]-b[3])):x+dx;
      const width=edge?b[2]-Math.abs(edge.skew)*b[3]:w;
      for(let i=-1;i<=4;i++)result.slanted.push([left+(side?width-i:i),at]);
    }
  }
  const expected=config.author&&!config.original?[238,0,238]:rgb(edge?.border??row.edgeNormalized);
  return {...result,expected,edge,slant:!!slant};
}
async function capture(api,config,label,row){
  const clip=clipOf(row.host.box),pts=points(row,config);
  const screenshot=async()=> (await api.send('Page.captureScreenshot',{format:'png',clip,captureBeyondViewport:false})).data;
  const image=await screenshot(),saved=await api.evaluate(`(()=>{const e=document.querySelector('${pick}');const value=[e.style.getPropertyValue('visibility'),e.style.getPropertyPriority('visibility')];e.style.setProperty('visibility','hidden','important');return value;})()`);
  let background;
  try{await api.evaluate('new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))');background=await screenshot();}
  finally{await api.evaluate(`(()=>{const e=document.querySelector('${pick}');e.style.removeProperty('visibility');const [v,p]=${JSON.stringify(saved)};if(v)e.style.setProperty('visibility',v,p)})()`);}
  const readPixels=async data=>api.evaluate(`(async()=>{
    const i=new Image();i.src='data:image/png;base64,'+${JSON.stringify(data)};await i.decode();
    const cv=document.createElement('canvas');cv.width=i.width;cv.height=i.height;
    const c=cv.getContext('2d');c.drawImage(i,0,0);
    const clip=${JSON.stringify(clip)},pts=${JSON.stringify(pts)};
    const get=([x,y])=>[...c.getImageData(Math.floor((x-clip.x)*i.width/clip.width),Math.floor((y-clip.y)*i.height/clip.height),1,1).data].slice(0,3);
    return {rect:pts.rect.map(get),slanted:pts.slanted.map(get)};
  })()`);
  const paint=await readPixels(image),back=await readPixels(background);
  const changed=paint.rect.filter((v,i)=>delta(v,back.rect[i])>15).length;
  const expectedAt=i=>pts.expected?.map((v,k)=>v*row.host.opacity+back.slanted[i][k]*(1-row.host.opacity));
  const realEdge=paint.slanted.filter((v,i)=>pts.expected&&delta(v,expectedAt(i))<=35&&delta(v,back.slanted[i])>12).length;
  const path='.test-artifacts/theme-button-geometry-'+config.id+'-'+label+'.png';await writeFile(path,Buffer.from(image,'base64'));
  return {row,points:pts,paint,back,rectangularLeak:changed,edgePixels:realEdge,screenshot:path};
}
export async function runThemeButtonGeometryProof(api){
  const {evaluate,clickVisible,wait,send}=api;
  const report={revision:execFileSync('git',['rev-parse','HEAD'],{encoding:'utf8'}).trim(),dirty:Boolean(execFileSync('git',['status','--porcelain'],{encoding:'utf8'}).trim()),passed:false,cases:[]};
  const visual=()=>evaluate('('+read.toString()+')()');
  const move=async inside=>{const row=await visual(),[x,y,w,h]=row.host.box;await send('Input.dispatchMouseEvent',{type:'mouseMoved',x:inside?x+w/2:4,y:inside?y+h/2:4});await settle(api);};
  const switchMode=async next=>{
    if(!await evaluate("document.querySelector('[data-theme-float]')?.classList.contains('open')"))await clickVisible(pick);
    await clickVisible('[data-theme-lab]');await clickVisible('.theme-lab [data-pipeline='+(next?'next':'legacy')+']');
    await wait(()=>evaluate('__geometryProof.ctrl.nextTheme==='+next),'pipeline switch failed');await clickVisible('.theme-lab [data-close]');await move(false);
  };
  const cases=[{id:'positive',author:true,skew:24},{id:'negative',author:true,skew:-24},{id:'zero',author:true,skew:0},
    {id:'functional-skew',author:false,skew:24},{id:'plain',plain:true,author:false,skew:0},{id:'base-original',original:true,author:true,skew:-6}];
  try{
    for(const config of cases){
      const item={config,author:await evaluate('('+mount.toString()+')('+JSON.stringify(config)+')'),states:{}};report.cases.push(item);
      await move(false);item.legacyBefore=await visual();
      await switchMode(true);item.next=await capture(api,config,'normal',await visual());
      await move(true);item.states.hover=await visual();assert.equal(item.states.hover.state,'hover');if(config.id==='positive')item.hoverPixels=await capture(api,config,'hover',item.states.hover);
      await clickVisible(pick);await wait(()=>evaluate("document.querySelector('[data-theme-float]')?.classList.contains('open')"),'real palette click failed');
      await settle(api);item.states.active=await visual();assert.equal(item.states.active.state,'active');if(config.id==='positive')item.activePixels=await capture(api,config,'active',item.states.active);
      await clickVisible('[data-theme-float-close]');await move(false);
      await evaluate("document.querySelector('#theme-palette-btn').disabled=true");await move(true);item.states.disabled=await visual();assert.equal(item.states.disabled.state,'disabled');assert.equal(item.states.disabled.host.opacity,.4);if(config.id==='positive')item.disabledPixels=await capture(api,config,'disabled',item.states.disabled);
      await evaluate("document.querySelector('#theme-palette-btn').disabled=false");await move(false);
      await evaluate("document.querySelector('#theme-palette-btn').focus({preventScroll:true})");
      for(const type of ['rawKeyDown','keyUp'])await send('Input.dispatchKeyEvent',{type,key:'Tab',code:'Tab',windowsVirtualKeyCode:9});
      for(const type of ['rawKeyDown','keyUp'])await send('Input.dispatchKeyEvent',{type,key:'Tab',code:'Tab',windowsVirtualKeyCode:9,modifiers:8});
      await settle(api);item.states.focus=await visual();assert.equal(item.states.focus.focus,true);assert.equal(item.states.focus.focusVisible,true);if(config.id==='positive')item.focusPixels=await capture(api,config,'focus',item.states.focus);
      for(const name of ['hover','active','disabled','focus'])assert.deepEqual(item.states[name].layout,item.next.row.layout,'state changed button layout '+name);
      await switchMode(false);item.legacyAfter=await visual();
      assert.deepEqual(item.legacyBefore.layout,item.legacyAfter.layout,'Legacy layout not restored');assert.equal(item.legacyAfter.key,undefined,'Legacy leaked Next receipt');
      assert.ok(item.legacyAfter.hit&&item.next.row.hit,'lost pointer target');
      item.pipelineBoxDelta=item.next.row.layout.map((v,i)=>v-item.legacyBefore.layout[i]); // Palette glyphs differ between Legacy and Next; compare same-mode boxes below.
      if(config.original){assert.ok(item.next.points.slant,'original Base slanted stroke missing');assert.ok(item.next.row.layers.some(l=>l.marker.includes('@stack')&&Math.abs(l.skew-Math.tan(-6*Math.PI/180))<.015),'original Base background does not follow -6°');assert.ok(item.next.row.host.borderWidth>0&&(item.next.row.host.border==='rgba(0, 0, 0, 0)'||item.next.row.host.border==='transparent'),'original Base host did not retain transparent physical border width');}
      if(!config.original){
        if(config.skew){assert.ok(item.next.points.slant,'no real slanted main edge '+config.id);assert.equal(item.next.rectangularLeak,0,'rectangular-only pixels were painted '+config.id);}
        assert.ok(item.next.edgePixels>0,'main edge not visibly painted '+config.id);
        if(config.id==='positive'){for(const state of ['hoverPixels','activePixels','disabledPixels','focusPixels']){assert.ok(item[state].edgePixels>0,'main edge missing during '+state);if(state!=='focusPixels')assert.equal(item[state].rectangularLeak,0,'rectangular leak during '+state);}}
        if(config.skew){const h=item.next.row.host;assert.ok(h.borderWidth===0||h.borderStyle==='none'||h.border==='rgba(0, 0, 0, 0)'||h.border==='transparent','unwanted rectangular host main edge '+config.id+' '+h.border);}
      }
      console.log('button geometry',config.id,'rectangle leak',item.next.rectangularLeak,'edge pixels',item.next.edgePixels,'slant',item.next.points.slant);
    }
    {const ordinary=report.cases.find(c=>c.config.plain).next.row.layout;for(const c of report.cases)assert.deepEqual(c.next.row.layout,ordinary,'geometry changed the Next product layout: '+c.config.id);}
    report.passed=true;
  }catch(error){report.error=String(error);throw error;}
  finally{
    await evaluate('(()=>{const p=globalThis.__geometryProof;if(p){p.ctrl.destroy();p.game.dispose();delete globalThis.__geometryProof}})()').catch(()=>{});
    await writeFile('.test-artifacts/theme-button-geometry-candidate.json',JSON.stringify(report,null,2));
  }
}