"""Build / verify the AC knowledge-graph candidate. Never edit the registered GALHCG database."""
from __future__ import annotations
import argparse, collections, csv, hashlib, json, re, sqlite3, subprocess, tempfile
from pathlib import Path
HERE=Path(__file__).resolve().parent
ROOT=HERE.parents[2]
PID='aronaclicker'
CODE={'.ts','.mts','.tsx','.cts','.mjs','.cjs','.js','.jsx','.py','.css','.scss','.html','.vue','.rs','.ps1','.psm1','.cmd','.bat','.sh','.sql','.c','.h','.cpp','.cs','.yaml','.yml'}
OWN=HERE.relative_to(ROOT).as_posix()+'/'
D=json.dumps
def git(*args): return subprocess.check_output(['git','-C',str(ROOT),*args]).decode('utf8')
def txt(p): return (ROOT/p).read_text('utf-8-sig')
def outj(file,x): (HERE/file).write_text(D(x,ensure_ascii=False,indent=1)+'\n',encoding='utf8')
def getj(file): return json.loads((HERE/file).read_text('utf8'))
def rows(file):
 for line in (HERE/file).read_text('utf-8-sig').splitlines():
  if line.strip() and not line.startswith('#'): yield line
def database(path):
 con=sqlite3.connect(path.resolve().as_uri()+'?mode=ro',uri=True);con.row_factory=sqlite3.Row;con.execute('begin')
 return con
def graph_snapshot(con):
 where=" where n.project_id=?"
 nodes={r['name']:dict(type=r['type'],parent=r['parent'],summary=r['summary'],aliases=json.loads(r['aliases_json'])) for r in con.execute("select n.*,p.name as parent from nodes n left join nodes p on n.parent_id=p.node_id"+where,(PID,))}
 sources={(r['name'],r['path']):dict(roles=json.loads(r['roles_json']),symbols=json.loads(r['symbols_json']),note=r['note']) for r in con.execute("select n.name,s.* from sources s join nodes n on n.node_id=s.node_id"+where,(PID,))}
 edges={(r['a'],r['relation'],r['b']):r['note'] for r in con.execute("select n.name as a,b.name as b,r.* from relations r join nodes n on n.node_id=r.source_id join nodes b on b.node_id=r.target_id"+where,(PID,))}
 return nodes,sources,edges
def inventory():
 paths=sorted(set(x for x in git('ls-files','-co','--exclude-standard','-z').split('\0') if x))
 files=[]; exclusions=[]
 for p in paths:
  if p.startswith(OWN): continue # atlas is its own deliverable, not game or pre-existing tests
  if not (ROOT/p).is_file(): exclusions.append((p,'当前树中不存在'));continue
  if p.startswith('tools/node-graph-ui-demo/'):exclusions.append((p,'独立历史原型（不映射）'));continue
  if Path(p).suffix in CODE or p in {'package.json','tsconfig.json','src/data-services/datapack/explicit-order.json'}: files.append(p)
  elif p.startswith(('datapack/','datapack-dev/','src/arona-clicker/content/base-pack/','src/ui/development/area-map-demo/')): exclusions.append((p,'内容数据/发行资料/资源'))
  elif p.endswith('.gen.json'):exclusions.append((p,'自动生成的 Schema；映射生成入口'))
  elif p.startswith('ai/archive/'):exclusions.append((p,'封存历史'))
  elif p.endswith('.md'):exclusions.append((p,'文档'))
  else:exclusions.append((p,'非代码：配置、锁定文件、媒体、补丁或其他资料'))
 return files,exclusions
def scope(p):
 if p.startswith('tests/'):return '自动化测试或夹具'
 if p.startswith(('scripts/browser/','scripts/check-browser','scripts/fixtures/')):return '浏览器探针或夹具'
 if p.startswith('scripts/') or '/' not in p and p!='index.html' or p=='src/vite-env.d.ts':return '工程工具、配置或声明'
 if p.startswith(('src/ui/development/','src/data/','src/arona-clicker/content/gameplay-b/')) or p in {'src/main.ts','index.html'}:return '开发、内容作者源或诊断入口'
 if p.startswith('src/arona-clicker/content/'):return '内置游戏内容/定义构造'
 return '游戏与编辑器源码'
def anchor(p,body):
 if p.endswith(('.ts','.mts','.mjs')):
  for rx in (r'^export (?:abstract |async )?(?:class|function|const|enum)\s+[\w$]+',r'^export (?:interface|type)\s+[\w$]+',r"^\s*(?:describe|suite|test|it)\(\s*['\x22][^'\x22\n]{2,95}"):
   m=re.search(rx,body,re.M)
   if m:return m.group().strip()
 return ''
def mkmap(role,symbols,note):return {'roles':[role],'symbols':symbols,'note':note}
def tab(name,header,rows_):
 with (HERE/name).open('w',encoding='utf-8-sig',newline='') as f:
  w=csv.writer(f,delimiter='\t',lineterminator='\n');w.writerow(header);w.writerows(rows_)
def validate_structure(nd,mp,ed):
 for n,v in nd.items():
  p=v['parent'];seen={n}
  while p:
   if p not in nd or p in seen:raise ValueError(('bad parent',n,p))
   seen.add(p);p=nd[p]['parent']
 for (n,p),v in mp.items():
  if n not in nd or nd[n]['type']!='Concept' or not (ROOT/p).is_file(): raise ValueError(('bad source',n,p))
  body=txt(p)
  for sym in v['symbols']:
   if sym not in body:raise ValueError(('bad symbol',n,p,sym))
 for a,r,b in ed:
  if a not in nd or b not in nd or a==b:raise ValueError(('bad edge',a,b))
def build(dbfile):
 con=database(dbfile)
 proj=con.execute('select root,revision from projects where project_id=?',(PID,)).fetchone()
 if not proj or Path(proj['root']).resolve()!=ROOT or proj['revision']!=33:raise ValueError('基线已变更；先复核，不自动套用 r33 决议。')
 nd,original,ed=graph_snapshot(con);con.close()
 import copy
 oldnd,olded=copy.deepcopy(nd),dict(ed)
 initialnames=set(nd);oldproof=[];mp={};oldpaths=set()
 for (n,p),v in original.items():
  oldpaths.add(p)
  if not (ROOT/p).is_file():
   oldproof.append([n,p,'路径已不存在',','.join(v['symbols'])]);continue
  body=txt(p); kept=[s for s in v['symbols'] if s in body]; lost=[s for s in v['symbols'] if s not in body]
  if lost:oldproof.append([n,p,'旧定位已移除，保留可核对的定位' if kept else '旧定位全部失效，去掉旧映射并重新确定入口',' / '.join(lost)])
  if lost and not kept:continue
  mp[n,p]={**v,'roles':list(v['roles']),'symbols':kept,'note':('原图的此处阅读入口仍含列出的字面定位；具体职责见当前卡片。' if lost else v['note'])}
 before_count=len(ed); fixes=[
 ('Runtime Reconstruction','Registry','内容准备和安装使用 Registry 校验、绑定有效声明；构建候选不表示已发布。'),
 ('Runtime Reconstruction','Runtime Rollback','宿主先准备候选并在失败时释放候选；成功发布与候选的清理是不同边界。'),
 ('Shop Settlement','StateMutationService','商店通过变更端口的 commitShopSettlement 记录实际扣款与交付。')]
 for a,b,note in fixes:
  for k in list(ed):
   if k[0]==a and k[2]==b or k[1]=='related_to' and {k[0],k[2]}=={a,b}:ed[k]=note
 for n,v in list(nd.items()):
  if v['type']=='Module': v['summary']='「'+n+'」模块'+v['summary'].rstrip('。')+'。'
  elif v['type']=='Concept':v['summary']=''
 rules=[]; evidence=[]
 for file in ('specific-rules.txt','semantic-rules.txt'):
  for line in rows(file):
   parts=line.split('|',4);kind,n,parent,summary=parts[:4]
   if n not in nd:nd[n]={'type':{'M':'Module','C':'Concept'}[kind],'parent':parent or None,'aliases':[],'summary':summary}
   elif not any(name==n for name,_ in rules):nd[n]['summary']=summary
   if kind=='C':rules.append((n,re.compile(parts[4])))
 for line in rows('restated-concepts.txt'):
  n,s=line.split('|',1)
  if not nd[n]['summary']:nd[n]['summary']=s
 if any(not v['summary'] for v in nd.values()):raise ValueError('missing summary')
 files,excluded=inventory();owner={};tsv=[];digest=hashlib.sha256()
 for p in files:
  matches=[n for n,rx in rules if rx.search(p)]
  if not matches:raise ValueError(('未分类源码',p))
  n=owner[p]=matches[0];raw=(ROOT/p).read_bytes(); body=raw.decode('utf-8-sig'); digest.update(p.encode()+b'\0'+hashlib.sha256(raw).digest())
  sym=anchor(p,body);s=scope(p)
  role=('test' if s in ('自动化测试或夹具','浏览器探针或夹具') else 'contract' if '/contracts/' in p or p.endswith(('.d.mts','.d.ts')) else 'implementation')
  v=mp.get((n,p))
  if not v:mp[n,p]=mkmap(role,[sym] if sym else [],'主责导航。'+n+' 的文件入口；归类依据为职责及实际路径。')
  elif role not in v['roles']: v['roles'].append(role)
  tsv.append((s,n,p,sym,hashlib.sha256(raw).hexdigest()))
 # Relocate lost anchors to actual interfaces rather than editing merely by filename.
 for line in rows('source-repairs.txt'):
  n,p,s,note=line.split('|',3)
  if s not in txt(p):raise ValueError(('过时修复',p,s))
  val=mp.setdefault((n,p),mkmap('implementation',[],note))
  if s not in val['symbols']:val['symbols'].append(s)
  val['note']=note
 for line in rows('verified-edges.txt'):
  a,b,r,p,s,desc=line.split('|',5)
  if s not in txt(p):raise ValueError(('过时链路',p,s))
  ed[a,r,b]=desc;evidence.append((a,r,b,p,s,desc))
 from project_preview.filesystem import ProjectFiles
 from project_preview.codegraph.paths import resolve_path
 from project_preview.codegraph.store import CodeGraphError
 pf=ProjectFiles(ROOT);blocked={}
 for p in sorted({p for n,p in mp}):
  try:resolve_path(pf,p)
  except CodeGraphError as e:
   if e.code!='path_excluded':raise
   blocked[p]=e.code
 for key in [k for k in mp if k[1] in blocked]: del mp[key]
 tab('native-exceptions.tsv',['主责概念','源码路径','服务返回'],[(owner[p],p,c) for p,c in sorted(blocked.items())])
 for n in sorted({owner[p] for p in blocked}):
  mp[n,OWN+'native-exceptions.tsv']=mkmap('documentation',[], 'GALHCG 按工程忽略规则拒绝直接映射部分正式测试。此清单保留其真实路径与主责，不修改工程规则。')
 validate_structure(nd,mp,ed)
 orphan=[n for n,v in nd.items() if v['type']=='Concept' and not any(k[0]==n for k in mp)]
 if orphan:raise ValueError(('无映射概念',orphan))
 graph={'format':'galhcg-native-edits/1','project':PID,'baseline_graph_revision':33,'code_commit':git('rev-parse','HEAD').strip(),'inventory_sha256':digest.hexdigest(),'changes':[]}
 ops=graph['changes']; done=set()
 def add(n):
  if n in done:return
  v=nd[n];parent=v['parent']
  if parent:add(parent)
  ops.append({'op':'create','name':n,'type':v['type'],'summary':v['summary'],**({'parent':parent} if parent else {}),**({'aliases':v['aliases']} if v['aliases'] else {})});done.add(n)
 for n in nd:add(n)
 for (a,r,b),note in sorted(ed.items()):ops.append({'op':'link','from':a,'relation':r,'to':b,'note':note})
 for (n,p),fields in sorted(mp.items()):ops.append({'op':'map','name':n,'path':p,**fields})
 outj('graph.json',graph)
 # Native, additive update for exactly the old r33 state. Never sent to the live service here.
 delta=[]
 for ch in ops:
  act=ch['op']
  if act=='create':
   n=ch['name']
   if n not in oldnd:delta.append(ch);continue
   old,new=oldnd[n],nd[n]
   if old['parent']!=new['parent']:delta.append(dict(op='move',name=n,parent=new['parent']))
   updates={k:new[k] for k in ('summary','aliases') if old[k]!=new[k]}
   if updates:delta.append(dict(op='update',name=n,**updates))
  elif act=='link':
   if olded.get((ch['from'],ch['relation'],ch['to']))!=ch.get('note',''):delta.append(ch)
  elif act=='map':
   if original.get((ch['name'],ch['path']))!=mp[ch['name'],ch['path']]:delta.append(ch)
 for n,p in sorted(set(original)-set(mp)):delta.append(dict(op='unmap',name=n,path=p))
 outj('updates-r33.json',{'project':PID,'base_revision':33,'code_commit':graph['code_commit'],'changes':delta})

 tab('files.tsv',['范围','主责概念','仓库相对路径','首个可查声明或测试名（如有）','工作树内容 SHA-256'],tsv)
 tab('exclusions.tsv',['仓库相对路径','原因'],excluded)
 tab('old-anchor-changes.tsv',['原图概念','旧路径','处置','失效定位'],oldproof)
 tab('flows.tsv',['消费者','关系','被依赖者','证据路径','可查字面量','含义'],evidence)
 outj('coverage.json',{'commit':graph['code_commit'],'source_set_sha256':digest.hexdigest(),'tracked_or_unignored_considered':len(files)+len(excluded),'files_with_one_primary_owner':len(owner),'scope':dict(collections.Counter(scope(p) for p in files)),'excluded':dict(collections.Counter(c for _,c in excluded)),'original_nodes_retained':len(initialnames),'nodes':len(nd),'modules':sum(v['type']=='Module' for v in nd.values()),'concepts':sum(v['type']=='Concept' for v in nd.values()),'old_relations':before_count,'relations':len(ed),'curated_edge_evidence':len(evidence),'old_path_mappings':len(original),'old_distinct_paths':len(oldpaths),'source_mappings':len(mp),'distinct_mapped_paths_including_evidence':len({p for n,p in mp}),'code_paths_mapped_directly':len(set(files)&{p for n,p in mp}),'service_excluded_tracked_tests':len(blocked),'delta_operations':len(delta),'old_gone_paths':sorted(x for x in oldpaths if not (ROOT/x).is_file()),'repaired_outdated_literal_count':sum(len(r[3].split(' / ')) for r in oldproof if r[2]!='路径已不存在'),'files_without_owner':[],'duplicate_primary_owners':[],'orphan_concepts':orphan})
 print(D(getj('coverage.json'),ensure_ascii=False))
def check_inventory(graph):
 files,ex=inventory()
 with (HERE/'files.tsv').open(encoding='utf-8-sig',newline='') as f:manifest=list(csv.DictReader(f,delimiter='\t'))
 mapped=[(r['主责概念'],r['仓库相对路径']) for r in manifest];mp={(r['name'],r['path']) for r in graph['changes'] if r['op']=='map'}
 assert len(files)==len(mapped)==len({p for _,p in mapped}) and set(files)=={p for _,p in mapped} and set(mapped)<=mp|{(r['主责概念'],r['源码路径']) for r in csv.DictReader((HERE/'native-exceptions.tsv').open(encoding='utf-8-sig'),delimiter='\t')},'文件集合漂移或缺失主责映射'
 changed=[r['仓库相对路径'] for r in manifest if hashlib.sha256((ROOT/r['仓库相对路径']).read_bytes()).hexdigest()!=r['工作树内容 SHA-256']]
 if changed:raise ValueError(('源码内容已变化；重新人工复核',changed))
def verify(graph,baseline_db):
 from project_preview.codegraph.store import Store
 from project_preview.codegraph.projects import Projects
 from project_preview.codegraph.protocol import invoke
 check_inventory(graph)
 with tempfile.TemporaryDirectory(prefix='ac-galhcg-check-') as tmp:
  pr=Projects(Store(Path(tmp).resolve()),allowed_roots=(ROOT,));pr.add(PID,ROOT,'AronaClicker · 图谱候选',summary='AronaClicker 把作者声明组合成可采用的游戏内容，并通过实例、领域服务、玩家界面和工作台运行与编辑这些内容。')
  v=0;ops=graph['changes']
  for i in range(0,len(ops),16):
   blk=ops[i:i+16];rr=invoke(pr,'graph_edit',{'project_id':PID,'changes':blk,'revision':v})
   if not rr.get('ok'):raise ValueError(('graph_edit',i,blk[rr.get('operation',0)],rr))
   v=rr['revision']
  probes=[
  ('graph_project',{'workspace_path':str(ROOT)}),
  ('graph_inspect',{'name':'Resource Balances','view':'files'}),
  ('graph_inspect',{'name':'作者候选与有效声明','view':'relations'}),
  ('graph_search',{'target':'graph','query':'离线窗口与压缩收益'}),
  ('graph_inspect',{'view':'files','path':'src/ui/workspace/author-declaration-controls.ts'}),
  ('graph_read',{'path':'src/arona-clicker/state/resource-balances.ts','symbol':'export function resolveResourceAddress','line_count':3})]
  receipts=[]
  for tool,args in probes:
   rr=invoke(pr,tool,args if 'workspace_path' in args else {'project_id':PID,**args})
   if rr.get('ok') is False or 'error' in rr:raise ValueError((tool,args,rr))
   if tool=='graph_inspect' and 'path' in args and '版本选择与写入能力' not in D(rr,ensure_ascii=False):raise ValueError(('反查未命中',rr))
   if tool=='graph_search' and '离线窗口与压缩收益' not in D(rr,ensure_ascii=False):raise ValueError(('搜索未命中',rr))
   receipts.append({'tool':tool,'args':args,'result':rr})
  with pr.store.transaction() as c:
   nd,mp,ed=graph_snapshot(c)
   assert len(nd)==sum(o['op']=='create' for o in ops)
   assert len(mp)==sum(o['op']=='map' for o in ops)
   assert len(ed)==sum(o['op']=='link' for o in ops)
   validate_structure(nd,mp,ed)
   assert not c.execute('pragma foreign_key_check').fetchall()
  report={'mode':'新建临时目录，使用 GALHCG protocol.invoke/graph_edit 真实导入；临时数据库随后删除。','code':graph['code_commit'],'source_set_sha256':graph['inventory_sha256'],'native_batches':(len(ops)+15)//16,'accepted_ops':len(ops),'counts':{'nodes':len(nd),'relations':len(ed),'source_mappings':len(mp)},'foreign_key_check':[],'probes':receipts}
  def canonical(nd,mp,ed):return (nd,mp,{(min(a,b),r,max(a,b)) if r=='related_to' else (a,r,b):v for (a,r,b),v in ed.items()})
  expected=canonical(nd,mp,ed)
  old=database(baseline_db)
  pr2=Projects(Store((Path(tmp)/'r33-update').resolve()),allowed_roots=(ROOT,))
  # Read only AronaClicker from the existing DB. Bootstrap this isolated scratch DB at its real IDs,
  # aliases and reviews, including invalid legacy source locators, to exercise a real upgrade.
  with pr2.store.transaction(write=True) as stage:
   stage.execute('pragma defer_foreign_keys=on')
   for table in ('projects','nodes','relations','sources','project_workspaces'):
    rs=old.execute('select * from '+table+' where project_id=?'+(' order by node_id' if table=='nodes' else ''),(PID,)).fetchall()
    if not rs:continue
    cols=list(rs[0].keys());sql='insert into '+table+'('+','.join(cols)+') values('+','.join('?'*len(cols))+')'
    stage.executemany(sql,[tuple(r) for r in rs])
  old.close()
  before=pr2.get(PID)['revision'];delta=getj('updates-r33.json');assert before==delta['base_revision']
  v2=before;co=delta['changes']
  for i in range(0,len(co),16):
   part=co[i:i+16];q=invoke(pr2,'graph_edit',{'project_id':PID,'changes':part,'revision':v2})
   if not q.get('ok'):raise ValueError(('旧库隔离升级',i,q))
   v2=q['revision']
  with pr2.store.transaction() as c:
   actual=canonical(*graph_snapshot(c))
   for a,b in zip(actual,expected):
    if a!=b:raise ValueError(('隔离升级与全量不一致',[(k,a.get(k),b.get(k)) for k in a.keys()|b.keys() if a.get(k)!=b.get(k)][:3]))
   assert not c.execute('pragma foreign_key_check').fetchall()
  report['r33_upgrade']={'from':before,'result_revision':v2,'native_batches':(len(co)+15)//16,'operations':len(co),'same_nodes_relations_and_maps_as_full_import':True,'live_store_written':False}
  outj('native-verification.json',report);print('native check OK',v,len(ops),len(receipts),'r33 update',v2,len(co))
if __name__=='__main__':
 pa=argparse.ArgumentParser(__doc__);pa.add_argument('operation',choices=['build','verify','check']);pa.add_argument('--baseline-db',type=Path,default=Path.home()/'.galhcg-codegraph'/'codegraph.sqlite3');args=pa.parse_args()
 if args.operation=='build':build(args.baseline_db)
 elif args.operation=='verify':verify(getj('graph.json'),args.baseline_db)
 else: check_inventory(getj('graph.json'));print('主责与源码指纹一致')
