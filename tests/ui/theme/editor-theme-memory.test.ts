// @vitest-environment happy-dom
import { afterEach, expect, it } from 'vitest';
import { app } from '../../engineering-modularization/r1-regressions-fixture';
import {css,literal} from '../../../src/engine/theme-next/color';
import { EditorWorkspaceTheme } from '../../../src/ui/workspace/editor-workspace-appearance';

const key = 'acprogram.editor-theme.v1';
afterEach(() => {
  localStorage.removeItem(key);
  localStorage.removeItem('acprogram.editor-color-pipeline.v1');
  localStorage.removeItem('arona-clicker.workbench-descriptions');
  localStorage.removeItem('acprogram.resume-advanced-editor');
});

it('opens the catalogue palette, resets back to it and never changes the game theme', () => {
  const { controller, root, game } = app();
  try {
    const gameColor = controller.game.colorSystem.runtimeTheme().tokens.primary;
    controller.editor.openStoryEditor(true);
    const theme = controller.activeEditorTheme()!;
    const check = () => {
      controller.refreshTheme();
      const vars = controller.themeSession.receipt(document.documentElement)?.plan?.vars;
      for (const [token, hex] of Object.entries({
        '--canvas':'#EAF1F6', '--panel':'#FFFFFF', '--panel-light':'#FFFFFF',
        '--ink-on-panel':'#336C9E', '--ui-button-bg-active':'#E2F3FC',
        '--muted-on-panel':'#536B81', '--line':'#D3DFE9',
      })) expect(vars?.[token], token).toBe(css(literal(hex)));
    };
    check();
    theme.selectDefinition({ tokens: { primary:'#7f1f67' } }, '其他配色');
    theme.selectGroup(null);
    check();
    controller.closeEditorWorkspace();
    expect(controller.game.colorSystem.runtimeTheme().tokens.primary).toBe(gameColor);
  } finally { controller.destroy(); root.remove(); game.dispose(); }
});

it('restores the applied scene after leaving and restarting without persisting a preview', () => {
  const first = app();
  try {
    const ctrl = first.controller;
    ctrl.editor.openStoryEditor(true);
    const player = ctrl.game.colorSystem.runtimeTheme().tokens.primary;
    const theme = ctrl.activeEditorTheme()!;
    theme.applyEditorTheme({ kind: 'scene', theme: { tokens: { primary: '#384abc' } }, label: '校园' });
    theme.preview({ version: 1, tokens: { primary: '#ab3210' } });
    ctrl.refreshTheme();expect(theme.rawTheme().tokens?.primary).toBe('#ab3210');
    expect(ctrl.themeSession.receipt(document.documentElement)?.plan?.vars['--ac-primary']).toBe(css(literal('#ab3210')));
    ctrl.closeEditorWorkspace();
    expect(ctrl.game.colorSystem.runtimeTheme().tokens.primary).toBe(player);
    ctrl.editor.openStoryEditor(true);
    expect(ctrl.activeEditorTheme()!.rawTheme().tokens?.primary).toBe('#384abc');
  } finally { first.controller.destroy(); first.root.remove(); first.game.dispose(); }
  const next = app();
  try {
    next.controller.editor.openStoryEditor(true);
    expect(next.controller.activeEditorTheme()).toMatchObject({ selection: 'scene', label: '校园' });
    expect(next.controller.activeEditorTheme()!.rawTheme().tokens?.primary).toBe('#384abc');
  } finally { next.controller.destroy(); next.root.remove(); next.game.dispose(); }
});

it('keeps the custom slot across group selection, failed changes and reset to editor default', () => {
  const { controller, root, game } = app();
  try {
    const open = () => new EditorWorkspaceTheme(controller.game);
    const group = [...controller.game.registry.colorGroups.keys()][0]!;
    expect(open().apply({ version: 1, tokens: { primary: '#123abc' } })).toEqual([]);
    expect(open().selection).toBe('custom');
    open().selectGroup(group);
    expect(open()).toMatchObject({ selection: 'color-group', groupId: group });
    const valid = localStorage.getItem(key)!;
    localStorage.setItem(key, JSON.stringify({ ...JSON.parse(valid), custom: { version: 1, palette: {} } }));
    const restored = open();
    expect(restored).toMatchObject({ selection: 'color-group', groupId: group });
    expect(restored.custom).toBeUndefined();
    localStorage.setItem(key, valid);
    expect(open().selectDefinition({ colorGroupId: 'gone' }, 'missing')).toBe(false);
    expect(open().groupId).toBe(group);
    open().selectGroup(null);
    const reset = open();
    expect(reset.selection).toBe('initial');
    expect(reset.selectCustom()).toBe(true);
    expect(open().rawTheme().tokens?.primary).toBe('#123abc');
    localStorage.setItem(key, '{');
    expect(open().selection).toBe('initial');
    localStorage.setItem(key, JSON.stringify({ choice: { kind: 'color-group', groupId: 'gone' } }));
    expect(open().selection).toBe('initial');
  } finally { controller.destroy(); root.remove(); game.dispose(); }
});
