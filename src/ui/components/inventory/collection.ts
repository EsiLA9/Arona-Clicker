import { legacyGroupSlots } from '../../../engine/theme-next/palette-document';
import { css } from '../../../engine/theme-next/color';
// ============================================================
// ui/components/collection.ts — 被动闲聊收集图鉴（弹窗内容体）
//
// 按 Pool 划分 PassiveStoryEntry，树状呈现（子池缩进）；
// 已收集/未收集状态来自 storyLog（当前世界实际 Entry 事实）；
// 池 gate 以「已解锁 / 未解锁」徽标实时求值展示。
// 条目行复用 hover-wrap + data-tooltip 机制悬停查看详情。
// ============================================================

import type { PassiveStoryEntry } from '../../../data-services/contracts/story-entry';
import type { PassivePoolDef } from '../../../data-services/contracts/passive-pool';
import type { UIContext } from '../../runtime/context';
import { renderAvatarSvg } from '../../presentation/avatar-renderer';
import { describeWearableBenefits } from './wearable-benefits';
import { renderStoryIdentityInline } from '../story/story-identity';

// --- 色彩收集图鉴 ---

/** 调色板预览条目：友好标签 + token 键，仅取对玩家有意义的视觉角色。 */
const PALETTE_ROLES: { key: string; label: string }[] = [
  { key: 'primary', label: '主色' },
  { key: 'bg', label: '背景' },
  { key: 'border', label: '边框' },
  { key: 'playerBubble', label: '气泡·师' },
  { key: 'npcBubble', label: '气泡·生' },
  { key: 'text', label: '文字' },
];

/** 调色板预览：把引擎 token 字段换成直观的色块阵列，不暴露内部变量名/取值。 */
function palettePreview(desc: { tokens: { key: string; value: string }[] }): string {
  const byKey = new Map(desc.tokens.map(t => [t.key, t.value]));
  const chips = PALETTE_ROLES
    .filter(r => byKey.has(r.key))
    .map(r => `
      <div class="codex-chip" title="${r.label}">
        <span class="codex-chip-swatch" style="--swatch:${byKey.get(r.key)}"></span>
        <span class="codex-chip-label">${r.label}</span>
      </div>`).join('');
  return `<div class="codex-palette">${chips}</div>`;
}

export function groupDescription(ctx:UIContext,def:import('../../../data-services/contracts/color').ColorGroupDef){
  if(!ctx.next)return ctx.game.colorSystem.describeGroup(def);
  const scheme=ctx.next.entity({colorGroupId:def.id},ctx.next.root,def.id).scheme;
  const tokens=Object.entries(scheme.roles).map(([key,v])=>({key,value:css(v.value)}));
  tokens.push({key:'border',value:css(scheme.roles.line.value)});
  return {tokens,autoConstructed:Object.keys(def.theme??{}).every(key=>key==='primary')};
}
export function groupCard(ctx: UIContext, def: import('../../../data-services/contracts/color').ColorGroupDef): string {
  const esc = ctx.escapeHtml;
  const owned = ctx.game.colorSystem.isGroupOwned(ctx.game.state, def.id);
  const active = ctx.game.state.activeTheme?.kind === 'color-group' && ctx.game.state.activeTheme.id === def.id;
  const desc = groupDescription(ctx,def);
  const primary = ctx.game.colorSystem.themeSwatchColor({ colorGroupId: def.id }) ?? '#888';
  const avatar = renderAvatarSvg(def.compositionType, legacyGroupSlots(def).map(s=>s.color), 56);
  const statusBadge = active
    ? '<span class="coll-gate is-open">● 使用中</span>'
    : owned
      ? '<span class="coll-gate is-open">已拥有</span>'
      : '<span class="coll-gate is-locked">未解锁</span>';
  const sourceBadge = desc.autoConstructed
    ? '<span class="coll-gate codex-auto">自动配色</span>'
    : '<span class="coll-gate codex-defined">自定义配色</span>';
  return `
    <article class="codex-color ${owned ? 'is-owned' : 'is-locked'} ${active ? 'is-active' : ''}">
      <header class="codex-color-head">
        <span class="equipment-avatar">${avatar}</span>
        <div class="codex-color-title">
          <h3>${esc(def.name)}</h3>
          <small class="codex-color-id">${esc(def.id)}</small>
        </div>
        <div class="codex-badges">${statusBadge}${sourceBadge}</div>
      </header>
      ${def.description ? `<p class="codex-color-desc">${esc(def.description)}</p>` : ''}
      ${palettePreview(desc)}
    </article>`;
}

export function renderGroupCodex(ctx: UIContext): string {
  const all = ctx.game.colorSystem.getAllGroups();
  const ownedCount = all.filter(g => ctx.game.colorSystem.isGroupOwned(ctx.game.state, g.id)).length;
  const definedCount = all.filter(g => !groupDescription(ctx,g).autoConstructed).length;
  const cards = all.map(g => groupCard(ctx, g)).join('');
  const summary = `
    <div class="coll-summary">
      <strong>${ownedCount} / ${all.length} 已收集${definedCount > 0 ? ` · ${definedCount} 份自定义配色` : ''}</strong>
    </div>`;
  return `${summary}<div class="codex-grid">${cards}</div>`;
}

/** 装备图鉴（equipment codex）：含头像预览 + 效用说明。 */
export function renderEquipmentCodex(ctx: UIContext): string {
  const { game } = ctx;
  const all = [...game.registry.colorEquipments.values()];
  const ownedIds = new Set(game.state.equipmentsOwned ?? []);
  const ownedCount = all.filter(e => ownedIds.has(e.id)).length;
  const cards = all.map(def => {
    const owned = ownedIds.has(def.id);
    const group = game.colorEquipmentSystem.groupOf(def.id);
    const colors = game.colorEquipmentSystem.avatarColors(def.id);
    const avatar = group ? renderAvatarSvg(group.compositionType, colors, 56) : '';
    const effects = describeWearableBenefits(ctx, def);
    const badge = owned
      ? '<span class="coll-gate is-open">已收集</span>'
      : '<span class="coll-gate is-locked">未收集</span>';
    const categoryLabel: Record<string, string> = { common: '普通', rare: '稀有', epic: '史诗' };
    return `
      <article class="codex-equipment ${owned ? 'is-owned' : 'is-locked'}">
        <header class="codex-equip-head">
          <span class="equipment-avatar">${avatar}</span>
          <div class="codex-equip-title">
            <h3>${ctx.escapeHtml(def.name)}</h3>
            <small>${categoryLabel[def.category ?? ''] ?? def.category ?? ''}</small>
          </div>
          <div class="codex-badges">${badge}</div>
        </header>
        ${def.description ? `<p class="codex-equip-desc">${ctx.escapeHtml(def.description)}</p>` : ''}
        <p class="codex-equip-effects">${ctx.escapeHtml(effects)}</p>
      </article>`;
  }).join('');
  const summary = `
    <div class="coll-summary">
      <strong>${ownedCount} / ${all.length} 已收集</strong>
    </div>`;
  return `${summary}<div class="codex-grid">${cards}</div>`;
}

interface CollectedInfo {
  count: number;
}

export function collectStats(ctx: UIContext): Map<string, CollectedInfo> {
  const stats = new Map<string, CollectedInfo>();
  for (const record of ctx.game.state.storyLog ?? []) {
    const info = stats.get(record.entryId) ?? { count: 0 };
    info.count += 1;
    stats.set(record.entryId, info);
  }
  return stats;
}

/** 池 gate 徽标：无条件=常开；有条件则实时求值展示。 */
function gateBadge(ctx: UIContext, pool: PassivePoolDef): string {
  if (!pool.condition) return '<span class="coll-gate is-open">无条件</span>';
  const ok = ctx.game.conditionSystem.evaluateExpr(pool.condition, ctx.game.state);
  return ok
    ? '<span class="coll-gate is-open">已解锁</span>'
    : '<span class="coll-gate is-locked">未解锁</span>';
}

function entryRow(ctx: UIContext, entry: PassiveStoryEntry, collected: Map<string, CollectedInfo>): string {
  const info = collected.get(entry.id);
  const done = (info?.count ?? 0) > 0;
  const name = ctx.nameOf('story', entry.storyId);
  const esc = ctx.escapeHtml;
  return `
    <div class="coll-entry hover-wrap ${done ? 'is-done' : 'is-missed'}" data-tooltip="passive:${esc(entry.id)}">
      <span class="coll-mark">${done ? '✓' : '✗'}</span>
      <span class="coll-name">${renderStoryIdentityInline(ctx, 'entry', name)}</span>
      <span class="coll-meta">${entry.activation.kind === 'random' ? `w${entry.activation.weight}` : '好感／角色阶段'}</span>
      ${done ? `<span class="coll-count">×${info!.count}</span>` : '<span class="coll-count coll-new">未收集</span>'}
    </div>`;
}

export function passiveCollectionGroups(ctx:UIContext) {
  const collected=collectStats(ctx);
  const pools=[...ctx.game.registry.passivePools.values()];
  const referenced=new Set(pools.flatMap(pool=>pool.children.map(child=>child.id)));
  const childPools=new Set(pools.flatMap(pool=>pool.children.filter(child=>ctx.game.registry.passivePools.has(child.id)).map(child=>child.id)));
  const visited=new Set<string>();
  const groups:{id:string;name:string;depth:number;available:boolean;entries:PassiveStoryEntry[]}[]=[];
  const visit=(pool:PassivePoolDef,depth:number)=>{
    if(visited.has(pool.id))return;
    visited.add(pool.id);
    groups.push({id:pool.id,name:pool.name??pool.id,depth,
      available:!pool.condition||ctx.game.conditionSystem.evaluateExpr(pool.condition,ctx.game.state),
      entries:pool.children.flatMap(child=>{const entry=ctx.game.registry.passiveStories.get(child.id);return entry&&!ctx.game.registry.passivePools.has(child.id)?[entry]:[];})});
    for(const child of pool.children){const sub=ctx.game.registry.passivePools.get(child.id);if(sub)visit(sub,depth+1);}
  };
  for(const pool of pools)if(!childPools.has(pool.id))visit(pool,0);
  const orphans=[...ctx.game.registry.passiveStories.values()].filter(entry=>!referenced.has(entry.id));
  if(orphans.length)groups.push({id:'default',name:'默认池',depth:0,available:true,entries:orphans});
  return {groups,collected};
}
export function renderCollectionBody(ctx: UIContext): string {
  const {groups,collected}=passiveCollectionGroups(ctx);
  const entries=[...ctx.game.registry.passiveStories.values()];
  const totalDone=entries.filter(entry=>(collected.get(entry.id)?.count??0)>0).length;
  return '<div class="coll-summary"><span class="eyebrow">COLLECTION PROGRESS</span><strong>'+totalDone+' / '+entries.length+'</strong></div><div class="coll-tree">'+groups.map(group=>{
    const pool=ctx.game.registry.passivePools.get(group.id);
    return '<section class="coll-pool" style="margin-left:'+group.depth*14+'px"><header class="coll-pool-head'+(pool?' hover-wrap':'')+'"'+(pool?' data-tooltip="pool:'+ctx.escapeHtml(pool.id)+'"':'')+'><h3>'+ctx.escapeHtml(group.name)+'</h3>'+
      (pool?gateBadge(ctx,pool):'<span class="coll-gate is-open">引擎自动归组</span>')+
      '<span class="index">'+group.entries.filter(entry=>(collected.get(entry.id)?.count??0)>0).length+'/'+group.entries.length+'</span></header><div class="coll-pool-body">'+group.entries.map(entry=>entryRow(ctx,entry,collected)).join('')+'</div></section>';
  }).join('')+'</div>';
}