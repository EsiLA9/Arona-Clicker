// ============================================================
// engine/expression/game-num-internal.ts — GameNumSystem 内部共享类型
// （build / tag 模块与宿主类之间共享，不对外）
// ============================================================

import type { GameNum } from './game-num-eval';

export type { GameNum } from './game-num-eval';

/** A single numerical zone at a particular part and optional output. */
export type ZoneNode = GameNum & { kind: 'zone' };


export type ZonePart = ZoneNode['part'];

/** Route identity is not based on delimiters, display names or an ordinary string wildcard. */
export function zoneReaderKey(route: string, part: ZonePart, resource?: string): string {
  return JSON.stringify([route, part, resource ?? null]);
}
