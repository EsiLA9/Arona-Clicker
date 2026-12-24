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
${process.env.ARONA_VISUAL_LAYER_FIXTURE==='1'?`
const layerSources=[
  {id:'campus',color:'#ff0000'}, {id:'grid',color:'#00ff00'}, {id:'petals',color:'#0000ff'}
];
for(const layer of layerSources){
  const frozen='data:image/svg+xml;base64,'+btoa('<svg xmlns="http://www.w3.org/2000/svg" width="100" height="100"><rect width="100" height="100" fill="'+layer.color+'"/></svg>');
  fixture.pics!.push({id:'base:icon(pic):layer_fixture_'+layer.id,src:frozen,label:'Visual layer plate '+layer.id});
}
const layers=[
  {id:'paper',kind:'solid',value:'#ffffff'},
  {id:'campus',kind:'image',value:'base:icon(pic):layer_fixture_campus',opacity:1,size:'cover',position:'center',repeat:'no-repeat',blendMode:'normal'},
  {id:'light',kind:'gradient',value:'linear-gradient(0deg, #fff, #eee)',opacity:.35},
  {id:'grid',kind:'image',value:'base:icon(pic):layer_fixture_grid',opacity:1,size:'cover',position:'center',repeat:'no-repeat',blendMode:'normal'},
  {id:'petals',kind:'image',value:'base:icon(pic):layer_fixture_petals',opacity:1,size:'cover',position:'center',repeat:'no-repeat',blendMode:'normal'}
] as const;
const decorativeSources=[
  {id:'campus',svg:'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 260" width="640" height="260"><defs><linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#a9d7ef"/><stop offset="1" stop-color="#eaf5f6"/></linearGradient><linearGradient id="wall" x1="0" x2="0" y1="0" y2="1"><stop stop-color="#f8faff"/><stop offset="1" stop-color="#c8dce6"/></linearGradient><pattern id="glass" width="28" height="26" patternUnits="userSpaceOnUse"><rect x="5" y="4" width="18" height="16" rx="1" fill="#a3c5d9"/><path d="M5 12h18M14 4v16" stroke="#f3fbff" stroke-width="1"/></pattern></defs><rect width="640" height="260" fill="url(#sky)"/><circle cx="530" cy="35" r="43" fill="#fff9e7" opacity=".85"/><path d="M0 149Q70 99 147 145T270 129T422 150T640 130V260H0" fill="#bdd5df"/><path d="M0 188L640 177V260H0" fill="#c5dbd8"/><path d="M0 231L640 211V260H0" fill="#d8e5df"/><path d="M206 189v-94h153v94zM360 189V62h142v127zM100 189v-65h105v65z" fill="#9bb4c5" opacity=".8"/><rect x="228" y="94" width="112" height="95" fill="url(#wall)"/><rect x="233" y="101" width="103" height="65" fill="url(#glass)"/><rect x="366" y="62" width="128" height="127" fill="url(#wall)"/><rect x="372" y="72" width="112" height="91" fill="url(#glass)"/><path d="M360 63l70-30 70 30z" fill="#547a95"/><circle cx="430" cy="58" r="10" fill="#f9fdff" stroke="#718da3" stroke-width="2"/><path d="M430 52v6l4 3" stroke="#718da3" stroke-width="1.5" fill="none"/><rect x="415" y="166" width="30" height="23" fill="#638ba8"/><rect x="111" y="126" width="92" height="63" fill="url(#wall)"/><rect x="120" y="132" width="78" height="48" fill="url(#glass)"/><path d="M86 128h125l-11-10H98z" fill="#7897a9"/><path d="M430 190L355 260H530L444 190z" fill="#f6f8ef"/><path d="M0 204L640 191" stroke="#f7fbf7" stroke-width="3"/><g fill="#76ad9c" stroke="#567d76" stroke-width="2"><path d="M545 186v32m-25-35q-17-19 4-32-4-20 18-20 26-12 30 12 24 9 12 30-16 18-40 13z"/><path d="M82 183v29m-20-37q-14-17 5-29-3-14 16-17 20-4 24 15 17 7 8 22-9 16-33 9z"/></g><path d="M0 229L640 215" stroke="#a6c1ba" opacity=".7"/></svg>'},
  {id:'grid',svg:'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 40 40" width="40" height="40"><path d="M0 0H40V40M0 20H40M20 0V40" fill="none" stroke="#4b87a2" stroke-width=".65" opacity=".6"/><circle cx="20" cy="20" r="1.4" fill="#83b7d5"/></svg>'},
  {id:'petals',svg:'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 260" width="640" height="260"><g fill="#f6abc6" stroke="#fff2f8" stroke-width="1.8"><path d="M486 20q4-22 25-12 9 11-3 25-16 6-22-13z"/><path d="M557 58q-8-22 14-26 23 6 14 25-15 14-28 1z"/><path d="M613 103q-22 2-20-20 7-18 25-10 13 16-5 30z"/><path d="M525 135q0-19 19-18 16 12 3 26-15 7-22-8z"/><path d="M462 157q-11-16 4-25 19-1 19 15-9 20-23 10z"/><path d="M584 202q11-18 28-5 7 17-10 22-16 3-18-17z"/><path d="M306 42q-6-13 8-17 14 4 8 18-9 9-16-1z"/><path d="M362 156q-9-14 9-18 13 6 7 18-9 10-16 0z"/></g><g fill="#ffe2ed" opacity=".7"><circle cx="596" cy="30" r="3"/><circle cx="474" cy="94" r="3"/><circle cx="547" cy="209" r="4"/><circle cx="409" cy="50" r="2.5"/></g></svg>'}
];
for(const item of decorativeSources)fixture.pics!.push({id:'base:icon(pic):layer_decorative_'+item.id,src:'data:image/svg+xml;base64,'+btoa(item.svg),label:'Visual decorative '+item.id});
const decorative=[
  {id:'paper',kind:'solid',value:'#f0f5f9'},
  {id:'campus',kind:'image',value:'base:icon(pic):layer_decorative_campus',opacity:.96,size:'cover',position:'center',repeat:'no-repeat',blendMode:'normal'},
  {id:'light',kind:'gradient',value:'linear-gradient(132deg, #ffffff 5%, #d8f0ff 42%, #ffffff 51%, #b9dbee 72%, #ffffff 100%)',opacity:.26,blendMode:'screen'},
  {id:'grid',kind:'image',value:'base:icon(pic):layer_decorative_grid',opacity:.24,size:'36px 36px',position:'12% 8%',repeat:'repeat',blendMode:'multiply'},
  {id:'petals',kind:'image',value:'base:icon(pic):layer_decorative_petals',opacity:.9,size:'cover',position:'center',repeat:'no-repeat',blendMode:'normal',rotation:3}
] as const;
for(const entity of [fixture.areas!.find(a=>a.id==='base:area:schale_main')!, fixture.spots!.find(s=>s.id==='base:spot:credit_printer')!]){
 const initial={...entity.theme,background:layers.map(layer=>({...layer}))};
 entity.theme=initial;
 if(entity.presentation?.default){
   entity.presentation.default.theme=initial;
   entity.presentation.additions=[
     {id:'layer-position',label:'Mixed position',override:{theme:{...initial,background:[{...layers[1],size:'100px 100px',position:'50% 12px'}]}}},
     {id:'layer-position-moved',label:'Moved picture',override:{theme:{...initial,background:[{...layers[1],size:'100px 100px',position:'25% -4px'}]}}},
     {id:'layer-decorative',label:'Campus atmosphere',override:{theme:{...initial,background:decorative.map(layer=>({...layer}))}}},
     {id:'layer-half',label:'Half petals',override:{theme:{...initial,background:layers.map(layer=>layer.id==='petals'?{...layer,opacity:.5}:{...layer})}}},
     {id:'layer-recolor',label:'Local recolor',override:{theme:{...initial,roleColors:{primary:{kind:'literal',hex:'#b97d24'},accent:{kind:'literal',hex:'#b97d24'}},background:layers.map(layer=>layer.id==='petals'?{...layer,opacity:.5}:{...layer})}}},
     {id:'layer-reorder',label:'Grid last',override:{theme:{...initial,background:[...layers.filter(layer=>layer.id!=='grid'),layers[3]].map(layer=>({...layer}))}}},
     {id:'layer-remove',label:'Remove petals',override:{theme:{...initial,background:layers.filter(layer=>layer.id!=='petals').map(layer=>({...layer}))}}},
     {id:'layer-empty',label:'Empty stack',override:{theme:{...initial,background:[{id:'empty',kind:'empty',value:''}]}}},
     ...(entity.id==='base:spot:credit_printer'?[{id:'layer-group-half',label:'Half composed stack',override:{theme:{...initial,presentation:{hosts:[{id:'card',opacity:.5,layers:layers.map(layer=>({...layer}))}]}}}}]:[])
   ];
 }
}
`:''}
${process.env.ARONA_VISUAL_MOTION_FIXTURE==='1'?`
for(const variant of [
  {id:'base:area:schale_main',key:'main',primary:'#9c2436',bg:'#f0c7c9',panel:'#fde4d7',picture:'#d12242',second:'#fbbf6a'},
  {id:'base:area:schale_library',key:'library',primary:'#146956',bg:'#b7e9d6',panel:'#d5f3e6',picture:'#1b9d87',second:'#4d5aa6'}
]){
  const picId='base:icon(pic):motion_fixture_'+variant.key;
  const svg='<svg xmlns="http://www.w3.org/2000/svg" width="640" height="220"><rect width="640" height="220" fill="'+variant.picture+'"/><path d="M320 0h320v220H320z" fill="'+variant.second+'"/><path d="M225 0h40v220h-40z" fill="white"/></svg>';
  fixture.pics!.push({id:picId,src:'data:image/svg+xml;base64,'+btoa(svg),label:'Isolated motion contrast '+variant.key});
  const area=fixture.areas!.find(a=>a.id===variant.id)!;
  const theme={roleColors:{primary:{kind:'literal' as const,hex:variant.primary},bg:{kind:'literal' as const,hex:variant.bg},panel:{kind:'literal' as const,hex:variant.panel}},background:[{id:'motion-art',kind:'image' as const,value:picId,opacity:1,size:'cover',position:'center',repeat:'no-repeat'}]};
  area.theme=theme;
  if(area.presentation?.default)area.presentation.default.theme=theme;
}
`:''}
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
