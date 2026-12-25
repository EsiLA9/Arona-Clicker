// @vitest-environment happy-dom
// Opt-in measurement. Same file on base and candidate:
// ARONA_VERSION_PROBE=1 npm test -- author-version-readiness-probe --maxWorkers=1
import 'fake-indexeddb/auto';
import { Blob as NodeBlob } from 'node:buffer';
import { setImmediate } from 'node:timers/promises';
import { IDBFactory } from 'fake-indexeddb';
import { expect, it, vi } from 'vitest';
import { createAppRuntimeWithLibrary } from '../../src/app/runtime-bootstrap';
import { AuthorContentSources, type AuthorContentMode } from '../../src/data-services/authoring/author-content-sources';
import { IndexedDbPackSnapshotStore } from '../../src/data-services/datapack/pack-storage';
import * as projectSource from '../../src/data-services/datapack/project-source';
import { readWorkingProject } from '../../src/data-services/datapack/working-copy';
import { changeWorkingDefinitions, workingDefinitionFiles } from '../../src/data-services/datapack/working-definitions';
import { UIController } from '../../src/ui/controller/controller';
import { editorLayout } from '../../src/ui/workspace/editor-workspace';

const probe = process.env.ARONA_VERSION_PROBE === '1' ? it : it.skip;
const storyId = 'base:story:abydos_daily_committee';

probe.each([0, 160])('version interaction probe (+%s Story declarations)', async count => {
  vi.stubGlobal('Blob', NodeBlob);
  localStorage.clear();
  const root = document.body.appendChild(document.createElement('main'));
  const store = new IndexedDbPackSnapshotStore('0656-benchmark', undefined, undefined, new IDBFactory());
  const { game, library, configuration } = createAppRuntimeWithLibrary();
  let controller: UIController | undefined;
  let releaseTrial!: () => void;
  const trialGate = new Promise<void>(resolve => { releaseTrial = resolve; });
  try {
    await game.restorePackManager(store);
    await game.workingCopies.restore(store);
    game.applyEnabledPacks();
    const base = game.getRunningPackId('base')!;
    const fork = await game.createAuthorEditingPack(base, '0656-probe');
    expect(fork.ok, fork.message).toBe(true);
    const record = fork.packRecordId!;
    const select = await game.applyWorkspaceConfiguration({
      enabledIds: library.configuration().enabledIds.map(id => id === base ? record : id),
      order: library.configuration().order,
    }, true);
    expect(select.ok, select.message).toBe(true);
    const initial = await game.openAuthoringWorkingView(record);
    const file = workingDefinitionFiles(initial, ['stories']).find(item => item.rows.some(row => row.id === storyId))!;
    const story = file.rows.find(row => row.id === storyId)!;
    if (count) {
      const changed = changeWorkingDefinitions(game.workingCopies, record, initial.revision, Array.from({ length: count }, (_, n) => {
        const id = 'base:story:readiness_probe_' + n;
        return { kind: 'add', path: file.path, table: 'stories', id, value: { ...story.value, id } };
      }));
      await game.workingCopies.flush(changed);
    }
    const projectBefore = await readWorkingProject(game.workingCopies.get(record)!);
    const storyDeclarations = projectBefore.definitions.filter(row => row.table === 'stories').length;
    editorLayout.setMode('advanced');
    const ctrl = controller = new UIController(game, root, undefined, configuration);
    ctrl.editor.openWorldBrowser(true);
    let sample = () => {};
    const button = (mode: string) => root.querySelector<HTMLButtonElement>('[data-author-version="' + mode + '"]');
    const until = async (predicate: () => boolean, label: string) => {
      const limit = performance.now() + 7500;
      do {
        ctrl.flushUIUpdates();
        sample();
        if (predicate()) return;
        await setImmediate();
      } while (performance.now() < limit);
      throw new Error('Probe did not reach ' + label);
    };
    await until(() => ctrl.editor.authoringProjectIndex()?.resolveReference(record, ['stories'], storyId).kind === 'unique',
      'author project index before declaration navigation');
    const calls: Record<AuthorContentMode, number> = { baseline: 0, lastRunnable: 0, current: 0 };
    const original = AuthorContentSources.prototype.read;
    const probeStarted = performance.now();
    const returned: Partial<Record<AuthorContentMode, number>> = {};
    vi.spyOn(AuthorContentSources.prototype, 'read').mockImplementation(async function(this: AuthorContentSources, key, mode, ...args) {
      if (key.id === storyId) calls[mode]++;
      if (key.id === storyId && mode === 'lastRunnable') await trialGate;
      const result = await original.call(this, key, mode, ...args);
      if (key.id === storyId) returned[mode] ??= Math.round(performance.now() - probeStarted);
      return result;
    });
    const project = vi.spyOn(projectSource, 'readProject');
    const projection = vi.spyOn(ctrl.editor, 'createEditorWorkbenchProjection');
    const mounts = vi.spyOn(ctrl.columns, 'mount');
    const report = () => ({ reads: { ...calls }, projectParses: project.mock.calls.length,
      projections: projection.mock.calls.length, mounts: mounts.mock.calls.length });
    const reset = () => { calls.baseline = calls.lastRunnable = calls.current = 0; project.mockClear(); projection.mockClear(); mounts.mockClear(); };
    const enabled = (mode: string) => button(mode)?.disabled === false;
    const pressed = (mode: string) => button(mode)?.getAttribute('aria-pressed') === 'true';
    const elapsed: Record<string, number> = {};
    sample = () => {
      for (const mode of ['baseline', 'trial', 'current']) if (enabled(mode)) elapsed[mode] ??= Math.round(performance.now() - probeStarted);
    };
    expect(ctrl.editor.openAuthorDeclaration(record, 'stories', storyId)).toBe(true);
    await until(() => returned.baseline !== undefined, 'baseline source resolution');
    // Drain work notified by the baseline promise, but leave trial gated.
    await setImmediate();
    ctrl.flushUIUpdates();
    sample();
    const beforeRelease = { ...report(), baselineReady: enabled('baseline'), trialReady: enabled('trial') };
    releaseTrial();
    await until(() => enabled('baseline') && enabled('trial'), 'both historical buttons');
    await setImmediate();
    const cold = { ...report(), beforeRelease, readyMs: { ...elapsed }, sourceReturnMs: { ...returned } };
    reset();
    for (const mode of ['baseline', 'current', 'trial', 'current']) {
      button(mode)!.click();
      await until(() => pressed(mode), 'pressed ' + mode);
      await setImmediate();
    }
    const hot = report();
    reset();
    const editStarted = performance.now();
    for (let i = 0; i < 5; i++) {
      const field = root.querySelector<HTMLInputElement>('[data-story-working-field="name"]')!;
      expect(field?.readOnly).toBe(false);
      const before = game.workingCopies.get(record)!;
      field.value = story.value.name + ' QA ' + i;
      field.dispatchEvent(new Event('input', { bubbles: true }));
      await until(() => game.workingCopies.get(record) !== before, 'accepted Story working edit');
      await setImmediate();
      ctrl.flushUIUpdates();
    }
    console.log('0656-PROBE', JSON.stringify({ extraStoryDeclarations: count, storyDeclarations, cold, hot,
      edits: { ...report(), durationMs: Math.round(performance.now() - editStarted) } }));
  } finally {
    releaseTrial();
    controller?.destroy();
    game.dispose();
    root.remove();
    await store.close();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  }
}, 40_000);
