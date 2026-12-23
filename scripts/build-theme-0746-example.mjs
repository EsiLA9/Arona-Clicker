/** Rebuild the importable archive from its author files. Never modify Base or the dev catalog. */
import {readFile,writeFile} from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';
import {createServer} from 'vite';
const root=fileURLToPath(new URL('../',import.meta.url));
const example=path.join(root,'ai/initiatives/theme-controls/examples/0746-gallery');
const args=process.argv.slice(2);
if(args.length>1||args.some(arg=>!['--write','--check'].includes(arg)))throw Error('Use --write or --check.');
const server=await createServer({root,configFile:false,server:{middlewareMode:true,hmr:false,watch:null},appType:'custom'});
try{
  const {writeZipArchive}=await server.ssrLoadModule('/src/data-services/archive/archive-writer.ts');
  const {parsePackFromZipBuffer}=await server.ssrLoadModule('/src/data-services/datapack/pack-parser.ts');
  const entries=await Promise.all(['datapack.json','00-world.json'].map(async name=>({path:name,content:Buffer.from((await readFile(path.join(example,'source',name),'utf8')).replace(/\r\n/g,'\n'),'utf8')})));
  const bytes=Buffer.from(await writeZipArchive({entries}));
  const pack=await parsePackFromZipBuffer(bytes);
  const output=path.join(example,'theme-controls-0746-proof.zip');
  if(args.includes('--check')){
    if(!(await readFile(output)).equals(bytes))throw Error('0746 sample differs from author files');
  }else await writeFile(output,bytes);
  console.log(pack.manifest.modName,pack.manifest.version,createHash('sha256').update(bytes).digest('hex'));
}finally{await server.close();}
