/** 0731: actual player and authored theme editor continuity. Chrome uses a disposable profile. */
import assert from 'node:assert/strict';
import { writeFile } from 'node:fs/promises';
import { enterOffice } from './editor-theme-proof.mjs';
export async function runThemeAuthorProof({send,evaluate,wait,clickVisible,ready,watched}){
  const report={steps:[],passed:false,limitations:[]};
  const exists=selector=>evaluate('!!document.querySelector('+JSON.stringify(selector)+')');
  const field=(selector)=>evaluate('document.querySelector('+JSON.stringify(selector)+')?.value');
  const write=()=>writeFile('.test-artifacts/theme-author.json',JSON.stringify(report,null,2));
  const shot=async(name)=>{
    const png=await send('Page.captureScreenshot',{format:'png'});
    const path='.test-artifacts/theme-author-'+name+'.png';
    await writeFile(path,Buffer.from(png.data,'base64'));return path;
  };
  const step=async (name,data={})=>{report.steps.push({name,...data});await write();console.log('author-proof '+name);};
  const player=()=>evaluate("JSON.parse(JSON.stringify({active:__ui.game.state.activeTheme,user:__ui.game.state.userTheme,custom:__ui.game.state.customThemes}))");
  const quote=JSON.stringify;
  const center=selector=>evaluate(`document.querySelector(${quote(selector)})?.scrollIntoView({block:'center',inline:'nearest'})`);
  const text=async(selector,value)=>{
    await center(selector);
    assert.equal(await evaluate(`!!document.querySelector(${quote(selector)})?.readOnly`),false,'field is read only: '+selector);
    await clickVisible(selector);
    for(const type of ['rawKeyDown','keyUp']) await send('Input.dispatchKeyEvent',{type,key:'a',code:'KeyA',windowsVirtualKeyCode:65,modifiers:2});
    await send('Input.insertText',{text:value});
    await wait(async()=>await field(selector)===value,'input did not retain '+value,4000);
  };
  const color=async(selector,value)=>{
    await evaluate(`(()=>{const el=document.querySelector(${quote(selector)});if(!el||el.disabled||el.type!=='color')throw Error('color control missing');el.value=${quote(value)};el.dispatchEvent(new Event('input',{bubbles:true}));})()`);
    await wait(async()=>await field(selector)===value,'color control reset',4000);
  };
  const pipe=(name)=>'.theme-lab [data-pipeline='+quote(name)+']';
  const modal='.app-modal.is-open .user-theme-editor';
  const modalRoot='.app-modal.is-open';
  const input=modal+' [data-user-theme-palette="0"]';
  const session=()=>evaluate("document.querySelector('.user-theme-editor')?.dataset.userThemeSession");
  async function switchPipeline(next){
    const hit=await evaluate(`(()=>{const el=document.querySelector(${quote(pipe(next?'next':'legacy'))});if(!el)return false;const r=el.getBoundingClientRect();return el.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2));})()`);
    if(hit)await clickVisible(pipe(next?'next':'legacy'));
    else {
      // A modal may intentionally block the inactive background tool. Exercise the same production
      // controller request to test continuity under such an owner change, not a fabricated hit.
      report.limitations.push('Modal covers floating switch: used its real UIController.requestThemePipeline command, not a pointer click.');
      await evaluate(`__ui.requestThemePipeline(${next})`);
    }
    await wait(()=>evaluate('!!__ui.nextTheme==='+next),'pipeline request not committed',6000);
  }
  async function openUser(){
    if(!await exists('[data-theme-float].open'))await clickVisible('#theme-palette-btn');
    await clickVisible('[data-theme-float].open [data-open-user-theme]');
    await wait(()=>exists(modal+' [data-user-theme-palette="0"]'),'user theme UI did not open');
    assert.equal(await evaluate(`document.querySelector(${quote(input)}).disabled`),false,'player capability not available');
  }
  try{
    await enterOffice({send,evaluate,wait,clickVisible});
    // Fresh profile setup uses the normal game command (not direct state mutation)
    // because the automatic opening story prevents reliable graph navigation during the grant.
    const grant=await evaluate("__ui.commands.purchaseEnhancement('base:enhancement:user-theme-editor')");
    assert.equal(grant.status,'committed');
    await wait(()=>evaluate('__ui.game.userThemeService.capability().active'),'normal purchase command did not grant theme capability',5000);
    await evaluate('__ui.render()');
    await step('fixture-capability',{grant,method:'normal GameCommands.purchaseEnhancement'});
    await clickVisible('#theme-palette-btn');
    await clickVisible('[data-theme-lab]');
    await switchPipeline(true);
    // Move the floating lab away from the theme popover so normal controls remain hit-testable.
    const grip=await evaluate("document.querySelector('.theme-lab [data-grip]').getBoundingClientRect().toJSON()");
    const from={x:grip.x+grip.width/2,y:grip.y+grip.height/2};
    await send('Input.dispatchMouseEvent',{type:'mousePressed',button:'left',buttons:1,clickCount:1,...from});
    await send('Input.dispatchMouseEvent',{type:'mouseMoved',button:'left',buttons:1,x:30,y:170});
    await send('Input.dispatchMouseEvent',{type:'mouseReleased',button:'left',buttons:0,clickCount:1,x:30,y:170});
    const before=await player();
    await openUser();
    const first=await session();
    await color(input,'#4b8b71');
    const unsaved=await field(input);
    assert.deepEqual(await player(),before);
    await switchPipeline(false);
    assert.equal(await session(),first);
    assert.equal(await field(input),unsaved);
    await switchPipeline(true);
    assert.equal(await session(),first);
    assert.equal(await field(input),unsaved);
    assert.deepEqual(await player(),before);
    await step('player-draft-switch',{session:first,unsaved,screenshot:await shot('player-draft')});
    await clickVisible(modalRoot+' [data-user-theme-save]');
    await wait(async()=>!await exists(modal),'player save did not close the modal',5000);
    const saved=await player();
    assert.equal(saved.active.kind,'custom');
    const custom=saved.custom[saved.active.id];
    assert.equal(custom.paletteV2.entries[0].color.hex,unsaved);
    assert.equal(custom.palette,undefined,'old positional palette persisted');
    await step('player-save',{saved,screenshot:await shot('player-saved')});
    await openUser();assert.equal(await field(input),unsaved);
    await color(input,'#d34f91');
    assert.deepEqual(await player(),saved);
    await clickVisible(modalRoot+' .modal-close');
    await wait(async()=>!await exists(modal),'player cancellation did not close',5000);
    assert.deepEqual(await player(),saved);
    await openUser();assert.equal(await field(input),unsaved);
    await clickVisible(modalRoot+' .modal-close');
    await step('player-reopen-cancel',{color:unsaved,savedUnchanged:true});
    if(await exists('.theme-lab'))await clickVisible('.theme-lab [data-close]');
    // Provision a real working copy (no fake inspector markup or fake save).
    const record=await evaluate(`(async()=>{const packs=__ui.host.packs,base=packs.getPackCatalog().entries.find(e=>e.modName==='base'&&e.editingMode!=='editing');if(!base)throw Error('Base pack not found');const r=await packs.createAuthorEditingPack(base.id,'theme-author-native-proof');if(!r.ok)throw Error(r.message);await __ui.host.author.openAuthoringWorkingView(r.packRecordId);return r.packRecordId})()`);
    // Story's working-source selector intentionally lists adopted sources only. Use its normal
    // adoption coordinator to adopt the cloned base without a fresh player run before opening it.
    const adopted=await evaluate(`(async()=>{const host=__ui.host,base=host.packs.getRunningPackId('base'),config=host.packs.getPackConfiguration();const replace=ids=>ids.map(id=>id===base?${quote(record)}:id).filter((id,i,a)=>a.indexOf(id)===i);return await host.adoption.saveAndApply({enabledIds:replace(config.enabledIds),order:[...new Set([...config.order,...host.packs.getPackCatalog().entries.map(e=>e.id)])]},false)})()`);
    assert.equal(adopted.ok,true,JSON.stringify(adopted));
    await wait(()=>evaluate(`__ui.host.packs.getRunningPackId('base')===${quote(record)}`),'working clone was not adopted',8000);
    // Adoption is separate fixture setup. Subsequent authored edits must preserve exactly this adopted snapshot.
    const adoptedPlayer=await player();
    assert.deepEqual(adoptedPlayer.custom,saved.custom,'normal adoption changed player custom palette');
    await step('fixture-adopted',{record,playerCustomUnchanged:true});
    const groupId='base:colorgroup:coral',storyId='base:story:schale_theme_lite_test';
    const packState=()=>evaluate(`(async()=>{const copies=__ui.host.author.workingCopies,stamp=copies.savedStamp(${quote(record)}),snap=copies.authorSnapshot(${quote(record)});const group=[];for(const file of snap.files){if(!file.path.endsWith('.json'))continue;let data;try{data=JSON.parse(await file.bytes.text())}catch{continue};for(const g of data.colorGroups??[])if(g.id===${quote(groupId)})group.push({path:file.path,definition:g})}return {head:stamp.head,group}})()`);
    const beforePack=await packState();
    assert.equal(beforePack.group.length,1);
    await clickVisible('#story-editor-launch');
    await wait(()=>exists('[data-editor-workspace]'),'Story workbench absent');
    if(await exists('[data-theme-float].open'))await clickVisible('[data-theme-float-close]');
    if(!await exists('[data-editor-workspace-action="back"]'))await clickVisible('[data-editor-workspace-action="mode"]');
    const explorer='[data-column-instance="editor-workbench/editor-explorer"]',source=explorer+' select[data-editor-source]',query=explorer+' input[data-editor-explorer-query]';
    const filter=explorer+' [data-editor-explorer-control="filters"]';
    if(!await evaluate(`!!document.querySelector(${quote(source)})?.getBoundingClientRect().width`))await clickVisible(filter);
    const select=async (sel,value)=>evaluate(`(()=>{const el=document.querySelector(${quote(sel)});if(!el||![...el.options].some(o=>o.value===${quote(value)}))throw Error('option not found '+${quote(value)});el.value=${quote(value)};el.dispatchEvent(new Event('change',{bubbles:true}));})()`);
    const category=explorer+' [data-editor-explorer-control="category"]';
    const cats=await evaluate(`[...document.querySelector(${quote(category)}).options].map(o=>o.value)`);
    if(cats.includes('stories'))await select(category,'stories');
    await wait(()=>evaluate(`[...document.querySelector(${quote(source)})?.options??[]].some(o=>o.value===${quote('pack:'+record)})`),'working source option absent',6000);
    await select(source,'pack:'+record);
    await text(query,storyId);
    const rows=explorer+' [data-editor-placement-select]';
    const match=await wait(()=>evaluate(`[...document.querySelectorAll(${quote(rows)})].find(e=>e.textContent.includes('夏莱主厅·主题演出压力测试'))?.dataset.editorPlacementKey`),'Story search did not find working definition',10000);
    await clickVisible(rows+'[data-editor-placement-key='+quote(match)+']');
    await clickVisible('[data-editor-node="p1-op1"]');
    const open='[data-story-theme-content-open="color-group"][data-story-theme-content-id='+quote(groupId)+']';
    await center(open);await clickVisible(open);
    const panel='.story-editor-theme-content';
    const path=(name)=>panel+' [data-theme-content-path='+quote(JSON.stringify(name))+']';
    const slot=path(['paletteV2','entries',0,'color']);
    await wait(()=>exists(slot),'author slot controls missing');
    const authorSession=()=>evaluate('__ui.editor.storyEditor.state.themeContentEdit?.session.sessionId');
    const draftId=await authorSession();
    const firstValue=await field(slot);
    const editValue='#427db9';
    await text(slot,editValue);
    await center(panel+' [data-theme-content-action="preview"]');
    await clickVisible(panel+' [data-theme-content-action="preview"]');
    assert.deepEqual(await packState(),beforePack,'author preview changed saved file');
    assert.deepEqual(await player(),adoptedPlayer);
    if(!await exists('.theme-lab')){await clickVisible('[data-editor-workspace-action="theme"]');await clickVisible('[data-theme-lab]');if(await exists('[data-theme-float].open'))await clickVisible('[data-theme-float-close]');}
    await switchPipeline(false);await switchPipeline(true);
    assert.equal(await authorSession(),draftId);assert.equal(await field(slot),editValue);
    await step('author-draft-switch',{session:draftId,initial:firstValue,preview:editValue,screenshot:await shot('author-draft')});
    await center(panel+' [data-theme-content-action="save"]');
    await clickVisible(panel+' [data-theme-content-action="save"]');
    await wait(async()=>!await exists(panel),'author save did not close editor',6000);
    const afterPack=await packState();
    assert.equal(afterPack.group.length,1);
    assert.equal(afterPack.group[0].definition.paletteV2.entries[0].color.hex,editValue,'author save did not update actual working file');
    assert.deepEqual(await player(),adoptedPlayer);
    await step('author-save',{beforeHead:beforePack.head,afterHead:afterPack.head,definition:afterPack.group[0],screenshot:await shot('author-saved')});
    await center(open);await clickVisible(open);assert.equal(await field(slot),editValue);
    await text(slot,'#a71981');
    await center(panel+' [data-theme-content-action="cancel"]');await clickVisible(panel+' [data-theme-content-action="cancel"]');
    await center(open);await clickVisible(open);assert.equal(await field(slot),editValue);
    assert.deepEqual(await packState(),afterPack);
    assert.deepEqual(await player(),adoptedPlayer);
    await center(panel+' [data-theme-content-action="cancel"]');await clickVisible(panel+' [data-theme-content-action="cancel"]');
    await step('author-reopen-cancel',{workingFileUnchanged:true,playerUnchanged:true});
    assert.equal(watched.filter(x=>x.exceptionDetails).length,0);
    report.passed=true;await write();
  }catch(error){
    report.error=String(error.stack??error);
    report.authorFields=await evaluate(`[...document.querySelectorAll('.story-editor-theme-content input')].slice(0,8).map(el=>{const r=el.getBoundingClientRect();const hit=document.elementFromPoint(r.x+r.width/2,r.y+r.height/2);return {path:el.dataset.themeContentPath,readOnly:el.readOnly,disabled:el.disabled,details:el.closest('details')?.open,rect:r.toJSON(),hit:hit?.outerHTML.slice(0,180)}})`).catch(String);
    report.visible=await evaluate('document.body.innerText.slice(-7500)').catch(String);
    report.screenshot=await shot('failure').catch(String);
    await write();
    throw error;
  }
}
