/** Theme VI 0741, real selector scene (not synthetic SVG). One fresh browser
 * session; the last step seeds the free user-theme capability via the normal
 * domain command, in this isolated browser profile only; no author data edits. */
import assert from 'node:assert/strict';
import {writeFile} from 'node:fs/promises';
import {execFileSync} from 'node:child_process';
const out='.test-artifacts/theme-vi-selector';
const fields=new Set(['fill','edge','ring','icon','label','badge','check','badge-edge','icon-plate','label-plate'].map(k=>'--ac-next-graph-'+k));
const shot=async(send,name)=>{const path=out+'-'+name+'.png';await writeFile(path,Buffer.from((await send('Page.captureScreenshot',{format:'png'})).data,'base64'));return path};
export async function verifySelectorPaint({evaluate,wait,clickVisible,send,watched}){
  const report={revision:execFileSync('git',['rev-parse','HEAD'],{encoding:'utf8'}).trim(),passed:false};
  const save=()=>writeFile(out+'.json',JSON.stringify(report,null,2));
  const visible=selector=>evaluate(`!!document.querySelector(${JSON.stringify(selector)})?.checkVisibility()`);
  async function change(next){
    if(!await visible('.theme-lab')){
      if(!await visible('[data-theme-float].open [data-theme-lab]'))await clickVisible('#theme-palette-btn');
      await clickVisible('[data-theme-lab]');
    }
    await clickVisible('.theme-lab [data-pipeline="'+(next?'next':'legacy')+'"]');
    await wait(()=>evaluate('__ui.nextTheme==='+next),'selector pipeline did not switch');
    await clickVisible('.theme-lab [data-close]');
    if(await visible('[data-theme-float].open [data-theme-float-close]'))await clickVisible('[data-theme-float].open [data-theme-float-close]');
    await new Promise(r=>setTimeout(r,300));
  }
  const snapshot=()=>evaluate(`(()=>{
    const read=(node,selector,property)=>{const el=node.querySelector(selector);return el?getComputedStyle(el)[property]:null;};
    const rows=[...document.querySelectorAll('[data-selector-node]')].map(node=>{
      const receipt=__ui.themeSession.receipt(node),plan=receipt?.plan,vars=plan?.vars??{};
      const norm=key=>{const c=document.createElement('span').style;c.color=vars['--ac-next-graph-'+key]??'';return c.color||null};
      const style=getComputedStyle(node);
      return {id:node.getAttribute('data-node-id'),kind:node.getAttribute('data-selector-node-kind'),state:node.getAttribute('data-selector-node-state'),
        identity:receipt?.control?.key,planKey:plan?.key,hasOutput:receipt?.hasOutput,vars:Object.keys(vars),styles:Object.keys(plan?.styles??{}),children:plan?.children?.length??0,owned:node.hasAttribute('data-next-control-own'),
        marker:node.hasAttribute('data-next-selector-node'),inline:node.style.cssText,pressed:node.getAttribute('aria-pressed'),focus:node===document.activeElement,
        transform:node.getAttribute('transform'),actual:{fill:read(node,'.selector-node-body','fill'),edge:read(node,'.selector-node-body','stroke'),ring:read(node,'.selector-node-ring','stroke'),
          icon:read(node,'.selector-node-icon','stroke'),label:read(node,'.selector-node-label','fill'),glyph:read(node,'.selector-node-glyph','fill'),check:read(node,'.selector-node-check','stroke')},
        expected:Object.fromEntries(['fill','edge','ring','icon','label','check'].map(key=>[key,norm(key)])),
        fingerprint:plan?.fingerprint,graphVars:[...style].filter(k=>k.startsWith('--ac-next-graph-'))};
    });
    return {rows,selection:__ui.selectorPage.selectedNode,camera:document.querySelector('[data-selector-graph-viewport]')?.getAttribute('transform')??document.querySelector('[data-selector-graph-world]')?.getAttribute('transform'),next:__ui.nextTheme};
  })()`);
  function assertGraph(snapshot){
    assert.ok(snapshot.rows.filter(row=>row.kind==='init').length>=2,'need two actual Init nodes');
    assert.ok(snapshot.rows.some(row=>row.kind==='global-enh'),'need actual global Enhancement node');
    for(const row of snapshot.rows){
      assert.ok(row.identity&&row.hasOutput&&row.marker&&row.owned,'no specialised receipt '+row.id);
      assert.deepEqual(row.planKey,row.identity,'specialized output belongs to another instance');
      assert.ok(row.vars.length>3&&row.vars.every(k=>fields.has(k)),row.id+' painter wrote outside whitelist '+JSON.stringify(row.vars));
      assert.deepEqual(row.styles,[],'specialised renderer wrote generic styles');
      assert.equal(row.children,0,'specialised renderer drew ordinary decor');
      for(const key of ['fill','edge','ring','label'])assert.equal(row.actual[key],row.expected[key],row.id+' '+key);
      if(row.state==='fog')assert.equal(row.actual.glyph,row.expected.icon,row.id+' fog glyph');
      else assert.equal(row.actual.icon,row.expected.icon,row.id+' icon');
      if(row.state==='active'||row.state==='owned')assert.equal(row.actual.check,row.expected.check,row.id+' check mark');
    }
    assert.ok(new Set(snapshot.rows.map(row=>row.expected.fill)).size>1,'heterogeneous selector nodes lost visible colours');
  }
  try{
    await wait(()=>visible('[data-selector-node]'),'selector scene not mounted');
    await change(true);
    report.initial=await snapshot();assertGraph(report.initial);
    report.initialShot=await shot(send,'initial');
    const candidate=report.initial.rows.find(row=>row.pressed!=='true'&&row.kind==='init')??report.initial.rows.find(row=>row.pressed!=='true');
    assert.ok(candidate,'no unselected graph node');
    const target='[data-selector-node][data-node-id='+JSON.stringify(candidate.id)+']';
    const point=await evaluate(`(()=>{const node=document.querySelector(${JSON.stringify(target)}),r=node.querySelector('.selector-node-body').getBoundingClientRect();return {x:r.x+r.width/2,y:r.y+r.height/2};})()`);
    await evaluate(`globalThis.selectorProofAnchor=document.querySelector(${JSON.stringify(target)})`);
    await send('Input.dispatchMouseEvent',{type:'mouseMoved',...point});
    assert.equal(await evaluate(`!!document.elementFromPoint(${point.x},${point.y})?.closest(${JSON.stringify(target)})`),true,'node is not actually hit-testable');
    await send('Input.dispatchMouseEvent',{type:'mousePressed',button:'left',clickCount:1,...point});
    await send('Input.dispatchMouseEvent',{type:'mouseReleased',button:'left',clickCount:1,...point});
    await wait(()=>evaluate(`document.querySelector(${JSON.stringify(target)})?.getAttribute('aria-pressed')==='true'`),'native graph selection not applied');
    await new Promise(r=>setTimeout(r,550));
    // Set a non-default camera through its actual range slider, so rollback does
    // not pass merely because all camera values happen to be zero.
    const zoomPoint=await evaluate(`(()=>{const r=document.querySelector('[data-selector-zoom-slider]').getBoundingClientRect();return {x:r.x+r.width*.79,y:r.y+r.height/2};})()`);
    await send('Input.dispatchMouseEvent',{type:'mouseMoved',...zoomPoint});
    await send('Input.dispatchMouseEvent',{type:'mousePressed',button:'left',clickCount:1,...zoomPoint});
    await send('Input.dispatchMouseEvent',{type:'mouseReleased',button:'left',clickCount:1,...zoomPoint});
    await wait(()=>evaluate("Number(document.querySelector('[data-selector-zoom-slider]').value)>100"),'native slider did not change zoom');
    report.selected=await snapshot();assertGraph(report.selected);
    assert.notEqual(report.selected.camera,report.initial.camera,'camera stayed at its default');
    assert.equal(await evaluate(`selectorProofAnchor===document.querySelector(${JSON.stringify(target)})`),true,'selection rebuilt graph node');
    report.selectedShot=await shot(send,'selected');
    // Failure is induced in candidate preparation only. The temporary input
    // attribute is restored immediately; existing graph geometry remains.
    report.failure=await evaluate(`(()=>{
      const node=selectorProofAnchor,attr=node.getAttribute('data-selector-node-state'),receipt=__ui.themeSession.receipt(node);
      let error;node.removeAttribute('data-selector-node-state');
      try{__ui.themeSession.refresh()}catch(e){error=String(e)}
      finally{node.setAttribute('data-selector-node-state',attr)}
      return {error,same:receipt?.plan===__ui.themeSession.receipt(node)?.plan};
    })()`);
    assert.match(report.failure.error??'',/星图节点缺少/);
    assert.equal(report.failure.same,true,'failed candidate replaced committed graph');
    report.afterFailure=await snapshot();
    assert.deepEqual(report.afterFailure.selection,report.selected.selection);
    assert.equal(report.afterFailure.camera,report.selected.camera);
    assert.deepEqual(report.afterFailure.rows.map(r=>[r.id,r.transform,r.actual]),report.selected.rows.map(r=>[r.id,r.transform,r.actual]));
    await change(false);report.legacy=await snapshot();
    assert.equal(report.legacy.next,false);
    assert.ok(report.legacy.rows.every(row=>!row.marker&&!row.owned&&!row.inline.includes('--ac-next-graph-')&&row.graphVars.length===0),'dedicated fields remained after Legacy release');
    report.legacyShot=await shot(send,'legacy');
    await change(true);report.restored=await snapshot();assertGraph(report.restored);
    assert.deepEqual(report.restored.selection,report.selected.selection);
    assert.equal(report.restored.camera,report.selected.camera);
    report.restoredShot=await shot(send,'restored');
    const enh='base:enhancement:user-theme-editor',enhNode='[data-selector-node][data-global-enh-select="'+enh+'"]';
    // Use the product command as isolated setup for the owned/check state;
    // the native selector interaction and zoom have already been tested above.
    // The workbench purchase button is not accessible from all selection views.
    report.grant=await evaluate(`__ui.commands.purchaseEnhancement(${JSON.stringify(enh)})`);
    assert.equal(report.grant.status,'committed');
    await evaluate('__ui.render()');
    await wait(()=>evaluate(`['owned','active'].includes(document.querySelector(${JSON.stringify(enhNode)})?.getAttribute('data-selector-node-state'))`),'owned check mark did not update');
    await new Promise(r=>setTimeout(r,350));
    report.owned=await snapshot();assertGraph(report.owned);
    const owned=report.owned.rows.find(row=>row.id==='global-enh:'+enh);
    assert.ok(owned?.expected.check&&owned.actual.check===owned.expected.check,'actual owned mark has no dedicated ink');
    report.ownedShot=await shot(send,'owned');
    report.passed=true;
  } finally {
    report.console=watched;
    await save();
    console.log('Theme VI selector paint',JSON.stringify({passed:report.passed,rows:report.restored?.rows.length??report.initial?.rows.length,report:out+'.json'}));
  }
}
