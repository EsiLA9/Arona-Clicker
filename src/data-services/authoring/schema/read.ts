import { freezeDocument } from '../../datapack/source-snapshot';
import generated from './current.gen.json';
import type { CurrentContentSchema } from './protocol';

const contract: CurrentContentSchema = freezeDocument(generated) as CurrentContentSchema;
const maxDepth = 128; // Structural safety; domain limits (e.g. Extra depth 32) remain domain checks.
const maxIssues = 32;
const has = (value: object, key: string): boolean => Object.prototype.hasOwnProperty.call(value, key);
const object = (value: unknown): value is Record<string, unknown> =>
  value !== null && typeof value === 'object' && !Array.isArray(value);
const child = (pointer: string, key: string | number) => pointer + '/' + String(key).replace(/~/g, '~0').replace(/\//g, '~1');

export interface CurrentShapeIssue {
  readonly pointer: string;
  readonly code: 'shape.unknown-field' | 'shape.missing-field' | 'shape.type' | 'shape.variant' | 'shape.depth';
  readonly message: string;
}

/** Generated shape/author help is immutable and involves no current game or source reads. */
export function currentContentSchema(): CurrentContentSchema { return contract; }

function structuralIssues(root: number, input: unknown, base = ''): readonly CurrentShapeIssue[] {
  function visit(id: number, value: unknown, pointer: string, depth: number, issues: CurrentShapeIssue[]): void {
    if (issues.length >= maxIssues) return;
    const fail = (code: CurrentShapeIssue['code'], message: string, location = pointer) => {
      if (issues.length < maxIssues) issues.push({ pointer: location, code, message });
    };
    if (depth > maxDepth) { fail('shape.depth','作者结构超过最大安全检查深度。'); return; }
    const node = contract.nodes[id];
    const expect = (label: string) => fail('shape.type', '应为' + label + '。');
    if (node.kind === 'reject') { expect('可序列化的当前值'); return; }
    if (node.kind === 'null') { if (value !== null) expect(' null'); return; }
    if (node.kind === 'literal') { if (value !== node.value) expect(' ' + JSON.stringify(node.value)); return; }
    if (node.kind === 'number') { if (typeof value !== 'number' || !Number.isFinite(value)) expect('有限数值'); return; }
    if (node.kind === 'boolean') { if (typeof value !== 'boolean') expect('布尔值'); return; }
    if (node.kind === 'string') { if (typeof value !== 'string') expect('字符串'); return; }
    if (node.kind === 'array' || node.kind === 'tuple') {
      if (!Array.isArray(value)) { expect('数组'); return; }
      if (node.kind === 'array') {
        for (let i = 0; i < value.length && issues.length < maxIssues; i++) visit(node.element,value[i],child(pointer,i),depth+1,issues);
      } else {
        if (value.length < node.minimum || node.rest === undefined && value.length > node.elements.length) {
          expect('符合长度要求的数组'); return;
        }
        for (let i = 0; i < value.length && issues.length < maxIssues; i++) {
          const build = node.elements[i] ?? node.rest;
          if (build !== undefined) visit(build,value[i],child(pointer,i),depth+1,issues);
        }
      }
      return;
    }
    if (node.kind === 'object') {
      if (!object(value)) { expect('对象'); return; }
      for (const name of Object.keys(node.fields)) {
        if (!has(value,name) && node.fields[name].required) fail('shape.missing-field','缺少必填字段。',child(pointer,name));
      }
      for (const name of Object.keys(value)) {
        if (issues.length >= maxIssues) break;
        const field = has(node.fields,name) ? node.fields[name].node
          : /^(0|[1-9][0-9]*)$/.test(name) ? node.numericIndex ?? node.stringIndex : node.stringIndex;
        if (field === undefined) fail('shape.unknown-field','当前协议没有此字段。',child(pointer,name));
        else visit(field,value[name],child(pointer,name),depth+1,issues);
      }
      return;
    }
    if (node.kind === 'sum') {
      let alternatives = node.alternatives;
      const key = node.discriminator;
      if (key && object(value)) {
        const branchKey = value[key];
        const variants = alternatives.map(index => {
          const node = contract.nodes[index];
          if (node.kind !== 'object' || !has(node.fields,key)) return undefined;
          const discriminator = contract.nodes[node.fields[key].node];
          return discriminator.kind === 'literal' ? [discriminator.value]
            : discriminator.kind === 'sum' ? discriminator.alternatives.flatMap(index => {
              const member = contract.nodes[index];
              return member.kind === 'literal' ? [member.value] : [];
            }) : undefined;
        });
        if (variants.every(values => values?.length)) {
          alternatives = alternatives.filter((_,i) => variants[i]!.some(item => item === branchKey));
          if (alternatives.length === 0) {
            fail('shape.variant','无法按判别字段选择当前分支；允许 ' + [...new Set(variants.flat())].map(value=>JSON.stringify(value)).join('、') + '。',child(pointer,key)); return;
          }
        }
      }
      let best: CurrentShapeIssue[] | undefined;
      for (const alternative of alternatives) {
        const candidate: CurrentShapeIssue[] = [];
        visit(alternative,value,pointer,depth,candidate);
        if (!candidate.length) return;
        if (!best || candidate.length < best.length
          || candidate.length === best.length && candidate[0].pointer.length > best[0].pointer.length) best = candidate;
      }
      if (best?.length && (key || best[0].pointer !== pointer)) issues.push(...best.slice(0,maxIssues-issues.length));
      else fail('shape.variant','输入不符合任何当前结构分支。');
    }
  }
  const issues: CurrentShapeIssue[] = [];
  visit(root,input,base,0,issues);
  return issues;
}

export function checkCurrentManifest(value: unknown): readonly CurrentShapeIssue[] {
  return structuralIssues(contract.currentManifest,value);
}

export function checkCurrentFragment(value: unknown): readonly CurrentShapeIssue[] {
  return structuralIssues(contract.fragment,value);
}

export function checkCurrentDefinitionField(field: string, value: unknown): readonly CurrentShapeIssue[] {
  return has(contract.roots,field) ? structuralIssues(contract.roots[field].node,value,child('',field))
    : [{ pointer: child('',field), code:'shape.unknown-field', message:'当前协议没有此字段。' }];
}
