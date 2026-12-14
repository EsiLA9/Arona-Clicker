// Run from repository root. No package installation or writes to source files.
import fs from 'node:fs';
import path from 'node:path';
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {fileURLToPath} from 'node:url';
import assert from 'node:assert/strict';
import ts from 'typescript';

const dir = path.dirname(fileURLToPath(import.meta.url));
assert.equal(path.resolve('ai/initiatives/module-health/reports'),dir,'Run from project root');
const git = (...args) => execFileSync('git',args,{encoding:'utf8',maxBuffer:32e6});
const files = (...args) => git('ls-files','-z',...args).split('\0').filter(Boolean);
const tracked = files(), fresh = files('-o','--exclude-standard');
const local = files('-oi','--exclude-standard','--','tests').filter(f=>f.endsWith('.ts'));
const exclude = /^(ai\/|docs\/|AGENTS\.md$|README\.md$|(?:src\/ui\/)?dist\/|web-dist\/|node_modules\/)/;
const all = new Map();
const sha = data => createHash('sha256').update(data).digest('hex');
const code = f => /\.(?:[cm]?[jt]sx?)$/.test(f);
const prod = f => f.startsWith('src/') && code(f) && !f.endsWith('.d.ts');
const task = n => 'task-0'+n;
function owner(f){
  if (/^tests\/engineering/.test(f)) {
    if (/author-(bookmarks|navi)|entity-(routes|panel)|navigation|workbench/.test(f)) return 541;
    return /entity-/.test(f)?542:533;
  }
  if (/^(src|tests)\/ui\//.test(f)){
    if (/\/story-editor\/(controller|view|directory-[^/]+|recovery-tree|sidebar-tree|reference-navi|workspace-session)\.ts$/.test(f)) return 541;
    if (/\/development\/development-datapack-loader/.test(f)) return 532;
    if (/\/components\/(?!shared\/)|\/development\//.test(f)) return 540;
    if (/\/(runtime-editor|story-editor)\/|\/(entity-(document|settings)|pack-|runtime-pack|author-save|datapack-|editor-datapack|runtime-editor|story-editor)/.test(f)) return 542;
    if (/\/(editor-|entity-(routes|workbench)|single-tree|author-|working-list)/.test(f)) return 541;
    if (/\/(area-map|map-|operation|gameplay-|user-theme)/.test(f)) return 540;
    if (/\/(main\.ts|startup\/)/.test(f)) return 531;
    if (/\/css\/(layout|variables|workspace-controls|modal|overlay-scrollbar|popover|toast)|\/(controller|components|interaction|navigation|runtime|update|utilities|workspace|core|fonts)\//.test(f)) return 539;
    return 540;
  }
  if (/^tests\/(engine|data)\//.test(f)){
    if (/authoring/.test(f)) return 533;
    if (/\/(operation|gameplay-b|area-map)\//.test(f)) return 538;
    if (/\/story\//.test(f)) return 537;
    if (/\/(character|progression|game)\//.test(f)) return 536;
    if (/\/(world|persistence)\//.test(f)) return 535;
    if (/^tests\/data/.test(f)) return 532;
    return f.includes('/runtime-content/')?531:534;
  }
  if (/^src\/(app\/|main\.ts)/.test(f)) return 531;
  if (f.startsWith('src/engine/')) return 534;
  if (/^src\/data-services\//.test(f)){
    if (/\/authoring\/|\/datapack\/(author-|project-|pack-(authoring|editable|file)|entity-file|working-|resource-display-working|pack-release|fragment-parser)/.test(f)) return 533;
    return f.includes('/persistence/')?535:532;
  }
  if (/^src\/(data|arona-clicker\/content)\/|^datapack(-dev)?\//.test(f)) return 532;
  if (f.startsWith('src/arona-clicker/')){
    if (/\/(map|operation)\//.test(f)) return 538;
    if (/\/story[/-]/.test(f)) return 537;
    if (/\/(economy|character|progression)\/|\/types\/(chara|character)/.test(f)) return 536;
    if (/\/(read-model|presentation)\/|user-theme/.test(f)) return 540;
    if (/runtime-wiring|runtime-content-coordinator|pack-configuration|runtime-options/.test(f)) return 531;
    return 535;
  }
  return 543;
}
for(const [group,list] of [['tracked',tracked],['new',fresh],['ignored-test',local]]){
  for(const f of list.sort()){
    if(exclude.test(f)) continue;
    const role = /(^tests\/|\.test\.ts$)/.test(f)?'test':prod(f)?'product':/\.css$/.test(f)?'style':/\.html$/.test(f)?'page':code(f)?'support':/\.json$/.test(f)?'data':'asset/config';
    all.set(f,{group,role,task:task(owner(f)),hash:fs.existsSync(f)?sha(fs.readFileSync(f)):'missing'});
  }
}
const modules=['Application','Content','Authoring','Engine','Game Runtime','Game Runtime','Game Runtime','Game Runtime','UI Infrastructure','Game UI','Authoring UI','Authoring UI','Tooling'];
// Review assignment can differ from the layer that implements a service.
function moduleOf(f){
  if(f.startsWith('src/arona-clicker/')&&!f.includes('/content/')) return 'Game Runtime';
  if(f.startsWith('src/ui/') && f.endsWith('/main.ts')) return 'UI Infrastructure';
  return modules[owner(f)-531];
}
const config = ts.readConfigFile('tsconfig.json',ts.sys.readFile);
const {options} = ts.parseJsonConfigFileContent(config.config,ts.sys,process.cwd());
const cache = ts.createModuleResolutionCache(process.cwd(),s=>s,options);
const rel = p=>path.relative(process.cwd(),p).replaceAll('\\','/');
function resolve(f,s){
  const spec=s.split(/[?#]/)[0];
  if (!spec.startsWith('.')&&!spec.startsWith('/')) return 'external:'+s;
  const file=path.resolve(f);
  const base=spec.startsWith('/')?spec.slice(1):rel(path.resolve(path.dirname(file),spec));
  if(all.has(base)) return base;
  if(spec.startsWith('/')&&all.has('public/'+base)) return 'public/'+base;
  const res=ts.resolveModuleName(spec,file,options,ts.sys,cache).resolvedModule;
  if(res&&all.has(rel(res.resolvedFileName))) return rel(res.resolvedFileName);
  return 'unresolved:'+s;
}
const edges=[];
const parse=(f,s)=>ts.createSourceFile(f,s,ts.ScriptTarget.Latest,true);
function classify(f,src){
  const tree=parse(f,src);
  assert.equal(tree.parseDiagnostics.length,0,f);
  const js=/\.d\.[cm]?ts$/.test(f)?'':ts.transpileModule(src,{fileName:f,compilerOptions:{...options,noEmit:false}}).outputText;
  const emitted=new Set(parse('out.js',js).statements.map(n=>n.moduleSpecifier?.text));
  const result=[];
  for(const n of tree.statements){
    if (!n.moduleSpecifier) continue;
    const clause=n.importClause??n;
    const items=clause.namedBindings?.elements??n.exportClause?.elements;
    const spec=n.moduleSpecifier.text;
    const typeOnly=clause.isTypeOnly||(!clause.name&&items?.length&&items.every(i=>i.isTypeOnly));
    const kind=typeOnly?'type':!emitted.has(spec)?'erased':ts.isExportDeclaration(n)?'reexport':'value';
    result.push([n,kind,spec]);
    if(!typeOnly&&items?.some(i=>i.isTypeOnly)) result.push([n,'type',spec]);
  }
  return {tree,result};
}
function scan(f){
  const src=fs.readFileSync(f,'utf8');
  if(!code(f)){
    if(!/\.(css|html)$/.test(f)) return;
    const pattern=f.endsWith('.css')?/@import\s+['"]([^'"]+)|url\(\s*['"]?([^'")\s]+)/g:/<(?:script|link|img)\b[^>]*?\b(?:src|href)=["']([^"']+)/gi;
    for(const m of src.matchAll(pattern)){
      const s=m[1]||m[2];
      if(/^(?:data:|https?:|#|\/\/)/.test(s)) continue;
      edges.push([f,src.slice(0,m.index).split('\n').length,'document','resource',resolve(f,/^[./]/.test(s)?s:'./'+s),s,'literal']);
    }
    return;
  }
  const {tree,result}=classify(f,src);
  const add=(n,k,t,s,from='module',e='AST')=>edges.push([f,1+tree.getLineAndCharacterOfPosition(n.getStart()).line,from,k,t,s,e]);
  for(const [n,k,s] of result){
    const dest=resolve(f,s);
    add(n,k,dest,n.getText().split(/['"]/)[0].trim()||s);
  }
  function visit(n){
    if(ts.isImportTypeNode(n)&&ts.isLiteralTypeNode(n.argument)){
      const s=n.argument.literal.text;
      add(n,'type',resolve(f,s),s);
    }
    if(ts.isCallExpression(n)){
      const call=n.expression.getText(), a=n.arguments[0];
      if(call==='import.meta.glob'&&ts.isStringLiteralLike(a)){
        const glob=rel(path.resolve(path.dirname(f),a.text));
        const matches=[...all.keys()].filter(x=>path.posix.matchesGlob(x,glob));
        if(!matches.length) add(n,'glob','unresolved:'+glob,a.text,call);
        for(const t of matches) add(n,'glob',t,a.text,call);
      }
      if(f==='vite.config.ts'&&call==='resolveEntry'&&ts.isStringLiteralLike(a)) add(n,'entry',resolve(f,'./'+a.text),a.text,call);
      if(call==='import'||call==='require'){
        const lit=a&&ts.isStringLiteralLike(a);
        add(n,call==='import'?'dynamic':'require',lit?resolve(f,a.text):'unresolved:expression',a?.getText()??'');
      }
      if(prod(f)&&/(^|\.)eventBus\.(onAny|on|emit)$/.test(call)){
        const emit=call.endsWith('.emit');
        const arg=emit?a?.properties?.find(p=>p.name?.getText()==='type')?.initializer:a;
        const name=call.endsWith('onAny')?'*':arg&&ts.isStringLiteralLike(arg)?arg.text:'?';
        add(n,emit?'publish':'subscribe','event:'+name,name,call,'AST-name');
      }
    }
    if(f.endsWith('/runtime-wiring.ts')&&ts.isNewExpression(n)&&n.expression.getText()==='TriggerSystem'){
      for(const arg of n.arguments) add(n,'inject','src/engine/effect/trigger-system.ts','TriggerSystem.constructor','wireGameInstance / '+arg.getText(),'source');
    }
    ts.forEachChild(n,visit);
  }
  visit(tree);
}
for(const [f,v] of all) if(v.hash!=='missing') { try { scan(f); } catch(error){ console.error(f); throw error; } }

const runtime=new Set(['value','reexport','require']);
const nodes=[...all.keys()].filter(prod);
const graph=new Map(nodes.map(f=>[f,new Set()]));
const incoming=new Map(),matrix=new Map(),deep=[];
for(const row of edges){
  const [f,, ,kind,t]=row;
  if(!all.has(t)) continue;
  if(!incoming.has(t)) incoming.set(t,new Set());
  incoming.get(t).add(f);
  const a=all.get(f),b=all.get(t);
  const key=[a.group==='ignored-test'?'ignored-test':a.role,a.task,b.task,kind].join('\t');
  if(!matrix.has(key)) matrix.set(key,new Set());
  matrix.get(key).add(f+'\t'+t);
  if(!graph.has(f)||!graph.has(t)||!runtime.has(kind)) continue;
  graph.get(f).add(t);
  if(f.split('/')[1]!==t.split('/')[1] && t.split('/').length>3 && !t.endsWith('/index.ts')) deep.push(row);
}
function cycles(g){
  let next=0;
  const ids=new Map(), low=new Map(), stack=[], active=new Set(), groups=[];
  function walk(f){
    ids.set(f,next); low.set(f,next++); stack.push(f); active.add(f);
    for(const t of g.get(f)){
      if(!ids.has(t)){walk(t);low.set(f,Math.min(low.get(f),low.get(t)));}
      else if(active.has(t)) low.set(f,Math.min(low.get(f),ids.get(t)));
    }
    if(low.get(f)!==ids.get(f)) return;
    const members=[];
    let t;
    do{t=stack.pop();active.delete(t);members.push(t);}while(t!==f);
    if(members.length>1||g.get(f).has(f)) groups.push(members.sort());
  }
  for(const f of g.keys()) if(!ids.has(f)) walk(f);
  return groups.sort((a,b)=>b.length-a.length);
}
// Verify erased and retained dependencies with a synthetic pair, then a real edge.
const fixture=new Map();
for(const [a,b] of [['a','b'],['b','a']]){
  const {result}=classify(a+'.ts',"import type { "+b+" } from './"+b+"'; export interface "+a+" { peer: "+b+" }");
  assert.equal(result[0][1],'type');
  fixture.set(a,new Set(result.filter(r=>runtime.has(r[1])).map(()=>b)));
}
assert.equal(cycles(fixture).length,0);
fixture.get('a').add('b');fixture.get('b').add('a');
assert.equal(cycles(fixture).length,1);
assert(graph.get('src/arona-clicker/runtime/runtime-wiring.ts').has('src/engine/effect/trigger-system.ts'));
assert.equal(edges.filter(e=>e[3]==='inject').length,3);
for(const kind of ['publish','subscribe']) assert(edges.some(e=>e[3]===kind&&e[4]==='event:initEntered'));
const groups=cycles(graph);
const combined=new Map([...graph].map(([k,v])=>[k,new Set(v)]));
const modulesMatrix=new Map();
for(const [f,,,kind,t] of edges){
  if(!all.has(t)) continue;
  if(combined.has(f)&&combined.has(t)&&['type','erased'].includes(kind)) combined.get(f).add(t);
  const v=all.get(f);
  const key=[v.group==='ignored-test'?'ignored-test':v.role,moduleOf(f),moduleOf(t),kind].join('\t');
  if(!modulesMatrix.has(key)) modulesMatrix.set(key,new Set());
  modulesMatrix.get(key).add(f+'\t'+t);
}
const mixed=cycles(combined);
save('modules','scope from to relation pairs',[...modulesMatrix].sort().map(([k,v])=>[...k.split('\t'),v.size]));
save('mixed','component size file',mixed.flatMap((g,i)=>g.map(f=>[i+1,g.length,f])));
const fan=new Map(nodes.map(n=>[n,0]));
for(const dest of graph.values()) for(const n of dest) fan.set(n,fan.get(n)+1);
const sorted=[...fan].sort((a,b)=>b[1]-a[1]);
const consumer=f=>[...new Set([...(incoming.get(f)||[])].map(x=>all.get(x).task))].sort().join(',');
const header='source line symbol relation target binding evidence';
function save(name,fields,rows){
  const data=[fields.split(' '),...rows].map(row=>row.map(v=>String(v).replace(/\s+/g,' ')).join('\t')).join('\n')+'\n';
  fs.writeFileSync(path.join(dir,name+'.tsv'),data);
}
save('inventory','path origin role owner consumers sha256 depth module',[...all].map(([f,v])=>[f,v.group,v.role,v.task,consumer(f),v.hash,v.hash==='missing'?'missing':'scan',moduleOf(f)]));
save('edges',header,edges);
save('unresolved',header,edges.filter(e=>e[4].startsWith('unresolved:')||e[4]==='event:?'));
save('deep',header,deep);
save('matrix','scope from to relation pairs',[...matrix].sort().map(([k,v])=>[...k.split('\t'),v.size]));
save('components','component size file',groups.flatMap((g,i)=>g.map(f=>[i+1,g.length,f])));
save('fan','file inbound outbound owner',sorted.map(([f,n])=>[f,n,graph.get(f).size,all.get(f).task]));
const count=arr=>Object.fromEntries(Object.entries(Object.groupBy(arr,x=>x)).map(([k,v])=>[k,v.length]));
console.log(JSON.stringify({head:git('rev-parse','HEAD').trim(),node:process.version,ts:ts.version,tracked:tracked.length,excluded:tracked.filter(f=>exclude.test(f)).length,files:all.size,origins:count([...all.values()].map(v=>v.group)),owners:count([...all.values()].map(v=>v.task)),missing:[...all.values()].filter(v=>v.hash==='missing').length,edges:edges.length,relations:count(edges.map(e=>e[3])),unresolved:edges.filter(e=>e[4].startsWith('unresolved:')).length,external:edges.filter(e=>e[4].startsWith('external:')).length,nodes:nodes.length,arcs:[...fan.values()].reduce((a,b)=>a+b,0),mixed:mixed.map(g=>g.length),cycles:groups.map(g=>g.length),deep:deep.length,zero:sorted.filter(x=>!x[1]).length,top:sorted.slice(0,8)},null,2));

