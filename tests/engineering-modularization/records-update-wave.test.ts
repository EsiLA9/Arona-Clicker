// @vitest-environment happy-dom
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { GameInstance } from '../../src/arona-clicker/runtime/runtime-game-instance';
import { defaultDatapack } from '../../src/arona-clicker/content/default-datapack';
import type { AchievementViewItem } from '../../src/arona-clicker/read-model/achievement-view';
import { UIController } from '../../src/ui/controller/controller';
import '../../src/ui/runtime/service-definitions';
import { gamePageRenderers } from '../../src/ui/workspace/game-page-renderers';
import { gamePagePreferenceKey } from '../../src/ui/workspace/game-page-preference';

// Each independent renderer scenario starts with a fresh browser preference;
// the player choice now deliberately survives replacement of a UIController.
beforeEach(()=>localStorage.removeItem(gamePagePreferenceKey));
afterEach(()=>localStorage.removeItem(gamePagePreferenceKey));

it.each(['legacy','next'] as const)('%s coalesces Records reads, preserves mounted rows, and fences old owners', async (mode) => {
  const game = new GameInstance();
  game.init([defaultDatapack]);
  const root = document.body.appendChild(document.createElement('main'));
  const ui = new UIController(game, root);
  try {
    ui.enterInit('base:init:schale_office');
    ui.commands.stop();
    ui.bindEvents();
    if (mode==='next') ui.requestThemePipeline(true);
    const first = {id:'stable', title:'稳定记录', initId:'base:init:schale_office',areaId:'base:area:schale_main',
      clue:'保持此文本节点',rewardDescription:'奖励',completed:false,progress:{current:1,target:9,comparator:'>='}} as const;
    let view: readonly AchievementViewItem[] = [first];
    const read = vi.spyOn(game, 'getAchievementView').mockImplementation(() => view);
    const enter = (name: string) => {
      const button = root.querySelector<HTMLButtonElement>(`[data-service="${name}"]`);
      expect(button, name).not.toBeNull();
      button!.click();
    };
    enter('settings'); enter('records');
    expect(ui.gamePageRenderer).toBe(mode);
    if(mode==='next')root.querySelector<HTMLButtonElement>('[data-next-records-category=achievements]')!.click();
    const row = () => root.querySelector<HTMLElement>('[data-achievement-id="stable"]')!;
    const value = () => row().querySelector('[data-achievement-progress-current]')!;
    const oldRow = row();
    const progressText = value().firstChild;
    const control = root.querySelector<HTMLButtonElement>(mode==='next'?'[data-next-records-category=achievements]':'#collection-modal')!;
    control.focus();
    const viewport = oldRow.closest<HTMLElement>('.workspace-column__viewport,[data-next-records-scroll]');
    if (viewport) viewport.scrollTop = 24;
    const mutations: MutationRecord[] = [];
    const watcher = new MutationObserver(entries => { mutations.push(...entries); });
    watcher.observe(oldRow, {childList:true,subtree:true,characterData:true});
    read.mockClear();
    game.tick(); game.tick(); ui.refreshLight(); ui.flushUIUpdates();
    await Promise.resolve();
    expect(read).toHaveBeenCalledTimes(1);
    expect([...mutations, ...watcher.takeRecords()]).toHaveLength(0);
    expect(value().firstChild).toBe(progressText);
    view = [{...first,progress:{...first.progress,current:3}}];
    read.mockClear();
    game.tick(); ui.flushUIUpdates();
    expect(value().textContent).toBe('3');
    await Promise.resolve();
    expect(read).toHaveBeenCalledTimes(1);
    expect(row()).toBe(oldRow);
    expect(document.activeElement).toBe(control);
    if (viewport) expect(viewport.scrollTop).toBe(24);
    view = [{...first,id:'inserted',title:'新记录'},...view];
    game.tick(); await Promise.resolve();
    expect(root.querySelector('[data-achievement-id="inserted"]')).not.toBeNull();
    expect(row()).toBe(oldRow);
    game.tick();
    enter('settings'); read.mockClear();
    await Promise.resolve(); game.tick(); ui.refreshLight(); await Promise.resolve();
    expect(read).not.toHaveBeenCalled();
    enter('records'); read.mockClear();
    const mounted = row();
    view = [{...first,progress:{...first.progress,current:5}}];
    game.tick(); enter('settings'); enter('records');
    expect(ui.gamePageRenderer).toBe(mode);
    expect(row()).not.toBe(mounted);
    read.mockClear();
    view = [{...first,progress:{...first.progress,current:6}}];
    game.tick();
    await Promise.resolve();
    expect(read).toHaveBeenCalledTimes(1);
    expect(value().textContent).toBe('6');
    watcher.disconnect();
  } finally { ui.destroy(); game.dispose(); root.remove(); }
});

it('a registered renderer failure leaves the old route, DOM and preference intact',()=>{
  const game=new GameInstance();game.init([defaultDatapack]);
  const root=document.body.appendChild(document.createElement('main'));
  const ui=new UIController(game,root);
  try{
    ui.enterInit('base:init:schale_office');ui.commands.stop();ui.bindEvents();
    const click=(service:string)=>root.querySelector<HTMLButtonElement>(`[data-service="${service}"]`)!.click();
    click('settings');click('records');
    const old=root.firstElementChild;
    const spy=vi.spyOn(gamePageRenderers['service:records']!,'render').mockImplementation(()=>{throw Error('injected candidate failure');});
    try{
      expect(()=>ui.requestThemePipeline(true)).toThrow('injected candidate failure');
      expect(root.firstElementChild).toBe(old);
      expect(ui.gamePageRenderer).toBe('legacy');
      expect(root.dataset.gamePagePreference).toBe('legacy');
      expect(localStorage.getItem(gamePagePreferenceKey)).toBeNull();
      click('settings');
      ui.requestThemePipeline(true);
      const oldSettings=root.firstElementChild;
      const previousSettingsRenderer=ui.gamePageRenderer; const previousSettingsTheme=document.documentElement.getAttribute('data-theme-next');
      click('records');
      expect(root.firstElementChild).toBe(oldSettings);
      expect(root.dataset.gamePagePreference).toBe('next');
      expect(localStorage.getItem(gamePagePreferenceKey)).toBe('next');
      expect(ui.gamePageRenderer).toBe(previousSettingsRenderer);
      expect(document.documentElement.getAttribute('data-theme-next')).toBe(previousSettingsTheme);
    }finally{spy.mockRestore();}
    click('records');
    expect(ui.gamePageRenderer).toBe('next');
    expect(root.querySelector('.next-records')).not.toBeNull();
    click('saves');
    expect(root.dataset.gamePagePreference).toBe('next');
    click('settings');click('records');
    expect(ui.gamePageRenderer).toBe('next');
    ui.requestThemePipeline(false);
    expect(ui.gamePageRenderer).toBe('legacy');
    expect(root.dataset.gamePagePreference).toBe('legacy');
    expect(localStorage.getItem(gamePagePreferenceKey)).toBe('legacy');
  }finally{ui.destroy();game.dispose();root.remove();}
});