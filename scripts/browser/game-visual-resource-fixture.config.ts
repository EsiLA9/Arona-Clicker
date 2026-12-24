import { defineConfig, mergeConfig, type Plugin } from 'vite';
import base from '../../vite.config';

/** Browser test-only fixture. Production config never imports this file. */
function visualFixture():Plugin {
  const requests:Record<string,number>={};
  return {name:'arona-proof-visual-fixture',enforce:'pre',
    configureServer(server){
      server.middlewares.use((req,res,next)=>{
        const url=new URL(req.url??'/', 'http://localhost');
        if(!url.pathname.startsWith('/__visual-runtime-fixture__/'))return next();
        const key=url.pathname.slice('/__visual-runtime-fixture__/'.length);
        if(key==='stats'){
          res.setHeader('Content-Type','application/json');res.end(JSON.stringify(requests));return;
        }
        requests[key]=(requests[key]??0)+1;
        const wait=Number(url.searchParams.get('delay')??0);
        const finish=()=>{
          if(res.destroyed||res.writableEnded)return;
          if(key.includes('bad')){
            res.statusCode=404;res.setHeader('Content-Type','text/plain');res.end('invalid image fixture');return;
          }
          const color=key.includes('red')?'#b52840':key.includes('green')?'#168c66':'#4265a8';
          res.setHeader('Content-Type','image/svg+xml');res.setHeader('Cache-Control','public, max-age=600');
          res.end('<svg xmlns="http://www.w3.org/2000/svg" width="140" height="82"><rect width="140" height="82" rx="8" fill="'+color+'"/><circle cx="104" cy="41" r="20" fill="#fff"/></svg>');
        };
        if(wait>0)setTimeout(finish,Math.min(wait,5000));else finish();
      });
    },
    transform(code,id){
      const file=id.replaceAll('\\','/');
      if(file.endsWith('/src/arona-clicker/content/default-datapack.ts')){
        const target='export const defaultDatapack = bundledDatapack as unknown as Datapack;';
        if(!code.includes(target))throw Error('visual fixture cannot identify authored datapack entry');
        return code.replace(target,`
const fixture = structuredClone(bundledDatapack) as unknown as Datapack;
for (const definition of [
  {spotId:'base:spot:credit_printer',picId:'base:icon(pic):visual_fixture_printer',color:'#b52840',url:'/__visual-runtime-fixture__/printer-red.svg'},
  {spotId:'base:spot:comms_terminal',picId:'base:icon(pic):visual_fixture_terminal',color:'#168c66',url:'/__visual-runtime-fixture__/terminal-green.svg'}
]) {
  const frozen='data:image/svg+xml;base64,'+btoa('<svg xmlns="http://www.w3.org/2000/svg" width="140" height="82"><rect width="140" height="82" rx="8" fill="'+definition.color+'"/><circle cx="104" cy="41" r="20" fill="#fff"/></svg>');
  fixture.pics!.push({id:definition.picId,src:frozen,label:'Isolated visual proof image'});
  const spot=fixture.spots!.find(s=>s.id===definition.spotId)!;
  const theme={roleColors:{primary:{kind:'literal' as const,hex:definition.color},accent:{kind:'literal' as const,hex:definition.color}},background:[{kind:'image' as const,value:definition.picId,opacity:.65}]};
  spot.theme=theme;
  if(spot.presentation?.default)spot.presentation.default.theme=theme;
}
export const defaultDatapack=fixture;`);
      }
      if(file.endsWith('/src/arona-clicker/runtime/runtime-ui-read-model.ts')){
        const target='export function createRuntimeUiReadModel(source: RuntimeUiReadSource): RuntimeUiReadModel {';
        if(!code.includes(target))throw Error('visual fixture cannot identify Pic owner');
        return code.replace(target,target+`
  // The disposable proof tab may deliver temporary fixture URLs to the
  // real PicService. No game commands/state or production probe exported.
  Object.defineProperty(globalThis,'__visualPicFixture',{configurable:true,value:(id:string,url:string)=>{
    const pic=source.pics.defOf(id);
    if(!pic)throw Error('fixture Pic not declared '+id);
    const mod=id.split(':')[0],path=pic.src.startsWith('zip:')?pic.src.slice(4):pic.src;
    source.pics.register(mod,[{path,url}]);
    return source.pics.urlOf(id);
  }});
`);
      }
    }
  };
}
export default mergeConfig(base,defineConfig({server:{open:false,hmr:false,watch:null},plugins:[visualFixture()]}));
