import { afterEach, describe, expect, test } from 'vitest';
import { GameInstance } from '../../../src/arona-clicker/runtime/runtime-game-instance';
import { baseDatapack } from '../../../src/data/test-datapack';
import type { UserThemeDraft } from '../../../src/arona-clicker/types/user-theme';

const OFFICE = 'base:init:schale_office';
const USER_THEME = 'base:enhancement:user-theme-editor';
const PYROXENE = 'base:resource:pyroxene';

describe('UserThemeService：Affector 能力闸门与全局保存', () => {
  let game: GameInstance | undefined;
  afterEach(() => game?.stop());

  function fresh(): GameInstance {
    game = new GameInstance();
    game.init([baseDatapack]);
    game.inits.startNewGame(OFFICE);
    game.mutations.changeResource('base:resource:pyroxene', 100);
    return game;
  }

  test('没有 Active 能力来源时不可保存，获得任意能力 Affector 后开放', () => {
    const g = fresh();
    expect(g.userThemeService.capability().active).toBe(false);
    expect(g.registry.enhancements.get(USER_THEME)?.price).toBeUndefined();
    expect(g.userThemeService.beginEdit()).toMatchObject({ readonly: true });
    expect(g.enhancements.purchaseEnhancement(USER_THEME, 'atlas').status).toBe('committed');
    expect(g.userThemeService.capability().active).toBe(true);
    const session = g.userThemeService.beginEdit();
    expect('readonly' in session && session.readonly).toBe(false);
  });

  test('主题编辑权限暂时免费赠送：没有青辉石也可以购买并开放能力', () => {
    const g = fresh();
    delete g.state.resources[PYROXENE];
    if (g.state.globalResources) delete g.state.globalResources[PYROXENE];

    expect(g.enhancements.purchaseEnhancement(USER_THEME, 'atlas').status).toBe('committed');
    expect(g.userThemeService.capability().active).toBe(true);
  });

  test('新编辑会话默认沿用当前界面的首个主题色', () => {
    const g = fresh();
    const session = g.userThemeService.beginEdit(['#1456c0', '#ff4d8d']);
    expect(session).toMatchObject({ draft: { palette: ['#1456c0'], paletteUiEnabled: [true] } });
  });

  test('保存用户主题只更新 Global 状态，并由 revision 保护旧会话', () => {
    const g = fresh();
    g.enhancements.purchaseEnhancement(USER_THEME, 'atlas');
    const first = g.userThemeService.beginEdit();
    const second = g.userThemeService.beginEdit();
    if ('readonly' in first && 'readonly' in second) {
      expect(g.userThemeService.apply(first.id, { version: 1, tokens: { primary: '#123456' } }).ok).toBe(true);
      expect(g.userThemeService.apply(second.id, { version: 1, tokens: { primary: '#abcdef' } })).toMatchObject({ ok: false, code: 'revision-conflict' });
    }
    expect(g.state.customThemes?.['user:theme:default']?.tokens?.primary).toBe('#123456');
    expect(g.state.userTheme?.customThemeId).toBe('user:theme:default');
    expect(g.state.customThemes?.['user:theme:default']?.tokens?.primary).toBe('#123456');
    expect(g.state.themeAttachments?.base).toBeUndefined();
    expect(g.state.activeTheme).toEqual({ kind: 'custom', id: 'user:theme:default' });
    expect(g.state.initSnapshots).toEqual({});
  });

  test('禁用用户主题只解除全局应用，不删除独立主题记录', () => {
    const g = fresh();
    g.enhancements.purchaseEnhancement(USER_THEME, 'atlas');
    const session = g.userThemeService.beginEdit();
    if ('readonly' in session) expect(g.userThemeService.apply(session.id, { version: 1, tokens: { primary: '#123456' } }).ok).toBe(true);
    expect(g.userThemeService.setEnabled(false).ok).toBe(true);
    expect(g.state.customThemes?.['user:theme:default']?.tokens?.primary).toBe('#123456');
    expect(g.state.themeAttachments?.base).toBeUndefined();
    expect(g.state.activeTheme).toEqual({ kind: 'system' });
  });

  test('危险表现值被拒绝且不会覆盖已保存主题', () => {
    const g = fresh();
    g.enhancements.purchaseEnhancement(USER_THEME, 'atlas');
    const session = g.userThemeService.beginEdit();
    if ('readonly' in session) {
      const result = g.userThemeService.apply(session.id, {
        version: 1,
        tokens: { primary: 'red; background:url(javascript:alert(1))' as never },
      });
      expect(result).toMatchObject({ ok: false, code: 'invalid-draft' });
      expect(g.state.customThemes?.['user:theme:default']).toBeUndefined();
    }
  });

  test('用户主题保存主题色列表与语义节点覆盖', () => {
    const g = fresh();
    g.enhancements.purchaseEnhancement(USER_THEME, 'atlas');
    const session = g.userThemeService.beginEdit();
    if ('readonly' in session) {
      const result = g.userThemeService.apply(session.id, {
        version: 1,
        palette: ['#123456', '#abcdef'],
        nodes: { active: '#fedcba' },
      });
      expect(result.ok).toBe(true);
      const stored=g.state.customThemes?.['user:theme:default']!;
      expect(stored.palette).toBeUndefined();
      expect(stored.paletteV2?.entries.map(s=>s.color)).toEqual([{kind:'literal',hex:'#123456'},{kind:'literal',hex:'#abcdef'}]);
      expect(new Set(stored.paletteV2?.entries.map(s=>s.id)).size).toBe(2);
      const reopened=g.userThemeService.beginEdit();
      expect('id' in reopened&&reopened.draft.paletteV2).toEqual(stored.paletteV2);
      expect(g.state.customThemes?.['user:theme:default']?.nodes?.active).toBe('#fedcba');
    }
  });

  test('用户主题接受合法内嵌装饰线并拒绝越界值', () => {
    const g = fresh();
    g.enhancements.purchaseEnhancement(USER_THEME, 'atlas');
    const session = g.userThemeService.beginEdit();
    if ('readonly' in session) {
      const valid = g.userThemeService.apply(session.id, {
        version: 1,
        presentation: { hosts: [{ id: 'header.button', decoration: { color: '#123456', width: 2, inset: 4, opacity: .8, style: 'dashed' } }] },
      });
      expect(valid.ok).toBe(true);
      expect(g.state.customThemes?.['user:theme:default']?.presentation?.hosts?.[0]).toMatchObject({ decoration: { color: '#123456', width: 2, inset: 4, opacity: .8, style: 'dashed' } });
    }
    const next = g.userThemeService.beginEdit();
    if ('readonly' in next) {
      const invalid = g.userThemeService.apply(next.id, {
        version: 1,
        presentation: { hosts: [{ id: 'header.button', decoration: { width: 13 } }] },
      });
      expect(invalid).toMatchObject({ ok: false, code: 'invalid-draft' });
    }
  });

  test('保存时将旧区域图层与面板透明度收束到宿主', () => {
    const g = fresh();
    g.enhancements.purchaseEnhancement(USER_THEME, 'atlas');
    const session = g.userThemeService.beginEdit();
    if ('readonly' in session) {
      const result = g.userThemeService.apply(session.id, {
        version: 1,
        presentation: {
          layers: [{ id: 'legacy', region: 'leftPanel', kind: 'solid', value: '#ffffff' }],
          panels: [{ region: 'leftPanel', opacity: 0.65, layers: [{id:'panel',region:'leftPanel',kind:'solid',value:'#123456'}] }],
        },
      });
      expect(result.ok).toBe(true);
      expect(g.state.customThemes?.['user:theme:default']?.presentation?.layers).toBeUndefined();
      expect(g.state.customThemes?.['user:theme:default']?.presentation?.panels).toBeUndefined();
      expect(g.state.customThemes?.['user:theme:default']?.presentation?.hosts).toEqual([
        { id:'leftPanel',layers:[{id:'legacy',kind:'solid',value:'#ffffff'}, {id:'panel',kind:'solid',value:'#123456'}], layerOrder:['legacy','panel'], opacity:.65 },
      ]);
    }
  });

  test('仅读取旧存档时清理正确归属的 region，拒绝新宿主多余字段及错归区域并保留原件',()=>{
    const g=fresh();
    g.enhancements.purchaseEnhancement(USER_THEME, 'atlas');
    const initial=g.userThemeService.beginEdit();
    if(!('readonly' in initial))throw Error(initial.message);
    const canonical:UserThemeDraft={version:1,presentation:{hosts:[{id:'leftPanel',layers:[{id:'layer',kind:'solid',value:'#ffffff'}]}]}};
    expect(g.userThemeService.apply(initial.id,canonical).ok).toBe(true);
    const stored=()=>g.state.customThemes!['user:theme:default'];
    const layer=()=>stored().presentation!.hosts![0].layers![0];
    // Exact shape left by the previous user save normalizer.
    Object.assign(layer(),{region:'leftPanel'});
    const reopened=g.userThemeService.beginEdit();
    if(!('readonly' in reopened))throw Error(reopened.message);
    expect(reopened.draft.presentation!.hosts![0].layers![0]).not.toHaveProperty('region');
    expect(layer()).toHaveProperty('region','leftPanel'); // reading did not rewrite saved state
    expect(g.userThemeService.apply(reopened.id,reopened.draft).ok).toBe(true);
    expect(layer()).not.toHaveProperty('region');

    const invalid=g.userThemeService.beginEdit();
    if(!('readonly' in invalid))throw Error(invalid.message);
    const before=structuredClone(stored()),revision=g.userThemeService.get().revision;
    for(const candidate of [
      {version:1,presentation:{hosts:[{id:'leftPanel',layers:[{id:'layer',kind:'solid',value:'#ffffff',region:'leftPanel'}]}]}},
      {version:1,presentation:{layers:[{region:'unknown',id:'layer',kind:'solid',value:'#ffffff'}]}},
      {version:1,presentation:{panels:[{region:'leftPanel',layers:[{region:'rightPanel',id:'layer',kind:'solid',value:'#ffffff'}]}]}},
      {version:1,presentation:{layers:[{region:'leftPanel',id:'layer',kind:'solid',value:'#ffffff',css:'not-an-option'}]}},
    ]){
      expect(g.userThemeService.apply(invalid.id,candidate as UserThemeDraft)).toMatchObject({ok:false,code:'invalid-draft'});
      expect(stored()).toEqual(before);
      expect(g.userThemeService.get().revision).toBe(revision);
    }
    Object.assign(layer(),{region:'rightPanel'});
    const wrong=g.userThemeService.beginEdit();
    if(!('readonly' in wrong))throw Error(wrong.message);
    expect(wrong.draft.presentation!.hosts![0].layers![0]).toHaveProperty('region','rightPanel');
    expect(g.userThemeService.apply(wrong.id,wrong.draft)).toMatchObject({ok:false,code:'invalid-draft'});
    expect(layer()).toHaveProperty('region','rightPanel');
    expect(g.userThemeService.get().revision).toBe(revision);
  });

  test('global 表现宿主保存在统一 presentation 宿主树中', () => {
    const g = fresh();
    g.enhancements.purchaseEnhancement(USER_THEME, 'atlas');
    const session = g.userThemeService.beginEdit();
    if ('readonly' in session) {
      const result = g.userThemeService.apply(session.id, {
        version: 1,
        presentation: {
          hosts: [{ id: 'global', layers: [{ id: 'outer', kind: 'solid', value: '#ffffff' }], layerOrder: ['outer'] }],
        },
      });
      expect(result.ok).toBe(true);
      expect(g.state.customThemes?.['user:theme:default']?.background).toBeUndefined();
      expect(g.state.customThemes?.['user:theme:default']?.presentation?.hosts).toEqual([{ id: 'global', layers: [{ id: 'outer', kind: 'solid', value: '#ffffff' }], layerOrder: ['system-color-background', 'outer'] }]);
    }
  });

  test('用户主题拒绝超过六个主题色', () => {
    const g = fresh();
    g.enhancements.purchaseEnhancement(USER_THEME, 'atlas');
    const session = g.userThemeService.beginEdit();
    if ('readonly' in session) {
      const result = g.userThemeService.apply(session.id, {
        version: 1,
        palette: ['#1', '#2', '#3', '#4', '#5', '#6', '#7'],
      });
      expect(result).toMatchObject({ ok: false, code: 'invalid-draft' });
    }
  });
});
