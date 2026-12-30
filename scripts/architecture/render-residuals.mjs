// Render repeatable evidence at the end of the authored 0958 decision record.
import fs from 'node:fs';
import path from 'node:path';
import {gunzipSync} from 'node:zlib';
const current='.test-artifacts/architecture/residuals.json';
const input=process.argv[2]??(fs.existsSync(current)?current:'scripts/architecture/baselines/residuals.json.gz');
const dest=process.argv[3]??'.test-artifacts/architecture/residuals.md';
const bytes=fs.readFileSync(input);
const r=JSON.parse(input.endsWith('.gz')?gunzipSync(bytes):bytes);
const marker='## 机器复核清单摘要';
const prose=fs.readFileSync(process.argv[3] && fs.existsSync(dest) ? dest : 'scripts/architecture/baselines/residuals-template.txt','utf8').split(marker)[0].trimEnd();
const lines=[prose,'',marker+'（扫描時点：'+r.revision+'）',''];
const table=(header,rows)=>{
 lines.push('| '+header.join(' | ')+' |','| '+header.map(()=> '---').join(' | ')+' |');
 for(const row of rows)lines.push('| '+row.map(v=>String(v??'').replaceAll('|','\\|')).join(' | ')+' |');lines.push('');
};
const code=s=>'\x60'+s+'\x60';
const categoryReason=f=>{
 const p=f.path;
 if(f.category!=='product')return {test:'独立回归 fixture / oracle；保留跨域场景；可按测试主题审读',prototype:'独立原型；核查不被产品导入',tool:'工具 / 审计；单独维护输入与产物'}[f.category]??'非产品';
 const exact={
  'src/ui/controller/controller.ts':'UI façade；继续抽页面 owner 和真实绑定，明确未达体积',
  'src/ui/story-editor/controller.ts':'作者 façade；继续分文稿、目录、表单及预览 owner，明确未达体积',
  'src/arona-clicker/runtime/runtime.ts':'应用采用/恢复/作者协调；独立持久化与作者租约路由',
  'src/arona-clicker/runtime/runtime-game-instance.ts':'稳定实例装配，查询与业务协调余项待按 owner 往下迁',
  'src/arona-clicker/runtime/runtime-game-surface.ts':'内部兼容 forwarding；逐能力迁真实消费者，不建 service locator',
  'src/arona-clicker/runtime/runtime-wiring.ts':'高扇出合法装配根；不承载领域算法',
  'src/arona-clicker/services/story/story-service.ts':'单会话/调度 façade；继续独立续接路由、scene 与查询',
  'src/arona-clicker/state/state-mutation-service.ts':'唯一事务写入；内部经济/状态事实分域，保留单 owner',
  'src/data-services/registry/registry.ts':'内容中心目录+有效来源；窄查阅，高扇入合理，继续域内变异分片',
  'src/arona-clicker/services/map/map-run-service.ts':'唯一 map slot/token；已抽算法，草稿/入口继续小片治理',
  'src/ui/story-editor/model.ts':'作者交叉 model 中心；继续读图/草稿结构边界',
  'src/data-services/datapack/working-copy.ts':'工作稿/CAS owner；继续读源/文件 I/O 分域',
  'src/arona-clicker/services/operation/operation-resolution-planner.ts':'独立 plan 总文件；已有阶段提取，逐行为进一步分片',
  'src/ui/runtime/context.ts':'UI 装配最小明确状态能力的稳定入口；仍需防扩成万能 scope',
 };
 if(exact[p])return exact[p];
 if(p.includes('/contracts/')||p.includes('/types/'))return '稳定定义/DTO；高入合理，确保不反向引用实现、不借大对象';
 if(/\/index\.ts$/.test(p))return '公开 barrel；禁止内部反向走 barrel 或再聚合实现';
 if(p.includes('/content/')||p.startsWith('src/data/base/'))return '内容编制/基准定义；数据体积独立审理，不伪拆算法';
 if(p.includes('/registry/')||p.includes('/validation/'))return '目录/独立 validation；共享纯校验但保留独立拒绝证据';
 if(p.includes('/datapack/'))return '作者源/有效包/持久化；以 CAS、revision、IO 与投影边界治理';
 if(p.includes('/runtime/'))return 'runtime 组合/租约/投影入口；继续缩减实际能力，保留 owner';
 if(p.startsWith('src/engine/'))return '引擎基础/通用规则；保持纯 leaf，不反向 product/UI；按系统步骤分片';
 if(p.startsWith('src/ui/'))return '渲染/交互/作者界面；继续按真实布局/状态/命令/资源生命周期分域';
 if(p.includes('/services/'))return '领域服务；按一同变化的理由拆算法、查询与 transaction adapter';
 return '支撑模块；逐真实消费者审查，避免移动指标';
};
const scopeRows=Object.entries(r.graphs).map(([k,g])=>[k,g.files,g.value.length,r.pureTypeGraphs?.[k]?.length??'未测',g.mixed.length,g.withDynamic.length,g.mixed[0]?.members.length??0]);
table([' scope ','TS files','值 SCC','仅纯类型语句 SCC','静态完整 SCC','含动态 SCC','最大混合'],scopeRows);
const prod=r.filesByCategory.product;
lines.push('产品非声明 TS '+prod+'；全分类复核记录：文件 '+r.fileReview.length+'、fan '+r.highFan.length+'、函数 '+r.functions.length+'、类 '+r.classes.length+'。确切阈值及所有下列位置可从同目录机器清单重算。','');
lines.push('### 每个产品完整 SCC（真实回路示例 + 归宿）','');
for(const g of r.graphs.product.mixed){
 const reason=g.modules.includes('UI')?'UI 同域类型/绑定反向边：继续把消费端 view / action ports 定义移向真实 owner；不引入值回路。':g.modules.includes('Engine')?'引擎同域相互类型依赖：权威数值/效果定义留同域叶；避免 engine 向 product。':g.members.every(p=>p.includes('/contracts/'))?'稳定 DTO 类型交叉：拆共同叶依据是实际共用数据，独立契约不靠重导出掩藏。':'产品同域组合/领域类型交叉：核对真实消费者与装配责任；保持唯一状态归属。';
 lines.push('- '+g.members.length+' 文件，'+g.modules.join('/')+'；'+reason+' 路径：'+g.cycle.map(e=>code(e.from+':'+e.line)).join(' → ')+' → '+code(g.cycle.at(-1).to)+'。全成员：'+g.members.map(code).join('、')+'。');
}
lines.push('','仅类型 graph 的具体路径另保留于 '+code('pureTypeGraphs')+'。静态未解析 / 非文字动态入口：'+(r.unresolvedOrNonliteral.length?r.unresolvedOrNonliteral.map(e=>code(e.from+':'+e.line)+' '+e.resolution+' '+(e.specifier??e.expression)).join('；'):'零')+'。','');
lines.push('### 所有规模异常文件（≥600 行，含产品外分类）','');
table(['类别','行数','路径','责任 / 归宿'],r.fileReview.map(f=>[f.category,f.lines,code(f.path),categoryReason(f)]));
lines.push('### 所有扇入 / 扇出异常（值≥20 或总≥30）','');
table(['路径','值入','值出','总入','总出','责任 / 归宿'],r.highFan.map(f=>[code(f.path),f.valueFanIn,f.valueFanOut,f.fanIn,f.fanOut,categoryReason(f)]));
lines.push('### 所有类方法 / 巨类异常','');
table(['类位置','方法数','跨度','责任 / 归宿'],r.classes.map(f=>[code(f.path+':'+f.line+' '+f.name),f.methods,f.lines,categoryReason(f)]));
lines.push('### 长函数：所有 ≥200 行优先项（含非产品）','');
table(['函数位置','类别','行数','责任 / 归宿'],r.functions.filter(f=>f.lines>=200).map(f=>[code(f.path+':'+f.line+' '+f.name),f.category,f.lines,categoryReason(f)]));
const over=r.functions.filter(f=>f.category==='product'&&f.lines>500);
lines.push('产品 >500 行 AST 函数：'+(over.length?over.map(f=>code(f.path+':'+f.line+' '+f.name)+' '+f.lines+' 行').join('；'):'零')+'。全部 100–199 行复核位置亦记录于机器清单（'+r.functions.filter(f=>f.lines<200).length+' 项）；AST 包含嵌入回调，不能加总为顶级方法数。','');
lines.push('### 函数相似候选全部','');
lines.push('词法候选 '+r.similarities.eligible+' 个函数体；精确相同 '+r.similarities.exactGroups.length+' 组；近似 '+r.similarities.near.length+' 对；排除同一主体的重叠嵌套 '+r.similarities.nestedOverlapExcluded+' 对。','');
for(const g of r.similarities.exactGroups)lines.push('- RAW 完全相同：'+g.members.map(x=>code(x.path+':'+x.line+' '+x.name)).join(' ↔ ')+'。');
for(const pair of r.similarities.near)lines.push('- Jaccard '+pair.jaccard+'：'+code(pair.left.path+':'+pair.left.line+' '+pair.left.name)+' ↔ '+code(pair.right.path+':'+pair.right.line+' '+pair.right.name)+'。');
lines.push('','具体归宿见前文，不将形状相似当作业务等价。','');
lines.push('### 实例符号审计（真实类型，而非名称匹配）','');
for(const [name,s] of Object.entries(r.symbols)){
 const m=s.summary;lines.push('- '+name+'：直接纯类型导入文件 '+m.importTypeFiles+'；实际 class symbol 引用文件 '+m.symbolReferenceFiles+'；有 whole transfer 的直接类型导入文件 '+m.consumersWithWholeTransfer+'；组合根自身转交 '+m.compositionHandoffs+'。');
 table(['路径','完整转交次数','归宿'],s.consumers.map(f=>[code(f.file),f.forwards.length,categoryReason({path:f.file,category:'product'})]));
}
lines.push('名为 game/controller/runtime/context/registry/state/this 等的启发式裸转交全部记录于 '+code('namedTransferCandidates')+'，和真正 class symbol 清单分别读。方法的窄 owner 绑定、合法组合交换、内部 this 与不必要的整对象 forward 不等同。','');
lines.push('### 非 TS 源文件单独计量（不纳入 TS SCC 和规模目标）','');
table(['扩展名','src 文件数','字节数','文本≥600 行路径'],Object.entries(r.nonTs).sort().map(([k,v])=>[k,v.count,v.bytes,v.textReview.map(f=>code(f.path)+' ('+f.lines+')').join('；')||'无']));
lines.push('另有全 tracked 非 TS 顶层/扩展名数量于 '+code('trackedNonTs')+'，包括 docs / ai / script / data，非编译输入或图形/字体资源单独治理。','');
fs.mkdirSync(path.dirname(dest),{recursive:true});
fs.writeFileSync(dest,lines.join('\n').trimEnd()+'\n');
