import type { ExtraPath, ExtraValue } from '../contracts/extra';
import { ExtraError, isDict, isList } from './extra-core';

export const LIST_INDEX_RE = /^\d+$/;

/** 解析路径为段数组；空段 / 首尾 '/' / '//' 均非法，抛 ExtraError。 */
export function parseExtraPath(path: ExtraPath): string[] {
  if (path === '') throw new ExtraError('Extra path must not be empty');
  if (path.startsWith('/') || path.endsWith('/')) {
    throw new ExtraError(`Extra path must not start/end with '/': "${path}"`);
  }
  const segments = path.split('/');
  for (const seg of segments) {
    if (seg === '') throw new ExtraError(`Extra path contains empty segment: "${path}"`);
  }
  return segments;
}

/** 取路径下的节点；缺失返回 undefined（不抛错，宽松读取）。 */
export function getAtPath(root: ExtraValue | undefined, path: ExtraPath): ExtraValue | undefined {
  if (root === undefined) return undefined;
  const segments = parseExtraPath(path);
  let node: ExtraValue | undefined = root;
  for (let i = 0; i < segments.length && node !== undefined; i++) {
    const seg = segments[i];
    if (isDict(node)) {
      node = node.v[seg];
    } else if (isList(node) && LIST_INDEX_RE.test(seg)) {
      node = node.v[Number(seg)];
    } else {
      return undefined;
    }
  }
  return node;
}

/**
 * Conservative invalidation matching, historically by textual prefix: a change to
 * a parent or child (and occasionally a same-prefix sibling) invalidates the read.
 * Keep this broader than parsed segment equality to preserve existing consumers.
 */
export function extraPathMayAffect(left: ExtraPath, right: ExtraPath): boolean {
  return left.startsWith(right) || right.startsWith(left);
}
