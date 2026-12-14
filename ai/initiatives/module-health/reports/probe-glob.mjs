import { build } from 'vite';
import fs from 'node:fs';
const input = 'src/ui/development/development-datapack-loader.ts';
const source = fs.readFileSync(input,'utf8');
for (const root of ['../../datapack-dev/', '../../../datapack-dev/']) {
  const result = await build({
    configFile:false, publicDir:false, logLevel:'error',
    plugins:[{ name:'audit-glob',enforce:'pre',load(file){
      if(file.replaceAll("\\","/").endsWith(input)) return source.replaceAll('../../datapack-dev/',root);
    }}],
    build:{write:false,minify:false,rollupOptions:{
      input,external:['../../data-services/index'],preserveEntrySignatures:'strict'
    }}
  });
  const js = result.output.find(x=>x.isEntry).code;
  const keys = [...js.matchAll(/"((?:\.\.\/)+datapack-dev\/[^"]+)":/g)];
  console.log(js.match(/const DEVELOPMENT_ROOT[^;]+/)?.[0],root,keys.length,js.match(/const DEVELOPMENT_ASSETS[^;]+/)?.[0].slice(0,160));
}
