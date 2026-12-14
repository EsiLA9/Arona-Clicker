import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
const d=path.dirname(fileURLToPath(import.meta.url));
const read=f=>fs.readFileSync(f,'utf8').replaceAll('\r\n','\n');
const rows=n=>read(path.join(d,n+'.tsv')).trimEnd().split('\n').slice(1).map(s=>s.split('\t'));
const save=(n,h,data)=>fs.writeFileSync(path.join(d,n+'.tsv'),[h.split(' '),...data].map(r=>r.map(c=>String(c).replace(/[\r\n\t]+/g,' ')).join('\t')).join('\n')+'\n');
const log=n=>read('.test-artifacts/module-health-'+n+'.log');
const full=log('full'),world=log('world');
const inv=rows('inventory'),edges=rows('edges'),coverage=[],failures=[],map=new Map(inv.map(r=>[r[0],r]));
const git=(...args)=>execFileSync('git',['ls-files','-z',...args],{encoding:'utf8'}).split('\0').filter(Boolean);
const tracked=new Set(git()),local=new Set(git('-oi','--exclude-standard','--','tests').filter(x=>x.endsWith('.ts')));
const eligible=[...tracked,...git('-o','--exclude-standard'),...local].filter(f=>!/^(ai\/|docs\/|AGENTS\.md$|README\.md$|(?:src\/ui\/)?dist\/|web-dist\/|node_modules\/)/.test(f));
const newFiles=eligible.filter(f=>!map.has(f));assert.deepEqual(newFiles,[]);
const prior=new Map(rows('task-0531-coverage').map(r=>[r[0],r[2]]));
const samples=new Set(('registry.ts registry-validate.ts runtime-content-browser.ts pack-parser.ts package-library.ts pack-manager.ts development-datapack-loader.ts default-datapack.ts base-datapack-source.ts authoring-project-index.ts working-copy.ts author-organization.ts pack-working-files.ts tick-system.ts trigger-system.ts game-num.ts event-bus.ts event-driven-reactor.ts runtime-save-codec.ts runtime-save.ts runtime-game-instance.ts runtime-reset.ts runtime.ts state-mutation-service.ts init-service.ts ids.ts payment-service.ts gacha-service.ts shop-service.ts cultivate-system.ts story-service.ts story-entry-reaction-mount.ts story-entry-selection.ts story-rewards.ts story-playback-coordinator.ts map-run-service.ts operation-runtime-service.ts map-effect-planner.ts registry-operation-content-resolver.ts controller-events.ts controller-core.ts controller.ts controller-actions-contacts.ts ui-update-dispatcher.ts ui-surface.ts character-workspace.ts editor-explorer-column.ts editor-explorer-nodes.ts editor-directory.ts single-tree.ts editor-explorer-service.ts entity-document.ts entity-workbench.ts pack-work-state.ts datapack-actions.ts persistence.ts vite.config.ts vitest.config.ts gen-engine-schema.mjs sync-base-datapack-bundle.mjs archive-docs.mjs run-tests.mjs .gitignore package.json tsconfig.json').split(' '));
const tested=new Set([...full.matchAll(/^ ✓ (\S+\.test\.ts) > /gm)].map(m=>m[1]));
const failed=new Map();
for(const [key,content] of [['full',full],['world-threads',world]]){
 for(const [,f,title] of content.matchAll(/^ FAIL  (\S+\.test\.ts) > (.+)$/gm)){
   failed.set(f,(failed.get(f)||0)+1);
   failures.push([key,f,map.get(f)?.[3],title]);
 }
}
save('failed-cases','run file baseline_owner case',failures);
const index=new Set(eligible);
const passing=log('retry').includes('✓ tests/engineering-modularization/author-pack-indexeddb.test.ts');
for(const [f,origin,role,id,,hash] of inv){
 const now=tracked.has(f)?'tracked':local.has(f)?'ignored-test':'new';
 const status=!index.has(f)||!fs.existsSync(f)?'missing':createHash('sha256').update(fs.readFileSync(f)).digest('hex')!==hash?'changed':origin===now?'same':origin+'->'+now;
 let level=prior.get(f)|| (samples.has(path.basename(f))?'source-sample':'scan');
 let result=level==='scan'?'归属与引用扫描，未逐行验收':'见分项源码核查';
 if(f.endsWith('.test.ts')){
   level='suite';
   result=failed.has(f)?'失败用例 '+failed.get(f):tested.has(f)?'观察到通过，无最终失败记录':'未确认';
   if(f.includes('author-pack-indexeddb'))result=passing?'全量跳过，Edge 单次通过且复跑超时':'未确认';
   if(f.endsWith('/archive-docs.test.ts'))result+='，另有跳过';
   if(f.endsWith('/runtime-editor-world-browser.test.ts'))result+='，线程补跑';
 }
 coverage.push([f,id,role,now,status,level,result]);
}
assert.equal(new Set(coverage.map(x=>x[0])).size,inv.length);
save('coverage','path owner role origin delta depth result',coverage);
const stats=[];
for(let i=531;i<=543;i++){
 const id='task-0'+i, data=coverage.filter(r=>r[1]===id);
 if(i>531)save(id+'-coverage','path owner role origin delta depth result',data);
 const selected=edges.filter(e=>map.get(e[0])?.[3]===id||map.get(e[4])?.[3]===id);
 const outward=selected.filter(e=>map.get(e[0])?.[3]===id&&map.has(e[4])&&map.get(e[4])[3]!==id);
 const inward=selected.filter(e=>map.get(e[4])?.[3]===id&&map.has(e[0])&&map.get(e[0])[3]!==id);
 const tests=data.filter(r=>r[5]==='suite');
 stats.push([id,data.length,data.filter(r=>r[5].startsWith('source')).length,tests.length,data.filter(r=>r[5]==='scan').length,outward.length,inward.length,tests.reduce((n,r)=>n+(failed.get(r[0])??0),0)]);
}
save('audit-totals','owner paths source suites scan outward inward failed_cases',stats);
const changes=coverage.filter(r=>r[4]!=='same');
console.log(stats.map(x=>x.join(' ')).join('\n'),changes.map(r=>[r[0],r[4]]),coverage.filter(r=>r[6]==='未确认').length,failures.length);

