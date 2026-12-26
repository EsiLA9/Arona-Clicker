import {renderOverlayViewport} from '../../interaction/overlay-scrollbar';
import type { UIContext } from '../../runtime/context';
import type { PanelState } from '../../workspace/panel-state';
type SettingsPageState = Pick<PanelState, 'nextSettingsSection' | 'nextSettingsDetail' | 'nextSettingsCanPersist' | 'datapackWorkspace'>;

import type { NextPageRefresh, NextPagePart } from '../../workspace/game-page-contracts';
import { renderNextGameHud } from '../shared/next-game-hud';
import {captureNextScrolls,restoreNextScrolls,createNextScrollMemory,nextScrollOwner} from '../../workspace/next-scroll';
import { updateRegion } from '../../workspace/next-region-patch';
import type { RuntimeUiReadModel } from '../../../arona-clicker/contracts/runtime/ui-read-model';
import { hasDatapackWorkspaceChanges } from '../../workspace/datapack-workspace-state';

import type { NextSettingsSection, NextSettingsDetail } from '../../workspace/page-local-state';
const descriptions:Record<NextSettingsDetail,[string,string]>={renderer:['界面模式','Next 专用于新版界面，尚未迁移的页面仍使用经典界面。该选择在当前浏览器中记忆，立即生效，不会修改存档。'],theme:['主题色','仅展示已获得且可用于当前游戏的色彩组，点击立即应用；当前场景恢复随世界线自动配色。'],custom:['自定义主题','使用游戏已有的主题编辑能力。只有明确保存并应用才改变正式主题，取消则撤销草稿。'],lab:['配色预览','配色实验室可以临时预览真实控件，关闭后恢复正式值。预览不新增玩家主题或修改存档。']};
const labels:Record<NextSettingsSection,string>={home:'首页',appearance:'外观',help:'帮助'};
const icons={home:'M3 10l9-7 9 7v11H3ZM9 21v-8h6v8',appearance:'M12 3a9 9 0 1 0 0 18h1a2 2 0 0 0 1.3-3.5 2 2 0 0 1 1.4-3.5h2A3 3 0 0 0 21 11a9 9 0 0 0-9-8M7 10h.1M11 7h.1M16 8h.1',help:'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18M9 9a3 3 0 1 1 4 2.8l-1 1.2v1M12 17h.1',saves:'M4 3h13l4 4v14H3V3Zm3 0v7h10V3M7 21v-7h10v7',datapack:'M3 5l9-3 9 3v14l-9 3-9-3ZM3 5l9 3 9-3M12 8v14M7.5 3.5l9 3v5',records:'M12 6Q6 3 2 5v14q5-2 10 1 5-3 10-1V5q-5-2-10 1v14',editor:'M4 19l1-5L17 2l5 5-12 12ZM14 5l5 5M3 22h18'} as const;
const icon=(key:keyof typeof icons)=>`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true"><path d="${icons[key]}"/></svg>`;
const section=(state:SettingsPageState)=>state.nextSettingsSection??'home';
function title(ctx:UIContext){return ctx.view.activeInit?ctx.nameOf('init',ctx.view.activeInit):'尚未进入世界线';}
function serviceCard(key:keyof typeof icons,heading:string,description:string,attrs:string,wide=false){return `<button type="button" class="next-settings-entry${wide?' is-wide':''}" ${attrs}><span class="next-settings-entry-icon">${icon(key)}</span><span class="next-settings-entry-copy"><strong>${heading}</strong><small>${description}</small></span><span class="next-settings-arrow" aria-hidden="true">›</span></button>`;}
function renderNavigation(ctx:UIContext,state:SettingsPageState){return `<div class="next-settings-identity"><span>${icon('home')}</span><div><small>SHITTIM CHEST</small><h2>高级设置</h2><small>${ctx.escapeHtml(title(ctx))}</small></div></div><nav class="next-settings-nav" aria-label="设置分类">${(Object.keys(labels) as NextSettingsSection[]).map(id=>`<button type="button" class="next-area-place" data-next-settings-section="${id}" aria-pressed="${section(state)===id}">${icon(id)}<strong>${labels[id]}</strong></button>`).join('')}</nav>`;}
function environment(ctx:UIContext,state:SettingsPageState){
  const read=ctx.game as Partial<RuntimeUiReadModel>,sources=read.getRunningPackSources?.();
  const packStatus=sources?`${sources.length} 个实际装载包`:'实际装载组合暂不可读';
  const draft=state.datapackWorkspace;
  const draftStatus=draft?.busy?'正在处理草案':draft?.validation?.ok===false||draft?.conflicts?.length?'草案有待处理的问题':draft&&hasDatapackWorkspaceChanges(draft,read.getPackConfiguration?.())?'有尚未应用的草案':undefined;
  const saveStatus=state.nextSettingsCanPersist===false?'临时会话 · 不写正式存档':ctx.saveExists?'已有可读取的本地进度':'暂无可读取存档';
  const base=sources?.find(item=>item.modName==='base');
  return {read,sources,packStatus,draftStatus,saveStatus,base};
}
function renderHome(ctx:UIContext,state:SettingsPageState,facts=environment(ctx,state)){const e=ctx.escapeHtml;return `<div class="next-settings-home" data-next-settings-home><div class="next-settings-heading"><small>本地服务</small><h2>继续你的游戏</h2><p>管理进度、游戏内容和已有记录。</p></div><div class="next-settings-entry-grid">${serviceCard('saves','存档管理',e(facts.saveStatus),'data-service="saves" data-next-wave-navigation',true)}${serviceCard('datapack','数据包管理',e(facts.packStatus+(facts.draftStatus?` · ${facts.draftStatus}`:``)),'data-service="datapack" data-next-wave-navigation',true)}${serviceCard('records','记录与图鉴','查看已经发现的内容','data-service="records" data-next-wave-navigation')}${serviceCard('appearance','外观','调整界面和主题','data-next-settings-section="appearance"')}${facts.read.packEditing?.canCreate?serviceCard('editor','高级编辑器','打开高级编辑器工作台','id="advanced-editor-launch"'):''}</div></div>`;}
function optionRow(id:NextSettingsDetail,label:string,value:string,controls:string){return `<section class="next-settings-option"><button type="button" class="next-settings-option-label" data-settings-help="${id}"><strong>${label}</strong><small>${value}</small></button><div class="next-settings-option-controls">${controls}</div></section>`;}
function themeName(ctx:UIContext){const active=ctx.game.state.activeTheme;if(active?.kind==='color-group')return ctx.game.colorSystem.getGroup(active.id)?.name??'当前色彩组';if(active?.kind==='custom')return ctx.game.state.customThemes?.[active.id]?.name??'自定义主题';return '随当前场景';}
function renderAppearance(ctx:UIContext){
  const e=ctx.escapeHtml,active=ctx.game.state.activeTheme??{kind:'system' as const},game=ctx.game;
  const colorOptions=`<button type="button" class="next-area-small" data-activate-group="" aria-pressed="${active.kind==='system'}"><span>当前场景</span></button>`+game.colorSystem.ownedGroups(game.state).map(g=>`<button type="button" class="next-area-small next-settings-theme" data-activate-group="${e(g.id)}" aria-pressed="${active.kind==='color-group'&&active.id===g.id}"><span><i style="background:${e(game.colorSystem.themeSwatchColor({colorGroupId:g.id})??'#888')}"></i>${e(g.name)}</span></button>`).join('');
  const customId=game.state.userTheme?.customThemeId,custom=customId&&game.state.customThemes?.[customId],capability=game.userThemeService.capability();
  const customOptions=(custom?`<button type="button" class="next-area-small" data-activate-custom-theme="${e(customId!)}" aria-pressed="${active.kind==='custom'&&active.id===customId}"><span>应用 ${e(custom.name)}</span></button>`:'')+(capability.active?`<button type="button" class="next-area-small" data-open-user-theme><span>${custom?'编辑':'创建'}自定义主题</span></button>`:'');
  return `<div class="next-settings-heading"><h2>外观</h2><p>调整当前界面和已有主题，查看实际效果。</p></div><div class="next-settings-options">
    ${optionRow('renderer','界面模式','当前：Next · 立即生效',`<button type="button" class="next-area-small" data-settings-pipeline="next" aria-pressed="true"><span>Next</span></button><button type="button" class="next-area-small" data-settings-pipeline="legacy" aria-pressed="false"><span>Legacy</span></button>`)}
    ${optionRow('theme','主题色',`当前：${e(themeName(ctx))} · 立即生效`,colorOptions)}
    ${customOptions?optionRow('custom','自定义主题','明确保存后应用',customOptions):''}
    ${optionRow('lab','配色预览','仅临时预览，关闭恢复正式值','<button type="button" class="next-area-small" data-theme-lab><span>打开配色实验室</span></button>')}
  </div>`;
}
function renderMain(ctx:UIContext,state:SettingsPageState,facts?:ReturnType<typeof environment>){switch(section(state)){case 'appearance':return renderAppearance(ctx);case 'help':return `<div class="next-settings-heading"><h2>帮助</h2><p>查看游戏的基本说明。</p></div><button type="button" class="next-area-small" id="help-modal"><span>打开帮助</span></button>`;default:return renderHome(ctx,state,facts);}}
/** These samples reuse the actual page's paint and fixed native component shape. Inert markup has no game actions or global style. */
function renderPreview(){return `<section class="next-settings-preview" data-next-settings-preview><h3>界面预览</h3><article class="next-settings-sample"><div class="next-settings-sample-heading"><span>今日工作</span><small>预览</small></div><div class="next-settings-sample-body"><div class="chat-bubble chat-bubble-npc"><p>老师，今天也请多关照。</p></div><div class="chat-bubble chat-bubble-player"><p>嗯，开始吧！</p></div><div class="next-settings-sample-action next-area-small" aria-hidden="true"><span>确认</span></div></div></article><p>使用当前页面的真实配色；预览内容不执行游戏操作。</p></section>`;}
function renderInspector(ctx:UIContext,state:SettingsPageState,homeFacts?:ReturnType<typeof environment>){const e=ctx.escapeHtml;if(section(state)==='appearance'){const [name,explanation]=descriptions[state.nextSettingsDetail??'renderer'];return `<div class="next-settings-heading"><small>关于此项</small><h2>${name}</h2><p>${explanation}</p></div><p class="next-settings-current-theme">当前主题：${e(themeName(ctx))}</p>${renderPreview()}`;}if(section(state)==='help')return '<div class="next-settings-heading"><h2>帮助</h2><p>从正式游戏帮助查看基础操作。当前页不会开启或重置游戏。</p></div>';const facts=homeFacts??environment(ctx,state);return `<div class="next-settings-heading"><small>当前环境</small><h2>${labels[section(state)]}</h2></div><dl class="next-settings-facts"><div><dt>世界线</dt><dd>${e(title(ctx))}</dd></div><div><dt>本地进度</dt><dd>${e(facts.saveStatus)}</dd></div><div><dt>实际装载组合</dt><dd data-settings-running-packs>${e(facts.packStatus)}</dd>${facts.sources?.length?`<ul>${facts.sources.map(pack=>`<li>${e(pack.name)} <small>${e(pack.version)}${pack.temporary?' · 临时':''}</small></li>`).join('')}</ul>`:''}</div>${facts.draftStatus?`<div><dt>草案（尚未采用）</dt><dd>${e(facts.draftStatus)}</dd></div>`:''}<div><dt>界面偏好</dt><dd>Next</dd></div><div><dt>Base 版本</dt><dd>${e(facts.base?.version??'未知')}</dd></div></dl>${renderPreview()}`;}
export function renderNextSettingsPage(ctx:UIContext,state:SettingsPageState):string{const facts=section(state)==='home'?environment(ctx,state):undefined;return `<main class="next-area-page next-settings-page" data-next-settings-page data-next-settings-view="${section(state)}" data-next-settings-detail="${state.nextSettingsDetail??'renderer'}">${renderNextGameHud('高级设置',{back:{label:'返回原处',attrs:'data-service="game" data-next-wave-navigation'}})}<div class="next-area-layout next-settings-layout"><aside class="next-area-column" data-next-motion-clip="settings-left">${renderOverlayViewport('next-settings-scroll','data-ui-scroll-key="settings-left" data-next-settings-left',renderNavigation(ctx,state))}</aside><section class="next-area-column" data-next-motion-clip="settings-main"><header class="next-settings-bar"><strong>设置</strong></header>${renderOverlayViewport('next-settings-scroll','data-ui-scroll-key="settings-center" data-next-settings-center',renderMain(ctx,state,facts))}</section><aside class="next-area-column" data-next-motion-clip="settings-right"><header class="next-settings-bar"><strong>说明与预览</strong></header>${renderOverlayViewport('next-settings-scroll','data-ui-scroll-key="settings-right" data-next-settings-right',renderInspector(ctx,state,facts))}</aside></div></main>`;}
const settingsPositions=createNextScrollMemory<SettingsPageState>();
function settingsPosition(node:HTMLElement):string{
  const page=node.closest<HTMLElement>('[data-next-settings-page]');
  const name=node.dataset.uiScrollKey!;
  return JSON.stringify([name,name==='settings-left'?null:page?.dataset.nextSettingsView,name==='settings-right'&&page?.dataset.nextSettingsView==='appearance'?page.dataset.nextSettingsDetail:null]);
}
export function refreshNextSettingsPage(root:HTMLElement,ctx:UIContext,update:NextPageRefresh):void{
  const positions=settingsPositions(update.state,nextScrollOwner(ctx.game));
  const changed=root.dataset.nextSettingsView!==section(update.state);
  const parts=changed?['left','center','right'] as const:update.parts??['left','center','right'] as const;
  const selector=parts.map(part=>'[data-next-settings-'+part+']').join(',');
  captureNextScrolls(root,positions,settingsPosition,selector);
  root.dataset.nextSettingsView=section(update.state);root.dataset.nextSettingsDetail=update.state.nextSettingsDetail??'renderer';
  const facts=section(update.state)==='home'&&(parts.includes('center')||parts.includes('right'))?environment(ctx,update.state):undefined;
  if(parts.includes('left'))updateRegion(root.querySelector('[data-next-settings-left]'),renderNavigation(ctx,update.state),update,undefined,false,false);
  if(parts.includes('center'))updateRegion(root.querySelector('[data-next-settings-center]'),renderMain(ctx,update.state,facts),update,undefined,false,false);
  if(parts.includes('right'))updateRegion(root.querySelector('[data-next-settings-right]'),renderInspector(ctx,update.state,facts),update,undefined,false,false);
  restoreNextScrolls(root,positions,settingsPosition,selector,true);
}
export interface NextSettingsMountPort {
  state: SettingsPageState & Pick<PanelState,'service'>;
  owner: string;
  changeRenderer(next:boolean):void;
  report(error:unknown):void;
  refresh(parts?:readonly NextPagePart[],reason?:NextPageRefresh['reason']):void;
}
export function bindNextSettingsPage(root:HTMLElement,ports:NextSettingsMountPort):()=>void{
  const click=(event:MouseEvent)=>{
    const button=(event.target as Element|null)?.closest<HTMLButtonElement>('[data-next-settings-section],[data-settings-help],[data-settings-pipeline]');
    if(!button||!root.contains(button)||!root.isConnected||ports.state.service!=='settings')return;
    if(button.dataset.settingsPipeline==='legacy'||button.dataset.settingsPipeline==='next'){
      const requested=button.dataset.settingsPipeline;
      try{ports.changeRenderer(requested==='next');}
      catch(error){ports.report(error);}return;
    }
    if(button.dataset.settingsHelp){const key=button.dataset.settingsHelp as NextSettingsDetail;if(!Object.prototype.hasOwnProperty.call(descriptions,key))return;if((ports.state.nextSettingsDetail??'renderer')===key)return;ports.state.nextSettingsDetail=key;ports.refresh(['right'],'local-detail');return;}
    const id=button.dataset.nextSettingsSection as NextSettingsSection;
    if(!Object.prototype.hasOwnProperty.call(labels,id)||section(ports.state)===id)return;
    ports.state.nextSettingsSection=id;
    // Only Home displays applied/draft pack and save facts. Other sections are local navigation.
    ports.refresh(undefined,id==='home'?undefined:'local-detail');
  };
  const positions=settingsPositions(ports.state,ports.owner);
  restoreNextScrolls(root,positions,settingsPosition);
  root.addEventListener('click',click);return()=>{captureNextScrolls(root,positions,settingsPosition);root.removeEventListener('click',click);};
}
