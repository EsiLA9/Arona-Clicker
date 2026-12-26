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
import { hudButton, renderNextGameHud } from '../shared/next-game-hud';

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
  const selection=preparedSelection===undefined?resolveSelectorSelection(ctx,initialKind,initSelectedId,enhSelectedId):preparedSelection;
  const selectedKind=selection?.kind??initialKind;
  const graph=buildSelectorGraphView(ctx);
  const themeKey=[selectedKind,selection?.entityId].join(':');
  return `<main class="selector-shell selector-graph-shell next-selector-page" data-next-selector-page data-next-selector-mode="atlas" data-game-page-renderer="next">
    <div class="next-selector-background" data-next-selector-background aria-hidden="true"></div>
    ${renderNextGameHud('世界星图',{back:{label:'返回上一级',attrs:'data-selector-level-back data-next-wave-navigation '+(showBackToGame?'':'disabled')},noInventory:!showBackToGame,extraTools:ctx.saveExists&&!showBackToGame?hudButton('restore','重新读取本地存档','id="load-game-init"'):''})}
    <div class="selector-workspace">
      ${renderSelectorGraphWorkspace(ctx,graph,selection,themeKey)}
      <div class="next-selector-inspector">${renderSelectorWorkbench(ctx,mode,selection,showBackToGame)}</div>
      <section class="selector-init-overview" data-selector-init-overview hidden aria-label="世界线概览" aria-describedby="selector-init-description"></section>
    </div></main>`;
}
