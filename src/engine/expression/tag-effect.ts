import type { EntityRef } from '../contracts/game-num-node';
import type { TagPath } from '../core/tag';
import { tagKey } from '../core/tag';
export type { TagEffectCategory, TagEffectRecord, EntityRef, ZoneTarget, ZoneModifierDecl } from '../contracts/zone';

/** Zone 路由为带种类元组；实体名与标签名不能撞键。 */
export function entityZoneRoute(ref: EntityRef): string {
  return JSON.stringify(['entity', ref.kind, ref.id]);
}

export function tagZoneRoute(key: string): string {
  return JSON.stringify(['tag', key]);
}

/** 广播行只登记一次，正查、失效反查和解释使用完全相同的路径。 */
export function zoneRoutesFor(scope: EntityRef, tags: TagPath[]): string[] {
  const routes = tagPrefixesBottomUp(tags).map(tagZoneRoute);
  routes.push(entityZoneRoute(scope));
  if (scope.id !== '*') routes.push(entityZoneRoute({ kind: scope.kind, id: '*' }));
  return routes;
}

/** 自下而上（末端 tag → 顶端 tag）展开每条 tag 路径的全部前缀键，去重。
 * 顺序：更具体的子 tag 在前，更泛化的父 tag 在后（父统辖子）。 */
export function tagPrefixesBottomUp(tags: TagPath[]): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const path of tags) {
    for (let i = path.length; i >= 1; i--) {
      const key = tagKey(path.slice(0, i));
      if (!seen.has(key)) {
        seen.add(key);
        out.push(key);
      }
    }
  }
  return out;
}
