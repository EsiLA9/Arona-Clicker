// @vitest-environment happy-dom
import {describe,expect,it} from 'vitest';
import {bindOverlayScrollbars,renderOverlayViewport} from '../../../src/ui/interaction/overlay-scrollbar';
import {patchEditorDOM} from '../../../src/ui/workspace/editor-dom';
import {ModalManager} from '../../../src/ui/interaction/modal';
import {GameInstance} from '../../../src/arona-clicker/runtime/runtime-game-instance';
import {defaultDatapack} from '../../../src/arona-clicker/content/default-datapack';
import {UIController} from '../../../src/ui/controller/controller';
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
      ui.mount();ui.commands.stop();ui.render();ui.requestThemePipeline(true);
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