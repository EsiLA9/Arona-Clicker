import { expect, it, vi } from 'vitest';
import { createAppRuntimeWithLibrary, DEFAULT_INIT_ID, loadDefaultDatapack } from '../../src/app/runtime-bootstrap';
import { GameInstance } from '../../src/arona-clicker/runtime/runtime-game-instance';
import { Registry } from '../../src/data-services/registry/registry';
import type { PackManagerSnapshot } from '../../src/data-services/datapack/pack-manager';

function deferred<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>(r => { resolve = r; });
  return { promise, resolve };
}

async function productAtLobby() {
  const product = createAppRuntimeWithLibrary();
  let saved: PackManagerSnapshot | null = null;
  let hold: ((next: PackManagerSnapshot) => Promise<void>) | undefined;
  const save = vi.fn(async (next: PackManagerSnapshot) => {
    if (next.lastApplied && hold) await hold(next);
    saved = structuredClone(next);
  });
  await product.library.restore({ load: async () => saved, save, clear: async () => { saved = null; } });
  loadDefaultDatapack(product.game);
  await product.library.persist();
  return { ...product, save, holdApply: (fn: typeof hold) => { hold = fn; } };
}

it('prepares through the real workbench application without exposing a candidate until commit', async () => {
  const { game, library, holdApply } = await productAtLobby();
  const entered = deferred<void>();
  const complete = deferred<void>();
  const oldRegistry = game.registry;
  const oldId = game.instanceId;
  const oldMutationPort = game.mutations;
  const event = vi.fn();
  const off = game.eventBus.observe('resourceChanged', event);
  holdApply(async () => { entered.resolve(); await complete.promise; });
  try {
    expect(game.inits.resumeInit(DEFAULT_INIT_ID)).toBe(true);
    const oldState = game.state;
    event.mockClear();
    const loads = vi.spyOn(Registry.prototype, 'load');
    const result = game.applyWorkspaceConfiguration(library.configuration(), true);
    await entered.promise;
    expect(game.registry).toBe(oldRegistry);
    expect(game.instanceId).toBe(oldId);
    expect(game.mutations).toBe(oldMutationPort);
    expect(game.isPackInteractionBlocked()).toBe(true);
    expect(() => game.tick()).toThrow('正在切换');
    expect(event).not.toHaveBeenCalled();
    complete.resolve();
    expect(await result).toMatchObject({ ok: true });
    expect(loads).toHaveBeenCalledTimes(library.configuration().enabledIds.length);
    loads.mockRestore();
    expect(game.registry).not.toBe(oldRegistry);
    expect(game.instanceId).not.toBe(oldId);
    expect(game.state.activeInit).toBe('');
    expect(game.running).toBe(false);
    expect(game.inits.resumeInit(DEFAULT_INIT_ID)).toBe(true);
    event.mockClear();
    game.mutations.changeResource('base:resource:credit', 1);
    expect(event).toHaveBeenCalledTimes(1);
    expect(() => oldMutationPort.changeResource('base:resource:credit', 1)).toThrow('GameWriteOwnerRevoked');
    expect(oldState.resources['base:resource:credit'] ?? 0).toBe(0);
    expect(game.state.resources['base:resource:credit']).toBe((oldState.resources['base:resource:credit'] ?? 0) + 1);
    expect(event).toHaveBeenCalledTimes(1);
  } finally { complete.resolve(); off(); game.dispose(); }
});

it('takes the latest progress at the write barrier and keeps the exact old instance on write failure', async () => {
  const { game, library, holdApply } = await productAtLobby();
  const pinPaused = deferred<void>();
  const pinEntered = deferred<void>();
  const pin = vi.spyOn(library, 'pinAuthorFiles').mockImplementation(async () => {
    pinEntered.resolve();
    await pinPaused.promise;
    return new Map();
  });
  try {
    expect(game.inits.resumeInit(DEFAULT_INIT_ID)).toBe(true);
    game.tick();
    const checkpointBefore = game.state.totalFrames;
    const oldState = game.state;
    holdApply(async () => { throw new Error('injected directory abort'); });
    const result = game.applyWorkspaceConfiguration(library.configuration());
    await pinEntered.promise;
    game.tick();
    expect(game.state.totalFrames).toBe(checkpointBefore + 1);
    pinPaused.resolve();
    expect(await result).toMatchObject({ ok: false, phase: 'record-applied-version', message: 'injected directory abort' });
    expect(game.state).toBe(oldState);
    expect(game.state.totalFrames).toBe(checkpointBefore + 1);
    holdApply(undefined);
    expect(await game.applyWorkspaceConfiguration(library.configuration())).toMatchObject({ ok: true });
    expect(game.state).not.toBe(oldState);
    expect(game.state.totalFrames).toBe(checkpointBefore + 1);
  } finally { pin.mockRestore(); pinPaused.resolve(); game.dispose(); }
});

it('does not reload or replace the old game when strict candidate restore fails', async () => {
  const { game, library } = await productAtLobby();
  try {
    const oldRegistry = game.registry;
    const oldState = game.state;
    const load = vi.spyOn(GameInstance.prototype, 'load').mockImplementation(function (this: GameInstance) {
      expect(this.registry).not.toBe(oldRegistry);
      throw new Error('strict candidate restore failed');
    });
    try {
      const result = await game.applyWorkspaceConfiguration(library.configuration());
      expect(result).toMatchObject({ ok: false, phase: 'resume-current-test', resumeIncompatible: true });
      expect(result.message).toContain('strict candidate restore failed');
      expect(load).toHaveBeenCalledTimes(1);
    } finally { load.mockRestore(); }
    expect(game.registry).toBe(oldRegistry);
    expect(game.state).toBe(oldState);
    expect(game.isPackInteractionBlocked()).toBe(false);
  } finally { game.dispose(); }
});
