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
    await key('Escape', 27);
    await wait(async () => !await exists('.app-modal.is-open .user-theme-editor'), 'The theme dialog stayed open');
    assert.equal(await exists('[data-foreign-ui-proof]'), true, 'Closing one host removed another host');
  } finally {
    await evaluate('globalThis.__foreignUiProof?.other.dispose(); globalThis.__foreignUiProof?.portal.remove(); delete globalThis.__foreignUiProof');
  }
  assert.equal(watched.filter(row => row.exceptionDetails).length, 0);
  console.log('0657–0658 NATIVE UI OWNERSHIP ' + JSON.stringify({
    records: { focusInside: true, tabStaysInWindow: true, arrowHomeEnd: true, escapeReturns: true },
    editorTheme: { realActionBoundToOwner: true, otherHostUnchanged: true }, uncaught: 0,
  }));
}
