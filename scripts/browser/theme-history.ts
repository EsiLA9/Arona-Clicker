import {execFileSync} from 'node:child_process';
import {dirname,relative,resolve} from 'node:path';
import {normalizePath,type Plugin} from 'vite';

/** Test-only source overlay. Resolve even the modules removed since this revision. */
export function historicalSource(ref:string, switchable=false):Plugin {
  const git=(...args:string[])=>execFileSync('git',args,{encoding:'utf8',maxBuffer:12_000_000});
  const revision=git('rev-parse','--verify',ref+'^{commit}').trim();
  const changed=new Set(git('diff','--no-renames','--name-only',revision,'--','src').trim().split(/\r?\n/));
  const files=new Set(git('ls-tree','-r','--name-only',revision,'--','src').trim().split(/\r?\n/));
  let active=true;
  return {
    name:'theme-proof-history',enforce:'pre',
    configureServer(server){
      if(!switchable)return;
      server.middlewares.use('/__theme_current',(_req,res)=>{
        active=false;
        server.moduleGraph.invalidateAll();
        res.end(revision);
      });
    },
    resolveId(source,importer){
      if(!active||!importer||!source.startsWith('.'))return;
      const base=normalizePath(relative(process.cwd(),resolve(dirname(importer.split('?')[0]),source)));
      for(const file of [base,base+'.ts',base+'/index.ts']){
        if(changed.has(file)&&files.has(file))return normalizePath(resolve(file));
      }
    },
    load(id){
      if(!active)return;
      const path=normalizePath(relative(process.cwd(),id.split('?')[0]));
      if(changed.has(path))return git('show',revision+':'+path);
    },
  };
}
