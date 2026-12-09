import { readdir, readFile } from 'node:fs/promises';
import path from 'node:path';

const root = path.resolve('src');
const sourceExtensions = new Set(['.cjs', '.css', '.html', '.js', '.jsx', '.mjs', '.ts', '.tsx']);

async function collectFiles(directory) {
  const entries = await readdir(directory, { withFileTypes: true });
  const files = [];

  for (const entry of entries) {
    const filePath = path.join(directory, entry.name);
    if (entry.isDirectory()) {
      files.push(...await collectFiles(filePath));
    } else if (sourceExtensions.has(path.extname(entry.name).toLowerCase())) {
      files.push(filePath);
    }
  }

  return files;
}

function countLines(content) {
  const lines = content.split('\n');
  const total = content.length === 0 ? 0 : lines.length - (content.endsWith('\n') ? 1 : 0);
  let code = 0;
  let inBlockComment = false;

  for (const line of lines.slice(0, total)) {
    let remainder = line;
    let hasCode = false;

    while (remainder.length > 0) {
      if (inBlockComment) {
        const end = remainder.indexOf('*/');
        if (end === -1) break;
        remainder = remainder.slice(end + 2);
        inBlockComment = false;
        continue;
      }

      const blockStart = remainder.indexOf('/*');
      const lineStart = remainder.indexOf('//');
      if (lineStart !== -1 && (blockStart === -1 || lineStart < blockStart)) {
        remainder = remainder.slice(0, lineStart);
        break;
      }
      if (blockStart === -1) {
        hasCode ||= remainder.trim().length > 0;
        break;
      }

      hasCode ||= remainder.slice(0, blockStart).trim().length > 0;
      remainder = remainder.slice(blockStart + 2);
      inBlockComment = true;
    }

    if (hasCode) code += 1;
  }

  return { code, total };
}

const files = await collectFiles(root);
const byExtension = new Map();
let code = 0;
let total = 0;

for (const file of files) {
  const counts = countLines(await readFile(file, 'utf8'));
  code += counts.code;
  total += counts.total;

  const extension = path.extname(file).toLowerCase() || '[no extension]';
  const current = byExtension.get(extension) ?? { files: 0, code: 0, total: 0 };
  current.files += 1;
  current.code += counts.code;
  current.total += counts.total;
  byExtension.set(extension, current);
}

console.log(`src code statistics`);
console.log(`Files: ${files.length}`);
console.log(`Code lines: ${code}`);
console.log(`Total lines: ${total}`);
console.log('\nBy extension:');
for (const [extension, counts] of [...byExtension].sort()) {
  console.log(`${extension.padEnd(13)} ${String(counts.files).padStart(4)} files  ${String(counts.code).padStart(7)} code  ${String(counts.total).padStart(7)} total`);
}
