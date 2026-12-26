import { modalOwnsEscape } from '../../interaction/modal';
/** Reusable Next game HUD. Its buttons emit existing formal navigation actions;
 * this component owns only the local menu and label presentation. */
const SVG_PATHS = {
  graph: '<path d="M7 16l4-9 6 8m-10 3 10-1M7 18a2.5 2.5 0 1 1-5 0 2.5 2.5 0 1 1 5 0M14 5a2.5 2.5 0 1 1-5 0 2.5 2.5 0 1 1 5 0M22 17a2.5 2.5 0 1 1-5 0 2.5 2.5 0 1 1 5 0"/>',
  book: '<path d="M12 6Q6 3 2 5v14q5-2 10 1 5-3 10-1V5q-5-2-10 1v14"/>',
  back: '<path d="M20 12H4L11 5M4 12L11 19"/>',
  bag: '<path d="M4 21V10Q4 5 12 5T20 10V21ZM9 5V2H15V5M8 21V14H16V21M9 10H15"/>',
  theme: '<path d="M12 3a9 9 0 0 0 0 18h1.5a2 2 0 0 0 1.4-3.4 1.6 1.6 0 0 1 1.1-2.7h2a3 3 0 0 0 3-3C21 7 17 3 12 3Z"/><circle cx="7.5" cy="9" r="1"/><circle cx="12" cy="6.5" r="1"/><circle cx="16.5" cy="9" r="1"/><circle cx="6.5" cy="14" r="1"/>',
  menu: '<rect x="3.4" y="3.4" width="6.8" height="6.8" rx="1.5"/><rect x="13.8" y="3.4" width="6.8" height="6.8" rx="1.5"/><rect x="3.4" y="13.8" width="6.8" height="6.8" rx="1.5"/><path d="M14 17h7m-3.5-3.5v7"/>',
  restore: '<path d="M3 11a9 9 0 1 1 2.5 7M3 5v6h6M12 7v5l3 2"/>',
  saves: '<path d="M4 3h13l4 4v14H3V3Zm3 0v7h10V3M7 21v-7h10v7"/>',
  settings: '<path d="M9 4l1-2h4l1 2 3 1 2 0 2 4-2 2v3l2 2-2 4-3-1-2 1-1 2h-4l-1-2-3-1-2 1-2-4 2-2v-3L2 9l2-4 3 0Z M16 12a4 4 0 1 1-8 0 4 4 0 1 1 8 0"/>',
} as const;
type Icon = keyof typeof SVG_PATHS;
const icon = (name:Icon) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">${SVG_PATHS[name]}</svg>`;
const escapeText=(text:string)=>text.replace(/[&<>"']/g,value=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[value]!));
export const hudButton=(name:Icon,label:string,attrs:string,kind='icon') =>
  `<button type="button" class="next-hud-${kind}" aria-label="${label}" ${attrs}>${icon(name)}<span class="next-hud-tip" data-next-hud-tip aria-hidden="true" hidden>${label}</span></button>`;

type AreaBack='contacts'|'spot'|'overview';
const backLabels={contacts:'返回原处',spot:'返回区域',overview:'回聊天'};
export function syncAreaHud(root:HTMLElement,back?:AreaBack):void{
  const exit=root.querySelector<HTMLButtonElement>('[data-next-game-hud] [data-topbar-action="world-lines"]');
  const button=root.querySelector<HTMLButtonElement>('[data-next-area-back]');
  if(!exit||!button)return;
  exit.hidden=exit.disabled=!!back;
  button.hidden=button.disabled=!back;
  button.dataset.nextAreaBack=back??'';
  const label=backLabels[back??'overview'];
  button.setAttribute('aria-label',label);
  button.querySelector('[data-next-hud-tip]')!.textContent=label;
}

export function renderNextGameHud(title:string,options:{worldLines?:boolean;areaBack?:AreaBack;back?:{label:string;attrs:string};noInventory?:boolean;extraTools?:string;minimal?:boolean}={}):string {
  return `<header class="next-game-hud" data-next-game-hud>
    <div class="next-hud-brand">${options.worldLines?hudButton('graph','调试 · 返回世界星图','data-topbar-action="world-lines" data-next-wave-navigation'+(options.areaBack?' hidden disabled':''),'round')+
      hudButton('back',backLabels[options.areaBack??'overview'],'data-next-area-back="'+(options.areaBack??'')+'"'+(options.areaBack?'':' hidden disabled'),'round'):hudButton('back',options.back?.label??'返回游戏',options.back?.attrs??'data-service="game" data-next-wave-navigation','round')}<h1><span data-next-hud-title>${escapeText(title)}</span></h1></div>
    <nav class="next-hud-actions" aria-label="游戏功能">
      ${options.extraTools??''}${options.minimal||options.noInventory?'':hudButton('bag','背包','data-service="inventory" data-next-wave-navigation')}
      ${options.minimal?'':`${hudButton('theme','主题','data-theme-lab')}
      <div class="next-hud-menu-dock">
        ${hudButton('menu','功能菜单','data-next-hud-menu-toggle aria-expanded="false" aria-controls="next-game-hud-menu"')}
        <div class="next-hud-menu" id="next-game-hud-menu" data-next-hud-menu hidden>
          ${options.worldLines?`<button type="button" id="open-gacha" data-next-wave-navigation>${icon('bag')}招募补给</button><button type="button" data-workspace-navigation="story" data-next-wave-navigation>故事目录</button><button type="button" data-service="records" data-next-wave-navigation>${icon('book')}图鉴与统计</button><button type="button" data-workspace-navigation="contacts" data-next-wave-navigation>通讯录</button>`:''}
          <button type="button" data-service="saves" data-next-wave-navigation>${icon('saves')}存档管理</button>
          <button type="button" data-service="settings" data-next-wave-navigation>${icon('settings')}设置</button>
        </div>
      </div>`}
    </nav>
  </header>`;
}

const hudBindings=new WeakMap<HTMLElement,()=>void>();

/** Bind for one mounted host. Pass a host-lifetime signal or call the returned disposer. */
export function bindNextGameHud(scope:ParentNode,signal?:AbortSignal):()=>void {
  const hud = scope instanceof HTMLElement && scope.matches('[data-next-game-hud]')
    ? scope : scope.querySelector<HTMLElement>('[data-next-game-hud]');
  const toggle = hud?.querySelector<HTMLButtonElement>('[data-next-hud-menu-toggle]');
  const menu = hud?.querySelector<HTMLElement>('[data-next-hud-menu]');
  if (!hud || !toggle || !menu || signal?.aborted) return ()=>{};
  hudBindings.get(hud)?.();
  const life=new AbortController(),options={signal:life.signal};
  const tips=[...hud.querySelectorAll<HTMLElement>('[data-next-hud-tip]')];
  const hideTips=()=>tips.forEach(tip=>{tip.hidden=true;});
  const setMenu=(open:boolean)=>{
    hideTips();
    menu.hidden=!open;
    toggle.setAttribute('aria-expanded',String(open));
  };
  for (const tip of tips){
    const button=tip.parentElement!;
    const show=()=>{ hideTips(); if(menu.hidden)tip.hidden=false; };
    button.addEventListener('pointerenter',show,options);
    button.addEventListener('pointerleave',hideTips,options);
    button.addEventListener('focus',()=>{if(button.matches(':focus-visible'))show();},options);
    button.addEventListener('blur',hideTips,options);
  }
  hud.addEventListener('click',event=>{
    hideTips();
    const button=(event.target as Element).closest('button');
    if(button===toggle)setMenu(menu.hidden);
    else if(!menu.hidden)setMenu(false);
  },{...options,capture:true});
  hud.ownerDocument.addEventListener('pointerdown',event=>{
    if(!menu.hidden && !menu.contains(event.target as Node) && !toggle.contains(event.target as Node))setMenu(false);
  },{...options,capture:true});
  hud.ownerDocument.addEventListener('keydown',event=>{
    if(event.key!=='Escape'||event.defaultPrevented||event.isComposing||modalOwnsEscape(hud.ownerDocument)||!hud.isConnected)return;
    hideTips();
    if (!menu.hidden){
      event.preventDefault();
      setMenu(false);
      toggle.focus({preventScroll:true});
      hideTips();
    }
  },options);
  const dispose=()=>{if(hudBindings.get(hud)!==dispose)return;setMenu(false);life.abort();hudBindings.delete(hud);signal?.removeEventListener('abort',dispose);};
  hudBindings.set(hud,dispose);
  signal?.addEventListener('abort',dispose,{once:true});
  return dispose;
}
