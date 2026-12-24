// Reproducible 0958 residual scan. Structural signals, not proof of duplicate business semantics.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import ts from 'typescript';
import { buildAtlas, stronglyConnectedComponents, cycleThrough } from './atlas.mjs';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'../..');
const args=process.argv.slice(2);
const option=(key,fallback)=>args.includes(key)?args[args.indexOf(key)+1]:fallback;
const revision=option('--revision','working-tree');
const output=path.resolve(option('--out',path.join(root,'.test-artifacts/architecture/residuals.json')));
const a=buildAtlas(root,revision);
// Additional strict type-only graph: only explicitly type-only dependency statements.
const pureTypeGraphs={};
const byPath=new Map(a.files.map(file=>[file.path,file]));
for(const scope of Object.keys(a.graphs)){
 const fileSet=new Set(a.files.filter(f=>scope==='all'||!f.declaration&&f.category===(scope==='legacy917'?'product':scope)).map(f=>f.path));
 const edges=a.edges.filter(e=>e.resolution==='internal'&&e.kind==='type'&&fileSet.has(e.from)&&fileSet.has(e.to)
   &&(scope!=='legacy917'||e.specifier?.startsWith('.')&&['import','re-export'].includes(e.syntax)));
 pureTypeGraphs[scope]=stronglyConnectedComponents([...fileSet],edges).map(members=>{
  const set=new Set(members),internal=edges.filter(e=>set.has(e.from)&&set.has(e.to));
  return {members,modules:[...new Set(members.map(p=>byPath.get(p).module))].sort(),cycle:cycleThrough(internal[0],internal)};
 });
}
const thresholds={fileLines:600,priorityFileLines:1000,serviceLines:900,priorityServiceLines:1500,
  functionLines:100,priorityFunctionLines:200,goalFunctionLines:500,classMethods:30,priorityClassMethods:50,classSpan:500,
  valueFan:20,priorityValueFan:35,totalFan:30,priorityTotalFan:50,
  similarMinLines:15,similarMinTokens:100,similarShingle:7,similarJaccard:0.86};
const base=a.files.filter(f=>!f.declaration);
const byLines=(a,b)=>b.lines-a.lines||a.path.localeCompare(b.path)||((a.line??0)-(b.line??0));
const projection=f=>({path:f.path,category:f.category,module:f.module,lines:f.lines,fanIn:f.fanIn,fanOut:f.fanOut,valueFanIn:f.valueFanIn,valueFanOut:f.valueFanOut});
const fileReview=base.filter(f=>f.lines>=thresholds.fileLines).map(projection).sort(byLines);
const highFan=base.filter(f=>f.fanIn>=thresholds.totalFan||f.fanOut>=thresholds.totalFan||f.valueFanIn>=thresholds.valueFan||f.valueFanOut>=thresholds.valueFan).map(projection).sort((a,b)=>a.path.localeCompare(b.path));
const functions=base.flatMap(f=>f.functions.filter(x=>x.lines>=thresholds.functionLines).map(x=>({path:f.path,category:f.category,...x}))).sort(byLines);
const classes=base.flatMap(f=>f.classes.filter(x=>x.methods>=thresholds.classMethods||x.lines>=thresholds.classSpan).map(x=>({path:f.path,category:f.category,...x}))).sort(byLines);
const exact=new Map(),similar=[],freq=new Map(),eligible=[];
function tokens(source,node){
  const scanner=ts.createScanner(ts.ScriptTarget.Latest,true,source.languageVariant,node.body.getText(source));
  const raw=[],shape=[];let kind;
  while((kind=scanner.scan())!==ts.SyntaxKind.EndOfFileToken){
    const text=scanner.getTokenText();raw.push(kind+':'+text);
    shape.push(kind===ts.SyntaxKind.Identifier?'id':kind===ts.SyntaxKind.StringLiteral||kind===ts.SyntaxKind.NoSubstitutionTemplateLiteral?'str':kind+':'+text);
  }
  return {raw,shape};
}
function sha(tokens){return createHash('sha256').update(tokens.join('\u0000')).digest('hex');}
function shingles(tokens){const set=new Set();for(let i=0;i+thresholds.similarShingle<=tokens.length;i++)set.add(tokens.slice(i,i+thresholds.similarShingle).join('\u0000'));return set;}
function sourceSpan(source,node){const start=source.getLineAndCharacterOfPosition(node.getStart(source)).line+1;return {line:start,lines:source.getLineAndCharacterOfPosition(node.end).line-start+2};}
for(const f of base){
  const source=ts.createSourceFile(f.path,fs.readFileSync(path.join(root,f.path),'utf8'),ts.ScriptTarget.Latest,true);
  function walk(node){
    if(ts.isFunctionLike(node)&&node.body){
      const span=sourceSpan(source,node);
      if(span.lines>=thresholds.similarMinLines){
        const {raw,shape}=tokens(source,node);
        if(raw.length>=thresholds.similarMinTokens){
          const name=node.name?.getText(source)??((ts.isVariableDeclaration(node.parent)||ts.isPropertyAssignment(node.parent))?node.parent.name.getText(source):'(anonymous)');
          const item={path:f.path,category:f.category,name,...span,tokens:raw.length};
          const hash=sha(raw);const group=exact.get(hash)??[];group.push(item);exact.set(hash,group);
          const grams=shingles(shape);
          for(const g of grams)freq.set(g,(freq.get(g)??0)+1);
          eligible.push({item,hash,grams});
        }
      }
    }
    ts.forEachChild(node,walk);
  }
  walk(source);
}
// Complete prefix candidate search at this fixed Jaccard threshold (not sampled minhash).
// If Jaccard >= t, overlap >= ceil(t * |A|); a shared shingle must occur in A's first
// |A|-ceil(t*|A|)+1 shingles under ANY order. Frequency order merely makes the prefix sparse.
const inverted=new Map(),t=thresholds.similarJaccard;
let nestedOverlapExcluded=0;
for(const [i,left] of eligible.entries()){
  const prefix=[...left.grams].sort((a,b)=>(freq.get(a)-freq.get(b))||a.localeCompare(b)).slice(0,left.grams.size-Math.ceil(t*left.grams.size)+1);
  const candidates=new Set(prefix.flatMap(g=>inverted.get(g)??[]));
  for(const j of candidates){
    const right=eligible[j];
    const n=left.grams.size,m=right.grams.size;
    if(Math.min(n,m)/Math.max(n,m)<t)continue;
    if(left.hash===right.hash)continue;
    const [small,large]=n<m?[left.grams,right.grams]:[right.grams,left.grams];
    let overlap=0;for(const g of small)if(large.has(g))overlap++;
    const score=overlap/(n+m-overlap);
    if(score<t)continue;
    const u=left.item,v=right.item;
    // Outer function and its own nested callback are one implementation, not separate duplicate candidates.
    if(u.path===v.path&&u.line<v.line+v.lines&&v.line<u.line+u.lines){nestedOverlapExcluded++;continue;}
    similar.push({left:u,right:v,jaccard:Number(score.toFixed(4))});
  }
  for(const g of left.grams){const row=inverted.get(g)??[];row.push(i);inverted.set(g,row);}
}
const exactGroups=[...exact.entries()].filter(([,rows])=>rows.length>1).map(([sha256,members])=>({sha256,members}));
similar.sort((a,b)=>b.jaccard-a.jaccard||a.left.path.localeCompare(b.left.path)||a.left.line-b.left.line);
function symbolAudit(game){
 const stdout=execFileSync(process.execPath,[path.join(root,'scripts/architecture/controller-consumers.mjs'),root,...(game?['--game-instance']:[])],{cwd:root,maxBuffer:64*1024*1024,encoding:'utf8'});
 const data=JSON.parse(stdout.replace(/(?:\.\.\/)+[^"\n]*?node_modules\//g,'node_modules/'));
 return {summary:data.summary,consumers:data.consumers.map(f=>({file:f.file,imports:f.imports,declarations:f.declarations,forwards:f.forwards,aliases:f.aliases}))};
}
const nonTs={};const sourceText=new Set(['css','html','js','mjs','cjs','json','svg']);
function nonTsWalk(dir){
 for(const f of fs.readdirSync(dir,{withFileTypes:true})){
  const p=path.join(dir,f.name);if(f.isDirectory()){nonTsWalk(p);continue;}if(!f.isFile())continue;
  const ext=path.extname(p).slice(1).toLowerCase();if(['ts','tsx','mts','cts'].includes(ext))continue;
  const r=nonTs[ext]??{count:0,bytes:0,textReview:[]};r.count++;r.bytes+=fs.statSync(p).size;
  if(sourceText.has(ext)){const lines=fs.readFileSync(p,'utf8').trimEnd().split(/\r?\n/).length;if(lines>=thresholds.fileLines)r.textReview.push({path:path.relative(root,p).split(path.sep).join('/'),lines});}nonTs[ext]=r;
 }
}
nonTsWalk(path.join(root,'src'));
const trackedNonTs={};
for(const file of execFileSync('git',['ls-files','-z'],{cwd:root,encoding:'utf8',maxBuffer:16*1024*1024}).split('\0').filter(Boolean)){
  const ext=path.extname(file).slice(1).toLowerCase()||'(none)';
  if(['ts','tsx','mts','cts'].includes(ext))continue;
  const top=file.includes('/')?file.split('/')[0]:'(root)';
  const category=trackedNonTs[top]??{};category[ext]=(category[ext]??0)+1;trackedNonTs[top]=category;
}

const result={schema:1,revision,thresholds,filesByCategory:Object.fromEntries(['product','test','prototype','tool'].map(c=>[c,base.filter(f=>f.category===c).length])),
  graphs:a.graphs,pureTypeGraphs,unresolvedOrNonliteral:a.edges.filter(e=>['unresolved-local','nonliteral'].includes(e.resolution)),
  fileReview,highFan,functions,classes,
  similarities:{eligible:eligible.length,exactGroups,near:similar,nestedOverlapExcluded},
  symbols:{gameInstance:symbolAudit(true),uiController:symbolAudit(false)},
  namedTransferCandidates:a.files.filter(f=>f.category==='product'&&f.objectTransfers.length).map(f=>({path:f.path,objects:f.objectTransfers})),
  nonTs,trackedNonTs};
fs.mkdirSync(path.dirname(output),{recursive:true});fs.writeFileSync(output,JSON.stringify(result,null,2)+'\n');
console.log(JSON.stringify({revision,files:result.filesByCategory,fileReview:fileReview.length,highFan:highFan.length,functions:functions.length,classes:classes.length,similarityEligible:eligible.length,exactGroups:exactGroups.length,near:similar.length,nestedOverlapExcluded,
game:result.symbols.gameInstance.summary,controller:result.symbols.uiController.summary,output},null,2));
