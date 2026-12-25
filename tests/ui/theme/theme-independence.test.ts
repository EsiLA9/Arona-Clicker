import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { blocked, guardTransform, instrument, validateManifest } from '../../../scripts/browser/theme-guard';

it('instruments every legacy implementation exactly once before any module consumer', () => {
  validateManifest();
  for (const [path, symbols] of Object.entries(blocked)) {
    const code = guardTransform(path+'?t=1',readFileSync(path,'utf8'),true)!;
    expect(code.split('__themeGuard.hit(').length-1).toBe(symbols.length);
    for (const symbol of symbols) expect(code).toContain('__themeGuard.hit('+JSON.stringify(symbol));
  }
});

it('rejects a missing guard and leaves shared group access untouched', () => {
  const path='src/arona-clicker/services/progression/color-system.ts';
  const source=readFileSync(path,'utf8');
  expect(()=>instrument(path,source.replace('  runtimeTheme():','  renamed():'),true)).toThrow(/ColorSystem.runtimeTheme/);
  const guarded=instrument(path,source,true);
  expect(guarded).not.toContain('hit("ColorSystem.getGroup"');
  expect(guardTransform('src/engine/core/color.ts','',true)).toBeUndefined();
});

it('sets the pipeline at the actual AppearanceRuntime owner before UIController construction completes, only in the proof transform', () => {
  const path='src/ui/workspace/appearance-runtime.ts';
  const source=readFileSync(path,'utf8');
  expect(source).not.toContain('__themeGuard');
  for (const cold of [true,false]) {
    expect(instrument(path,source,cold)).toContain('nextTheme = globalThis.__themeGuard.start('+cold+')');
  }
});
