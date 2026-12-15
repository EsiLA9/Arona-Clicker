import { readdir, readFile, rename, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createServer } from 'vite';

const root = fileURLToPath(new URL('../',import.meta.url));
const targets = [
  ['sources/addition_test','addition-test-0.1.0.zip'],
  ['sources/area-achievement-demo','area-achievement-demo.zip'],
];
const args = process.argv.slice(2);
if (args.length !== 1 || !['--write','--check'].includes(args[0])) throw new Error('Choose --write or --check.');
const server = await createServer({root,configFile:false,server:{ middlewareMode:true,hmr:false,watch:null },appType:'custom'});
try {
  const { writeZipArchive } = await server.ssrLoadModule('/src/data-services/archive/archive-writer.ts');
  const { parsePackFromZipBuffer } = await server.ssrLoadModule('/src/data-services/datapack/pack-parser.ts');
  const archives = [];
  for (const [source,target] of targets) {
    const parent = path.join(root,'datapack-dev');
    const entries = [];
    async function walk(relative) {
      const directory = path.join(parent,source,relative);
      for (const item of await readdir(directory,{withFileTypes:true})) {
        const child = (relative ? relative+'/' : '')+item.name;
        if (item.isDirectory()) await walk(child);
        else if (item.isFile()) entries.push({path:child,content:await readFile(path.join(parent,source,child))});
        else throw new Error('Unsupported development input: '+child);
      }
    }
    await walk('');
    const bytes = Buffer.from(await writeZipArchive({entries}));
    const parsed = await parsePackFromZipBuffer(bytes);
    archives.push({ output:path.join(parent,target), bytes,
      label:parsed.manifest.modName+'@'+parsed.manifest.version+' ('+entries.length+' entries)' });
  }
  for (const {output,bytes,label} of archives) {
    if (!(await readFile(output).catch(()=>Buffer.alloc(0))).equals(bytes)) {
      if (args[0]==='--check') { console.error('Developer pack drift: '+output); process.exitCode=1; continue; }
      const temporary = output+'.next-'+process.pid;
      await writeFile(temporary,bytes,{flag:'wx'});
      await rename(temporary,output);
    }
    console.log(label);
  }
} finally { await server.close(); }
