import { resolveTheme as resolveLegacyColorGroup } from '../../arona-clicker/services/presentation/legacy-theme-rules';
import { legacyGroupSlots, legacyThemePalette, legacyRoleColors, withUserPaletteView, withoutLegacyPalette } from '../../engine/theme-next/palette-document';
import type { GameReadModel } from '../../arona-clicker/contracts/runtime/runtime';
import type { UserThemeDraft } from '../../arona-clicker/types/user-theme';
import { normalizeUserThemeLayerIds, validateUserThemeDraft, type UserThemeEditSession } from '../../arona-clicker/services/presentation/user-theme-service';
import { RuntimeThemeManager, type ResolvedTheme, type ThemeLayer } from '../../engine/core/theme-runtime';
import type { CompileOptions } from '../../arona-clicker/contracts/presentation/theme-content';
import type { ColorGroupDef } from '../../data-services/contracts/color';
import type { ThemeDef } from '../../engine/types/theme';
import { SYSTEM_DEFAULT_PRIMARY } from '../../engine/core/theme-defaults';
import { buildThemeTree, deriveNode, type ThemeTree } from '../presentation/theme-tree';
import { parseColor } from '../../engine/core/color';
import { buildBackgroundView } from '../presentation/background-service';
import { buildPresentationView } from '../presentation/presentation-service';
import type { ThemeNodeName } from '../presentation/theme-palette';
import { LocalStorageAdapter } from '../../data-services/persistence/storage-adapter';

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

/** Editor session appearance; never writes player state or Story authoring data. */
export class EditorWorkspaceTheme {
  selection: 'initial' | 'scene' | 'color-group' | 'custom' = 'initial';
  groupId?: string;
  label = '打开时主题';
  custom?: UserThemeDraft;
  /** Selection facts only: toolbar rendering cannot apply, save or preview a theme. */
  get controlSelection() {
    return { selection: this.selection, groupId: this.groupId, label: this.label, hasCustom: Boolean(this.custom) } as const;
  }
  private previewTheme?: ResolvedTheme;
  private rawInitial?: ThemeDef;
  private rawCommitted?: ThemeDef;
  private rawPreview?: ThemeDef;
  private committedOptions:CompileOptions={};
  private initialOptions:CompileOptions={};
  private previewOptions?:CompileOptions;
  private previewGroup?: ColorGroupDef;
  private rawRevision = 0;
  private appliedRevision = 0;
  private previewOwner?: string;
  private readonly editSessions=new Map<string,number>();
  private readonly ownerId=crypto.randomUUID();
  private legacyCurrent = true;
  /** Immutable input snapshot for the independent pipeline. Never a reconstructed solved theme. */
  rawTheme(includePreview = true): ThemeDef {
    return structuredClone((includePreview ? this.rawPreview : undefined) ?? this.rawCommitted ?? this.rawInitial ?? {});
  }
  rawOptions(includePreview=true):CompileOptions{return structuredClone((includePreview&&this.previewOptions)||this.committedOptions);}
  rawPreviewGroup(): ColorGroupDef | undefined { return this.previewGroup && structuredClone(this.previewGroup); }
  get revision(): number { return this.rawRevision; }
  private initial = defaultEditorTheme;
  private initialSampled=false;
  private initialFailed = false;
  private committed = defaultEditorTheme;
  private failed = false;
  private restoring = true;

  constructor(private readonly game: GameReadModel, initial?: ResolvedTheme | (() => ResolvedTheme | undefined),
    private readonly onFailure: () => void = () => {}, initialRaw?: ThemeDef,
    private readonly independent: () => boolean = () => false, initialOptions:CompileOptions={}) {
    this.rawInitial = this.rawCommitted = structuredClone(initialRaw ?? {});
    this.committedOptions=structuredClone(initialOptions);
    this.initialOptions=structuredClone(initialOptions);
    this.legacyCurrent = !this.independent();
    this.initialFailed = !this.independent() && !this.commit(() => {
      const sampled = typeof initial === 'function' ? initial() : initial;
      this.initialSampled=true;
      this.initial = sampled ? this.project(sampled) : defaultEditorTheme;
      return this.initial;
    });
    this.restorePreference();
    this.restoring = false;
  }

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

  resolve(includePreview = true): ResolvedTheme {
    // The initial raw source is captured at editor entry. Only the Legacy caller
    // may now evaluate it; switching routes does not recreate editor session data.
    if (this.independent()) throw Error('Legacy editor visual resolution requested by Next');
    const raw = (includePreview ? this.rawPreview : undefined) ?? this.rawCommitted;
    if (raw && !this.legacyCurrent) return this.resolveDefinition(raw,this.rawOptions(includePreview),includePreview?this.previewGroup:undefined);
    return (includePreview ? this.previewTheme : undefined) ?? this.committed;
  }

  projectViews() {
    const theme = this.resolve();
    try {
      return this.buildViews(theme);
    } catch (error) {
      if (theme === defaultEditorTheme) throw error;
      this.fail();
      return this.buildViews(defaultEditorTheme);
    }
  }

  applyEditorTheme(intent: EditorThemeIntent): boolean {
    switch (intent.kind) {
      case 'color-group': return this.selectGroup(intent.groupId);
      case 'custom': return this.selectCustom(intent.draft);
      case 'scene': this.selectDefinition(intent.theme, intent.label); return true;
    }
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
  private setRawCommit(theme: ThemeDef,options:CompileOptions={}): void {
    this.rawCommitted = structuredClone(theme);
    this.committedOptions=structuredClone(options);
    this.previewOptions=undefined;
    this.legacyCurrent = !this.independent();
    this.rawPreview = undefined;
    this.previewGroup = undefined;
    this.rawRevision++;
    this.appliedRevision++;
    this.previewOwner=undefined;
  }
  /** Preview content from a working package without applying that package or contaminating the player's theme. */
  previewDefinition(theme?: ThemeDef, group?: ColorGroupDef,options:CompileOptions={},owner='author-content'): void {
    if(!theme&&this.previewOwner!==undefined&&this.previewOwner!==owner)return;
    this.previewOwner=theme?owner:undefined;
    this.rawPreview = theme && structuredClone(theme);
    this.previewOptions=theme&&structuredClone(options);
    if (this.independent()) this.legacyCurrent = false;
    this.previewGroup = group && structuredClone(group);
    this.rawRevision++;
  }

  private fail(): void {
    this.previewTheme = undefined;
    this.committed = defaultEditorTheme;
    this.selection = 'initial';
    this.groupId = undefined;
    this.label = '编辑器默认';
    if (!this.failed) {
      this.failed = true;
      this.onFailure();
    }
  }

  private commit(resolve: () => ResolvedTheme): boolean {
    this.previewTheme = undefined;
    try {
      this.committed = resolve();
      this.failed = false;
      return true;
    } catch {
      this.fail();
      return false;
    }
  }

  private setPreview(resolve?: () => ResolvedTheme): void {
    this.previewTheme = undefined;
    if (!resolve || this.failed) return;
    try {
      this.previewTheme = resolve();
    } catch {
      this.fail();
    }
  }

  selectGroup(id: string | null): boolean {
    if (!id) {
      this.remember();
      if (this.initialFailed) {
        this.fail();
        return true;
      }
      if (!this.independent()) this.commit(() => this.initialSampled?this.initial:this.resolveDefinition(this.rawInitial??{},this.initialOptions));
      this.setRawCommit(this.rawInitial ?? {},this.initialOptions);
      this.selection = 'initial';
      this.groupId = undefined;
      this.label = '打开时主题';
      return true;
    }
    const group = this.game.registry.colorGroups.get(id);
    if (this.commitDefinition({ colorGroupId: id }, group?.name ?? id)) {
      this.selection = 'color-group'; this.groupId = id;
      this.remember({ kind: 'color-group', groupId: id });
    }
    return true;
  }
  selectDefinition(theme: ThemeDef, label: string): boolean {
    if (!this.commitDefinition(theme, label)) return false;
    this.remember({ kind: 'scene', theme, label });
    return true;
  }
  private commitDefinition(theme: ThemeDef, label: string): boolean {
    const group = theme.colorGroupId ? this.game.registry.colorGroups.get(theme.colorGroupId) : undefined;
    const layer: ThemeLayer = { scope: 'player', groupId: theme.colorGroupId, tokens: {...theme.tokens,...legacyRoleColors(theme)},
      palette: legacyThemePalette(theme) ?? (group&&legacyGroupSlots(group).map(slot => slot.color)), nodeOverrides: theme.nodes,
      background: theme.background, systemColorLayerIgnored: theme.systemColorLayerIgnored ?? group?.systemColorLayerIgnored, presentation: theme.presentation };
    if (theme.colorGroupId && !group) {
      if (!this.independent()) this.commit(() => this.resolveLayer(layer));
      return false;
    }
    if (!this.independent() && !this.commit(() => this.resolveLayer(layer))) return false;
    this.setRawCommit(theme);
    this.selection = 'scene'; this.groupId = undefined; this.label = label;
    return true;
  }
  selectCustom(draft = this.custom): boolean {
    if (!draft) return false;
    if (validateUserThemeDraft(draft, this.game.pics).length) return false;
    if (!this.independent() && !this.commit(() => this.resolveLayer(this.customLayer(draft)))) return false;
    this.setRawCommit(this.rawDraft(draft),this.draftOptions(draft));
    this.custom = structuredClone(withoutLegacyPalette(draft));
    this.selection = 'custom'; this.groupId = undefined; this.label = '编辑器自定义';
    this.remember({ kind: 'custom' });
    return true;
  }
  private openingGroupPalette():string[]|undefined {const group=this.game.registry.colorGroups.get(this.rawTheme(false).colorGroupId??'');return group&&legacyGroupSlots(group).map(s=>s.color);}
  beginEdit(): UserThemeEditSession {
    const id=`editor-workspace-theme-${this.ownerId}-${crypto.randomUUID()}`;
    this.editSessions.set(id,this.appliedRevision);
    return { id, baseRevision: this.appliedRevision, readonly: false,
      draft: withUserPaletteView(structuredClone(this.custom ?? { version: 1, palette: this.independent()
        ? (legacyThemePalette(this.rawTheme(false),true) ?? this.openingGroupPalette() ?? [])
        : this.resolve().palette })) };
  }
  preview(draft: UserThemeDraft | null,sessionId?:string): void {
    if(sessionId&&this.editSessions.get(sessionId)!==this.appliedRevision)return;
    const owner=sessionId??'editor-custom';
    if(draft&&validateUserThemeDraft(draft,this.game.pics).length)return;
    if(!draft&&!sessionId){this.previewOwner=undefined;this.previewDefinition(undefined);this.setPreview();return;}
    this.previewDefinition(draft?this.rawDraft(draft):undefined,undefined,draft?this.draftOptions(draft):undefined,owner);
    if(!this.independent()&&(draft||!this.previewOwner))this.setPreview(draft?()=>this.resolveLayer(this.customLayer(draft)):undefined);
  }
  discard(sessionId:string):void {
    if(this.previewOwner===sessionId){
      this.previewOwner=undefined;this.previewDefinition(undefined);
      if(!this.independent())this.setPreview();
    }
    this.editSessions.delete(sessionId);
  }
  previewContent(theme?: ResolvedTheme): void {
    if (!theme) this.previewDefinition();
    if (!this.independent() && (!this.previewOwner||this.previewOwner==='author-content')) this.setPreview(theme ? () => this.project(theme) : undefined);
  }
  private draftOptions(draft:UserThemeDraft):CompileOptions{return {scopes:draft.scopes,backgroundLayerOrder:draft.backgroundLayerOrder,paletteUiEnabled:draft.paletteUiEnabled}; }
  private rawDraft(draft: UserThemeDraft): ThemeDef {
    const layer=this.customLayer(draft);
    return {reach:draft.reach,paletteV2:draft.paletteV2,roleColors:draft.roleColors,palette:draft.palette && [...draft.palette],tokens:draft.tokens,nodes:draft.nodes,
      background:layer.background && [...layer.background],presentation:layer.presentation,systemColorLayerIgnored:layer.systemColorLayerIgnored};
  }
  apply(draft: UserThemeDraft,sessionId?:string): string[] {
    if(sessionId&&this.editSessions.get(sessionId)!==this.appliedRevision)return ['编辑器主题已被另一个会话更新；草稿仍保留。'];
    normalizeUserThemeLayerIds(draft);
    const issues = validateUserThemeDraft(draft, this.game.pics);
    if (!issues.length && !this.applyEditorTheme({ kind: 'custom', draft })) return ['无法应用该主题；请检查颜色及图层声明。'];
    if(!issues.length&&sessionId)this.editSessions.delete(sessionId);
    return issues;
  }
  private customLayer(draft: UserThemeDraft): ThemeLayer {
    const global = draft.presentation?.hosts?.find(host => host.id === 'global');
    return { scope: 'player', palette: legacyThemePalette(withUserPaletteView(draft)), tokens: {...draft.tokens,...legacyRoleColors(draft)},
      nodeOverrides: draft.nodes, scopeNodeOverrides: draft.scopes, background: global?.layers ?? draft.background,
      backgroundLayerOrder: global?.layerOrder ?? draft.backgroundLayerOrder,
      systemColorLayerIgnored: draft.systemColorLayerIgnored, presentation: draft.presentation };
  }
}
