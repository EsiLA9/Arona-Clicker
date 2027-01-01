import { resolveScheme } from '../../engine/theme-next/scheme';
import { buildNextSchemePaint } from '../presentation/next-native-colors';
import type { UIContext } from '../runtime/context';
import type { EffectivePlayView } from '../../data-services/registry/play-view';
import { renderPlayRoutes,renderPlayCompanions,renderPlayConfrontation,renderPlayPreviewCard,PlaySilhouette, type PlayConfrontationModel } from '../components/world/play-roaming-components';
import { openEditorDialog } from '../components/shared/editor-dialog';
import type { ModalManager } from '../interaction/modal';
import { neoAction } from '../components/shared/neo-controls';
import '../css/play-journey-preview.css';

/** Read-only sample journey; changing stages never calls the game or mutates
 * the authored document. A future actual roaming adapter supplies the same
 * narrow renderer inputs, not these sample values. */
export function openPlayJourneyPreview(ctx:UIContext,modal:ModalManager,view:EffectivePlayView,trigger:HTMLElement,palettePaint:Readonly<Record<string,string>>=buildNextSchemePaint(resolveScheme({}))){
 const e=ctx.escapeHtml;
 const labels=['区域设施','漫游','道中','夜市','对峙','插入剧情','返回区域','通讯录','返回对峙','对峙中断离区'];
 const header=view.slots['center.header'];
 const stages=labels.map((label,i)=>neoAction(ctx,label,'data-play-stage="'+i+'"')).join('');
 const card=renderPlayPreviewCard(ctx,'观察周围');
 let silhouette:PlaySilhouette|undefined;
 const panel=openEditorDialog(modal,{title:'界面旅程 · 隔离预览',panelClass:'play-journey-preview',
  body:'<p>以下为组件样本，不代表正式漫游玩法；没有游戏写操作。</p><nav data-play-preview-stages>'+stages+'</nav><main class="next-area-page" data-play-preview-main><div class="next-area-layout"><aside class="next-area-column"><div class="next-area-hero"><strong>区域主图</strong></div><div data-play-preview-left></div></aside><section class="next-area-column"><div data-play-preview-header></div><div class="play-preview-flow"><div data-play-preview-silhouette aria-hidden="true"></div><div data-play-preview-chat><p>老师：这里先保留一段已有消息。</p><p>学生：好的。</p>'+card+'<p data-play-preview-card-description hidden>普通卡面 · 观察 · 预览详情</p></div></div><div data-play-preview-action></div></section><aside class="next-area-column" data-play-preview-right></aside></div></main><p data-play-preview-source role="status"></p>',
  footer:neoAction(ctx,'关闭','data-modal-action="close"'),onAction:action=>{if(action==='close')modal.close()},onClose:()=>silhouette?.dispose()
 },trigger);
 const query=(name:string)=>panel.querySelector<HTMLElement>('[data-play-preview-'+name+']')!;
 for(const [key,value] of Object.entries(palettePaint))query('main').style.setProperty(key,value);
 silhouette=new PlaySilhouette(query('silhouette'));
 // Explicit synthetic opponent picture for this isolated fixture only.
 const sampleSilhouette='data:image/svg+xml,'+encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="300" height="240" viewBox="0 0 300 240"><circle cx="175" cy="64" r="48" fill="#355678"/><path d="M55 240 Q70 120 175 120 Q255 120 300 240Z" fill="#355678"/></svg>');
 const opponent:PlayConfrontationModel={id:'sample',title:'交流对峙',opponent:{name:'已公开对手',known:true,silhouette:sampleSilhouette},ownMeter:{name:'说服力',value:3,max:5,weights:[0,0,0,1,0,3]},otherMeter:{name:'疑虑',value:4,max:6,weights:[0,0,0,0,1,3]},intent:'提出疑问'};
 const alternate:PlayConfrontationModel={...opponent,id:'sample-other',title:'另一位对手',opponent:{name:'尚未公开',known:false}};
 const rendered=new Map<string,string>();
 const replace=(slot:string,markup:string)=>{if(rendered.get(slot)===markup)return;rendered.set(slot,markup);query(slot).innerHTML=markup};
 const paint=(step:number)=>{
  const roaming=step>=1&&step<=5||step===8,confrontation=step===4||step===5||step===8,contacts=step===7,departed=step===5||step===8,ended=step===6||step===9;
  const left=contacts?'<section class="next-area-places"><h3>通讯录（预览）</h3><p>临时工具前景，保留当前会话</p></section>':roaming?renderPlayRoutes(ctx,{name:step===2?'道中':'移动目标',choices:[{id:'sample-next',label:step>=3?'返回办公区':'下一地点',known:true},{id:'sample-hidden',label:'未公开地点',known:false}]}):'<section class="next-area-places"><h3>'+(step===9?'另一片区域':'当前区域')+'</h3><p>区域设施 · 现有栏位</p></section>';
  const right=contacts?renderPlayCompanions(ctx,[{id:'preview-student',name:'样本学生',present:false}],true):roaming?renderPlayCompanions(ctx,step===1?[]:step===2?[{id:'preview-student',name:'样本学生',present:true},{id:'preview-student-2',name:'同行者二',present:true},{id:'preview-student-3',name:'同行者三',present:true}]:[{id:'preview-student',name:'样本学生',present:!departed}]):'<section class="next-area-places"><h3>生产设施</h3><p>'+ (ended?'最新设施投影 · 样本资源 +1':'当前设施投影')+'</p></section>';
  replace('left',left);
  replace('right',right);
  replace('header',confrontation?renderPlayConfrontation(ctx,step===8?alternate:opponent,step!==5):header.kind==='hidden'?'':'<div class="next-area-chat-title"><strong>'+e(roaming?labels[step]:header.title??'默认区域标题')+'</strong></div>');
  const colors=step===5?buildNextSchemePaint(resolveScheme({local:{id:'preview:story',revision:'1',palette:[],roles:{primary:{kind:'literal',hex:'#262e48'},bg:{kind:'literal',hex:'#182033'},panel:{kind:'literal',hex:'#26364b'},text:{kind:'literal',hex:'#eef7ff'}},surfaces:[],omitCanvasBase:false}})):palettePaint;
  for(const [key,value] of Object.entries(colors))query('main').style.setProperty(key,value);
  query('action').textContent=confrontation?'对峙行动（只读）':roaming?'漫游行动（只读）':'Click（只读）';
  query('source').textContent='标题来源：'+(confrontation?'预览事件':view.sources['slots.center.header']??'默认')+(step===5?' · 临时主题样例（不写入偏好）':'');
  void silhouette?.show(confrontation?(step===8?alternate:opponent):undefined);
  for(const button of panel.querySelectorAll<HTMLButtonElement>('[data-play-stage]'))button.setAttribute('aria-pressed',String(button.dataset.playStage===String(step)));
 };
 panel.addEventListener('click',event=>{
  const b=event.target instanceof Element?event.target.closest<HTMLElement>('button'):null;if(!b)return;
  if(b.dataset.playStage!==undefined){paint(Number(b.dataset.playStage));return;}
  if(b.hasAttribute('data-play-preview-card')){
   const detail=panel.querySelector<HTMLElement>('[data-play-preview-card-description]')!;
   detail.hidden=!detail.hidden;b.setAttribute('aria-expanded',String(!detail.hidden));
  }
 });
 paint(0);
}
