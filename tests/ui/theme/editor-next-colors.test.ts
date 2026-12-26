// @vitest-environment happy-dom
import {expect,it} from 'vitest';
import {app} from '../../engineering-modularization/r1-regressions-fixture';
import {contrastRatio} from '../../../src/engine/core/color';
import {css,literal} from '../../../src/engine/theme-next/color';
import type {ThemeDef} from '../../../src/engine/types/theme';
import {nextEditorColors} from '../../../src/ui/presentation/next-editor-colors';
import {buildNextSchemePaint} from '../../../src/ui/presentation/next-native-colors';
import {nextThemeSheetMetrics} from '../../../src/ui/presentation/next-theme-sheet';

const palette=(primary:string,dark=false):ThemeDef=>{
  const colors={primary,bg:dark?'#141923':'#e9f5f4',panel:dark?'#222c39':'#ffffff',panelLight:dark?'#303d4a':'#eff8f5',
    text:dark?'#f4f7fb':'#253a3c',muted:dark?'#9baab8':'#576f72',active:dark?'#3f6c74':'#d9f2e5'};
  return {roleColors:Object.fromEntries(Object.entries(colors).map(([role,hex])=>[role,{kind:'literal',hex}]))};
};
const key='acprogram.editor-color-pipeline.v1';
const rootVars=(ctrl:ReturnType<typeof app>['controller'])=>ctrl.themeSession.receipt(document.documentElement)?.plan?.vars;
function contrast(vars:Readonly<Record<string,string>>,bg:string,ink:string){
  expect(contrastRatio(vars[bg],vars[ink]),bg+' / '+ink).toBeGreaterThanOrEqual(4.49);
}
const snapshots=async(name:string,root:HTMLElement,vars:Readonly<Record<string,string>>)=>{
  if(!process.env.AC_EDITOR_COLOR_SNAPSHOTS)return;
  const {mkdir,writeFile}=await import('node:fs/promises'),{join}=await import('node:path');
  const dir=process.env.AC_EDITOR_COLOR_SNAPSHOTS;await mkdir(dir,{recursive:true});
  await writeFile(join(dir,name+'.json'),JSON.stringify({markup:root.outerHTML,portals:[...document.querySelectorAll('body > .app-modal')].map(x=>x.outerHTML),vars}));
};

it('defaults to a fixed-geometry Next editor color scope and reuses the actual game palette for paper, field and canvas; editor changes do not change gameplay',async()=>{
  const h=app(),{controller:ctrl,root,game}=h;
  try{
    const playerBefore=structuredClone(game.state.activeTheme),preference=ctrl.gamePagePreference;
    ctrl.editor.openStoryEditor(true);ctrl.render();
    expect(ctrl.nextTheme).toBe(true);
    expect(document.documentElement.hasAttribute('data-editor-next-colors')).toBe(true);
    const wb=root.querySelector<HTMLElement>('.editor-workspace[data-editor-workspace-mode="advanced"]')!;
    expect(wb).toBeTruthy();
    const ribbon=wb.querySelector('[data-editor-workspace-ribbon]')!,scope=ctrl.activeEditorTheme()!;
    expect(ribbon).toBeTruthy();expect(wb.querySelectorAll('[data-next-rule]')).toHaveLength(0);
    const apply=async(name:string,def:ThemeDef,primary:string)=>{
      expect(scope.applyEditorTheme({kind:'scene',theme:def,label:name})).toBe(true);ctrl.refreshTheme();
      const vars=rootVars(ctrl)!;
      expect(vars).toBeTruthy();expect(vars['--ac-primary']).toBe(css(literal(primary)));
      const scheme=ctrl.themeSession.context().next!.root;
      expect(vars).toEqual(nextEditorColors(scheme));
      const native=buildNextSchemePaint(scheme);
      expect(vars['--canvas']).toBe(native['--game-canvas']);expect(vars['--panel']).toBe(native['--game-paper']);
      expect(vars['--panel-light']).toBe(native['--game-surface']);
      for(const [bg,ink] of [['--canvas','--ink-on-canvas'],['--panel','--ink-on-panel'],['--panel-light','--ink-on-panel-light'],
        ['--panel','--muted-on-panel'],['--panel-light','--muted-on-panel-light'],['--panel','--cyan']])contrast(vars,bg,ink);
      for(const suffix of ['','-hover','-active','-disabled'])contrast(vars,'--ui-button-bg'+suffix,'--ui-button-text'+suffix);
      expect(root.querySelector('.editor-workspace')).toBe(wb);expect(wb.querySelector('[data-editor-workspace-ribbon]')).toBe(ribbon);
      expect(wb.querySelectorAll('[data-next-paint]')).toHaveLength(0);
      expect(game.state.activeTheme).toEqual(playerBefore);expect(ctrl.gamePagePreference).toBe(preference);
      await snapshots(name,root,vars);
      return vars;
    };
    const light=await apply('01-light',palette('#19806f'),'#19806f');
    const dark=await apply('02-dark',palette('#78e4d1',true),'#78e4d1');
    expect(dark['--panel']).not.toBe(light['--panel']);
    expect(dark['--ui-button-bg-active']).not.toBe(light['--ui-button-bg-active']);
    // Actual editor theme entry opens the normal author modal/portal.
    const themeButton=root.querySelector<HTMLButtonElement>('[data-editor-workspace-action="theme"]')!;
    expect(themeButton).toBeTruthy();themeButton.click();
    const customize=root.querySelector<HTMLButtonElement>('[data-open-user-theme]')!;
    expect(customize).toBeTruthy();customize.click();
    const modal=document.querySelector<HTMLElement>('[data-editor-workspace-theme]');
    expect(modal).toBeTruthy();
    await snapshots('03-theme-modal',root,rootVars(ctrl)!);
    ctrl.modal.close();
    expect(rootVars(ctrl)?.['--ac-primary']).toBe(css(literal('#78e4d1')));
    ctrl.closeEditorWorkspace();ctrl.render();
    expect(document.documentElement.hasAttribute('data-editor-next-colors')).toBe(false);
    expect(rootVars(ctrl)).toBeUndefined();
    expect(game.state.activeTheme).toEqual(playerBefore);
    ctrl.editor.openStoryEditor(true);ctrl.render();expect(rootVars(ctrl)?.['--ac-primary']).toBe(css(literal('#78e4d1')));
    expect(ctrl.activeEditorTheme()?.label).toBe('02-dark');
  }finally{ctrl.destroy();root.remove();game.dispose();}
  expect(document.documentElement.hasAttribute('data-editor-next-colors')).toBe(false);
  expect(nextThemeSheetMetrics(document).views).toBe(0);
});

it('editor Next/Legacy preference is independent, remembered, and switching back restores the selected raw theme',()=>{
  let h=app();
  try{
    const {controller:ctrl,root}=h;const gamePreference=ctrl.gamePagePreference;
    ctrl.editor.openStoryEditor(true);ctrl.render();
    ctrl.activeEditorTheme()!.applyEditorTheme({kind:'scene',theme:palette('#784bad'),label:'violet'});ctrl.refreshTheme();
    ctrl.requestThemePipeline(false);
    expect(localStorage.getItem(key)).toBe('legacy');expect(ctrl.nextTheme).toBe(false);
    expect(document.documentElement.hasAttribute('data-editor-next-colors')).toBe(false);
    expect(ctrl.gamePagePreference).toBe(gamePreference);expect(root.querySelector('.editor-workspace')).toBeTruthy();
    ctrl.closeEditorWorkspace();ctrl.render();ctrl.editor.openStoryEditor(true);ctrl.render();
    expect(ctrl.nextTheme).toBe(false);
    expect(ctrl.activeEditorTheme()!.label).toBe('violet');
    ctrl.requestThemePipeline(true);
    expect(rootVars(ctrl)?.['--ac-primary']).toBe(css(literal('#784bad')));
    expect(localStorage.getItem(key)).toBe('next');
    expect(ctrl.gamePagePreference).toBe(gamePreference);
  }finally{h.controller.destroy();h.root.remove();h.game.dispose();}
  h=app();
  try{
    h.controller.editor.openStoryEditor(true);h.controller.render();expect(h.controller.nextTheme).toBe(true);
    expect(rootVars(h.controller)?.['--ac-primary']).toBe(css(literal('#784bad')));
  }finally{h.controller.destroy();h.root.remove();h.game.dispose();}
});
