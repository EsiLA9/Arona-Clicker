import { bindOverlayDrag } from '../interaction/overlay-drag';
import type {GameReadModel} from '../../arona-clicker/contracts/runtime/runtime';
import type {Slot} from '../../engine/theme-next';
import type {ThemeDisplayContext, ThemeSelection} from '../../arona-clicker/contracts/presentation/theme-input';

interface EditorThemeChoices {
  choices(): readonly {id:string;name:string;color:string}[];
  selection(): {selection:'initial'|'scene'|'color-group'|'custom';groupId?:string;label:string;hasCustom:boolean};
  select(id:string|null):void;
  custom():void;
  edit():void;
}
export interface ThemeToolHost {
  editor?:EditorThemeChoices;
  onClose?():void;
  sceneWorld():Pick<GameReadModel['world'],'areas'|'inits'>;
  selectSceneTheme(display:ThemeDisplayContext,selection?:ThemeSelection):SchemeInput;
  requestThemeRecipe(recipe?:Recipe,palette?:readonly Slot[]):void|Promise<void>;
}
import { css, checked, serialize, resolveScheme, roles, recipeParameters, type SchemeInput, type Recipe } from '../../engine/theme-next';
import { RecipeDraft, type LabSurfaceDiagnostic, type LabPreset } from './theme-lab-draft';

type Mode = 'compact' | 'switch' | 'recipe';
interface ThemeToolState {
  open: boolean;
  mode: Mode;
  x?: number;
  y?: number;
  selectedSceneId: string;
  previewEnabled: boolean;
}

const parameterLabel: Record<Exclude<keyof Recipe,'version'>,string> = {
  canvas:'画布明度', panel:'面板明度', chroma:'环境色度', step:'状态明度差',
  textMin:'正文目标对比度', controlMin:'控件目标对比度', minStateDistance:'最小状态色差',
};
const roleLabel: Record<string,string> = {
  primary:'主色', primaryStrong:'强调主色', bg:'画布', bgAlt:'次画布', panel:'面板', panelLight:'明亮面板',
  text:'正文', muted:'次要正文', line:'边线', active:'激活', highlight:'高亮', success:'成功', warning:'警示',
  danger:'危险', accent:'辅色', playerBubble:'玩家气泡', npcBubble:'人物气泡', icon:'图标', edge:'必要边界',
};
const paletteLabel = {current:'当前现场',blue:'蓝',yellow:'黄',pink:'粉',gray:'灰',custom:'自定义'};
function option(text:string, value:string) {
  const node=document.createElement('option'); node.value=value; node.textContent=text; return node;
}

export class ThemeTool {
  readonly state: ThemeToolState = {open:false, mode:'switch', selectedSceneId:'', previewEnabled:false};
  panel?: HTMLElement;
  private current = {source:'', primary:''};
  private previousMode: Mode = 'switch';
  private observer?: ResizeObserver;
  private controller?: ThemeToolHost;
  get editorMode(){return Boolean(this.controller?.editor);}
  private rawInput:SchemeInput = {};
  private surfaceDiagnostics:readonly LabSurfaceDiagnostic[]=[];
  private draft?:RecipeDraft;
  private frame?:number;
  private comparisonFrame?:number;
  private previewEpoch=0;
  private previewApplied=false;
  private syncRecipeUI?:()=>void;
  private lastRenderKey='';

  checkpoint(){
    const {current,rawInput,surfaceDiagnostics,previewApplied}=this;
    const live=this.draft?.livePreview;
    return ()=>{
      this.current=current;this.rawInput=rawInput;this.surfaceDiagnostics=surfaceDiagnostics;
      if(this.draft)this.draft.livePreview=!!live;
      this.previewApplied=previewApplied;
      this.lastRenderKey='';
      this.refresh();this.syncRecipeUI?.();
    };
  }

  publish(source:string, primary:string, input?:SchemeInput, surfaces?:readonly LabSurfaceDiagnostic[]) {
    const changed=this.current.source!==source || this.current.primary!==primary;
    this.current = {source,primary};
    if (input) this.rawInput=input;
    if(surfaces) this.surfaceDiagnostics=surfaces;
    if(changed || this.editorMode) this.refresh();
    if(changed || input || surfaces) this.syncRecipeUI?.();
    // The central pipeline carries the ephemeral recipe across context changes; no extra request here.
  }

  private refresh() {
    const panel=this.panel;
    if(!panel) return;
    const {source,primary}=this.current;
    panel.querySelector('[data-source]')!.textContent=this.controller?.editor?.selection().label || source || '当前主题';
    panel.querySelector('code')!.textContent=primary;
    panel.querySelector<HTMLElement>('[data-chip]')!.style.backgroundColor=primary;
    this.syncEditorChoices();
  }

  private syncEditorChoices(){
    const editor=this.controller?.editor,box=this.panel?.querySelector<HTMLElement>('[data-editor-theme-choices]');
    if(!editor||!box)return;
    const choices=editor.choices();
    const rows=[{id:'',name:'编辑器默认',color:'#336C9E'},...choices,{id:'@custom',name:'编辑器自定义',color:''}];
    const key=JSON.stringify(rows);
    if(box.dataset.choices!==key){
      box.dataset.choices=key;
      box.replaceChildren(...rows.map(row=>{
        const b=document.createElement('button');
        b.type='button';b.dataset.editorLabChoice=row.id;b.title=row.name;
        const swatch=document.createElement('i');swatch.style.backgroundColor=row.color||'transparent';
        const label=document.createElement('span');label.textContent=row.name;
        b.append(swatch,label);
        b.onclick=()=>{this.clearPreview();if(row.id==='@custom')editor.custom();else editor.select(row.id||null);this.refresh();this.syncRecipeUI?.();};
        return b;
      }));
    }
    const selection=editor.selection();
    for(const button of box.querySelectorAll<HTMLButtonElement>('[data-editor-lab-choice]')){
      const id=button.dataset.editorLabChoice;
      button.disabled=id==='@custom'&&!selection.hasCustom;
      button.setAttribute('aria-pressed',String(id==='@custom'?selection.selection==='custom':id?selection.selection==='color-group'&&id===selection.groupId:selection.selection==='initial'));
    }
  }

  private position = () => {
    const panel=this.panel;
    if(!panel) return;
    const maxX=Math.max(0,innerWidth-panel.offsetWidth);
    const maxY=Math.max(0,innerHeight-panel.offsetHeight);
    const x=Math.round(Math.min(maxX,Math.max(0,this.state.x??maxX-24)));
    const y=Math.round(Math.min(maxY,Math.max(0,this.state.y??84)));
    Object.assign(this.state,{x,y});
    panel.style.left=x+'px'; panel.style.top=y+'px';
  };

  /** Invalidate queued preview requests and restore the committed recipe. Never publish draft to gameplay. */
  private clearPreview(restore=true) {
    ++this.previewEpoch;
    if(this.frame!==undefined) cancelAnimationFrame(this.frame);
    this.frame=undefined;
    if(this.draft) this.draft.livePreview=false;
    if(!this.previewApplied || !restore || !this.controller) {
      this.previewApplied=false;
      return;
    }
    this.previewApplied=false;
    const panel=this.panel;
    try {
      void Promise.resolve(this.controller.requestThemeRecipe(undefined)).catch(reason=>{
        if(panel?.isConnected) panel.querySelector('[data-error]')!.textContent='还原预览失败 · '+String(reason);
      });
    } catch(reason) {
      if(panel?.isConnected) panel.querySelector('[data-error]')!.textContent='还原预览失败 · '+String(reason);
    }
  }

  /** Cancel the outgoing game's queued preview without restoring it onto the next owner. */
  retireGamePagePreview():void {this.clearPreview(false);this.syncRecipeUI?.();}

  close() {
    const closed=this.controller?.onClose;
    this.clearPreview();
    if(this.comparisonFrame!==undefined) cancelAnimationFrame(this.comparisonFrame);
    this.comparisonFrame=undefined;
    window.removeEventListener('resize',this.position);
    this.observer?.disconnect();this.observer=undefined;
    this.panel?.remove();this.panel=undefined;
    this.syncRecipeUI=undefined;this.draft=undefined;this.controller=undefined;
    this.lastRenderKey='';
    Object.assign(this.state,{open:false,mode:'switch',previewEnabled:false,selectedSceneId:''});
    closed?.();
  }

  private schedulePreview() {
    if(!this.draft?.livePreview || !this.controller) return;
    if(this.frame!==undefined) return;
    this.frame=requestAnimationFrame(()=>{
      this.frame=undefined;
      if(!this.panel || !this.draft?.livePreview || !this.controller) return;
      const epoch=++this.previewEpoch, panel=this.panel, draft=this.draft, ctrl=this.controller;
      this.previewApplied=true;
      const error=panel.querySelector('[data-error]')!;
      error.textContent='';
      const fail=(reason:unknown)=>{
        if(epoch!==this.previewEpoch || panel!==this.panel) return;
        this.clearPreview();
        error.textContent='配方预览失败 · '+String(reason);
        this.syncRecipeUI?.();
      };
      try {
        void Promise.resolve(ctrl.requestThemeRecipe({...draft.lastValid},draft.palette?.map(s=>({...s,color:{...s.color}})))).catch(fail);
      } catch(reason) {fail(reason);}
    });
  }

  open(ctrl:ThemeToolHost) {
    if(this.panel){this.panel.focus();return;}
    this.controller=ctrl;
    this.draft=new RecipeDraft();
    this.lastRenderKey='';
    const panel=document.createElement('aside');
    panel.tabIndex=-1;panel.setAttribute('aria-label',ctrl.editor?'编辑器配色实验室':'配色实验室');panel.className='theme-lab';
    if(ctrl.editor)panel.dataset.editorLab='';
    panel.innerHTML=`
      <div class="lab-bar">
        <span data-grip title="拖动窗口"></span>
        <strong>${ctrl.editor?'编辑器配色实验室':'配色实验室'}</strong>
        <button data-fold aria-label="折叠">−</button><button data-close aria-label="关闭">×</button>
      </div>
      <div class="lab-body">
        <div data-error role="alert"></div>
        ${ctrl.editor?'<div class="lab-switch-tabs" role="group" aria-label="配色实验室视图"><button type="button" data-back>主题选择</button><button type="button" data-recipe-open>配色管线</button></div>':''}
        <div data-switch>
          <div class="lab-source"><i data-chip></i><code></code><span data-source></span></div>
          ${ctrl.editor?'<div class="lab-role-label">编辑器配色</div><div class="lab-editor-choices" data-editor-theme-choices></div><button type="button" data-editor-lab-edit>编辑自定义主题</button>':''}
          <label>场景取色<select data-scene><option value="">当前现场</option></select></label>
          <div data-scene-preview hidden></div>
          ${ctrl.editor?'':'<button data-recipe-open>调整配色配方 →</button>'}
        </div>
        <div data-recipe hidden>
          ${ctrl.editor?'':'<button data-back>← 返回现场</button>'}
          <label>比较色板<select data-palette></select></label>
          <div data-slots></div>
          <label class="lab-live"><input type="checkbox" data-live-preview> 实时预览${ctrl.editor?'编辑器':'真实游戏（Next）'}</label>
          <p data-preview-status></p>
          <section data-controls></section>
          <div class="lab-actions"><button data-reset>重置</button><button data-copy>复制 TS 配方与输入</button></div>
          <output role="status"></output><textarea data-copy-fallback hidden readonly rows="4" aria-label="手动复制 TS"></textarea>
          <div data-samples></div>
          <label>实际表面<select data-surface></select></label><div data-diagnostics></div>
        </div>
      </div>`;
    this.panel=panel; this.state.open=true;
    document.body.append(panel);
    this.bindRecipe(ctrl,panel,this.draft);
    if(ctrl.editor)panel.querySelector<HTMLButtonElement>('[data-editor-lab-edit]')!.onclick=()=>ctrl.editor?.edit();
    const button=(selector:string)=>panel.querySelector<HTMLButtonElement>(selector)!;
    const fold=button('[data-fold]');
    const mode=(value:Mode)=>{
      this.state.mode=value;panel.dataset.mode=value;
      panel.querySelector<HTMLElement>('[data-switch]')!.hidden=value!=='switch';
      panel.querySelector<HTMLElement>('[data-recipe]')!.hidden=value!=='recipe';
      fold.textContent=value==='compact'?'+':'−';
      fold.setAttribute('aria-label',value==='compact'?'展开':'折叠');
      if(ctrl.editor){button('[data-back]').setAttribute('aria-pressed',String(value==='switch'));button('[data-recipe-open]').setAttribute('aria-pressed',String(value==='recipe'));}
      if(value==='recipe') this.syncRecipeUI?.();
      this.position();
    };
    fold.onclick=()=>{
      if(this.state.mode==='compact') mode(this.previousMode);
      else {this.previousMode=this.state.mode;mode('compact');}
    };
    button('[data-close]').onclick=()=>this.close();
    button('[data-recipe-open]').onclick=()=>mode('recipe');
    button('[data-back]').onclick=()=>mode('switch');
    this.refresh();mode('switch');
    bindOverlayDrag(panel,panel.querySelector('[data-grip]'),(x,y)=>{
      Object.assign(this.state,{x,y});this.position();
    });
    window.addEventListener('resize',this.position);
    this.observer=new ResizeObserver(this.position);this.observer.observe(panel);
    panel.focus();
  }

  private bindRecipe(ctrl:ThemeToolHost,panel:HTMLElement,draft:RecipeDraft) {
    const scene=panel.querySelector<HTMLSelectElement>('[data-scene]')!;
    const preview=panel.querySelector<HTMLElement>('[data-scene-preview]')!;
    const world=ctrl.sceneWorld();
    for(const area of world.areas.values()) scene.add(option(area.name,area.id));
    scene.add(option('无所属 Init','system'));
    scene.onchange=()=>{
      this.state.selectedSceneId=scene.value;
      this.state.previewEnabled=!!scene.value;
      preview.hidden=!this.state.previewEnabled;
      if(preview.hidden)return;
      const area=world.areas.get(scene.value);
      const init=area && world.inits.get(area.initId);
      const raw=ctrl.selectSceneTheme({mode:'replay',viewId:'lab-scene',initId:area?.initId,
        areaId:area?.id,contentRevision:'lab-read',sessionRevision:0},{sceneOnly:true});
      const n=resolveScheme(raw,draft.lastValid);
      const color=checked(serialize(n.roles.primary.value));
      preview.style.background=css(n.roles.bg.value);
      preview.replaceChildren();
      const info=document.createElement('span');
      info.textContent=[init?.name??'系统',n.roles.primary.origin.tier,color,'只对比取色，不改变现场'].join(' · ');
      preview.append(info);
    };

    const palette=panel.querySelector<HTMLSelectElement>('[data-palette]')!;
    const slotBox=panel.querySelector<HTMLElement>('[data-slots]')!;
    const live=panel.querySelector<HTMLInputElement>('[data-live-preview]')!;
    const result=panel.querySelector<HTMLElement>('[data-samples]')!;
    const surfaces=panel.querySelector<HTMLSelectElement>('[data-surface]')!;
    const diagnostics=panel.querySelector<HTMLElement>('[data-diagnostics]')!;
    const fallback=panel.querySelector<HTMLTextAreaElement>('[data-copy-fallback]')!;
    const output=panel.querySelector('output')!;
    for(const [value,label] of Object.entries(paletteLabel)) palette.add(option(label,value));
    palette.querySelector('option[value=custom]')!.setAttribute('disabled','');

    const queue=()=>{
      // A fast slider drag updates only the newest draft on the next browser frame.
      if(this.comparisonFrame===undefined)this.comparisonFrame=requestAnimationFrame(()=>{
        this.comparisonFrame=undefined;
        this.syncRecipeUI?.();
      });
      this.schedulePreview();
    };
    const fillSlots=()=>{
      slotBox.replaceChildren();
      if(draft.palette) {
        draft.palette.forEach((slot,index)=>{
          const row=document.createElement('div');row.className='lab-slot';
          const input=document.createElement('input');input.type='color';input.value=slot.color.kind==='literal'?slot.color.hex:'#000000';
          input.setAttribute('aria-label',index===0?'第一色':'颜色 '+(index+1));
          input.oninput=()=>{draft.setSlot(index,input.value);palette.value='custom';queue();};
          const label=document.createElement('small');label.textContent=index===0?'主色':'颜色 '+(index+1);
          const control=(txt:string,disabled:boolean,fn:()=>void)=>{const b=document.createElement('button');b.textContent=txt;b.disabled=disabled;b.onclick=()=>{fn();fillSlots();palette.value='custom';queue();};return b;};
          row.append(input,label,control('↑',index===0,()=>draft.moveSlot(index,-1)),
            control('↓',index===draft.palette!.length-1,()=>draft.moveSlot(index,1)),control('×',draft.palette!.length<2,()=>draft.removeSlot(index)));
          slotBox.append(row);
        });
      }
      const add=document.createElement('button');add.textContent=draft.palette?'＋ 添加颜色':'从蓝色色板开始自定义';
      add.onclick=()=>{if(!draft.palette)draft.selectPalette('blue');else draft.addSlot();fillSlots();palette.value=draft.selectedPalette;queue();};slotBox.append(add);
    };
    palette.onchange=()=>{draft.selectPalette(palette.value as 'current'|LabPreset);fillSlots();queue();};
    fillSlots();
    live.onchange=()=>{
      draft.livePreview=live.checked;
      if(!draft.livePreview)this.clearPreview();queue();
    };

    const controls=panel.querySelector('[data-controls]')!;
    const sliders=new Map<Exclude<keyof Recipe,'version'>,HTMLInputElement>();
    for(const [name,spec] of Object.entries(recipeParameters)){
      const key=name as Exclude<keyof Recipe,'version'>;
      const label=document.createElement('label');
      const slider=document.createElement('input');slider.type='range';
      slider.dataset.recipeParam=key;
      slider.min=String(spec.min);slider.max=String(spec.max);slider.step=String(Math.min(spec.step,.001));
      slider.defaultValue=String(draft.baseline[key]);
      const value=document.createElement('small');value.textContent=slider.value;
      slider.title=String(spec.purpose);
      slider.setAttribute('aria-label',parameterLabel[key]);
      slider.oninput=()=>{
        const validation=draft.setParameter(key,slider.valueAsNumber);
        value.textContent=slider.value;
        if(!validation.ok){
          output.textContent='参数无效 · '+validation.issue.path+'，保留最后可用配方';
          this.clearPreview();this.syncRecipeUI?.();return;
        }
        output.textContent='';queue();
      };
      label.append(parameterLabel[key],value,slider);
      controls.append(label);sliders.set(key,slider);
    }
    panel.querySelector<HTMLButtonElement>('[data-reset]')!.onclick=()=>{
      this.clearPreview();draft.reset();
      for(const [key,slider] of sliders){slider.value=String(draft.baseline[key]);slider.previousElementSibling!.textContent=slider.value;}
      output.textContent='已恢复基准参数';queue();
    };
    panel.querySelector<HTMLButtonElement>('[data-copy]')!.onclick=async()=>{
      const data=draft.export(this.rawInput,this.surfaceDiagnostics);
      try {await navigator.clipboard.writeText(data);output.textContent='已复制';fallback.hidden=true;}
      catch {fallback.value=data;fallback.hidden=false;fallback.select();output.textContent='剪贴板不可用，请复制下面的文本';}
    };

    const renderDiagnostics=()=>{
      const current=this.surfaceDiagnostics.find(s=>s.id===surfaces.value);
      diagnostics.replaceChildren();
      if(!current){
        diagnostics.textContent='当前页面没有此表面的诊断。';return;
      }
      for(const [name,ink] of Object.entries(current.ink)){
        const row=document.createElement('div');row.className='lab-diagnostic';
        const sample=document.createElement('i');sample.style.background=css(ink.color);
        const trace=document.createElement('div');
        const ratio=ink.minimum===null?'未知':ink.minimum.toFixed(2);
        trace.textContent=name+' · '+ratio+' / '+ink.target.toFixed(2)+' · '+ink.status+' / '+ink.confidence+
          ' · '+ink.reason+(ink.plate?' · 保护底 '+css(ink.plate):'');row.append(sample,trace);diagnostics.append(row);
      }
    };
    surfaces.onchange=renderDiagnostics;
    this.syncRecipeUI=()=>{
      live.checked=draft.livePreview;
      panel.querySelector('[data-preview-status]')!.textContent=draft.livePreview?(ctrl.editor?'草案仅作用于当前编辑器，关闭还原。':'草案仅作用于当前 Next 现场，关闭还原。'):
        '未开启实时预览；下表仅比较配方。';
      // Same raw input and identical slot IDs for baseline and draft.
      const key=JSON.stringify([draft.recipeRevision,this.rawInput.local?.id,this.rawInput.local?.revision,
        this.rawInput.init?.id,this.rawInput.init?.revision]);
      if(key!==this.lastRenderKey){
        this.lastRenderKey=key;
        const compared=draft.compare(this.rawInput);
        const head=document.createElement('div');head.className='lab-role-label';head.textContent='语义色 · 基准 / 草案';
        const rows=[head];
        for(const role of roles){
          const row=document.createElement('div');row.className='lab-role';row.dataset.role=role;
          const label=document.createElement('span');label.textContent=roleLabel[role]??role;
          row.append(label);
          for(const scheme of [compared.baseline,compared.draft]){
            const value=scheme.roles[role];
            const cell=document.createElement('div');cell.className='lab-role-value';
            const swatch=document.createElement('i');swatch.style.background=css(value.value);
            const text=document.createElement('code');text.textContent=checked(serialize(value.value));
            text.title=[value.origin.ownerId,value.origin.field,value.origin.tier,value.origin.method].join(' / ');
            cell.append(swatch,text);row.append(cell);
          }
          rows.push(row);
        }
        const statesTitle=document.createElement('div');statesTitle.className='lab-role-label';statesTitle.textContent='控件状态 · 背景 / 边界';rows.push(statesTitle);
        for(const state of ['default','hover','active','disabled'] as const){
          for(const part of ['fill','border'] as const){
            const row=document.createElement('div');row.className='lab-role';row.dataset.control=state+'.'+part;
            const label=document.createElement('span');label.textContent=({default:'默认',hover:'悬停',active:'激活',disabled:'禁用'})[state]+(part==='fill'?'填充':'边界');row.append(label);
            for(const scheme of [compared.baseline,compared.draft]){
              const color=css(scheme.controls[state][part].value), cell=document.createElement('div');cell.className='lab-role-value';
              const swatch=document.createElement('i');swatch.style.background=color;
              const text=document.createElement('code');text.textContent=checked(serialize(scheme.controls[state][part].value));
              cell.append(swatch,text);row.append(cell);
            }
            rows.push(row);
          }
        }
        const issues=document.createElement('small');
        issues.textContent=compared.draft.issues.length?'草案提示：'+compared.draft.issues.map(i=>i.code+' / '+i.path).join('；'):'当前配方没有颜色声明问题';
        const issueRow=document.createElement('div');issueRow.className='lab-diagnostic';issueRow.append(issues);rows.push(issueRow);
        result.replaceChildren(...rows);
      }
      const selected=surfaces.value;
      const values=Array.from(surfaces.options).map(o=>o.value);
      const keys=this.surfaceDiagnostics.map(s=>s.id);
      if(JSON.stringify(values)!==JSON.stringify(keys)){
        surfaces.replaceChildren(...this.surfaceDiagnostics.map(s=>option(s.label,s.id)));
        if(keys.includes(selected))surfaces.value=selected;
      }
      renderDiagnostics();
    };
    this.syncRecipeUI();
  }
}
