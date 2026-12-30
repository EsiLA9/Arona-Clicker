// @vitest-environment happy-dom
import { IDBFactory, IDBKeyRange } from 'fake-indexeddb';
import { webcrypto } from 'node:crypto';
import { Blob } from 'node:buffer';
import { readFile } from 'node:fs/promises';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { createAppRuntimeWithLibrary } from '../../../src/app/runtime-bootstrap';
import { IndexedDbPackSnapshotStore } from '../../../src/data-services/datapack/pack-storage';
import { UIController } from '../../../src/ui/controller/controller';

const itemId = 'pipeline:item:material';
const path = 'items/material.json';
let factory: IDBFactory;
const cleanups: (() => void)[] = [];

beforeEach(() => {
  factory = new IDBFactory();
  vi.stubGlobal('IDBKeyRange', IDBKeyRange);
  vi.stubGlobal('crypto', webcrypto);
  vi.stubGlobal('Blob', Blob);
  vi.stubGlobal('BroadcastChannel', undefined);
});

afterEach(() => {
  for (const cleanup of cleanups.splice(0).reverse()) cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  localStorage.clear();
});

async function openProduct() {
  const product = createAppRuntimeWithLibrary();
  const store = IndexedDbPackSnapshotStore.openGameLibrary('author-pipeline', factory as unknown as globalThis.IDBFactory);
  cleanups.push(() => product.game.dispose());
  product.game.attachAdoptionStorage(store, async resource =>
    'data:image/' + (resource.endsWith('.png') ? 'png' : 'svg+xml') + ';base64,' + (await readFile('.' + resource)).toString('base64'));
  await product.library.restore(store);
  await product.game.workingCopies.restore(store);
  await product.game.bootAdoptedSession();
  return { ...product, store, adoption: store.openAdoption() };
}

async function authoredProduct() {
  const product = await openProduct();
  const { game, library } = product;
  const created = await game.createEmptyAuthorEditingPack({ modId: 'pipeline', versionId: '1' });
  expect(created.ok, created.message).toBe(true);
  const id = created.packRecordId!;
  const states=await game.readPackWorkStates([id]);
  const stamp=states[0].savedStamp!;
  expect(stamp).toBeDefined();
  const base = library.configuration();
  const plan = { ...base, enabledIds: [...base.enabledIds, id] };
  const initial = await game.applySavedConfiguration(plan, [stamp]);
  expect(initial.ok, initial.message).toBe(true);
  await game.openAuthoringWorkingView(id);
  const change = (name: string, create = false) => game.workingCopies.writeFrom(game.workingCopies.get(id)!, [{
    path, ...(create ? { create: true } : {}),
    text: JSON.stringify({ items: [{ id: itemId, name, description: '', maxStack: 99, rarity: 'common', type: 'material' }] }),
  }]);
  const root = document.body.appendChild(document.createElement('main'));
  const ctrl = new UIController(game, root, undefined, product.configuration);
  cleanups.push(() => { ctrl.destroy(); root.remove(); });
  ctrl.mount();
  return { ...product, ctrl, id, stamp, plan, change };
}

async function action(command: string) {
  const button = () => document.querySelector<HTMLButtonElement>('[data-modal-action="' + command + '"]');
  await vi.waitFor(() => expect(button()?.disabled, document.body.textContent?.slice(-1500)).toBe(false));
  button()!.click();
}

it('returns without adoption, preflights without a write, and adopts saved bytes without closing the author workspace', async () => {
  const p = await authoredProduct();
  const before = await p.adoption.readHead();
  const owner = p.game.instanceId;
  await p.game.workingCopies.flush(p.change('已保存 r1', true));
  expect((await p.store.readAuthorPack(p.id))?.head).toBe(1);
  expect(p.game.registry.items.get(itemId)).toBeUndefined();
  p.ctrl.editor.openWorldBrowser(true);
  p.ctrl.closeEditorWorkspace();
  await action('return-current-workspace');
  expect(p.ctrl.editor.workbench.isOpen).toBe(false);
  expect(await p.adoption.readHead()).toEqual(before);
  expect(p.game.instanceId).toBe(owner);
  p.ctrl.editor.openWorldBrowser(true);
  p.ctrl.openWorkspaceAdoption();
  const options = document.querySelector<HTMLDetailsElement>('[data-pack-application-options]')!;
  expect(options.open).toBe(false);
  expect(document.querySelector<HTMLButtonElement>('[data-modal-action=apply-datapack-saved]')?.hidden).toBe(true);
  options.open = true;
  await action('preflight-datapack');
  await vi.waitFor(() => expect(document.querySelector('[data-pack-preflight-status]')?.textContent).toContain('检查通过'));
  expect(await p.adoption.readHead()).toEqual(before);
  expect(p.game.instanceId).toBe(owner);
  await action('apply-datapack');
  await vi.waitFor(() => expect(p.game.registry.items.get(itemId)?.name).toBe('已保存 r1'));
  expect(p.ctrl.editor.workbench.isOpen).toBe(true);
  expect(p.game.getAppliedWorkingRevision(p.id)).toBe(1);
  expect((await p.store.readAuthorPack(p.id))?.head).toBe(1);
  const after = await p.adoption.readHead();
  expect(after?.saveRevision).toBe((before?.saveRevision ?? 0) + 1);
  expect((await openProduct()).game.registry.items.get(itemId)?.name).toBe('已保存 r1');
}, 15_000);

it('rejects a prior saved-choice ticket rather than substituting newer saved files', async () => {
  const p = await authoredProduct();
  const before = await p.adoption.readHead();
  await p.game.workingCopies.flush(p.change('确认中的 r1', true));
  p.ctrl.editor.openWorldBrowser(true);
  p.ctrl.openWorkspaceAdoption(true);
  await vi.waitFor(() => expect(document.querySelector('[data-pack-application-states]')?.textContent).toContain('已保存，游戏还没用上'));
  await p.game.workingCopies.flush(p.change('不同的 r2'));
  await action('apply-datapack');
  await vi.waitFor(() => expect(document.querySelector('[data-workbench-apply-detail]')?.textContent).toContain('选定的已保存文件已经改变'));
  expect(document.querySelector<HTMLDetailsElement>('[data-workbench-revisions]')?.open).toBe(false);
  expect(document.querySelector('[data-workbench-apply-failure]')?.textContent).not.toContain('选定的已保存文件已经改变');
  expect(p.ctrl.editor.workbench.isOpen).toBe(true);
  expect(await p.adoption.readHead()).toEqual(before);
  expect(p.game.registry.items.get(itemId)).toBeUndefined();
  expect((await p.store.readAuthorPack(p.id))?.head).toBe(2);
  await action('review-adoption');
  await action('apply-datapack');
  await vi.waitFor(() => expect(p.ctrl.editor.workbench.isOpen).toBe(false));
  expect(p.game.registry.items.get(itemId)?.name).toBe('不同的 r2');
}, 15_000);

it('ends an adoption wait when an author receipt is unknown without reissuing the accepted file write', async () => {
  const p = await authoredProduct();
  const before = await p.adoption.readHead();
  const native = p.store.commitAuthorAction.bind(p.store);
  const write = vi.spyOn(p.store, 'commitAuthorAction').mockImplementationOnce(async (...args) => {
    await native(...args);
    throw new Error('lost file transaction response');
  });
  const lookup = vi.spyOn(p.store, 'readAuthorBatch').mockRejectedValueOnce(new Error('cannot inspect the original receipt'));
  const work = p.change('保存回执可复核', true);
  const ticket = p.game.workingCopies.actionTicket(work)!;
  const failed = await p.game.applyWorkspaceConfiguration(p.plan, false, { source: 'save', selected: [p.stamp] });
  expect(failed).toMatchObject({ ok: false, phase: 'save-working-files', saveFailure: { failed: [
    expect.objectContaining({ code: 'unconfirmed' }),
  ] } });
  expect(await p.adoption.readHead()).toEqual(before);
  expect(p.game.workingCopies.authorSaveState(p.id)).toBe('checking');
  expect(p.game.workingCopies.actionTicket(work)).toBe(ticket);
  expect((await p.store.readAuthorPack(p.id))?.head).toBe(1);
  const committed = (await p.game.readPackWorkStates([p.id]))[0].savedStamp!;
  expect(committed.head).toBe(1);
  const accepted = await p.game.applyWorkspaceConfiguration(p.plan, false, { source: 'save', selected: [committed] });
  expect(accepted.ok, accepted.message).toBe(true);
  expect(await ticket.result).toMatchObject({ status: 'saved' });
  expect(write).toHaveBeenCalledTimes(1);
  expect(lookup).toHaveBeenCalledTimes(2);
  expect(p.game.registry.items.get(itemId)?.name).toBe('保存回执可复核');
}, 15_000);

it('does not offer saving or replacing progress while an editor still owns unsubmitted input', async () => {
  const p = await authoredProduct();
  const before = await p.adoption.readHead();
  await p.game.workingCopies.flush(p.change('已保存、可以应用', true));
  p.ctrl.editor.openWorldBrowser(true);
  // The provider's unsubmitted input is distinct from any accepted file write.
  vi.spyOn(p.ctrl.editor, 'hasUnsubmittedAuthorInput').mockReturnValue(true);
  p.ctrl.openWorkspaceAdoption();
  const button = (name: string) => document.querySelector<HTMLButtonElement>('[data-modal-action="' + name + '"]');
  await vi.waitFor(() => expect(button('apply-datapack')?.disabled).toBe(false));
  expect(button('apply-datapack')?.textContent).toBe('应用已保存的文件');
  expect(button('apply-datapack-saved')?.hidden).toBe(true);
  const options = document.querySelector<HTMLDetailsElement>('[data-pack-application-options]')!;
  options.open = true;
  expect(button('review-datapack-new')?.disabled).toBe(true);
  expect(document.querySelector('[data-pack-author-input]')?.textContent).toContain('只留在本页');
  expect(await p.adoption.readHead()).toEqual(before);
  await action('apply-datapack');
  await vi.waitFor(() => expect(p.game.registry.items.get(itemId)?.name).toBe('已保存、可以应用'));
  expect(p.ctrl.editor.workbench.isOpen).toBe(true);
  expect((await p.store.readAuthorPack(p.id))?.head).toBe(1);
}, 15_000);
