"""Produce the reading edition from the native graph; no database writes."""
from pathlib import Path
import json,csv,collections
from urllib.parse import quote
D=Path(__file__).resolve().parent
changes=json.loads((D/'graph.json').read_text('utf8'))['changes']
nodes={o['name']:o for o in changes if o['op']=='create'}
under=collections.defaultdict(list);mapped=collections.defaultdict(list);edges=collections.defaultdict(list);incoming=collections.defaultdict(list);owners=collections.Counter()
with (D/'files.tsv').open(encoding='utf-8-sig') as f:
 for r in csv.DictReader(f,delimiter='\t'):owners[r['主责概念']]+=1
for n,v in nodes.items():under[v.get('parent')].append(n)
for o in changes:
 if o['op']=='map':mapped[o['name']].append(o)
 if o['op']=='link':
  edges[o['from']].append((o['relation'],o['to']))
  if o['relation']=='related_to':edges[o['to']].append((o['relation'],o['from']))
  if o['relation']=='depends_on':incoming[o['to']].append(o['from'])
out=['# AronaClicker 模块、子模块与概念卡片','', '本页由当前候选图直接生成。**主责文件数**来自逐文件唯一归属；**证据入口数**是 GALHCG 的多对多映射数。主责为零而有证据的概念是另一种业务阅读切面，不是没有实现。只需定位某一个文件时，请在 [files.tsv](files.tsv) 中搜索完整相对路径。','']
def item(n,d):
 v=nodes[n];level='Module'==v['type']
 # No heading deeper than H5; concept cards stay one paragraph.
 if level:
  out.extend(['#'*min(d+2,5)+' '+n,'',v['summary'],''])
 else:
  out.extend(['**'+n+'**（主责 '+str(owners[n])+'，证据入口 '+str(len(mapped[n]))+'）：'+v['summary'],''])
  def rank(o):
   p=o['path']; return (not bool(o['symbols']), '主责导航。'==o.get('note','')[:5], 'test' in o['roles'], 'contract' in o['roles'], len(p),p)
  links=[]
  for o in sorted(mapped[n],key=rank)[:2]:
   p=o['path'];links.append('['+p+'](../../../'+quote(p,safe='/')+')'+(' · '+chr(96)+o['symbols'][0].replace(chr(96),'')+chr(96) if o['symbols'] else ''))
  if links:out.extend(['可从这里核对：'+'；'.join(links)+'。',''])
  directions=['依赖：'+b if r=='depends_on' else '相关：'+b for r,b in sorted(edges[n])[:3]]
  if incoming[n]:directions+=['消费者：'+'、'.join(sorted(incoming[n])[:3])]
  if directions:out.extend(['；'.join(directions)+'。',''])
 for child in sorted(under[n],key=lambda c:(nodes[c]['type']!='Module',c.casefold())):item(child,d+1)
for n in sorted(under[None]):item(n,0)
(D/'catalog.md').write_text('\n'.join(out)+'\n',encoding='utf8')
