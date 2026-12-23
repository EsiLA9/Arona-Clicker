import { execFileSync } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import { historicalSource } from './theme-history';
import { defineConfig, mergeConfig } from 'vite';
import config from '../../vite.config';
import { guardTransform, traceNext, validateManifest } from './theme-guard';

const mode=process.env.ARONA_THEME_PROOF;
if (!mode || !['control','cold','baseline'].includes(mode)) throw Error('Missing theme proof mode');
validateManifest();
const git=(...args:string[])=>execFileSync('git',args,{encoding:'utf8',maxBuffer:4_000_000});
const revision=git('rev-parse',mode==='baseline'?'31bdf0fa':'HEAD').trim();
if (mode!=='baseline') writeFileSync('.test-artifacts/theme-static.json',JSON.stringify({revision,paths:traceNext()},null,2));

export default mergeConfig(config,defineConfig({
  server:{open:false,hmr:false,watch:null},
  plugins:[mode==='baseline'&&historicalSource(revision),{
    name:'theme-proof-only', enforce:'pre',
    transform(code,id) { return guardTransform(id,code,mode!=='control'); },
  }],
}));
