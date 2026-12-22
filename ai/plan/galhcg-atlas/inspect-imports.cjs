// Static module navigation. Runtime delivery/evaluation is not inferred from an import.
const fs = require('node:fs'),path=require('node:path'),cp=require('node:child_process');
const dir=__dirname,root=path.resolve(dir,'../../..'),ts=require(require.resolve('typescript',{paths:[root]}));
const g=JSON.parse(fs.readFileSync(path.join(dir,'graph.json'),'utf8')),parents=new Map(g.changes.filter(x=>x.op==='create').map(x=>[x.name,x.parent]));
const data=fs.readFileSync(path.join(dir,'files.tsv'),'utf8').trim().split(/\r?\n/).slice(1);
const owners=new Map(data.map(r=>{const [scope,owner,file]=r.split('\t');return [file,owner]}));
const top=n=>{while(parents.get(n))n=parents.get(n);return n;};
const config=ts.readConfigFile(path.join(root,'tsconfig.json'),ts.sys.readFile);
const opts=ts.parseJsonConfigFileContent(config.config,ts.sys,root).options,cache=ts.createModuleResolutionCache(root,x=>x,opts);
const ar=[],unresolved=[],dynamic=[],counts=new Map(),group=new Map(),toc=[],sample=new Map();
const writes=new Set(['.ts','.mts','.js','.mjs','.css','.html']);
const rel=p=>path.relative(root,p).replaceAll('\\','/');
const graphNodes=[...owners.keys()].filter(f=>f.startsWith('src/')&&f.endsWith('.ts')&&!f.endsWith('.d.ts'));
const isProd=f=>f.startsWith('src/')&&!f.startsWith('src/ui/development/')&&!f.startsWith('src/data/')&&f!=='src/main.ts';
const add=(f,s,kind,line)=>{
 if(!s.startsWith('.'))return;
 const direct=path.resolve(path.dirname(path.join(root,f)),s);
 const resolved=ts.resolveModuleName(s,path.join(root,f),opts,ts.sys,cache).resolvedModule?.resolvedFileName || (fs.existsSync(direct)&&fs.statSync(direct).isFile()?direct:null);
 if(!resolved){unresolved.push({f,s,kind,line});return;}
 const target=rel(resolved);if(!owners.has(target)) return; // generated data / outside inventory listed separately.
 ar.push({f,target,kind,line}); const x=top(owners.get(f)),y=top(owners.get(target));if(x===y)return;
 const k=[x,y,kind].join('\t');counts.set(k,(counts.get(k)||0)+1);if(!sample.has(k))sample.set(k,f+':'+line+' → '+target);
};
for(const f of owners.keys()){
 if(!/\.(?:[cm]?ts|m?js)$/.test(f))continue;
 const a=fs.readFileSync(path.join(root,f),'utf8'),ast=ts.createSourceFile(f,a,ts.ScriptTarget.Latest,true,ts.ScriptKind[f.endsWith('js')?'JS':'TS']);
 for(const ch of ast.statements){
  if(!((ts.isImportDeclaration(ch)||ts.isExportDeclaration(ch))&&ch.moduleSpecifier&&ts.isStringLiteralLike(ch.moduleSpecifier)))continue;
  const b=ch.importClause, exp=ts.isExportDeclaration(ch);
  const isType=exp?(ch.isTypeOnly||ch.exportClause?.elements?.length&&ch.exportClause.elements.every(e=>e.isTypeOnly)):(b?.isTypeOnly||!b?.name&&b?.namedBindings?.elements?.length&&b.namedBindings.elements.every(e=>e.isTypeOnly));
  add(f,ch.moduleSpecifier.text,isType?'显式类型':exp?'静态重导出':'静态导入',1+ast.getLineAndCharacterOfPosition(ch.getStart(ast)).line);
 }
 const visit=n=>{if(ts.isCallExpression(n)&&n.expression.kind===ts.SyntaxKind.ImportKeyword){
   const pos=1+ast.getLineAndCharacterOfPosition(n.getStart(ast)).line,arg=n.arguments[0];if(arg&&ts.isStringLiteralLike(arg))add(f,arg.text,'字面动态导入',pos);else dynamic.push([f,pos]);
 }ts.forEachChild(n,visit)};visit(ast);
}
const stats=new Map(graphNodes.filter(isProd).map(f=>[f,{file:f,out:new Set(),incoming:new Set(),lines:fs.readFileSync(path.join(root,f),'utf8').split(/\r?\n/).length}]));
for(const {f,target,kind} of ar)if(kind!=='显式类型'&&stats.has(f)&&stats.has(target)){stats.get(f).out.add(target);stats.get(target).incoming.add(f);}
const hubs=[...stats.values()].map(q=>({file:q.file,nonTypeLocalImports:q.out.size,nonTypeIncoming:q.incoming.size,physicalLines:q.lines})).sort((a,b)=>b.nonTypeLocalImports-a.nonTypeLocalImports||a.file.localeCompare(b.file));
let next=0,st=[],active=new Set(),index=new Map(),low=new Map(),scc=[];
function strong(f){index.set(f,next);low.set(f,next++);st.push(f);active.add(f);for(const v of stats.get(f).out){if(!index.has(v)){strong(v);low.set(f,Math.min(low.get(f),low.get(v)));}else if(active.has(v))low.set(f,Math.min(low.get(f),index.get(v)));}if(low.get(f)===index.get(f)){const c=[];let v;do{v=st.pop();active.delete(v);c.push(v);}while(v!==f);if(c.length>1)scc.push(c.sort());}}
for(const f of stats.keys())if(!index.has(f))strong(f);scc.sort((a,b)=>b.length-a.length);
fs.writeFileSync(path.join(dir,'module-dependencies.tsv'),'\uFEFF'+['源码主责根模块\t目标主责根模块\t依赖形式\t引用出现次数\t一个实际入口',...[...counts].sort((a,b)=>b[1]-a[1]).map(([k,n])=>k+'\t'+n+'\t'+sample.get(k))].join('\n')+'\n');
const result={source:g.code_commit,typescript:ts.version,sourceAndTestInternalImportOccurrences:ar.length,byKind:Object.fromEntries([...new Set(ar.map(r=>r.kind))].map(k=>[k,ar.filter(r=>r.kind===k).length])),nonLiteralDynamic:dynamic,unresolvedRelativeSpecifierCount:unresolved.length,unresolvedExamples:unresolved.slice(0,8),productionTsInspected:stats.size,topByDirectDependencies:hubs.slice(0,14),stronglyConnectedGroups:scc.map(c=>({size:c.length,members:c})),limits:'只分析 TS/JS 中静态导入、重导出与字面动态导入；计数区分显式类型。非 type-only 不保证出现在构建后 JS，依赖倒置、注入、事件与 CSS 不由这个结果证明。'};
fs.writeFileSync(path.join(dir,'dependency-evidence.json'),JSON.stringify(result,null,1)+'\n');console.log(JSON.stringify({imports:ar.length,hubs:hubs.slice(0,5),scc:scc.slice(0,6).map(c=>c.length),unresolved:unresolved.length}));
