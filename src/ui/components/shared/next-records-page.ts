import type { UIContext } from '../../runtime/context';
import type { AchievementViewItem } from '../../../arona-clicker/read-model/achievement-view';
import { achievementShape, groupRecordAchievements, recordCounts, refreshRecordAchievementGroups } from './service-workspace';
import { renderNextGameHud } from './next-game-hud';

export function recordsWorldName(ctx: UIContext): string {
  return ctx.view.activeInit ? ctx.nameOf('init',ctx.view.activeInit) : '尚未进入世界线';
}

export function renderNextAchievementGroups(ctx: UIContext, items = ctx.game.getAchievementView()): string {
  const e=ctx.escapeHtml, groups=groupRecordAchievements(items);
  const content=!groups.size
    ? '<p class="next-records-empty" data-ui-key="achievements-empty" data-achievement-empty-state data-achievement-empty>目前没有已发现的区域成就。到访相关区域后，成就会出现在这里。</p>'
    : [...groups.entries()].map(([key,group])=>`<section class="next-records-group" data-ui-key="${e(key)}" data-achievement-group data-achievement-init="${e(group.initId)}" data-achievement-area="${e(group.areaId)}">
      <div class="next-records-heading"><h3>${e(ctx.nameOf('init',group.initId))} · ${e(ctx.nameOf('area',group.areaId))}</h3><small>${group.items.length} 项</small></div>
      ${group.items.map((item:AchievementViewItem)=>`<article data-ui-key="${e(item.id)}" data-achievement-id="${e(item.id)}">
        <div class="next-records-heading"><h4>${e(item.title)}</h4><span class="next-records-status${item.completed?' is-achieved':''}" data-achievement-status>${item.completed?'已完成':'未完成'}</span></div>
        <p>${e(item.clue)}</p><p>奖励说明：${e(item.rewardDescription)}</p>
        ${item.progress?`<p data-achievement-progress>进度 <span data-achievement-progress-current>${e(ctx.formatNumber(item.progress.current))}</span> / <span data-achievement-progress-comparison>${item.progress.comparator==='>='?'≥':'>'}</span> <span data-achievement-progress-target>${e(ctx.formatNumber(item.progress.target))}</span></p>`:''}
      </article>`).join('')}
    </section>`).join('');
  return `<div data-achievement-groups data-achievement-shape="${e(achievementShape(ctx.game.registry,items))}">${content}</div>`;
}

/** Independent native structure: no workspace frame, Legacy header or presentation hosts. */
export function renderNextRecordsPage(ctx: UIContext): string {
  const e=ctx.escapeHtml;
  return `<main class="next-records" data-game-page="records">
    ${renderNextGameHud('图鉴与统计')}
    <div class="next-records-scroll" data-next-records-scroll data-ui-scroll-key="next-records">
      <div class="next-records-intro"><div><small>当前世界线</small><h2 data-records-world>${e(recordsWorldName(ctx))}</h2><p>已发现的区域成就与全局收藏，共享当前这一局游戏。</p></div><button type="button" class="next-records-primary" id="collection-modal">打开完整图鉴</button></div>
      <section class="next-records-card"><div class="next-records-heading"><h2>内容总览</h2><small>已装载内容</small></div><dl class="next-records-stats">${recordCounts(ctx).map(row=>`<div><dt>${e(row.label)}</dt><dd data-records-count="${row.id}"${row.id==='students'?' data-records-character-count':''}>${e(String(row.value))}</dd></div>`).join('')}</dl></section>
      <section class="next-records-card"><div class="next-records-heading"><h2>区域成就</h2><small>已发现目标</small></div>${renderNextAchievementGroups(ctx)}<p class="next-records-note">简单累计条件显示当前值与目标，组合条件保留线索。记录页只读，不直接修改玩家进度。</p></section>
    </div>
  </main>`;
}

export function refreshNextRecordsSummary(root: ParentNode,ctx:UIContext):void {
  const write=(node:Element|null,value:string)=>{if(node&&node.textContent!==value)node.textContent=value;};
  write(root.querySelector('[data-records-world]'),recordsWorldName(ctx));
  for(const row of recordCounts(ctx))write(root.querySelector(`[data-records-count="${row.id}"]`),String(row.value));
}
/** Same page refresh preserves its root, HUD, focus and scroll viewport. */
export function refreshNextRecordsPage(root:HTMLElement,ctx:UIContext,beforeRemove:(node:HTMLElement)=>void):void{
  refreshNextRecordsSummary(root,ctx);
  refreshRecordAchievementGroups(root.querySelector('[data-achievement-groups]'),ctx,renderNextAchievementGroups,beforeRemove);
}