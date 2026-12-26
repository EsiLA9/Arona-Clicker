// @vitest-environment happy-dom
import {describe,expect,it} from 'vitest';
import {GameInstance} from '../../../src/arona-clicker/runtime/runtime-game-instance';
import {defaultDatapack} from '../../../src/arona-clicker/content/default-datapack';
import {UIController} from '../../../src/ui/controller/controller';
import '../../../src/ui/runtime/service-definitions';

describe('Next enhancement management and active effect overview',()=>{
  it('shows real current mounts without requiring an owned enhancement and removes only reversible owned enhancements',()=>{
    const credit='base:enhancement:credit_system',research='base:enhancement:research_grant';
    const pack=structuredClone(defaultDatapack);
    pack.enhancements.find(def=>def.id===research)!.irreversible=true;
    const game=new GameInstance();
    game.init([pack]);game.inits.startNewGame('base:init:schale_office');
    game.storyService.resetPlayback();
    const root=document.body.appendChild(document.createElement('main'));
    const ui=new UIController(game,root);
    const query=(selector:string)=>document.querySelector<HTMLButtonElement>(selector)!;
    const open=()=>root.querySelector<HTMLButtonElement>('[data-next-enhancement-manager]')!.click();
    try{
      ui.mount();ui.commands.stop();ui.render();ui.requestThemePipeline(true);
      root.querySelector<HTMLButtonElement>('[data-next-area-right-tab="enh"]')!.click();
      open();
      expect(document.querySelector('.next-enhancement-overview')?.textContent).toContain('本轮尚未获得区域或设施强化');
      expect(document.querySelector('.next-enhancement-overview')?.textContent).toContain('当前生效效果');
      query('.app-modal.is-open .modal-close').click();
      game.mutations.changeResource('base:resource:credit',500,'adjustment');
      ui.refreshLight();
      root.querySelector<HTMLButtonElement>(`[data-purchase-enh="${credit}"]`)!.click();
      expect(game.getView().unlockedEnhancements).toContain(credit);
      expect(game.getView().activeAffectors.some(a=>a.packId.endsWith('credit_system_mult'))).toBe(true);
      // Model an enhancement acquired during a previous visit to the library.
      expect(game.mutations.addEnhancement(research)).toBe(true);
      ui.refreshPanels(['right']);
      open();
      const panel=document.querySelector('.next-enhancement-overview')!;
      expect(panel.textContent).toContain('研究拨款');
      expect(panel.textContent).toContain('财政系统升级');
      expect(panel.textContent).toContain('×1.5');
      expect(query(`[data-remove-enh="${research}"]`).disabled).toBe(true);
      query(`[data-remove-enh="${research}"]`).click();
      expect(game.getView().unlockedEnhancements).toContain(research);
      query(`[data-remove-enh="${credit}"]`).click();
      expect(game.getView().unlockedEnhancements).not.toContain(credit);
      expect(game.getView().activeAffectors.some(a=>a.packId.endsWith('credit_system_mult'))).toBe(false);
      expect(document.querySelector(`[data-remove-enh="${credit}"]`)).toBeNull();
      query('.app-modal.is-open .modal-close').click();
      expect(ui.gamePageRenderer).toBe('next');
      expect(root.querySelector(`[data-purchase-enh="${credit}"]`)).not.toBeNull();
    }finally{ui.destroy();game.dispose();root.remove();}
  });
});
