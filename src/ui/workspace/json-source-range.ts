/** Select by JSON Pointer, never by matching a repeated key/value elsewhere in the file. */
export function jsonSourceRange(text: string, pointer: string): [number, number] | undefined {
  if (!pointer.startsWith('/') || /~(?![01])/.test(pointer)) return;
  const route = pointer.slice(1).split('/').map(s => s.replace(/~1/g, '/').replace(/~0/g, '~'));
  const lexer = /[\t\r\n ]*("(?:[^"\\\x00-\x1f]|\\(?:["\\/bfnrt]|u[0-9a-fA-F]{4}))*"|-?(?:0|[1-9]\d*)(?:\.\d+)?(?:[eE][+-]?\d+)?|true|false|null|[{}\[\]:,])/y;
  let index = 0, hit: [number, number] | undefined, ambiguous = false;
  const next = () => {
    lexer.lastIndex = index;
    const token = lexer.exec(text);
    if (!token) throw new Error('Invalid JSON token');
    index = lexer.lastIndex;
    return { value: token[1], start: index - token[1].length };
  };
  const nonblank = /[\t\r\n ]*(\S)/y;
  const peek = () => { nonblank.lastIndex = index; return nonblank.exec(text)?.[1]; };
  function consume(depth: number, matching: boolean): void {
    if (depth > 256) throw new Error('Too deep to select a precise JSON position');
    const token = next();
    if (token.value === '{' || token.value === '[') {
      const object = token.value === '{';
      const close = object ? '}' : ']';
      let i = 0;
      const keys = new Set<string>();
      if (peek() !== close) {
        while (true) {
          let key = String(i++);
          if (object) {
            const raw = next().value;
            if (!raw.startsWith('"') || next().value !== ':') throw new Error('Invalid property');
            key = JSON.parse(raw);
            if (matching && keys.has(key)) ambiguous = true;
            keys.add(key);
          }
          consume(depth + 1, matching && key === route[depth]);
          if (peek() === close) break;
          if (next().value !== ',') throw new Error('Invalid separator');
        }
      }
      if (next().value !== close) throw new Error('Invalid object');
    } else if (/^[\]}:,]$/.test(token.value)) throw new Error('Invalid value');
    if (matching && depth === route.length) {
      if (hit) ambiguous = true;
      hit = [token.start, index];
    }
  }
  try {
    consume(0, true);
    if (!ambiguous && /^[\t\r\n ]*$/.test(text.slice(index))) return hit;
  } catch { /* Syntax errors still open the exact raw file without a guessed selection. */ }
}
