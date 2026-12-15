import { checkBaseOutput,inspectBaseOutput,prepareBaseExports,publishBaseOutput } from './base-datapack-export.mjs';

const argv=process.argv.slice(2);
if(argv.length>1||argv.length===1&&!['--write','--check','--help','-h'].includes(argv[0])) throw new Error('Choose --write or --check.');
if(argv[0]==='--help'||argv[0]==='-h'){
  console.log('Usage: node scripts/sync-base-datapack-bundle.mjs [--write | --check]. Without flags: inspect only.');
}else{
  const {bundled,stories}=await prepareBaseExports();
  if(argv[0]==='--check'){
    await checkBaseOutput(bundled.path,bundled.files);
    console.log('Base 内置产物与 TypeScript 源一致：'+stories+' 个 Story。');
  }else if(argv[0]==='--write'){
    const changed=await publishBaseOutput(bundled.path,bundled.files,{managed:true});
    console.log('Base 内置产物'+(changed?'已重新生成':'无需变化')+'：'+stories+' 个 Story。');
  }else{
    console.log(JSON.stringify(await inspectBaseOutput(bundled.path,bundled.files)));
  }
}
