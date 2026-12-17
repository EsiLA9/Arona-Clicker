export class AuthorJsonRewriteError extends Error {
  constructor(readonly path: string, readonly pointer: string,
    readonly code: 'syntax' | 'duplicate-property' | 'lossy-number', detail: string) {
    const repair = path === 'datapack.json' ? '作者清单仍保留；请从作者包来源显式修正清单'
      : '请先打开工作原文手动修正';
    super(`[${path}]${pointer ? '#' + pointer : ''} ${detail}；${repair}。`);
    this.name = 'AuthorJsonRewriteError';
  }
}

const pointerOf = (route: readonly string[]) => route.map(part => '/' + part.replace(/~/g, '~0').replace(/\//g, '~1')).join('');

/** Canonical decimal spelling for a fixed-length input; no floating-point arithmetic on the significand. */
function decimalOf(raw: string) {
  const [mantissa, exponent = '0'] = raw.toLowerCase().split('e');
  const negative = mantissa.startsWith('-');
  const [whole, fraction = ''] = (negative ? mantissa.slice(1) : mantissa).split('.');
  const joined = (whole + fraction).replace(/^0+/, '');
  if (!joined) return negative ? '-0' : '0';
  const digits = joined.replace(/0+$/, '');
  return `${negative ? '-' : ''}${digits}e${Number(exponent) - fraction.length + joined.length - digits.length}`;
}

/** One source scanner for exact selection and whole-document rewrite safety. */
function scan(text: string, options: { selection?: readonly string[]; path?: string }) {
  const lexer = /[\t\r\n ]*("(?:[^"\\\x00-\x1f]|\\(?:["\\/bfnrt]|u[0-9a-fA-F]{4}))*"|-?(?:0|[1-9]\d*)(?:\.\d+)?(?:[eE][+-]?\d+)?|true|false|null|[{}\[\]:,])/y;
  const nonblank = /[\t\r\n ]*(\S)/y;
  const selection = options.selection;
  const route: string[] = [];
  let index = 0, hit: [number, number] | undefined, ambiguous = false;
  const fail = (detail: string): never => { throw new AuthorJsonRewriteError(options.path ?? '', pointerOf(route), 'syntax', detail); };
  const next = () => {
    lexer.lastIndex = index;
    const match = lexer.exec(text);
    if (!match) return fail(`JSON 在偏移 ${index} 无法解析`);
    index = lexer.lastIndex;
    return { value: match[1], start: index - match[1].length };
  };
  const peek = () => { nonblank.lastIndex = index; return nonblank.exec(text)?.[1]; };
  function consume(depth: number, matching: boolean): void {
    if (depth > 256) return fail('JSON 嵌套过深，无法核对');
    const token = next();
    if (token.value === '{' || token.value === '[') {
      const object = token.value === '{';
      const close = object ? '}' : ']';
      const keys = object ? new Set<string>() : undefined;
      let i = 0;
      if (peek() !== close) {
        while (true) {
          let key = String(i++);
          if (keys) {
            const raw = next().value;
            if (!raw.startsWith('"') || next().value !== ':') return fail('JSON 对象属性无效');
            key = raw.includes('\\') ? JSON.parse(raw) : raw.slice(1, -1);
            if (keys.has(key)) {
              if (options.path !== undefined) throw new AuthorJsonRewriteError(options.path, pointerOf([...route, key]),
                'duplicate-property', `重复属性 ${JSON.stringify(key)}`);
              if (matching && key === selection?.[depth]) ambiguous = true;
            }
            keys.add(key);
          }
          route.push(key);
          consume(depth + 1, matching && key === selection?.[depth]);
          route.pop();
          if (peek() === close) break;
          if (next().value !== ',') return fail('JSON 项目之间缺少分隔');
        }
      }
      if (next().value !== close) return fail('JSON 容器未结束');
    } else if (/^[\]}:,]$/.test(token.value)) return fail('JSON 值无效');
    else if (options.path !== undefined && /^-?\d/.test(token.value)) {
      const decoded = Number(token.value);
      if (!Number.isFinite(decoded) || decimalOf(token.value) !== decimalOf(String(decoded))) {
        throw new AuthorJsonRewriteError(options.path, pointerOf(route), 'lossy-number', '数字重新序列化会改变原值');
      }
    }
    if (matching && depth === selection?.length) {
      if (hit) ambiguous = true;
      hit = [token.start, index];
    }
  }
  consume(0, !!selection);
  if (!/^[\t\r\n ]*$/.test(text.slice(index))) fail('JSON 根结束后仍有内容');
  return ambiguous ? undefined : hit;
}

/** All structured read/modify/serialize callers must check the entire bytes they will replace. */
export function assertAuthorJsonRewrite(text: string, path: string): void {
  scan(text, { path });
}

export function parseAuthorJsonForRewrite(text: string, path: string): unknown {
  assertAuthorJsonRewrite(text, path);
  return JSON.parse(text);
}

/** Duplicate ancestors prevent a guessed selection; unrelated bad keys do not hide the raw file. */
export function jsonSourceRange(text: string, pointer: string): [number, number] | undefined {
  if (!pointer.startsWith('/') || /~(?![01])/.test(pointer)) return;
  const selection = pointer.slice(1).split('/').map(s => s.replace(/~1/g, '/').replace(/~0/g, '~'));
  try { return scan(text, { selection }); }
  catch { return; } // Broken documents still open as raw text.
}
