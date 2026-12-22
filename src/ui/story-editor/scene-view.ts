import { referenceFields, resolveReference } from '../workspace/author-reference';
import type { StoryDef } from '../../data-services/contracts/story';
import { css } from '../../engine/theme-next/color';
import { nextThemeVars } from '../presentation/next-theme-vars';
import { readableOnColor } from '../../engine/core/color';
import { SYSTEM_DEFAULT_PRIMARY } from '../../engine/core/theme-defaults';
import { themeTreeFromThemeDef, themeTreeToInlineStyle } from '../presentation/theme-tree';
import type { UIContext } from '../runtime/context';
import type { ThemeDef } from '../../engine/types/theme';
import { isWorkingReferenceNamespace } from './property-options';

function sceneReference(ctx: UIContext, scene: NonNullable<StoryDef['startContext']>) {
  const id = scene.type === 'area' ? scene.areaId : scene.characterId;
  const field = scene.type === 'area' ? referenceFields.startArea : referenceFields.startCharacter;
  const rows = (ctx.authoringProjectIndex?.candidates(scene.type === 'area' ? 'areas' : 'characterVariants', id) ?? [])
    .map(({ declaration, recordId }) => {
      const value = declaration.record.value as { theme?: ThemeDef; colorGroupId?: string };
      return { recordId: recordId as string | undefined, value: id, label: declaration.name, disabled: declaration.state === 'duplicate',
        theme: value.theme ?? (value.colorGroupId ? { colorGroupId: value.colorGroupId } : undefined) };
    });
  if (!rows.length && !isWorkingReferenceNamespace(ctx, id)) {
    const area = scene.type === 'area' && ctx.game.registry.areas.get(id);
    const variant = scene.type === 'chara' && ctx.game.registry.characterVariants.get(id);
    if (area) rows.push({ recordId: undefined, value: id, label: area.name, disabled: false, theme: area.theme });
    if (variant) rows.push({ recordId: undefined, value: id, label: variant.displayName || variant.name, disabled: false,
      theme: variant.theme ?? (variant.colorGroupId ? { colorGroupId: variant.colorGroupId } : undefined) });
  }
  return resolveReference(field, id, rows, Boolean(ctx.historicalAuthorFile));
}

export function storyEditorSceneTarget(ctx: UIContext, scene: StoryDef['startContext'] | undefined) {
  const row = scene && sceneReference(ctx, scene).target;
  if (row) return { name: row.label, theme: row.theme, recordId: row.recordId };
}

export function renderStoryEditorScene(ctx: UIContext, scene: StoryDef['startContext'] | undefined, start = false): string {
  const isChara = scene?.type === 'chara';
  const id = scene ? scene.type === 'area' ? scene.areaId : scene.characterId : '';
  const referenceState = scene && sceneReference(ctx, scene);
  const target = referenceState?.target;
  const name = target?.label;
  const theme = target?.theme;
  let style = '';
  if (target && ctx.next) {
    const {scheme}=ctx.next.entity(theme??{},ctx.next.root,id);
    const vars=nextThemeVars(scheme);
    style=Object.entries(vars).map(([name,value])=>name+':'+value).join(';');
    if(isChara) style+=';--hero-gradient:'+css(scheme.roles.primary.value)+';--ink-on-panel-light:'+vars['--ink-on-primary'];
  } else if (target && !isChara) {
    style = themeTreeToInlineStyle(themeTreeFromThemeDef(theme, key => ctx.game.registry.colorGroups.get(key)));
  } else if (target && isChara) {
    const primary = ctx.game.colorSystem.themeFromThemeDef(theme).primary ?? SYSTEM_DEFAULT_PRIMARY;
    style = `--hero-gradient:${primary};--ink-on-panel-light:${readableOnColor(primary)}`;
  } else {
    style = '--hero-gradient:var(--panel-light);--ink-on-panel-light:var(--ink-on-panel)';
  }
  const label = name ? `${start ? '起始于' : '前往'}${name}${isChara ? '的通讯录' : ''}`
    : referenceState?.status === 'ambiguous' ? `引用不唯一：${id}`
    : id ? `未找到${isChara ? '角色' : '区域'}：${id}`
      : start && !scene ? '尚未配置起始场景' : `尚未选择${isChara ? '通讯录' : '区域'}`;
  const reference = target && scene ? ` data-scene-kind="${scene.type}" data-scene-id="${ctx.escapeHtml(id)}" title="双击应用此场景的编辑器主题${target.recordId ? '，中键打开引用目标' : ''}"` : '';
  const tag = start ? 'button' : 'div';
  return `<${tag} class="area-hero story-editor-scene-card"${start ? ' type="button" data-editor-key="start-context" data-editor-action="info" data-editor-start-context' : ''}${reference} style="${ctx.escapeHtml(style)}"><h2>${ctx.escapeHtml(label)}</h2></${tag}>`;
}
