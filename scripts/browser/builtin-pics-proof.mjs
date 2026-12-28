import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';

/** Uses the real imported bundle, real game, real editor, and a disposable
 * browser profile. No player's library or save is touched. */
export async function runBuiltinPictureProof({send,evaluate,wait,clickVisible}){
  const out='.test-artifacts/builtin-pics';await mkdir(out,{recursive:true});
  const shot=async name=>writeFile(out+'/'+name+'.png',Buffer.from((await send('Page.captureScreenshot',{format:'png'})).data,'base64'));
  const report={browser:(await send('Browser.getVersion')).product};
  report.registry=await evaluate(`(async()=>{
    const pics=__ui.game.pics,entries=pics.list().filter(p=>p.src.startsWith('zip:images/art/'));
    let decoded=0;
    for(const p of entries){const i=new Image;i.src=pics.urlOf(p.id);await i.decode();if(i.naturalWidth>0)decoded++;}
    return {total:pics.list().length,registered:entries.length,decoded,tinted:entries.filter(p=>p.tintable).length};
  })()`);
  assert.ok(report.registry.registered>=70);assert.equal(report.registry.decoded,report.registry.registered);
  for(const selector of ['[data-init-select="base:init:schale_office"]','[data-init-purchase="base:init:schale_office"]','[data-init="base:init:schale_office"]:not([data-init-confirm])','[data-init="base:init:schale_office"][data-init-confirm]'])await clickVisible(selector);
  await wait(()=>evaluate("!!document.querySelector('[data-next-typed-fallback] [data-pic-id]')"),'world picture slots');
  report.world=await evaluate(`(()=>{
    const a=[...document.querySelectorAll('[data-next-typed-fallback] svg[data-pic-id]')];
    const t=a.find(e=>e.querySelector('[fill*="--fallback-accent"]'));
    const child=t.querySelector('[fill*="--fallback-accent"]'),before=getComputedStyle(child).fill;
    t.style.setProperty('--fallback-accent','#c83251');const changed=getComputedStyle(child).fill;
    t.style.removeProperty('--fallback-accent');return {visible:a.map(e=>e.dataset.picId),before,changed};
  })()`);
  assert.notEqual(report.world.before,report.world.changed);await shot('world');
  await evaluate("__ui.navigateToService('settings');__ui.render();true");await clickVisible('#advanced-editor-launch');
  const open=async id=>{await wait(()=>evaluate(`__ui.editor.openAuthorDeclaration(__ui.host.packs.getRunningPackId('base'),'pics',${JSON.stringify(id)})`),'open Pic '+id);
    return wait(()=>evaluate(`(()=>{const l=document.querySelector('select[data-entity-field=tintable]');const k=document.querySelector('[data-entity-field=id]');return l&&k?.value===${JSON.stringify(id)}&&l.selectedOptions[0].textContent})()`),'inspect Pic '+id);};
  report.editorThemed=await open('base:icon(pic):area_office');await shot('editor-theme');
  report.editorStatic=await open('base:trip-avatar(pic):student-0');
  assert.equal(report.editorThemed,'随主题换色');assert.equal(report.editorStatic,'保持原色');
  await writeFile(out+'/result.json',JSON.stringify(report,null,2));console.log('BUILTIN PICTURES',JSON.stringify(report));
}
