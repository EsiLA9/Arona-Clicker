/** Recompute path lineage against the exact d645bce8 Git tree and the current disk, including untracked TS. */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync, spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import ts from 'typescript';
import { buildAtlas, isTypeScript } from './atlas.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const dir = '.test-artifacts/architecture';
const evidence = 'scripts/architecture/baselines';
const full = p => path.resolve(root,p);
const input = p => fs.readFileSync(full(p),'utf8');
const git = (...args) => execFileSync('git',args,{cwd:root,encoding:'utf8',maxBuffer:128*1024*1024});
const paths = s => s.split('\0').filter(Boolean);
const uniq = a => [...new Set(a)].sort();
const hash = bytes => createHash('sha256').update(bytes).digest('hex');
const arg = name => {const index=process.argv.indexOf(name);return index===-1?undefined:process.argv[index+1];};
const decision = JSON.parse(input(arg('--decisions')??`${evidence}/file-coverage-decisions.json`));
const baseRev = git('rev-parse',decision.baseline).trim();
const head = git('rev-parse','HEAD').trim();
const checkpoints = [
  ['基准','d645bce8'], ['方案','b1796308'], ['G1','ceab8bc7'], ['G2','a9d3b7bd'], ['G3','533657ef'], ['G4','da80fa60'],
  ['G5','1ea99b26'], ['G6','b5e4e04b'], ['G7','9bc9a98d'],
];
const ranges = checkpoints.slice(1).map(([stage,rev],i)=>({stage,from:checkpoints[i][1],to:rev}));
ranges.push({stage:'G8',from:checkpoints.at(-1)[1],to:'working-tree'});
const baseline = paths(git('ls-tree','-r','-z','--name-only',baseRev)).filter(isTypeScript).sort();
const current = uniq(paths(git('ls-files','-z','--cached','--others','--exclude-standard')).filter(p=>isTypeScript(p)&&fs.existsSync(full(p))&&fs.statSync(full(p)).isFile()));
const beforeSet = new Set(baseline), nowSet = new Set(current);
const intermediate = decision.intermediateRetired ?? {};
const additions = current.filter(p=>!beforeSet.has(p)), removed = baseline.filter(p=>!nowSet.has(p));
const ownerRecords = new Map(), problems = [];
// Historical audit evidence stays independent of the active work queue.
const construction = input(`${evidence}/construction.json`).replaceAll('\r\n','\n');
if(hash(construction)!=='f7ea30a9afcc34233a5fb222c989689752e82d0a3780aa0362a28faa7fb4de43') problems.push('frozen construction records changed');
const records = JSON.parse(construction);
const tasks = new Map(records.map(row=>[row.id,row.path]));
const expectedTasks = Array.from({length:74},(_,i)=>String(889+i).padStart(4,'0'));
for (const id of expectedTasks) {
  const matches = records.filter(row=>row.id===id);
  if (matches.length!==1) problems.push(`task ${id} path count ${matches.length}`);
  else if (!matches[0].record.startsWith('## 8. 施工记录')) problems.push(`task ${id} lacks construction record`);
}
const baselineIndex = input(`${evidence}/owner-index.txt`).replaceAll('\r\n','\n');
// SHA-256 of the immutable b1796308 owner index, using Git's LF line endings.
if(hash(baselineIndex)!=='005819b13301a58fe05b7907db368a72a04afc5f2e079dce62490b2e0633ec13')problems.push('immutable baseline owner index was modified');
for (const m of baselineIndex.matchAll(/^\| (\d{4}) \| `d645bce8:([^`]+)` \|$/gm)) {
  if(ownerRecords.has(m[2])) problems.push(`duplicate baseline owner: ${m[2]}`);
  ownerRecords.set(m[2],m[1]);
}
for(const p of baseline) if(!ownerRecords.has(p)) problems.push(`unassigned baseline: ${p}`);
for(const p of ownerRecords.keys()) if(!beforeSet.has(p)) problems.push(`non-baseline index: ${p}`);
for(const p of additions) if(!decision.additions[p]) problems.push(`new TS has no decision: ${p}`);
for(const p of Object.keys(decision.additions)) if(!additions.includes(p)) problems.push(`stale new decision: ${p}`);
for(const p of removed) if(!decision.retired[p]) problems.push(`retired TS has no decision: ${p}`);
for(const p of Object.keys(decision.retired)) if(!removed.includes(p)) problems.push(`stale retired decision: ${p}`);
for(const [p,x] of Object.entries(intermediate)){
  if(beforeSet.has(p)||nowSet.has(p))problems.push(`intermediate retirement must exist only in earlier stages: ${p}`);
  if(!paths(git('ls-tree','-r','-z','--name-only','9bc9a98d')).includes(p))problems.push(`intermediate path absent from G7: ${p}`);
  for(const target of x.targets)if(!nowSet.has(target))problems.push(`intermediate retirement target absent: ${target}`);
  for(const origin of x.origins)if(!beforeSet.has(origin))problems.push(`intermediate origin absent: ${origin}`);
}
for(const t of new Set([...ownerRecords.values(),...Object.values(decision.additions).map(x=>x.task),...Object.values(decision.retired).map(x=>x.task),...Object.values(intermediate).flatMap(x=>[x.task,x.retiredTask])])){
  if(!tasks.has(t)) problems.push(`task record missing: ${t}`);
  else if(!records.find(row=>row.id===t).record.includes('## 8. 施工记录')) problems.push(`task record missing section: ${t}`);
}
for(const [p,x] of Object.entries(decision.additions)) {
  if(!x.origins.length&&p.startsWith('src/')) problems.push(`new product file lacks responsibility origin: ${p}`);
  for(const o of x.origins) if(!beforeSet.has(o)) problems.push(`unknown baseline origin: ${p} <- ${o}`);
  if(uniq(x.origins).length!==x.origins.length) problems.push(`duplicate origin: ${p}`);
}
for(const [p,x] of Object.entries(decision.retired)) for(const target of x.targets) if(!nowSet.has(target)) problems.push(`retired target missing: ${p} -> ${target}`);
// Independent disk inventory, including ignored files that would otherwise be silently omitted; same exclusions as 0889 atlas.
const atlas = buildAtlas(root,'file-coverage');
const scanned = new Set(atlas.files.map(f=>f.path));
for(const p of scanned) if(!nowSet.has(p)) problems.push(`atlas-only TS: ${p}`);
for(const p of nowSet) if(!scanned.has(p)) problems.push(`git-only TS: ${p}`);
const outsideProducts = atlas.edges.filter(e=>e.resolution==='internal'&&e.from.startsWith('src/')&&!e.to.startsWith('src/'));
if(outsideProducts.length) problems.push(...outsideProducts.map(e=>`product -> peripheral: ${e.from}:${e.line} -> ${e.to}`));
if(problems.length) throw Error(problems.join('\n'));

// Git stage touches are objective provenance, not a claim that every changed path was behaviorally tested.
const touched = new Map();
for(const r of ranges){
  const names = paths(git('diff','-z','--name-only','--no-renames',r.from,...(r.to==='working-tree'?[]:[r.to]))).filter(isTypeScript);
  if(r.to==='working-tree') names.push(...paths(git('ls-files','-z','--others','--exclude-standard')).filter(isTypeScript));
  for(const p of uniq(names)) {const a=touched.get(p)??[];a.push(r.stage);touched.set(p,a);}
}
// Batch read immutable blobs to avoid re-resolving old paths from the mutable worktree.
const proc = spawnSync('git',['cat-file','--batch'],{cwd:root,input:baseline.map(p=>`${baseRev}:${p}`).join('\n')+'\n',maxBuffer:128*1024*1024});
if(proc.status!==0) throw Error(String(proc.stderr));
const oldText = new Map(), oldHash = new Map();let offset=0;
for(const p of baseline){const end=proc.stdout.indexOf(10,offset),line=proc.stdout.subarray(offset,end).toString();const size=Number(line.split(' ')[2]);if(!Number.isSafeInteger(size)) throw Error(`bad blob: ${p} ${line}`);offset=end+1;const buf=proc.stdout.subarray(offset,offset+size);oldText.set(p,buf.toString('utf8'));oldHash.set(p,hash(buf));offset+=size+1;}
const newHash = new Map(current.map(p=>[p,hash(fs.readFileSync(full(p)))]));

function symbols(file,text){
  const source=ts.createSourceFile(file,text,ts.ScriptTarget.Latest,true);
  const result=[];
  function visit(n,parents=[]){
    const declaration=ts.isFunctionDeclaration(n)||ts.isMethodDeclaration(n)||ts.isGetAccessorDeclaration(n)||ts.isSetAccessorDeclaration(n)||ts.isInterfaceDeclaration(n)||ts.isTypeAliasDeclaration(n)||ts.isClassDeclaration(n)||ts.isEnumDeclaration(n)||ts.isVariableDeclaration(n);
    const qualified = [...parents];
    if(declaration&&n.name&&ts.isIdentifier(n.name)){
      const name=n.name.text;
      // Include top-level declarations and methods/functions that own code, not every local temp variable.
      const stable = !ts.isVariableDeclaration(n)||parents.length===0||n.initializer&&(ts.isArrowFunction(n.initializer)||ts.isFunctionExpression(n.initializer));
      if(stable){const line=source.getLineAndCharacterOfPosition(n.getStart(source)).line+1;
        const normalized=n.getText(source).replace(/\s+/g,'');
        result.push({name,qualified:[...parents,name].join('.'),line,hash:hash(normalized),length:normalized.length});}
      if(ts.isClassDeclaration(n)||ts.isFunctionDeclaration(n)||ts.isMethodDeclaration(n))qualified.push(name);
    }
    ts.forEachChild(n, child=>visit(child,qualified));
  }
  visit(source); return result;
}
const oldSyms=new Map(),curSyms=new Map();
function original(p){if(!oldSyms.has(p))oldSyms.set(p,symbols(p,oldText.get(p)));return oldSyms.get(p);}
function actual(p){if(!curSyms.has(p))curSyms.set(p,symbols(p,input(p)));return curSyms.get(p);}
const newLinks = new Map(), reverse = new Map();
const coreMapping = [];
function attach(link){const a=reverse.get(link.from)??[];a.push(link);reverse.set(link.from,a);}
for(const p of additions){
 const x=decision.additions[p], linked=[];
 const targets=actual(p);
 for(const origin of x.origins){
   const source=original(origin);
   const after=nowSet.has(origin)?actual(origin):[];
   const candidates=targets.flatMap(t=>{
     if(t.name.length<5||t.length<40)return [];
     const same=source.filter(s=>s.name===t.name&&s.length>=40);
     if(!same.length)return [];
     const exact=same.filter(s=>s.hash===t.hash);
     if(exact.length>1||(exact.length===0&&same.length!==1))return [];
     const old=exact[0]??same[0];
     const still=after.some(s=>s.qualified===old.qualified);
     // Name-only evidence isn't proof of equivalent behavior; record as such, and disambiguate retained owners.
     return [{old:old.qualified,oldLine:old.line,new:t.qualified,newLine:t.line,evidence:exact.length?'same normalized declaration':'same identifier, changed declaration',sourceStillDeclares:still}];
   });
   for(const alias of x.symbolAliases??[]){if(alias.from!==origin)continue;
     const a=source.filter(s=>s.qualified===alias.old||s.name===alias.old),b=targets.filter(s=>s.qualified===alias.new||s.name===alias.new);
     if(a.length!==1||b.length!==1) {problems.push(`invalid reviewed symbol alias ${origin}:${alias.old} -> ${p}:${alias.new} (${a.length}/${b.length})`);continue;}
     candidates.push({old:a[0].qualified,oldLine:a[0].line,new:b[0].qualified,newLine:b[0].line,evidence:'reviewed responsibility slice; not equivalent whole body',sourceStillDeclares:after.some(s=>s.qualified===a[0].qualified)});
   }
   const link={from:origin,to:p,task:x.task,symbols:candidates};linked.push(link);attach(link);
   if(candidates.length) coreMapping.push(link);
 }
 newLinks.set(p,linked);
}
for(const [p,x] of Object.entries(decision.retired)) for(const target of x.targets)attach({from:p,to:target,task:x.task,symbols:[],reason:x.reason});
if(problems.length)throw Error(problems.join('\n'));
const classOf=p=>p.startsWith('src/data/base/')?'base-source':p.startsWith('src/')?(p.endsWith('.d.ts')?'product-declaration':'product'):p.startsWith('tests/')?'test':p.startsWith('prototypes/')?'prototype':p.startsWith('scripts/')?'script':p.startsWith('tools/')?'tool':'config';
const retirementSources = new Map();
for(const [old,x] of Object.entries(decision.retired))for(const target of x.targets){const prior=retirementSources.get(target)??[];prior.push(old);retirementSources.set(target,prior);}
const intermediateSources = new Map();
for(const [old,x] of Object.entries(intermediate))for(const target of x.targets){const prior=intermediateSources.get(target)??[];prior.push(old);intermediateSources.set(target,prior);}
const beforeRows=baseline.map(p=>{
  const links=reverse.get(p)??[];const same=nowSet.has(p),modified=same&&oldHash.get(p)!==newHash.get(p);
  return {path:p,task:ownerRecords.get(p),taskRecord:tasks.get(ownerRecords.get(p)),category:classOf(p),disposition:!same?'退役':links.length?'拆分/保留原位':modified?'修改':'保留',oldSha256:oldHash.get(p),newSha256:newHash.get(p)??null,stages:touched.get(p)??[],targets:uniq([...(same?[p]:[]),...links.map(x=>x.to)]),intermediateSteps:Object.entries(intermediate).filter(([,x])=>x.origins.includes(p)).map(([p])=>p),...(decision.retired[p]?{retirement:decision.retired[p]}:{})};
});
const afterRows=current.map(p=>{
  const x=decision.additions[p],t=x?.task??ownerRecords.get(p);const old=uniq([...(beforeSet.has(p)?[p]:x.origins),...(retirementSources.get(p)??[])]);
  return {path:p,task:t,taskRecord:tasks.get(t),category:classOf(p),disposition:x?x.relation:oldHash.get(p)===newHash.get(p)?'保留':'修改',origins:old,intermediateOrigins:intermediateSources.get(p)??[],sourceSha256:newHash.get(p),stages:touched.get(p)??[],links:newLinks.get(p)??[]};
});
// Verify explicit links are symmetrical, every source file exactly once, and no orphan target, except truly new verification.
for(const row of beforeRows) for(const t of row.targets){const actualRow=afterRows.find(x=>x.path===t);if(!actualRow)problems.push(`missing target ${t}`);else if(t!==row.path&&!actualRow.origins.includes(row.path))problems.push(`asymmetric lineage ${row.path}->${t}`);}
for(const row of afterRows) for(const o of row.origins){const old=beforeRows.find(x=>x.path===o);if(!old?.targets.includes(row.path))problems.push(`asymmetric lineage ${o}->${row.path}`);}
if(problems.length)throw Error(problems.join('\n'));
const summarize=(rows,field)=>Object.fromEntries(uniq(rows.map(r=>r[field])).map(x=>[x,rows.filter(r=>r[field]===x).length]));
const taskRecords=records.map(({id,path,status})=>({id,path,status}));
const summary={taskRecordCount:taskRecords.length,baseline:baseline.length,current:current.length,added:additions.length,retired:removed.length,intermediateRetired:Object.keys(intermediate).length,baselineOwnerUnique:ownerRecords.size,atlasCount:scanned.size,missing:0,duplicates:0,peripheralReverseEdges:outsideProducts.length,baselineDispositions:summarize(beforeRows,'disposition'),currentCategories:summarize(afterRows,'category'),symbolLinks:coreMapping.reduce((n,x)=>n+x.symbols.length,0)};
const machine={format:'architecture-file-coverage-v1',baselineRevision:baseRev,checkpointG7:git('rev-parse','9bc9a98d').trim(),headAtScan:head,workingTreeDigest:hash(JSON.stringify(afterRows.map(r=>[r.path,r.sourceSha256]))),checkpoints,ranges,summary,taskRecords,baseline:beforeRows,current:afterRows,intermediateRetired:intermediate,lineage:coreMapping};
const out=[ '# Task 0959 · TS 全仓文件双向去向索引','',`基准 ${baseRev.slice(0,8)}；扫描 HEAD ${head.slice(0,8)} + 工作树（含未跟踪源码）。文件内容清单 SHA256：\`${machine.workingTreeDigest}\`。机器表：\`file-coverage.json\`；手工归属与责任来源：\`file-coverage-decisions.json\`。复算：\`node scripts/architecture/file-coverage.mjs\`；不落盘检查：\`node scripts/architecture/file-coverage.mjs --check\`。`, '',
'## 完整性与外围边界','',`原始 ${summary.baseline} 条，当前 ${summary.current} 条，新增 ${summary.added}、退役 ${summary.retired}，另有 ${summary.intermediateRetired} 个施工中间路径退休（不计入基准/最终源码数量）；独立 0889 atlas 扫描 ${summary.atlasCount} 条，与 Git 跟踪/未跟踪路径一致。完整任务记录存在 ${summary.taskRecordCount}/74 份（状态只报告扫描时原文，不代替验收；单独更新状态不会使源码清单失效）。缺失、重复、无效任务或退役去向均为 0；产品 TS 反向 import/export 到非 src 文件 ${summary.peripheralReverseEdges} 条。`, '',
'当前分组（包含 Base/声明/测试/工具/原型/根配置）：'+Object.entries(summary.currentCategories).map(([k,v])=>`${k}=${v}`).join('，')+'。',
'原路径结论：'+Object.entries(summary.baselineDispositions).map(([k,v])=>`${k}=${v}`).join('，')+'。', '',
'**证据性质**：每条旧路径的首要任务来自冻结的 owner-index.txt，每条新路径的任务、责任来源来自显式核对表；G1–G8 来自真实 Git 差异。`保留` 仅表示同路径、逐字节相等（可能经历中途修改后恢复），不代表行为测试通过。`修改` 仅表示当前内容不同；拆分来源是职责迁移而非必然逐句相同。任务路径仅为历史标识，施工记录见 scripts/architecture/baselines/construction.json。测试是各 Task 施工记录中的实际样本，不按文件数量虚增测试覆盖。',
'外围审查只判断依赖方向与归属：原型由自己的入口与 Vitest 配置持有，脚本/声明、根配置、工具 demo 与测试保持其装载边界；生成物与 npm 依赖/缓存/临时证据不纳入 TS 源清单。', '',
'## 旧路径 → 当前去向（1175 条逐项）','', '| 旧路径 | 基线主责 | 结论 | 实际变化组 | 现存去向 |','|---|---:|---|---|---|'];
const cell=x=>String(x).replaceAll('|','\\|');
// Display retired paths as historical Git objects, never as links claiming current files.
// The machine table deliberately retains canonical path identity for bidirectional checks.
const historicalPaths = new Map([
  ...removed.map(p=>[p,'b1796308']),
  ...Object.keys(intermediate).map(p=>[p,'9bc9a98d']),
]);
const tick=x=>{
  const retired = [...historicalPaths].find(([p])=>x===p||x.startsWith(p+':'));
  return '`'+(retired ? retired[1]+':'+x : x)+'`';
};
for(const r of beforeRows)out.push('| '+[tick(r.path),r.task,r.disposition,r.stages.join(', ')||'无',r.targets.map(tick).join('；')||'无（退休）'].map(cell).join(' | ')+' |');
out.push('','## 当前路径 → 原始责任或新增验证','', '| 当前路径 | 主责 Task | 结论 | 变更组 | 原始责任 |','|---|---:|---|---|---|');
for(const r of afterRows)out.push('| '+[tick(r.path),r.task,r.disposition,r.stages.join(', ')||'无',r.origins.map(tick).join('；')||'新验证，无旧实现'].map(cell).join(' | ')+' |');
out.push('','## 重点拆分符号与真实源','', '下表只在明确来源内比对，标明同名/同文本或已核对的责任改名；同名并不证明等效。完整行号和指纹保存在机器表。保留旧同名可能是公开门面而非重复实现。','', '| 旧路径:符号 | 当前路径:符号 | Task | 证据类型 | 旧文件仍声明该符号 |','|---|---|---:|---|---|');
for(const l of coreMapping)for(const s of l.symbols)out.push('| '+[tick(l.from+':'+s.old),tick(l.to+':'+s.new),l.task,s.evidence,s.sourceStillDeclares?'是':'否'].map(cell).join(' | ')+' |');
out.push('','## 任务记录索引','',...taskRecords.map(r=>`- ${r.id}：${tick(r.path)}（${r.status}）`));
out.push('','## 退役决定','', ...Object.entries(decision.retired).map(([p,x])=>`- ${tick(p)}（${x.task}）：${x.reason}${x.targets.length?' 真实去向 '+x.targets.map(tick).join('、')+'。':''}`));
out.push('','## 施工期间新增、最后退休的中间路径','',...Object.entries(intermediate).map(([p,x])=>`- ${tick(p)}（${x.task} → ${x.retiredTask}）：${x.reason} 原责任：${x.origins.map(tick).join('、')}；最终：${x.targets.map(tick).join('、')}。`));
if(!process.argv.includes('--check')){
 fs.mkdirSync(full(dir),{recursive:true});
 fs.writeFileSync(full(`${dir}/file-coverage.md`),out.join('\n')+'\n');
 fs.writeFileSync(full(`${dir}/file-coverage.json`),JSON.stringify(machine,null,2)+'\n');
}else if(process.argv.includes('--assert-current')){
 const old=JSON.parse(input(arg('--report')??`${dir}/file-coverage.json`));
 // Task status text and HEAD are scan-time context, not the source fingerprint. A documentation-only
 // commit or an acceptance-status update must not invalidate a still-identical source inventory.
 const taskIdentity=rows=>rows.map(({id,path})=>({id,path}));
 const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
 if(machine.workingTreeDigest!==old.workingTreeDigest||!same(machine.summary,old.summary)
   ||!same(machine.baseline,old.baseline)||!same(machine.current,old.current)
   ||!same(machine.intermediateRetired,old.intermediateRetired)
   ||!same(taskIdentity(machine.taskRecords),taskIdentity(old.taskRecords)))
   throw Error('coverage report is stale; regenerate after the final source/lineage write');
}
console.log(JSON.stringify({...summary,digest:machine.workingTreeDigest},null,2));
