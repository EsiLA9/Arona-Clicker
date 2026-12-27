// @vitest-environment happy-dom
import {describe,expect,it} from 'vitest';
import {bindOverlayScrollbars,renderOverlayViewport,renderOverlayScrollbar} from '../../../src/ui/interaction/overlay-scrollbar';
import {patchEditorDOM} from '../../../src/ui/workspace/editor-dom';
import {ModalManager} from '../../../src/ui/interaction/modal';
import {GameInstance} from '../../../src/arona-clicker/runtime/runtime-game-instance';
import {defaultDatapack} from '../../../src/arona-clicker/content/default-datapack';
import {UIController} from '../../../src/ui/controller/controller';
import {createAppRuntimeWithLibrary} from '../../../src/app/runtime-bootstrap';
import {editorLayout} from '../../../src/ui/workspace/editor-workspace';
import '../../../src/ui/runtime/service-definitions';

function geometry(viewport:HTMLElement,height=100,scroll=400){
  Object.defineProperty(viewport,'clientHeight',{configurable:true,value:height});
  Object.defineProperty(viewport,'scrollHeight',{configurable:true,value:scroll});
}

describe('floating vertical scroll regions',()=>{
  it('keeps native scrolling, hover and thumb identity through a retained patch and releases removed regions',async()=>{
    const host=document.body.appendChild(document.createElement('main'));
    host.innerHTML=renderOverlayViewport('list','data-ui-scroll-key="catalog"','<div>one</div>');
    const root=host.firstElementChild as HTMLElement;
    const viewport=root.querySelector<HTMLElement>('.overlay-scrollbar__viewport')!;
    const thumb=root.querySelector<HTMLElement>('.overlay-scrollbar__thumb')!;
    geometry(viewport);
    const group=bindOverlayScrollbars(host,true);
    try{
      expect(root.hasAttribute('data-overlay-scrollbar-bound')).toBe(true);
      expect(root.hasAttribute('data-overlay-scrollbar-overflow')).toBe(true);
      expect(thumb.style.height).toBe('25px');
      viewport.scrollTop=150;
      viewport.dispatchEvent(new Event('scroll'));
      viewport.dispatchEvent(new PointerEvent('pointermove',{bubbles:true,pointerType:'mouse'}));
      expect(thumb.style.transform).toBe('translateY(37.5px)');
      expect(root.hasAttribute('data-overlay-scrollbar-visible')).toBe(true);
      const template=document.createElement('template');
      template.innerHTML=renderOverlayViewport('list','data-ui-scroll-key="catalog"','<div>two</div>');
      patchEditorDOM(root,template.content.firstElementChild as HTMLElement,()=>{});
      group.rebind();
      expect(root.querySelector('.overlay-scrollbar__thumb')).toBe(thumb);
      expect(root.querySelector('.overlay-scrollbar__viewport')).toBe(viewport);
      expect(root.hasAttribute('data-overlay-scrollbar-visible')).toBe(true);
      expect(viewport.scrollTop).toBe(150);
      geometry(viewport,100,100);
      viewport.append(document.createElement('span'));
      await new Promise(resolve=>setTimeout(resolve,0));
      expect(root.hasAttribute('data-overlay-scrollbar-overflow')).toBe(false);
      root.remove();
      await new Promise(resolve=>setTimeout(resolve,0));
      expect(root.hasAttribute('data-overlay-scrollbar-bound')).toBe(false);
    }finally{group.dispose();host.remove();}
  });

  it('mounts the real Next area and inventory with the same scrollbar component; the chat stream remains independent',()=>{
    localStorage.clear();
    const game=new GameInstance();game.init([structuredClone(defaultDatapack)]);
    game.inits.startNewGame('base:init:schale_office');game.storyService.resetPlayback();
    const host=document.body.appendChild(document.createElement('main'));
    const ui=new UIController(game,host);
    try{
      ui.mount();ui.commands.stop();ui.render();
      const q=(selector:string)=>host.querySelector<HTMLElement>(selector)!;
      const left=q('[data-next-area-left-scroll]');
      const right=q('[data-next-area-right-scroll]');
      expect(left.parentElement?.hasAttribute('data-overlay-scrollbar-bound')).toBe(true);
      expect(right.parentElement?.hasAttribute('data-overlay-scrollbar-bound')).toBe(true);
      expect(q('.chat-stream').closest('[data-overlay-scrollbar]')).toBeNull();
      q('[data-area-workspace-open]').click();
      expect(q('[data-next-area-detail-scroll]').parentElement?.matches('[data-overlay-scrollbar]')).toBe(true);
      expect(q('[data-next-area-left-scroll]')).toBe(left);
      q('[data-next-game-hud] [data-service="inventory"]').click();
      expect(q('[data-next-inventory-page]').querySelectorAll('[data-overlay-scrollbar-bound]')).toHaveLength(3);
      expect(left.parentElement?.hasAttribute('data-overlay-scrollbar-bound')).toBe(false);
    }finally{ui.destroy();game.dispose();host.remove();localStorage.clear();}
  });

  it('ordinary modal owns its scrollbar and leaves special layouts unchanged',()=>{
    const modal=new ModalManager();
    try{
      const first=modal.open({title:'Test',body:'<p>Body</p>'});
      const wrap=first.querySelector<HTMLElement>('[data-overlay-scrollbar]')!;
      expect(wrap.hasAttribute('data-overlay-scrollbar-bound')).toBe(true);
      const second=modal.open({title:'Editor',appearance:'editor',body:'<p>Body</p>'});
      expect(wrap.hasAttribute('data-overlay-scrollbar-bound')).toBe(false);
      expect(second.querySelector(':scope > .modal-body')).not.toBeNull();
    }finally{modal.dispose();}
  });
});
function horizontalGeometry(viewport:HTMLElement,width=200,scroll=800){
  Object.defineProperty(viewport,'clientWidth',{configurable:true,value:width});
  Object.defineProperty(viewport,'scrollWidth',{configurable:true,value:scroll});
}
it('uses the same overlay on the x axis: native position, thumb travel, drag, wheel, no overflow and patch ownership',async()=>{
  const host=document.body.appendChild(document.createElement('main'));
  const html=(text:string)=>renderOverlayScrollbar('<div class="overlay-scrollbar__viewport"><div data-overlay-scrollbar-content>'+text+'</div></div>','','horizontal');
  host.innerHTML=html('one');
  const root=host.firstElementChild as HTMLElement,viewport=root.querySelector<HTMLElement>('.overlay-scrollbar__viewport')!,thumb=root.querySelector<HTMLElement>('.overlay-scrollbar__thumb')!;
  horizontalGeometry(viewport);
  const group=bindOverlayScrollbars(host,true);
  try{
    expect(root.dataset.overlayScrollbar).toBe('horizontal');
    expect(thumb.style.width).toBe('50px');
    expect(root.hasAttribute('data-overlay-scrollbar-visible')).toBe(false);
    viewport.scrollLeft=300;viewport.dispatchEvent(new Event('scroll'));
    viewport.dispatchEvent(new PointerEvent('pointermove',{bubbles:true,pointerType:'mouse'}));
    expect(thumb.style.transform).toBe('translateX(75px)');
    expect(root.hasAttribute('data-overlay-scrollbar-visible')).toBe(true);
    thumb.dispatchEvent(new PointerEvent('pointerdown',{bubbles:true,cancelable:true,button:0,pointerId:7,clientX:90,pointerType:'mouse'}));
    thumb.dispatchEvent(new PointerEvent('pointermove',{bubbles:true,pointerId:7,clientX:115,pointerType:'mouse'}));
    expect(viewport.scrollLeft).toBe(400);
    expect(thumb.style.transform).toBe('translateX(100px)');
    thumb.dispatchEvent(new PointerEvent('pointerup',{bubbles:true,pointerId:7,pointerType:'mouse'}));
    const wheel=new WheelEvent('wheel',{bubbles:true,cancelable:true,deltaX:80});
    thumb.dispatchEvent(wheel);
    expect(wheel.defaultPrevented).toBe(true);expect(viewport.scrollLeft).toBe(480);
    const vertical=new WheelEvent('wheel',{bubbles:true,cancelable:true,deltaY:40});
    thumb.dispatchEvent(vertical);expect(viewport.scrollLeft).toBe(520);
    const template=document.createElement('template');template.innerHTML=html('changed');
    patchEditorDOM(root,template.content.firstElementChild as HTMLElement,()=>{});
    group.rebind();
    expect(root.querySelector('.overlay-scrollbar__thumb')).toBe(thumb);
    expect(root.querySelector('.overlay-scrollbar__viewport')).toBe(viewport);
    expect(viewport.scrollLeft).toBe(520);
    horizontalGeometry(viewport,200,200);viewport.scrollLeft=0;group.refresh();
    expect(root.hasAttribute('data-overlay-scrollbar-overflow')).toBe(false);
    expect(root.hasAttribute('data-overlay-scrollbar-visible')).toBe(false);
    expect(thumb.style.width).toBe('0px');
  }finally{group.dispose();host.remove();}
});

it('binds the real workbench Ribbon and instance strip without scrolling the fixed tools or changing wheel semantics',()=>{
  localStorage.clear();
  const {game,configuration}=createAppRuntimeWithLibrary();game.applyEnabledPacks();
  const host=document.body.appendChild(document.createElement('main')),ui=new UIController(game,host,undefined,configuration);
  const oldRibbon=editorLayout.state.ribbon;
  try{
    ui.editor.openWorldBrowser(true);
    const q=(selector:string)=>host.querySelector<HTMLElement>(selector)!;
    const ribbon=q('[data-editor-ribbon-scroll]'),instances=q('[data-editor-instance-scroll]');
    const bars=[ribbon,instances].map(viewport=>{
      expect(viewport).toBeTruthy();
      const wrap=viewport.parentElement!;
      expect(wrap.dataset.overlayScrollbar).toBe('horizontal');
      expect(wrap.hasAttribute('data-overlay-scrollbar-bound')).toBe(true);
      expect(viewport.querySelector('[data-overlay-scrollbar-content]')).not.toBeNull();
      horizontalGeometry(viewport,200,800);
      viewport.dispatchEvent(new PointerEvent('pointermove',{bubbles:true,pointerType:'mouse'}));
      expect(wrap.hasAttribute('data-overlay-scrollbar-overflow')).toBe(true);
      return wrap;
    });
    const tools=q('.editor-workspace__instance-tools'),toggle=q('[data-editor-ribbon-toggle]');
    expect(bars[1].contains(tools)).toBe(false);
    expect(bars[0].contains(toggle)).toBe(false);
    expect(tools.querySelectorAll('button')).toHaveLength(2);
    for(const viewport of [ribbon,instances]){
      const wheel=new WheelEvent('wheel',{bubbles:true,cancelable:true,deltaY:60});
      viewport.dispatchEvent(wheel);
      expect(wheel.defaultPrevented).toBe(true);
      expect(viewport.scrollLeft).toBe(60);
      const ctrlWheel=new WheelEvent('wheel',{bubbles:true,cancelable:true,deltaY:30,ctrlKey:true});
      // happy-dom's WheelEvent extends UIEvent and does not retain modifier options.
      Object.defineProperty(ctrlWheel,'ctrlKey',{value:true});
      viewport.dispatchEvent(ctrlWheel);
      expect(ctrlWheel.defaultPrevented).toBe(false);expect(viewport.scrollLeft).toBe(60);
    }
    toggle.click();
    expect(q('[data-editor-ribbon-scroll]')).toBe(ribbon);
    expect(q('[data-editor-instance-scroll]')).toBe(instances);
    expect(q('.editor-workspace__instance-tools')).toBe(tools);
    expect(ribbon.scrollLeft).toBe(60);expect(instances.scrollLeft).toBe(60);
  }finally{
    ui.destroy();game.dispose();host.remove();editorLayout.setRibbon(oldRibbon);localStorage.clear();
  }
});
