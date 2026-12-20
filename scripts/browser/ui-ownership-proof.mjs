/** Exercises the player Records modal and author Theme against the real /game route. */
import assert from 'node:assert/strict';

export async function runUiOwnershipProof({ send, evaluate, wait, clickVisible, watched }) {
  const key = async (key, code, modifiers = 0) => {
    for (const type of ['rawKeyDown', 'keyUp']) {
      await send('Input.dispatchKeyEvent', { type, key, code: key, windowsVirtualKeyCode: code, modifiers });
    }
  };
  const active = () => evaluate(`(() => {
    const el = document.activeElement;
    return { id: el.id, inModal: !!el.closest('.app-modal.is-open'), tab: el.dataset.collectionTab,
      selected: document.querySelector('.app-modal.is-open [data-collection-tab][aria-selected=true]')?.dataset.collectionTab };
  })()`);
  const exists = selector => evaluate('!!document.querySelector(' + JSON.stringify(selector) + ')');
  const office = 'base:init:schale_office';
  await clickVisible('[data-init-select="' + office + '"]');
  await clickVisible('[data-init-purchase="' + office + '"]');
  await wait(() => evaluate('__ui.game.state.unlockedInits.includes(' + JSON.stringify(office) + ')'), 'Schale Office did not unlock');
  await clickVisible('[data-init="' + office + '"]:not([data-init-confirm])');
  await clickVisible('[data-init="' + office + '"][data-init-confirm]');
  await wait(() => evaluate('__ui.game.state.activeInit === ' + JSON.stringify(office)), 'Schale Office did not open');

  await clickVisible('[data-service="settings"]');
  await clickVisible('[data-service="records"]');
  await clickVisible('#collection-modal');
  await wait(() => exists('.app-modal.is-open [data-collection-tab="stories"]'), 'The real Records modal did not open');
  const opened = await active();
  assert.equal(opened.inModal, true, 'Opening the modal left focus on the covered page');
  for (let i = 0; i < 6; i++) {
    await key('Tab', 9);
    assert.equal((await active()).inModal, true, 'Tab reached the background');
    await key('Tab', 9, 8);
    assert.equal((await active()).inModal, true, 'Shift+Tab reached the background');
  }
  await clickVisible('[data-collection-tab="stories"]');
  await key('ArrowRight', 39);
  assert.deepEqual(await active(), { id: '', inModal: true, tab: 'groups', selected: 'groups' });
  await key('Home', 36);
  assert.equal((await active()).selected, 'stories');
  await key('End', 35);
  assert.equal((await active()).selected, 'characters');
  await key('Escape', 27);
  await wait(async () => !await exists('.app-modal.is-open'), 'Escape did not close the top modal');
  assert.equal((await active()).id, 'collection-modal', 'Closing the modal did not return to the opener');
  await clickVisible('#collection-modal');
  await evaluate(`(() => {
    const layer = document.createElement('dialog');
    layer.dataset.nativeUiProof = '';
    layer.innerHTML = '<button type="button" autofocus>Native first</button><button type="button" data-native-second>Native second</button>';
    document.body.append(layer);
    layer.showModal();
  })()`);
  try {
    await key('Tab', 9);
    assert.equal(await evaluate(`document.activeElement.hasAttribute('data-native-second')`), true,
      'An HTML modal captured keys from the native top layer');
    await key('Escape', 27);
    await wait(async () => !await exists('dialog[data-native-ui-proof][open]'), 'Escape did not close the native layer');
    assert.equal(await exists('.app-modal.is-open'), true, 'Escape closed the modal behind the native layer');
  } finally {
    await evaluate("document.querySelector('dialog[data-native-ui-proof]')?.remove()");
  }
  const backdropPoint = { x: 8, y: 8 };
  assert.equal(await evaluate("document.elementFromPoint(8,8)?.matches('.app-modal.is-open [data-modal-overlay]')"), true);
  await send('Input.dispatchMouseEvent', { type: 'mousePressed', button: 'left', clickCount: 1, ...backdropPoint });
  await send('Input.dispatchMouseEvent', { type: 'mouseReleased', button: 'left', clickCount: 1, ...backdropPoint });
  assert.equal(await exists('.app-modal.is-open'), false, 'The backdrop did not close the Records modal');
  assert.equal((await active()).id, 'collection-modal', 'Backdrop dismissal did not return focus to the opener');

  // This fixture adds a previously used but empty host. Use the real Theme action to
  // prove it neither binds to the first body portal nor alters its ownership.
  await evaluate(`(async () => {
    const { ModalManager } = await import('/src/ui/interaction/modal.ts');
    const other = new ModalManager();
    const panel = other.open({ title: 'Other host', body: '<p>Host isolation fixture</p>' });
    const portal = panel.closest('.app-modal');
    portal.dataset.foreignUiProof = '';
    other.close();
    // Emulate an already-mounted legacy empty portal even after managers start
    // removing their closed roots. Its placement must never choose the owner.
    if (!portal.isConnected) document.body.prepend(portal);
    portal.classList.remove('is-open');
    globalThis.__foreignUiProof = { other, portal };
  })()`);
  try {
    await clickVisible('#world-editor-launch');
    await wait(() => exists('[data-editor-workspace]'), 'World did not open');
    if (!await exists('[data-editor-workspace-action="back"]')) {
      await clickVisible('[data-editor-workspace-action="mode"]');
    }
    await clickVisible('[data-editor-workspace-action="theme"]');
    await clickVisible('[data-open-user-theme]');
    await wait(() => exists('.app-modal.is-open .user-theme-editor'), 'Edit custom theme did not open');
    await clickVisible('.app-modal.is-open [data-theme-editor-section="components"]');
    assert.equal(await evaluate(`document.querySelector('.app-modal.is-open .user-theme-editor')?.dataset.themeEditorCurrentSection`), 'components');
    assert.equal(await exists('[data-foreign-ui-proof][data-user-theme-session], [data-foreign-ui-proof] [data-user-theme-session]'), false);
    await clickVisible('[data-theme-editor-section="layers"]');
    await clickVisible('[data-user-theme-target-add]');
    await clickVisible('[data-user-theme-target-option]');
    const target = await evaluate(`[...document.querySelectorAll('[data-theme-layer-manager-target-kind]')].find(e => e.offsetWidth && !e.disabled)?.dataset.themeLayerManagerTargetKind`);
    assert.ok(target);
    await clickVisible('[data-theme-layer-manager-target-kind="' + target + '"]');
    if (!await exists('[data-theme-layer-edit]')) await clickVisible('[data-theme-layer-add]');
    await clickVisible('[data-theme-layer-edit]');
    const layerVisible = () => evaluate("!!document.querySelector('[data-theme-layer-editor-dialog]')?.offsetWidth");
    assert.equal(await layerVisible(), true);
    await evaluate(`(() => {
      const d = document.body.appendChild(document.createElement('dialog'));
      d.id = 'layer-proof';
      d.showModal();
    })()`);
    await key('Escape', 27);
    await wait(async () => !await exists('#layer-proof[open]'), 'native dialog remained open');
    assert.equal(await layerVisible(), true);
    await evaluate("document.querySelector('#layer-proof').remove()");
    await evaluate("document.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape', isComposing:true, bubbles:true, cancelable:true}))");
    assert.equal(await layerVisible(), true);
    await key('Escape', 27);
    assert.equal(await layerVisible(), false);
    assert.equal(await exists('.app-modal.is-open .user-theme-editor'), true);
    await clickVisible('[data-theme-layer-manager-close]');
    await key('Escape', 27);
    await wait(async () => !await exists('.app-modal.is-open .user-theme-editor'), 'The theme dialog stayed open');
    assert.equal(await exists('[data-foreign-ui-proof]'), true, 'Closing one host removed another host');
  } finally {
    await evaluate('globalThis.__foreignUiProof?.other.dispose(); globalThis.__foreignUiProof?.portal.remove(); delete globalThis.__foreignUiProof');
  }
  assert.equal(watched.filter(row => row.exceptionDetails).length, 0);
  console.log('0661 NATIVE UI OWNERSHIP ' + JSON.stringify({
    records: { focusInside: true, tabStaysInWindow: true, arrowHomeEnd: true, escapeReturns: true, nativeDialogPrecedence: true, backdropReturns: true },
    editorTheme: { realActionBoundToOwner: true, otherHostUnchanged: true, nativeOverLayer: true, composingEscape: true }, uncaught: 0,
  }));
}
