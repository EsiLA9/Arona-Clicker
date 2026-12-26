import type { NextPageRefresh, NextPagePart } from '../../workspace/game-page-contracts';
import type { UIContext } from '../../runtime/context';
import type { AchievementViewItem } from '../../../arona-clicker/read-model/achievement-view';
import type { CommerceHistoryEntry,CommerceLedgerRow } from '../../../arona-clicker/contracts/economy/commerce-history';
import { groupRecordAchievements,recordCounts } from './service-workspace';
import { renderNextGameHud } from './next-game-hud';
import {captureNextScrolls,restoreNextScrolls,createNextScrollMemory,nextScrollOwner} from '../../workspace/next-scroll';
import { patchEditorDOM } from '../../workspace/editor-dom';
import { passiveCollectionGroups,collectStats,groupCard } from '../inventory/collection';
import { playerCharacterCollection,renderCurrentCharacterStats,renderHistoricalCharacterStats } from '../character/character-history';
import { describeWearableBenefits } from '../inventory/wearable-benefits';
import { legacyGroupSlots } from '../../../engine/theme-next/palette-document';
import { renderAvatarSvg } from '../../presentation/avatar-renderer';
import { characterFacts } from '../../presentation/character-facts';
import { buildNextCollectedAvatarStack,type NextPageVisualModel,type NextVisualStack } from '../world/next-visual-layers';
import { renderNextItemTile } from '../inventory/next-item-grid';
import { accountLabel,actualCharges } from '../../controller/commerce-feedback';

const categories={overview:'总览',achievements:'区域成就',stories:'闲聊收集',groups:'色彩组',equipments:'装备图鉴',characters:'角色收藏',commerce:'交易记录'} as const;
type Category=keyof typeof categories;
const categoryAvailable=(ctx:UIContext,category:Category):boolean=>category!=='characters'||ctx.game.registry.characterVariants.size>0;
type Scope='all'|'current';
type Browser={owner:string;category:Category;scopes:Partial<Record<Category,Scope>>;selected:Map<string,string>;variants:Map<string,string>;scroll:Map<string,number>};
const memory=new WeakMap<UIContext['game'],Browser>();
const scrollMemory=createNextScrollMemory<UIContext['game']>();
const owner=(ctx:UIContext)=>ctx.game.state.progressId;
function browser(ctx:UIContext):Browser{
  const id=owner(ctx),old=memory.get(ctx.game);
  const scroll=scrollMemory(ctx.game,nextScrollOwner(ctx.game));
  if(old?.owner===id){old.scroll=scroll;if(!categoryAvailable(ctx,old.category))old.category='overview';return old;}
  const value:Browser={owner:id,category:'overview',scopes:{},selected:new Map(),variants:new Map(),scroll};
  memory.set(ctx.game,value);return value;
}
function scopeOf(b:Browser):Scope{return b.scopes[b.category]??'all';}
function key(ctx:UIContext,b:Browser):string{return JSON.stringify([b.category,scopeOf(b),b.category==='stories'||scopeOf(b)==='current'?ctx.game.state.worldProgressId:null]);}
export function recordsWorldName(ctx:UIContext):string{return ctx.view.activeInit?ctx.nameOf('init',ctx.view.activeInit):'尚未进入世界线';}
const button=(ctx:UIContext,label:string,attrs:string,selected=false)=>'<button type="button" class="next-records-row" '+attrs+' aria-pressed="'+selected+'">'+label+'</button>';
const empty=(message:string)=>'<p class="next-records-empty">'+message+'</p>';
const selectedId=(ctx:UIContext,b:Browser,ids:readonly string[])=>{
  const k=key(ctx,b),old=b.selected.get(k);
  if(old&&ids.includes(old))return old;
  b.selected.delete(k);return undefined;
};
function nameForCommerce(ctx:UIContext,item:CommerceHistoryEntry):string{
  const d=item.display;
  switch(d.kind){
    case 'init.purchase':return '解锁 · '+ctx.nameOf('init',d.initId);
    case 'shop.checkout':return '购买 · '+(ctx.game.registry.shops.get(d.shopId)?.name??'原商店已不在当前内容中');
    case 'gacha.pull':return '招募 · '+(ctx.game.registry.gachaPools.get(d.poolId)?.name??'原卡池已不在当前内容中');
    case 'character.breakthrough':return '突破 · '+ctx.nameOf('variant',d.variantId);
  }
}
const ledgerOf=(item:CommerceHistoryEntry):readonly CommerceLedgerRow[]=>item.display.kind==='gacha.pull'?item.display.pulls.flatMap(p=>p.ledger):item.display.ledger;
const cost=(ctx:UIContext,item:CommerceHistoryEntry)=>actualCharges(ctx,ledgerOf(item).map(row=>({account:row.account,debit:row.charged})));
const summary=(ctx:UIContext,item:CommerceHistoryEntry)=>item.display.kind==='gacha.pull'?item.display.pulls.length+'/'+item.display.requested+' 抽 · 实付 '+cost(ctx,item):'实付 '+cost(ctx,item);
function history(ctx:UIContext,scope:Scope){
  const rows=ctx.game.getRecentCommerce(),world=ctx.game.state.worldProgressId;
  return [...rows].reverse().filter(row=>scope==='all'||!!world&&row.worldProgressId===world);
}
function recordScope(ctx:UIContext,row:CommerceHistoryEntry):string{
  return row.worldProgressId===null?'未关联世界轮次':row.worldProgressId===ctx.game.state.worldProgressId?'当前轮次':'其他轮次';
}
function renderHistory(ctx:UIContext,rows:readonly CommerceHistoryEntry[],selected?:string,recent=false):string{
  const e=ctx.escapeHtml;
  return rows.map(row=>button(ctx,'<strong>'+e(nameForCommerce(ctx,row))+'</strong><small>'+e(summary(ctx,row))+' · '+recordScope(ctx,row)+'</small>',
      'data-ui-key="commerce:'+e(row.operationId)+'" '+(recent?'data-next-records-recent':'data-next-records-select')+'="'+e(row.operationId)+'"',selected===row.operationId)).join('')||empty('尚无保留的交易回执。');
}
const units=(value:{units:string;scale:number})=>{
  const raw=value.units,negative=raw.startsWith('-'),n=(negative?raw.slice(1):raw).padStart(value.scale+1,'0');
  return (negative?'−':'')+(value.scale?n.slice(0,-value.scale)+(n.slice(-value.scale).replace(/0+$/,'')?'.'+n.slice(-value.scale).replace(/0+$/,''):''):n);
};
function renderReceipt(ctx:UIContext,row:CommerceHistoryEntry):string{
  const e=ctx.escapeHtml,d=row.display;
  const ledger=(records:readonly CommerceLedgerRow[])=>records.map(line=>'<li><strong>'+e(accountLabel(ctx,line.account))+' · '+(line.account.scope==='global'?'全局':'世界轮次')+'</strong><small>扣款 '+e(units(line.charged))+' · 到账 '+e(units(line.delivered))+' · 最终 '+e(units(line.after))+'</small>'+
    (line.reactions.length?'<small>另有规则联动 '+line.reactions.length+' 次</small>':'')+(line.diagnostic?'<small>部分变化无法准确归因</small>':'')+'</li>').join('');
  let details='';
  if(d.kind==='gacha.pull')details=d.pulls.map(p=>'<section class="next-records-card"><h3>'+e(ctx.nameOf('variant',p.variantId))+'</h3><p>'+(p.duplicate?'重复获得 · '+p.shards+' 碎片':'首次获得')+'</p><ul class="next-records-ledger">'+ledger(p.ledger)+'</ul></section>').join('');
  else {
    if(d.kind==='shop.checkout')details='<ul class="next-records-ledger">'+d.lines.map(line=>'<li>'+e(ctx.game.registry.shops.get(d.shopId)?.entries.find(entry=>entry.id===line.entryId)?.name??'已购买条目')+' × '+line.quantity+'</li>').join('')+'</ul>';
    if(d.kind==='character.breakthrough')details='<p>星级 '+d.starsBefore+' → '+d.starsAfter+' · 消耗 '+d.spentFragments+' 碎片</p>';
    details+='<ul class="next-records-ledger">'+ledger(d.ledger)+'</ul>';
  }
  return '<section class="next-records-card"><h2>'+e(nameForCommerce(ctx,row))+'</h2><p>'+e(summary(ctx,row))+'</p><small>'+recordScope(ctx,row)+'</small></section>'+details;
}
function avatar(ctx:UIContext,id:string,part:string,stack:NextVisualStack|undefined):string{
  const facts=characterFacts(ctx.game,{kind:'variant',id},'collected'),e=ctx.escapeHtml;
  if(facts?.avatarColors)return '<span class="next-records-avatar">'+renderAvatarSvg(facts.avatarColors.composition,facts.avatarColors.colors,64)+'</span>';
  return '<span class="next-records-avatar next-area-image-slot"'+(stack?' data-next-image-part="'+e(part)+'" data-next-image-entity="variant:'+e(id)+'" data-next-image-fallback="initial"':'')+'><span data-next-image-placeholder>'+e(facts?.name.slice(0,1)??'？')+'</span></span>';
}
const selectedVariant=(b:Browser,row:ReturnType<typeof playerCharacterCollection>[number])=>row.variants.find(v=>v.id===b.variants.get(row.id))??row.variants[0];
const portraitPart=(id:string,detail=false)=>(detail?'records-portrait-detail:':'records-portrait:')+id;
const parts=['left','center','right'] as const;
function project(ctx:UIContext,b:Browser,requested:readonly NextPagePart[]=parts,selectionOnly=false){
  const e=ctx.escapeHtml,s=scopeOf(b);
  let center='',right='',selectionPresent=!selectionOnly,sources:NextVisualStack[]=[];
  const list=requested.includes('center'),detail=requested.includes('right');
  if(!list&&!detail)return {center,right,sources,selectionPresent};
  const selected=b.selected.get(key(ctx,b));
  // Only explicit selection of a live control may bypass list membership.
  // Unknown changes always validate the selected ID against the current view.
  const chosen=(ids:()=>readonly string[])=>selectionOnly?selected:selectedId(ctx,b,ids());
  const select=(id:string,content:string)=>button(ctx,content,'data-ui-key="record:'+e(id)+'" data-next-records-select="'+e(id)+'"',b.selected.get(key(ctx,b))===id);
  const statistic=(id:string,label:string,value:number,category?:Category)=>'<div data-ui-key="'+id+'"><dt>'+label+'</dt><dd data-records-count="'+id+'"'+(id==='students'?' data-records-character-count':'')+'>'+e(ctx.formatNumber(value))+'</dd>'+(category&&categoryAvailable(ctx,category)?'<button type="button" data-next-records-category="'+category+'">查看 ›</button>':'')+'</div>';
  if(b.category==='overview'){
    if(list){
      const items=ctx.game.getAchievementView(),done=items.filter(x=>x.completed).length;
      const counts=recordCounts(ctx);
      center='<section class="next-records-card"><h2>实际进度</h2><dl class="next-records-stats">'+statistic('students','曾获角色（全局）',counts.find(row=>row.id==='students')?.value??0,'characters')+statistic('discovered','已发现区域成就',items.length,'achievements')+statistic('completed','已完成区域成就',done,'achievements')+'</dl></section>'+
      '<section class="next-records-card"><h2>已装载内容</h2><p>内容规模，不等于收集进度。</p><dl class="next-records-stats">'+counts.filter(row=>row.id!=='students').map(row=>statistic(row.id,row.label,row.value)).join('')+'</dl></section>';
    }
    if(detail)right='<h2>近期保留的活动</h2><p class="next-records-note">按已保存的交易先后排列；每种交易仅保留最后一笔，没有日期记录。</p>'+renderHistory(ctx,history(ctx,'all'),undefined,true);
  }else if(b.category==='achievements'){
    const items=ctx.game.getAchievementView().filter(row=>s==='all'||row.initId===ctx.view.activeInit);
    const id=chosen(()=>items.map(row=>row.id)),selected=detail?items.find(row=>row.id===id):undefined;
    if(selectionOnly)selectionPresent=!!selected;
    if(list){center=[...groupRecordAchievements(items)].map(([groupKey,g])=>'<section class="next-records-group" data-ui-key="'+e(groupKey)+'" data-achievement-group data-achievement-init="'+e(g.initId)+'" data-achievement-area="'+e(g.areaId)+'"><h3>'+e(ctx.nameOf('init',g.initId))+' · '+e(ctx.nameOf('area',g.areaId))+'</h3>'+g.items.map(item=>achievementRow(ctx,item,id)).join('')+'</section>').join('')||'<p class="next-records-empty" data-achievement-empty-state data-achievement-empty>目前没有已发现的区域成就。到访相关区域后，成就会出现在这里。</p>';
    center='<div data-achievement-groups>'+center+'</div>';}
    if(detail)right=selected?'<section class="next-records-card"><h2>'+e(selected.title)+'</h2><p>'+e(selected.clue)+'</p><p>奖励说明：'+e(selected.rewardDescription)+'</p>'+achievementProgress(ctx,selected)+'</section>':empty('选择一项已发现的成就，查看线索和奖励。');
  }else if(b.category==='stories'){
    const grouped=list||!selectionOnly?passiveCollectionGroups(ctx):undefined;
    const collected=grouped?.collected??collectStats(ctx);
    const groups=grouped?.groups??[],entries=groups.flatMap(g=>g.entries);
    const id=chosen(()=>entries.map(row=>row.id)),entry=detail?(selectionOnly&&id?ctx.game.registry.passiveStories.get(id):entries.find(row=>row.id===id)):undefined;
    if(selectionOnly)selectionPresent=!!entry;
    if(list)center=groups.map(g=>'<section class="next-records-group" data-ui-key="pool:'+e(g.id)+'"><h3>'+e(g.name)+' <small>'+ (g.available?'可触发':'未解锁')+'</small></h3>'+g.entries.map(row=>select(row.id,'<strong>'+e(ctx.nameOf('story',row.storyId))+'</strong><small>'+((collected.get(row.id)?.count??0)>0?'已收集 ×'+collected.get(row.id)!.count:'未收集')+'</small>')).join('')+'</section>').join('')||empty('当前没有已声明的闲聊条目。');
    if(detail)right=entry?'<section class="next-records-card"><h2>'+e(ctx.nameOf('story',entry.storyId))+'</h2><p>当前世界轮次 · '+(collected.get(entry.id)?.count??0)+' 次已收集</p>'+((collected.get(entry.id)?.count??0)>0&&entry.publicDescription?'<p>'+e(entry.publicDescription)+'</p>':'')+'<p>'+ (entry.activation.kind==='random'?'随机闲聊':'好感／角色阶段')+'</p></section>':empty('选中闲聊条目查看收集情况。');
  }else if(b.category==='groups'){
    const rows=list||!selectionOnly?ctx.game.colorSystem.getAllGroups():[],id=chosen(()=>rows.map(row=>row.id)),row=detail?(selectionOnly&&id?ctx.game.colorSystem.getGroup(id):rows.find(row=>row.id===id)):undefined;
    if(selectionOnly)selectionPresent=!!row;
    if(list)center='<div class="next-item-grid">'+rows.map(g=>renderNextItemTile(ctx,{key:'group:'+g.id,pieceId:'record-group:'+g.id,name:g.name,quantity:ctx.game.colorSystem.isGroupOwned(ctx.game.state,g.id)?'已收集':'未解锁',selected:g.id===id,art:'<span class="next-records-avatar">'+renderAvatarSvg(g.compositionType,legacyGroupSlots(g).map(x=>x.color),64)+'</span>',actionAttrs:'data-next-records-select="'+e(g.id)+'"'})).join('')+'</div>';
    if(detail)right=row?groupCard(ctx,row):empty('选择色彩组，查看配色和收集状态。');
  }else if(b.category==='equipments'){
    const rows=list||!selectionOnly?[...ctx.game.registry.colorEquipments.values()]:[],owned=new Set(ctx.game.state.equipmentsOwned??[]),id=chosen(()=>rows.map(row=>row.id)),row=detail?(selectionOnly&&id?ctx.game.registry.colorEquipments.get(id):rows.find(row=>row.id===id)):undefined;
    if(selectionOnly)selectionPresent=!!row;
    const art=(id:string)=>{const group=ctx.game.colorEquipmentSystem.groupOf(id);return '<span class="next-records-avatar">'+(group?renderAvatarSvg(group.compositionType,ctx.game.colorEquipmentSystem.avatarColors(id),64):'◇')+'</span>';};
    if(list)center='<div class="next-item-grid">'+rows.map(g=>renderNextItemTile(ctx,{key:'equipment:'+g.id,pieceId:'record-equipment:'+g.id,name:g.name,quantity:owned.has(g.id)?'已收集':'未收集',selected:g.id===id,art:art(g.id),actionAttrs:'data-next-records-select="'+e(g.id)+'"'})).join('')+'</div>';
    if(detail)right=row?'<section class="next-records-card">'+art(row.id)+'<h2>'+e(row.name)+'</h2><p>'+e(row.description??'')+'</p><p>'+e(describeWearableBenefits(ctx,row))+'</p><small>'+ (owned.has(row.id)?'已收集':'未收集')+'</small></section>':empty('选择装备，查看收集状态与用途。');
  }else if(b.category==='characters'){
    const rows=playerCharacterCollection(ctx,selectionOnly?selected:undefined),id=chosen(()=>rows.map(row=>row.id)),row=detail?rows.find(row=>row.id===id):undefined;
    if(selectionOnly)selectionPresent=!!row;
    if(list)center='<div class="next-item-grid">'+rows.map(g=>{
      const v=selectedVariant(b,g),part=portraitPart(v.id),stack=buildNextCollectedAvatarStack(ctx,v.id,part);
      if(stack)sources.push(stack);
      return renderNextItemTile(ctx,{key:'character:'+g.id,pieceId:'record-character:'+g.id,name:g.name,quantity:g.variants.length+' 形态',selected:g.id===id,art:avatar(ctx,v.id,part,stack),actionAttrs:'data-next-records-select="'+e(g.id)+'"'});
    }).join('')+'</div>';
    if(detail&&row){
      const v=selectedVariant(b,row),part=portraitPart(v.id,true),stack=buildNextCollectedAvatarStack(ctx,v.id,part),stats=ctx.game.statsService.characterStatistics('global',{kind:'character',id:row.id});
      if(stack)sources.push(stack);
      right='<section class="next-records-card">'+avatar(ctx,v.id,part,stack)+'<h2>'+e(row.name)+'</h2><p>全局 · 已获得 '+row.variants.length+' 个形态 · '+(stats?.acquisitions??0)+' 次取得</p>'+row.variants.map(x=>button(ctx,e(x.name),'data-next-records-variant="'+e(x.id)+'"',x.id===v.id)).join('')+'<h3>'+e(v.name)+'</h3>'+renderCurrentCharacterStats(ctx,v.id)+'<h3>全局历史</h3>'+renderHistoricalCharacterStats(ctx,v.stats)+'</section>';
    }else if(detail)right=empty(rows.length?'选择已获得的角色，再查看形态。':'尚未获得角色。');
  }else {
    const rows=history(ctx,s),id=chosen(()=>rows.map(row=>row.operationId)),row=detail?rows.find(row=>row.operationId===id):undefined;
    if(selectionOnly)selectionPresent=!!row;
    if(list)center='<p class="next-records-note">每类仅保留最近一次实际提交；此处并非完整账本。</p>'+renderHistory(ctx,rows,id);
    if(detail)right=row?renderReceipt(ctx,row):empty('选择一笔保留回执，查看实际扣款与所得。');
  }
  return {center,right,sources,selectionPresent};
}
function achievementProgress(ctx:UIContext,item:AchievementViewItem):string{
  return item.progress?'<p data-achievement-progress>进度 <span data-achievement-progress-current>'+ctx.escapeHtml(ctx.formatNumber(item.progress.current))+'</span> / <span data-achievement-progress-comparison>'+(item.progress.comparator==='>='?'≥':'&gt;')+'</span> <span data-achievement-progress-target>'+ctx.escapeHtml(ctx.formatNumber(item.progress.target))+'</span></p>':'';
}
function achievementRow(ctx:UIContext,item:AchievementViewItem,id?:string):string{
  const e=ctx.escapeHtml;
  return '<article class="next-records-achievement" data-ui-key="'+e(item.id)+'" data-achievement-id="'+e(item.id)+'">'+button(ctx,'<strong>'+e(item.title)+'</strong><span class="next-records-status'+(item.completed?' is-achieved':'')+'" data-achievement-status>'+(item.completed?'已完成':'未完成')+'</span>'+achievementProgress(ctx,item),'data-next-records-select="'+e(item.id)+'"',id===item.id)+'</article>';
}
function navigation(ctx:UIContext,b:Browser):string{
  const e=ctx.escapeHtml;
  return '<div class="next-records-identity"><small>当前世界线</small><h2 data-records-world>'+e(recordsWorldName(ctx))+'</h2></div><nav aria-label="记录分类">'+Object.entries(categories).filter(([id])=>categoryAvailable(ctx,id as Category)).map(([id,label])=>button(ctx,label,'data-ui-key="records-tab:'+id+'" data-next-records-category="'+id+'"',b.category===id)).join('')+'</nav>'+
    (b.category==='achievements'||b.category==='commerce'?'<h3>查看范围</h3>'+button(ctx,b.category==='achievements'?'全部已发现':'全局保留记录','data-next-records-scope="all"',scopeOf(b)==='all')+button(ctx,b.category==='achievements'?'当前世界线':'当前轮次','data-next-records-scope="current"',scopeOf(b)==='current'):'<p class="next-records-note">'+(b.category==='stories'?'当前世界轮次':b.category==='characters'||b.category==='groups'||b.category==='equipments'?'全局收集记录':'只读档案')+'</p>');
}
const part=(name:string,content:string)=>'<div class="next-records-scroll" data-next-records-part="'+name+'"'+(name==='center'?' data-next-records-scroll':'')+'>'+content+'</div>';
export function renderNextRecordsPage(ctx:UIContext):string{
  const b=browser(ctx),v=project(ctx,b);
  return '<main class="next-area-page next-records" data-game-page="records" data-next-records-view="'+ctx.escapeHtml(key(ctx,b))+'" data-next-records-detail="'+ctx.escapeHtml(detailKey(ctx,b))+'">'+renderNextGameHud('图鉴与统计')+'<div class="next-area-layout next-records-layout"><aside class="next-area-column" data-next-motion-clip="records-left">'+part('left',navigation(ctx,b))+'</aside><section class="next-area-column" data-next-motion-clip="records-center"><header class="next-records-bar" data-next-records-heading>'+categories[b.category]+'</header>'+part('center',v.center)+'</section><aside class="next-area-column" data-next-motion-clip="records-right"><header class="next-records-bar">档案详情</header>'+part('right',v.right)+'</aside></div></main>';
}
export function nextRecordsVisualModel(ctx:UIContext):NextPageVisualModel{
  const b=browser(ctx),sources:NextVisualStack[]=[];
  if(b.category!=='characters')return {sources};
  const rows=playerCharacterCollection(ctx),id=selectedId(ctx,b,rows.map(row=>row.id));
  for(const row of rows){
    const v=selectedVariant(b,row);
    for(const detail of row.id===id?[false,true]:[false]){
      const stack=buildNextCollectedAvatarStack(ctx,v.id,portraitPart(v.id,detail));if(stack)sources.push(stack);
    }
  }
  return {sources};
}
const detailKey=(ctx:UIContext,b:Browser)=>JSON.stringify([key(ctx,b),b.selected.get(key(ctx,b))??null,b.category==='characters'?b.variants.get(b.selected.get(key(ctx,b))??'')??null:null]);
function recordPositionKey(root:HTMLElement,node:HTMLElement):string{
  const name=node.dataset.nextRecordsPart;
  return (name==='left'?'left':name==='right'?root.dataset.nextRecordsDetail:root.dataset.nextRecordsView)+':'+name;
}
function capture(root:HTMLElement,b:Browser,names:readonly (typeof parts)[number][]=parts){
  captureNextScrolls(root,b.scroll,node=>recordPositionKey(root,node),names.map(name=>'[data-next-records-part="'+name+'"]').join(','));
}
function restore(root:HTMLElement,b:Browser,names:readonly (typeof parts)[number][]=parts){
  restoreNextScrolls(root,b.scroll,node=>recordPositionKey(root,node),names.map(name=>'[data-next-records-part="'+name+'"]').join(','),true);
}
export function refreshNextRecordsPage(root:HTMLElement,ctx:UIContext,update:Pick<NextPageRefresh,'parts'|'reason'|'beforeRemove'>):NextPageVisualModel{
  const b=browser(ctx),k=key(ctx,b),switched=root.dataset.nextRecordsView!==k;
  let selectionOnly=!switched&&update.reason==='local-selection';
  // Scoped selection changes are proven by a live delegated action. Any
  // external data event may invalidate both list membership and selection.
  let requested=selectionOnly?update.parts??parts:parts;
  let v=project(ctx,b,requested,selectionOnly);
  // If a displayed control became invalid while an external refresh was
  // pending, do not let a local action preserve the now-stale catalogue.
  if(selectionOnly&&!v.selectionPresent){
    selectionOnly=false;requested=parts;v=project(ctx,b);
  }
  const detail=detailKey(ctx,b);
  capture(root,b,requested);
  root.dataset.nextRecordsView=k;root.dataset.nextRecordsDetail=detail;
  const selected=b.selected.get(k);
  if(selectionOnly&&!requested.includes('center')){
    for(const button of root.querySelectorAll<HTMLElement>('[data-next-records-part="center"] [data-next-records-select]')){
      const pressed=button.dataset.nextRecordsSelect===selected;
      if(button.getAttribute('aria-pressed')!==String(pressed))button.setAttribute('aria-pressed',String(pressed));
      button.closest('.next-item-tile')?.classList.toggle('is-selected',pressed);
    }
  }
  for(const name of requested){
    const node=root.querySelector<HTMLElement>('[data-next-records-part="'+name+'"]');
    if(!node)continue;
    const content=name==='left'?navigation(ctx,b):name==='center'?v.center:v.right;
    const fresh=root.ownerDocument.createElement('div');fresh.innerHTML=part(name,content);
    const next=fresh.firstElementChild as HTMLElement;
    if(selectionOnly&&name==='center'&&b.category==='characters'){
      // A form switch changes just this character's tile artwork and detail.
      const current=[...node.querySelectorAll<HTMLElement>('[data-next-records-select]')]
        .find(button=>button.dataset.nextRecordsSelect===selected)?.closest<HTMLElement>('.next-item-tile');
      const tile=next.querySelector<HTMLElement>('.next-item-tile');
      if(current&&tile){patchEditorDOM(current,tile,update.beforeRemove);continue;}
      // Unexpected DOM: rebuild the full catalogue, not a one-row template.
      const full=project(ctx,b);fresh.innerHTML=part('center',full.center);v=full;
      patchEditorDOM(node,fresh.firstElementChild as HTMLElement,update.beforeRemove);
    }else if(!node.isEqualNode(next))patchEditorDOM(node,next,update.beforeRemove);
  }
  const heading=root.querySelector('[data-next-records-heading]');
  if(heading&&heading.textContent!==categories[b.category])heading.textContent=categories[b.category];
  restore(root,b,requested);
  // The mounted visual runtime retains unchanged stacks by current slot
  // identity. Only return sources produced by the regions actually rendered.
  return {sources:v.sources};
}
export function bindNextRecordsActions(root:HTMLElement,getContext:()=>UIContext,refresh:(parts?:readonly NextPagePart[],reason?:NextPageRefresh['reason'])=>void):()=>void{
  const b=browser(getContext()),life=new AbortController();
  root.addEventListener('click',event=>{
    const target=(event.target as Element).closest<HTMLButtonElement>('button');
    if(!target||!root.contains(target)||target.disabled||!root.isConnected)return;
    const ctx=getContext(),live=browser(ctx);if(live!==b)return;
    const category=target.dataset.nextRecordsCategory as Category|undefined,scope=target.dataset.nextRecordsScope as Scope|undefined;
    const selection=target.dataset.nextRecordsSelect,recent=target.dataset.nextRecordsRecent,variant=target.dataset.nextRecordsVariant;
    if(category&&Object.prototype.hasOwnProperty.call(categories,category)&&categoryAvailable(ctx,category))b.category=category;
    else if(scope==='all'||scope==='current')b.scopes[b.category]=scope;
    else if(recent){b.category='commerce';b.scopes.commerce='all';b.selected.set(key(ctx,b),recent);}
    else if(selection){
      const k=key(ctx,b);
      if(b.selected.get(k)===selection)return;
      b.selected.set(k,selection);refresh(['right'],'local-selection');return;
    }
    else if(variant&&b.category==='characters'){
      const id=b.selected.get(key(ctx,b));if(!id||b.variants.get(id)===variant)return;
      b.variants.set(id,variant);refresh(['center','right'],'local-selection');return;
    }
    else return;
    refresh();
  },{signal:life.signal});
  restore(root,b);
  const mountedPositions={...b,scroll:b.scroll};
  return ()=>{capture(root,mountedPositions);life.abort();};
}
