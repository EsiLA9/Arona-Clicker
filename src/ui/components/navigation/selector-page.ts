import { hostIntentAttributes } from '../../presentation/host-visual-intent';
// ============================================================
// ui/components/selector-page.ts — 选择页整页渲染（Init / GlobalEnhancement）
//
// 页面只保留顶栏与页脚，主体是一张全画布节点图 + 右侧固定工作台。
// Init 与 GlobalEnhancement 共用同一平面，按区带与线型区分；所有
// 名称、条件、价格、拥有态都来自只读投影，动作仍走既有 GameCommands。
// ============================================================

import type { UIContext } from '../../runtime/context';
import type { InitSelectMode } from '../world/init-select';
import type { SelectorNodeKind } from '../../navigation/selector-contracts';
import { buildSelectorGraphView, renderSelectorGraphWorkspace, renderSelectorWorkbench, resolveSelectorSelection } from './selector-graph';
import type { SelectorSelection } from '../../navigation/selector-contracts';
import { renderNextGameHud } from '../shared/next-game-hud';
import { renderHeader, renderHeaderButton } from '../shared/header';
import { createSelectorPresentationContext, projectSelectorTheme, renderSelectorSceneLayer } from '../../presentation/selector-theme';

/** 整页渲染：顶栏 + 节点图画布 + 右侧工作台；lastInitialKind 决定初始聚焦的节点类型。 */
export function renderSelectorPage(
  ctx: UIContext,
  mode: InitSelectMode,
  initSelectedId: string | null,
  enhSelectedId: string | null,
  showBackToGame: boolean,
  initialKind: SelectorNodeKind = 'init',
  preparedSelection?:SelectorSelection|null,
): string {
  const restarting = mode === 'restart';
  const selection = preparedSelection===undefined?resolveSelectorSelection(ctx, initialKind, initSelectedId, enhSelectedId):preparedSelection;
  const selectedKind = selection?.kind ?? initialKind;
  const graph = buildSelectorGraphView(ctx);
  const projection = ctx.next ? null : projectSelectorTheme(ctx, selectedKind, selection?.entityId ?? null);
  const headerContext=projection?createSelectorPresentationContext(ctx,projection):ctx;
  const themeStyle=projection?.inlineStyle??'', themeKey=projection?.context.transitionKey??[selectedKind,selection?.entityId].join(':');

  const headerActions = [
    ctx.saveExists && !showBackToGame
      ? renderHeaderButton(headerContext, {
        id: 'load-game-init',
        title: '读取本地存档',
        content: 'LOAD SAVE <span>↗</span>',
      })
      : '',
    showBackToGame
      ? renderHeaderButton(headerContext, {
        title: '返回当前游戏',
        backToGame: true,
        content: '返回游戏 <span>↗</span>',
      })
      : '',
  ].join('');

  const statusLabel = selectedKind === 'init'
    ? `WORLD LINE · ${restarting ? 'CONTINUE' : 'SELECT'}`
    : 'GLOBAL ENH';

  if(ctx.next)return `<main class="selector-shell selector-graph-shell next-selector-page" data-next-selector-page data-next-selector-mode="atlas" data-game-page-renderer="next">
    <div class="next-selector-background" data-next-selector-background aria-hidden="true"></div>
    ${renderNextGameHud('世界星图',{back:{label:'返回上一级',attrs:'data-selector-level-back data-next-wave-navigation '+(showBackToGame?'':'disabled')},noInventory:!showBackToGame,extraTools:ctx.saveExists&&!showBackToGame?'<button type="button" class="next-hud-icon" id="load-game-init" aria-label="读取存档">读取</button>':''})}
    <div class="selector-workspace">
      ${renderSelectorGraphWorkspace(ctx,graph,selection,themeKey)}
      <div class="next-selector-inspector">${renderSelectorWorkbench(ctx,mode,selection,showBackToGame)}</div>
      <section class="selector-init-overview" data-selector-init-overview hidden aria-label="世界线概览" aria-describedby="selector-init-description"></section>
    </div></main>`;
  return `
    <main class="console-shell init-select-shell selector-shell selector-graph-shell"${hostIntentAttributes('scope')} style="${ctx.escapeHtml(themeStyle)}">
      <div class="selector-super-background" data-selector-super-background="true" style="${ctx.escapeHtml(themeStyle)}">
        <div class="selector-scene-background-stack" aria-hidden="true">
          ${renderSelectorSceneLayer(ctx, projection, 'current')}
          ${renderSelectorSceneLayer(ctx, null, 'next')}
        </div>
      </div>

      ${renderHeader(headerContext, {
        className: 'selector-topbar',
        themeStyle,
        themeKey,
        extraActions: headerActions,
        statusLabel: `<span data-selector-status>${statusLabel}</span>`,
        statusSubline: '● GRAPH VIEW',
      })}

      <div class="selector-workspace"${hostIntentAttributes('structure')} style="${ctx.escapeHtml(themeStyle)}">
        ${renderSelectorGraphWorkspace(ctx, graph, selection, themeKey)}
        ${renderSelectorWorkbench(ctx, mode, selection, showBackToGame)}
        <section class="selector-init-overview" data-selector-init-overview hidden aria-label="世界线概览" aria-describedby="selector-init-description"></section>
      </div>

      <footer><span>ARONA CLICKER / LOCAL PROTOTYPE</span><span>TS-HTML ENGINE · NO NETWORK</span></footer>
    </main>`;
}
