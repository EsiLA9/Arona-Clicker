/** Verify what the player actually sees, rather than just the saved JSON. */
import assert from 'node:assert/strict';

export async function runEditorThemeProof({send, evaluate, wait, clickVisible, ready, watched}) {
  const visible = selector => evaluate('!!document.querySelector(' + JSON.stringify(selector) + ')');
  const css = () => evaluate("document.documentElement.style.getPropertyValue('--ac-primary')");
  const editor = '[data-editor-workspace]';
  const back = '[data-editor-workspace-action="back"]';
  const openEditor = async () => {
    await clickVisible('#world-editor-launch');
    await wait(() => visible(editor), 'editor did not open');
    if (!await visible(back)) await clickVisible('[data-editor-workspace-action="mode"]');
  };
  const returnGame = async () => {
    await clickVisible(back);
    await wait(async () => !await visible(editor), 'editor did not close');
  };
  const gameTheme = () => evaluate('JSON.stringify(__ui.game.state.activeTheme ?? null)');
  const group = () => evaluate("document.querySelector('.theme-swatch.group.active')?.dataset.activateGroup");
  const officeNode = "[data-init-select=\"base:init:schale_office\"]";
  await wait(() => evaluate('!!document.querySelector(' + JSON.stringify(officeNode) + ')'), 'fixture office not in the graph');
  await evaluate('document.querySelector(' + JSON.stringify(officeNode) + ').focus()');
  for (const type of ['rawKeyDown', 'keyUp']) await send('Input.dispatchKeyEvent', { type, key:'Enter', code:'Enter', windowsVirtualKeyCode:13 });
  await clickVisible('[data-init-purchase="base:init:schale_office"]');
  await clickVisible('[data-init="base:init:schale_office"]:not([data-init-confirm])');
  await clickVisible('[data-init="base:init:schale_office"][data-init-confirm]');
  await wait(() => visible('#world-editor-launch'), 'office not open');
  const player = await gameTheme();
  const playerColor = await css();
  await openEditor();
  const header = '[data-editor-workspace-header]';
  const ribbon = '[data-editor-ribbon-scroll]';
  const toggle = '[data-editor-ribbon-toggle]';
  const grip = '[data-editor-workspace-ribbon-grip]';
  const density = () => evaluate('document.querySelector(' + JSON.stringify(header) + ').dataset.editorWorkspaceRibbon');
  const height = () => evaluate('document.querySelector(' + JSON.stringify(ribbon) + ').getBoundingClientRect().height');
  assert.equal(await density(), 'expanded');
  assert.ok(await height() >= 100);
  await clickVisible(toggle);
  assert.equal(await density(), 'compact');
  assert.ok(await height() <= 36);
  await evaluate('document.querySelector(' + JSON.stringify(grip) + ').focus()');
  for (const type of ['rawKeyDown', 'keyUp']) {
    await send('Input.dispatchKeyEvent', {type, key:'ArrowDown', code:'ArrowDown', windowsVirtualKeyCode:40});
  }
  assert.equal(await density(), 'expanded');
  const start = await evaluate(`(() => {
    const grip = document.querySelector(${JSON.stringify(grip)});
    const rect = grip.getBoundingClientRect(), x = rect.x + rect.width / 2, y = rect.y + rect.height / 2;
    return document.elementFromPoint(x, y) === grip ? { x, y } : null;
  })()`);
  assert.ok(start, 'grip was not hit-testable');
  await send('Input.dispatchMouseEvent', { type:'mousePressed', button:'left', buttons:1, clickCount:1, ...start });
  await send('Input.dispatchMouseEvent', { type:'mouseMoved', button:'left', buttons:1, x:start.x, y:start.y - 24 });
  await send('Input.dispatchMouseEvent', { type:'mouseReleased', button:'left', buttons:0, clickCount:1, x:start.x, y:start.y - 24 });
  assert.equal(await density(), 'compact');
  await send('Emulation.setDeviceMetricsOverride', {width:260, height:760, deviceScaleFactor:1, mobile:false});
  await wait(() => evaluate('innerWidth === 260'), 'test viewport did not resize');
  assert.ok(await height() <= 36, 'narrow World Ribbon expanded unexpectedly');
  await clickVisible('[data-editor-workspace-action="theme"]');
  await send('Emulation.clearDeviceMetricsOverride');
  const id = await evaluate("Array.from(document.querySelectorAll('.theme-swatch.group')).find(el => el.style.getPropertyValue('--swatch').toLowerCase() !== document.documentElement.style.getPropertyValue('--ac-primary').toLowerCase())?.dataset.activateGroup");
  assert.ok(id, 'no alternate editor theme');
  await clickVisible('[data-activate-group=' + JSON.stringify(id) + ']');
  const color = await css();
  assert.equal(await group(), id);
  assert.notEqual(color, playerColor);
  await clickVisible('[data-theme-float-close]');
  await returnGame();
  assert.equal(await gameTheme(), player);
  assert.equal(await css(), playerColor);
  await openEditor();
  assert.equal(await group(), id);
  assert.equal(await css(), color);
  const resumes = await evaluate("localStorage.getItem('acprogram.resume-advanced-editor') === '1'");
  const realm = await evaluate('performance.timeOrigin');
  await send('Page.reload', {ignoreCache:true});
  await ready(realm);
  if (resumes) await wait(() => visible(editor), 'did not resume the advanced editor on reload');
  else await openEditor();
  assert.equal(await group(), id);
  assert.equal(await css(), color);
  assert.equal(await density(), 'compact', 'Ribbon density was lost after reload');
  assert.equal(await gameTheme(), player);
  assert.equal(watched.filter(x => x.exceptionDetails).length, 0);
  console.log(JSON.stringify({editorTheme:id, color, playerColor, reentry:true, reload:true, gameUnchanged:true, ribbon: { nativeToggle:true, drag:true, keyboard:true, narrowThemeHit:true, persisted:true }}));
}
