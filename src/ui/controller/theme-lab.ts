import { bindOverlayDrag } from '../interaction/overlay-drag';
import { withGroup, nextVars, surfaceInk } from '../presentation/next-surface';
import { buildBackgroundView, renderBackground } from '../presentation/background-service';
import { composeThemeBackground } from '../../engine/core/theme-runtime';
import type { UIController } from './controller';
import { defaultRecipe, foreground, read, resolveColors, type Recipe } from '../../engine/core/theme-next';

type Mode = 'compact' | 'switch' | 'recipe';
interface ThemeToolState {
  open: boolean;
  mode: Mode;
  x?: number;
  y?: number;
  selectedSceneId: string;
  previewEnabled: boolean;
}

export class ThemeTool {
  readonly state: ThemeToolState = {open:false, mode:'switch', selectedSceneId:'', previewEnabled:false};
  panel?: HTMLElement;
  private current = {next:false, source:'', primary:''};
  private pending = false;
  private previousMode: Mode = 'switch';
  private observer?: ResizeObserver;

  publish(next:boolean, source:string, primary:string) {
    if (this.current.next === next && this.current.source === source && this.current.primary === primary) return;
    this.current = {next, source, primary};
    if (!this.pending) this.refresh();
  }

  private refresh() {
    const panel = this.panel;
    if (!panel) return;
    const {next, source, primary} = this.current;
    for (const button of panel.querySelectorAll<HTMLButtonElement>('[data-pipeline]')) {
      button.setAttribute('aria-pressed', String(next === (button.dataset.pipeline === 'next')));
      button.disabled = this.pending;
    }
    panel.querySelector('[data-source]')!.textContent = source || '当前主题';
    panel.querySelector('code')!.textContent = primary;
    panel.querySelector<HTMLElement>('[data-chip]')!.style.backgroundColor = primary;
  }

  private position = () => {
    const panel = this.panel;
    if (!panel) return;
    const maxX = Math.max(0, innerWidth - panel.offsetWidth);
    const maxY = Math.max(0, innerHeight - panel.offsetHeight);
    const x = Math.round(Math.min(maxX, Math.max(0, this.state.x ?? maxX - 24)));
    const y = Math.round(Math.min(maxY, Math.max(0, this.state.y ?? 84)));
    Object.assign(this.state, {x,y});
    panel.style.left = x + 'px';
    panel.style.top = y + 'px';
  };

  close() {
    window.removeEventListener('resize', this.position);
    this.observer?.disconnect();
    this.observer = undefined;
    this.panel?.remove();
    this.panel = undefined;
    Object.assign(this.state, {open:false, mode:'switch', previewEnabled:false, selectedSceneId:''});
  }

  open(ctrl:UIController) {
    if (this.panel) { this.panel.focus(); return; }
    const panel = document.createElement('aside');
    panel.tabIndex = -1;
    panel.setAttribute('aria-label','配色实验室');
    panel.className = 'theme-lab';
    panel.innerHTML = `
      <div class="lab-bar">
        <span data-grip title="拖动窗口"></span>
        <strong>配色实验室</strong>
        <div role="group" aria-label="渲染管线">
          <button data-pipeline="legacy">Legacy</button><button data-pipeline="next">Next</button>
        </div>
        <button data-fold aria-label="折叠">−</button>
        <button data-close aria-label="关闭">×</button>
      </div>
      <div class="lab-body">
        <div data-error role="alert"></div>
        <div data-switch>
          <div class="lab-source"><i data-chip></i><code></code><span data-source></span></div>
          <label>场景取色<select data-scene><option value="">当前现场</option></select></label>
          <div data-scene-preview hidden></div>
          <button data-recipe-open>调整配色配方 →</button>
        </div>
        <div data-recipe hidden>
          <button data-back>← 返回现场</button>
          <label>预览色组<select></select><input type="color" aria-label="第一色"></label>
          <section></section>
          <button data-reset>重置参数</button> <button data-copy>复制 TS 配方与结果</button>
          <output></output><div data-samples></div>
        </div>
      </div>`;
    bindPreview(ctrl, panel, this.state);
    const button = (selector:string) => panel.querySelector<HTMLButtonElement>(selector)!;
    const fold = button('[data-fold]');
    const mode = (value:Mode) => {
      this.state.mode = value;
      panel.dataset.mode = value;
      panel.querySelector<HTMLElement>('[data-switch]')!.hidden = value !== 'switch';
      panel.querySelector<HTMLElement>('[data-recipe]')!.hidden = value !== 'recipe';
      fold.textContent = value === 'compact' ? '+' : '−';
      fold.setAttribute('aria-label', value === 'compact' ? '展开' : '折叠');
      this.position();
    };
    fold.onclick = () => {
      if (this.state.mode === 'compact') mode(this.previousMode);
      else { this.previousMode = this.state.mode; mode('compact'); }
    };
    button('[data-close]').onclick = () => this.close();
    button('[data-recipe-open]').onclick = () => mode('recipe');
    button('[data-back]').onclick = () => mode('switch');
    const error = panel.querySelector('[data-error]')!;
    for (const segment of panel.querySelectorAll<HTMLButtonElement>('[data-pipeline]')) {
      segment.onclick = async () => {
        if (this.pending || this.panel !== panel) return;
        const previous = this.current;
        this.pending = true;
        error.textContent = '';
        this.refresh();
        try { await ctrl.requestThemePipeline(segment.dataset.pipeline === 'next'); }
        catch (reason) {
          this.current = previous;
          if (this.panel === panel && this.state.mode === 'compact') mode('switch');
          error.textContent = '切换失败 · ' + String(reason);
        } finally {
          this.pending = false;
          this.refresh();
        }
      };
    }
    this.panel = panel;
    this.state.open = true;
    document.body.append(panel);
    this.refresh();
    mode('switch');
    bindOverlayDrag(panel, panel.querySelector('[data-grip]'), (x,y) => {
      Object.assign(this.state,{x,y});
      this.position();
    });
    window.addEventListener('resize', this.position);
    this.observer = new ResizeObserver(this.position);
    this.observer.observe(panel);
    panel.focus();
  }
}

export function openThemeLab(ctrl:UIController) {
  ctrl.themeTool.open(ctrl);
}

function bindPreview(ctrl:UIController, panel:HTMLElement, state:ThemeToolState) {
  function option(text:string, value:string) {
    const item = document.createElement('option');
    item.value = value;
    item.textContent = text;
    return item;
  }
  const select=panel.querySelector<HTMLSelectElement>('select:not([data-scene])')!;
  const scene=panel.querySelector<HTMLSelectElement>('[data-scene]')!;
  const preview=panel.querySelector<HTMLElement>('[data-scene-preview]')!;
  const world=ctrl.game.world;
  for(const area of world.areas.values()) scene.add(option(area.name,area.id));
  scene.add(option('无所属 Init','system'));
  scene.onchange=()=>{
    state.selectedSceneId = scene.value;
    state.previewEnabled = !!scene.value;
    preview.hidden = !state.previewEnabled;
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
  const color=panel.querySelector('input')!;
  const groups=ctrl.game.colorSystem.getAllGroups();
  for(const group of groups) select.add(option(group.name,group.id));
  const settings={...defaultRecipe};
  const output=panel.querySelector('output')!;
  const labels={canvas:'画布明度',panel:'面板明度',chroma:'环境色度',step:'悬停明度差',contrast:'正文对比度'};
  const controls=panel.querySelector('section')!;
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
    panel.querySelector('[data-samples]')!.replaceChildren(...results.map(r=>r.card));
    report='export const themeRecipe = '+JSON.stringify(settings,null,2)+' as const;\n// '+JSON.stringify({palette,nodes:results[1].n,ink:results[1].ink});
    output.textContent='';
  }
  select.onchange=()=>{color.value=groups[select.selectedIndex]?.slots[0]?.color??'#3b9eff';update();};
  color.oninput=update;
  panel.querySelector<HTMLButtonElement>('[data-reset]')!.onclick=()=>{
    for(const input of controls.querySelectorAll('input')) {input.value=input.defaultValue;input.dispatchEvent(new Event('input'));}
    Object.assign(settings,defaultRecipe);update();
  };
  panel.querySelector<HTMLButtonElement>('[data-copy]')!.onclick=async()=>{
    try {await navigator.clipboard.writeText(report);output.textContent='已复制';}
    catch {output.textContent='剪贴板不可用';}
  };
  select.dispatchEvent(new Event('change'));
}
