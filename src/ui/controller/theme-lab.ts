import { withGroup, nextVars, surfaceInk } from '../presentation/next-surface';
import { buildBackgroundView, renderBackground } from '../presentation/background-service';
import { composeThemeBackground } from '../../engine/core/theme-runtime';
import type { UIController } from './controller';
import { defaultRecipe, foreground, read, resolveColors, type Recipe } from '../../engine/core/theme-next';

export function openThemeLab(ctrl:UIController) {
  const dialog=document.createElement('dialog');
  dialog.className='theme-lab';
  dialog.innerHTML=`<form method="dialog"><button>关闭</button></form>
    <h2>配色实验室</h2><p data-source></p>
    <button type="button" data-toggle></button>
    <label>场景取色 <select data-scene><option value="">当前现场</option></select></label>
    <div data-scene-preview hidden></div>
    <hr><label>预览色组 <select></select></label> <input type="color" aria-label="第一色">
    <div class="lab-body"><section></section><div data-samples></div></div>
    <button data-reset>重置参数</button> <button data-copy>复制 TS 配方与结果</button> <output></output>`;
  const select=dialog.querySelector<HTMLSelectElement>('select:not([data-scene])')!;
  const scene=dialog.querySelector<HTMLSelectElement>('[data-scene]')!;
  const preview=dialog.querySelector<HTMLElement>('[data-scene-preview]')!;
  const world=ctrl.game.world;
  for(const area of world.areas.values()) scene.add(new Option(area.name,area.id));
  scene.add(new Option('无所属 Init','system'));
  scene.onchange=()=>{
    preview.hidden=!scene.value;
    if(preview.hidden) return;
    const area=world.areas.get(scene.value);
    const theme=area?.theme??{};
    const init=area && world.inits.get(area.initId);
    const group=theme.colorGroupId?ctrl.game.colorSystem.getGroup(theme.colorGroupId):undefined;
    const {nodes,sources}=resolveColors(withGroup(theme,group),init?.theme);
    const vars=nextVars(nodes);
    for(const [key,value] of Object.entries(vars)) preview.style.setProperty(key,value);
    const view=buildBackgroundView(composeThemeBackground(theme.background??[]),ctrl.game.pics,nodes,
      theme.systemColorLayerIgnored??group?.systemColorLayerIgnored,theme.palette,vars);
    const ink=surfaceInk(view,vars);
    preview.innerHTML=renderBackground(view,'console-panel-background');
    const info=document.createElement('span');
    info.textContent=[init?.name??'系统',sources.primary,nodes.primary,ink.protect?'需要背板':'已估算前景'].join(' · ');
    preview.append(info);
  };
  const color=dialog.querySelector('input')!;
  const groups=ctrl.game.colorSystem.getAllGroups();
  for(const group of groups) select.add(new Option(group.name,group.id));
  const settings={...defaultRecipe};
  const output=dialog.querySelector('output')!;
  const labels={canvas:'画布明度',panel:'面板明度',chroma:'环境色度',step:'悬停明度差',contrast:'正文对比度'};
  const controls=dialog.querySelector('section')!;
  for(const key of Object.keys(settings) as (keyof Recipe)[]) {
    const label=document.createElement('label');
    const slider=document.createElement('input');
    slider.type='range';
    slider.min=key==='contrast'?'3':key==='chroma'||key==='step'?'0':'0.75';
    slider.max=key==='contrast'?'7':key==='chroma'||key==='step'?'.25':'1';
    slider.step='.001';
    slider.defaultValue=String(settings[key]);
    const value=document.createElement('small');
    value.textContent=slider.value;
    slider.oninput=()=>{settings[key]=slider.valueAsNumber;value.textContent=slider.value;update();};
    label.append(labels[key],value,slider);
    controls.append(label);
  }
  let report='';
  function update() {
    const palette=[color.value,...(groups[select.selectedIndex]?.slots.slice(1).map(s=>s.color)??[])];
    const results=[defaultRecipe,settings].map((r,i)=>{
      const {nodes:n}=resolveColors({palette},undefined,r);
      const ink=foreground([read(n.active)!],n.text,r.contrast);
      const card=document.createElement('article');
      card.style.background=n.bg;
      card.style.color=n.text;
      card.innerHTML=`<strong>${i?'草案':'基准'}</strong><section style="background:${n.panel}">设施卡片
        <p style="color:${n.muted}">每秒产出 +12</p>
        <button style="background:${n.active};color:${ink.text}">购买</button> <button style="background:${n.hover};color:${foreground([read(n.hover)!]).text}">悬停</button>
        <p style="background:${n.playerBubble};color:${foreground([read(n.playerBubble)!]).text}">聊天气泡</p></section>
        主题色 ${n.primary}<br>按钮对比度 ${ink.ratio.toFixed(2)} ${ink.protect?'需保护':ink.adjusted?'已调整':''}`;
      return {card,n,ink};
    });
    dialog.querySelector('[data-samples]')!.replaceChildren(...results.map(r=>r.card));
    report='export const themeRecipe = '+JSON.stringify(settings,null,2)+' as const;\n// '+JSON.stringify({palette,nodes:results[1].n,ink:results[1].ink});
    output.textContent='';
  }
  select.onchange=()=>{color.value=groups[select.selectedIndex]?.slots[0]?.color??'#3b9eff';update();};
  color.oninput=update;
  dialog.querySelector<HTMLButtonElement>('[data-reset]')!.onclick=()=>{
    for(const input of controls.querySelectorAll('input')) {input.value=input.defaultValue;input.dispatchEvent(new Event('input'));}
    Object.assign(settings,defaultRecipe);update();
  };
  dialog.querySelector<HTMLButtonElement>('[data-copy]')!.onclick=async()=>{
    try {await navigator.clipboard.writeText(report);output.textContent='已复制';}
    catch {output.textContent='剪贴板不可用';}
  };
  const toggle=dialog.querySelector<HTMLButtonElement>('[data-toggle]')!;
  function status(){
    toggle.textContent=ctrl.nextTheme?'切回 Legacy':'切换至 Next';
    dialog.querySelector('[data-source]')!.textContent=ctrl.nextTheme?'Next · '+ctrl.themeSource:'Legacy · 原版主题';
  }
  toggle.onclick=()=>{
    ctrl.nextTheme=!ctrl.nextTheme;
    try {ctrl.render();status();}
    catch(error){ctrl.nextTheme=!ctrl.nextTheme;ctrl.render();output.textContent=String(error);}
  };
  status();
  select.dispatchEvent(new Event('change'));
  dialog.onclose=()=>dialog.remove();
  document.body.append(dialog);
  dialog.showModal();
}
