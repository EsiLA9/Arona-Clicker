import path from 'node:path';
import { checkBaseOutput,prepareBaseExports,publishBaseOutput } from './base-datapack-export.mjs';

const argv=process.argv.slice(2);
if(argv.length>1||argv.length===1&&argv[0].startsWith('--')&&argv[0]!=='--check') {
  throw new Error('Usage: npm run datapack:export-base -- [--check | <new-directory>]');
}
const {distributed} = await prepareBaseExports();
if(argv[0]==='--check'){
  await checkBaseOutput(distributed.path,distributed.files);
  console.log('Base 分发目录与 TypeScript 源逐文件一致。');
}else{
  const output=argv[0]?path.resolve(argv[0]):distributed.path;
  await publishBaseOutput(output,distributed.files,{managed:argv.length===0});
  console.log('Base 数据包分片已核验：'+output);
}
