import { resolveTheme as resolveLegacyColorGroup } from '../../arona-clicker/services/presentation/legacy-theme-rules';
import { RuntimeThemeManager, type ResolvedTheme, type ThemeLayer } from '../../engine/core/theme-runtime';
import { SYSTEM_DEFAULT_PRIMARY } from '../../engine/core/theme-defaults';
import { buildThemeTree, deriveNode, type ThemeTree } from '../presentation/theme-tree';
import { parseColor } from '../../engine/core/color';
import { buildBackgroundView } from '../presentation/background-service';
import { buildPresentationView } from '../presentation/presentation-service';
import type { ThemeNodeName } from '../presentation/theme-palette';
import { legacyGroupSlots, legacyThemePalette, legacyRoleColors, withUserPaletteView, withoutLegacyPalette } from '../../engine/theme-next/palette-document';
import type { GameReadModel } from '../../arona-clicker/contracts/runtime/runtime';
import type { UserThemeDraft } from '../../arona-clicker/types/user-theme';
import { normalizeUserThemeLayerIds, validateUserThemeDraft, type UserThemeEditSession } from '../../arona-clicker/services/presentation/user-theme-service';
import type { CompileOptions } from '../../arona-clicker/contracts/presentation/theme-content';
import type { ColorGroupDef } from '../../data-services/contracts/color';
import type { ThemeDef } from '../../engine/types/theme';
import { LocalStorageAdapter } from '../../data-services/persistence/storage-adapter';

// The advanced workbench has its own paper palette; opening it is not a
// preview of the player's current area. Canvas, lines and secondary ink are
// sampled from prototypes/gallery/shared.css; main ink and selection use
// the owner's approved swatches. Emit normal Next roles, not CSS overrides.
const paint = (hex: string) => ({ kind: 'literal' as const, hex });
const catalogueTheme: ThemeDef = {
  roleColors: {
    bg: paint('#EAF1F6'), bgAlt: paint('#EAF1F6'), panel: paint('#FFFFFF'), panelLight: paint('#FFFFFF'),
    text: paint('#336C9E'), primary: paint('#006B91'), primaryStrong: paint('#005476'),
    accent: paint('#006B91'), active: paint('#E2F3FC'), muted: paint('#536B81'),
    line: paint('#D3DFE9'), edge: paint('#B6C9D9'), icon: paint('#336C9E'),
    danger: paint('#AD3247'), success: paint('#137365'), warning: paint('#99571C'),
  },
};

const themeKey = 'acprogram.editor-theme.v1';
const storage = new LocalStorageAdapter();

function editorTokens(primary: string): ResolvedTheme['tokens'] {
  return { primary, bg: deriveNode('canvas', primary), bgAlt: deriveNode('panel-light', primary),
    text: deriveNode('ink', primary), textDim: deriveNode('muted', primary) };
}

const defaultEditorTheme: ResolvedTheme = {
  groupId: null, tokens: editorTokens(SYSTEM_DEFAULT_PRIMARY), palette: [SYSTEM_DEFAULT_PRIMARY],
  nodeOverrides: {}, scopeNodeOverrides: {}, layers: [], background: [],
  systemColorLayerIgnored: true, presentation: {},
};

export type EditorThemeIntent =
  | { kind: 'scene'; theme: ThemeDef; label: string }
  | { kind: 'color-group'; groupId: string | null }
  | { kind: 'custom'; draft?: UserThemeDraft };

/** Editor theme choices and previews are raw Next inputs; they never write
 * player state or authoring files. The mounted Next theme session owns paint. */
export class EditorWorkspaceTheme {
  selection: 'initial' | 'scene' | 'color-group' | 'custom' = 'initial';
  groupId?: string;
  label = '编辑器默认';
  custom?: UserThemeDraft;
  get controlSelection() {
    return { selection: this.selection, groupId: this.groupId, label: this.label, hasCustom: Boolean(this.custom) } as const;
  }

  private rawCommitted: ThemeDef;
  private rawPreview?: ThemeDef;
  private committedOptions: CompileOptions;
  private previewOptions?: CompileOptions;
  private previewGroup?: ColorGroupDef;
  private rawRevision = 0;
  private appliedRevision = 0;
  private previewOwner?: string;
  private readonly editSessions = new Map<string, number>();
  private readonly ownerId = crypto.randomUUID();
  private restoring = true;

  constructor(private readonly game: GameReadModel) {
    this.rawCommitted = structuredClone(catalogueTheme);
    this.committedOptions = {};
    this.restorePreference();
    this.restoring = false;
  }

  rawTheme(includePreview = true): ThemeDef {
    return structuredClone((includePreview ? this.rawPreview : undefined) ?? this.rawCommitted);
  }
  rawOptions(includePreview = true): CompileOptions {
    return structuredClone((includePreview && this.previewOptions) || this.committedOptions);
  }
  rawPreviewGroup(): ColorGroupDef | undefined { return this.previewGroup && structuredClone(this.previewGroup); }
  get revision(): number { return this.rawRevision; }

  private restorePreference(): void {
    try {
      const saved = JSON.parse(storage.get(themeKey) ?? 'null');
      if (!saved) return;
      // The saved draft is independent of the selected group or scene.
      try {
        if (saved.custom && !validateUserThemeDraft(saved.custom, this.game.pics).length) this.custom = saved.custom;
      } catch { /* Ignore malformed custom content without dropping a valid selection. */ }
      const choice = saved.choice;
      if (choice?.kind === 'custom') this.selectCustom();
      if (choice?.kind === 'color-group' && typeof choice.groupId === 'string'
        && this.game.registry.colorGroups.has(choice.groupId)) this.selectGroup(choice.groupId);
      if (choice?.kind === 'scene' && typeof choice.label === 'string' && choice.theme
        && typeof choice.theme === 'object' && !Array.isArray(choice.theme)
        && (!choice.theme.colorGroupId || this.game.registry.colorGroups.has(choice.theme.colorGroupId))) {
        this.selectDefinition(choice.theme, choice.label);
      }
    } catch { /* A broken local preference must not block opening the editor. */ }
  }

  private remember(choice?: EditorThemeIntent): void {
    if (this.restoring) return;
    try {
      if (!choice && !this.custom) storage.remove(themeKey);
      else storage.set(themeKey, JSON.stringify({ choice, custom: this.custom }));
    } catch { /* Keep the applied theme for this session if storage is unavailable. */ }
  }

  applyEditorTheme(intent: EditorThemeIntent): boolean {
    switch (intent.kind) {
      case 'color-group': return this.selectGroup(intent.groupId);
      case 'custom': return this.selectCustom(intent.draft);
      case 'scene': return this.selectDefinition(intent.theme, intent.label);
    }
  }

  /** Inactive Legacy numerical query retained for the retired auxiliary
   * controller. No Next view or user-facing editor path calls these methods. */
  resolve(includePreview = true): ResolvedTheme {
    return this.resolveDefinition(this.rawTheme(includePreview), this.rawOptions(includePreview), includePreview ? this.previewGroup : undefined);
  }

  projectViews() {
    return this.buildViews(this.resolve());
  }

  private project(source: ResolvedTheme): ResolvedTheme {
    const theme = structuredClone(source);
    const primary = theme.tokens.primary ?? SYSTEM_DEFAULT_PRIMARY;
    theme.tokens = { ...editorTokens(primary), ...theme.tokens };
    if (!theme.palette.length) theme.palette = [primary];
    const vars = this.themeTree(theme);
    const lookup = Object.fromEntries(Object.entries(vars).map(([key, value]) => [key.startsWith('--') ? key : `--${key}`, value]));
    for (const value of [...Object.keys(defaultEditorTheme.tokens).map(key => theme.tokens[key]), ...theme.palette,
      vars.canvas, vars['panel-light'], vars.ink, vars.muted]) {
      if (typeof value !== 'string' || !parseColor(value, lookup)) throw new Error('Invalid editor theme color');
    }
    this.buildViews(theme, vars);
    return theme;
  }

  private themeTree(theme: ResolvedTheme): ThemeTree {
    return buildThemeTree(theme.tokens, theme.tokens.primary, theme.palette,
      new Map(Object.entries(theme.nodeOverrides) as [ThemeNodeName, string][]));
  }

  private buildViews(theme: ResolvedTheme, vars = this.themeTree(theme)) {
    const background = buildBackgroundView(theme.background, this.game.pics, theme.tokens,
      theme.systemColorLayerIgnored, theme.palette, vars, theme === defaultEditorTheme);
    const presentation = buildPresentationView(theme.presentation, this.game.pics, {
      evaluateCondition: condition => this.game.conditionSystem.evaluateExpr(condition, this.game.state),
    });
    // Background ink is lazy. Resolve it within the same failure boundary as the view.
    void background.ink;
    return { theme, background, presentation };
  }

  private resolveLayer(layer: ThemeLayer): ResolvedTheme {
    if (layer.groupId && !this.game.registry.colorGroups.has(layer.groupId)) throw new Error('Missing editor color group');
    const manager = new RuntimeThemeManager(layer => this.game.colorSystem.themeFromThemeDef({ colorGroupId: layer.groupId, tokens: layer.tokens }));
    manager.setPlayer(layer);
    return this.project({...manager.resolve(),inputLayer:layer});
  }

  private resolveDefinition(theme: ThemeDef, options:CompileOptions, group?:ColorGroupDef): ResolvedTheme {
    return this.resolveLayer({scope:'player',groupId:group?undefined:theme.colorGroupId,palette:legacyThemePalette(theme)??(group&&legacyGroupSlots(group).map(s=>s.color)),
      tokens:{...(group?resolveLegacyColorGroup(group):{}),...theme.tokens,...legacyRoleColors(theme)},nodeOverrides:theme.nodes,background:theme.background,
      scopeNodeOverrides:options.scopes,backgroundLayerOrder:options.backgroundLayerOrder&&[...options.backgroundLayerOrder],
      systemColorLayerIgnored:theme.systemColorLayerIgnored,presentation:theme.presentation});
  }
  private setRawCommit(theme: ThemeDef, options: CompileOptions = {}): void {
    this.rawCommitted = structuredClone(theme);
    this.committedOptions = structuredClone(options);
    this.previewOptions = undefined;
    this.rawPreview = undefined;
    this.previewGroup = undefined;
    this.rawRevision++;
    this.appliedRevision++;
    this.previewOwner = undefined;
  }

  /** Preview content from a working package without applying that package. */
  previewDefinition(theme?: ThemeDef, group?: ColorGroupDef, options: CompileOptions = {}, owner = 'author-content'): void {
    if (!theme && this.previewOwner !== undefined && this.previewOwner !== owner) return;
    this.previewOwner = theme ? owner : undefined;
    this.rawPreview = theme && structuredClone(theme);
    this.previewOptions = theme && structuredClone(options);
    this.previewGroup = group && structuredClone(group);
    this.rawRevision++;
  }

  selectGroup(id: string | null): boolean {
    if (!id) {
      this.remember();
      this.setRawCommit(catalogueTheme);
      this.selection = 'initial';
      this.groupId = undefined;
      this.label = '编辑器默认';
      return true;
    }
    const group = this.game.registry.colorGroups.get(id);
    if (!group) return false;
    this.setRawCommit({ colorGroupId: id });
    this.selection = 'color-group';
    this.groupId = id;
    this.label = group.name ?? id;
    this.remember({ kind: 'color-group', groupId: id });
    return true;
  }

  selectDefinition(theme: ThemeDef, label: string): boolean {
    if (theme.colorGroupId && !this.game.registry.colorGroups.has(theme.colorGroupId)) return false;
    this.setRawCommit(theme);
    this.selection = 'scene';
    this.groupId = undefined;
    this.label = label;
    this.remember({ kind: 'scene', theme, label });
    return true;
  }

  selectCustom(draft = this.custom): boolean {
    if (!draft || validateUserThemeDraft(draft, this.game.pics).length) return false;
    this.setRawCommit(this.rawDraft(draft), this.draftOptions(draft));
    this.custom = structuredClone(withoutLegacyPalette(draft));
    this.selection = 'custom';
    this.groupId = undefined;
    this.label = '编辑器自定义';
    this.remember({ kind: 'custom' });
    return true;
  }

  beginEdit(): UserThemeEditSession {
    const id = `editor-workspace-theme-${this.ownerId}-${crypto.randomUUID()}`;
    this.editSessions.set(id, this.appliedRevision);
    const raw = this.rawTheme(false);
    const group = this.game.registry.colorGroups.get(raw.colorGroupId ?? '');
    const palette = legacyThemePalette(raw, true) ?? (group && legacyGroupSlots(group).map(slot => slot.color)) ?? [];
    return { id, baseRevision: this.appliedRevision, readonly: false,
      draft: withUserPaletteView(structuredClone(this.custom ?? { version: 1, palette })) };
  }

  preview(draft: UserThemeDraft | null, sessionId?: string): void {
    if (sessionId && this.editSessions.get(sessionId) !== this.appliedRevision) return;
    const owner = sessionId ?? 'editor-custom';
    if (draft && validateUserThemeDraft(draft, this.game.pics).length) return;
    if (!draft && !sessionId) {
      this.previewOwner = undefined;
      this.previewDefinition();
      return;
    }
    this.previewDefinition(draft ? this.rawDraft(draft) : undefined, undefined, draft ? this.draftOptions(draft) : undefined, owner);
  }

  discard(sessionId: string): void {
    if (this.previewOwner === sessionId) {
      this.previewOwner = undefined;
      this.previewDefinition();
    }
    this.editSessions.delete(sessionId);
  }

  private draftOptions(draft: UserThemeDraft): CompileOptions {
    const global = draft.presentation?.hosts?.find(host => host.id === 'global');
    return { scopes: draft.scopes, backgroundLayerOrder: global?.layerOrder ?? draft.backgroundLayerOrder,
      paletteUiEnabled: draft.paletteUiEnabled };
  }

  private rawDraft(draft: UserThemeDraft): ThemeDef {
    const global = draft.presentation?.hosts?.find(host => host.id === 'global');
    const background = global?.layers ?? draft.background;
    return { reach: draft.reach, paletteV2: draft.paletteV2, roleColors: draft.roleColors, palette: draft.palette && [...draft.palette],
      tokens: draft.tokens, nodes: draft.nodes, background: background && [...background], presentation: draft.presentation,
      systemColorLayerIgnored: draft.systemColorLayerIgnored };
  }

  apply(draft: UserThemeDraft, sessionId?: string): string[] {
    if (sessionId && this.editSessions.get(sessionId) !== this.appliedRevision) return ['编辑器主题已被另一个会话更新；草稿仍保留。'];
    normalizeUserThemeLayerIds(draft);
    const issues = validateUserThemeDraft(draft, this.game.pics);
    if (!issues.length && !this.applyEditorTheme({ kind: 'custom', draft })) return ['无法应用该主题；请检查颜色及图层声明。'];
    if (!issues.length && sessionId) this.editSessions.delete(sessionId);
    return issues;
  }
}
