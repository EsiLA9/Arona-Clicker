// @vitest-environment happy-dom
import { describe, expect, it, vi } from 'vitest';
import { GameInstance } from '../../../src/arona-clicker/runtime/runtime-game-instance';
import { defaultDatapack } from '../../../src/arona-clicker/content/default-datapack';
import { UIController } from '../../../src/ui/controller/controller';
import '../../../src/ui/runtime/service-definitions';

describe('Next contacts targeted refresh measurement',()=>{
  it('measures real controller character refresh on a populated roster',()=>{
    localStorage.clear();
    const pack=structuredClone(defaultDatapack);
    const variants=pack.characterVariants!;
    const seed=variants.find(v=>v.id==='Hoshino')!;
    const added=Array.from({length:100},(_,i)=>({...structuredClone(seed),id:'Measure'+i,isDefault:false,displayName:'Measure '+i}));
    variants.push(...added);
    const game=new GameInstance();game.init([pack]);game.inits.startNewGame('base:init:schale_office');
    for(const v of [seed,...added])game.mutations.acquireCharacter(v.id,'gacha');
    game.storyService.resetPlayback();
    const root=document.body.appendChild(document.createElement('main')),ui=new UIController(game,root);
    try{
      ui.mount();ui.commands.stop();ui.render();ui.requestThemePipeline(true);
      root.querySelector<HTMLButtonElement>('[data-workspace-navigation="contacts"]')!.click();
      root.querySelector<HTMLButtonElement>('[data-select-variant="Hoshino"]')!.click();
      game.storyService.resetPlayback();ui.refreshChatPanel();
      const roster=root.querySelector('[data-next-contacts-roster]')!;
      const rows=[...roster.querySelectorAll<HTMLButtonElement>('[data-select-variant]')];
      expect(rows.length).toBeGreaterThanOrEqual(101);
      const thread=root.querySelector('[data-next-contact-thread]')!;
      const groups=vi.spyOn(game.rosterSystem,'contactGroups');
      const owned=vi.spyOn(game.rosterSystem,'getOwned');
      const variant=vi.spyOn(game.rosterSystem,'getVariant');
      const target='Measure42';
      const namedRow=rows.find(row=>row.dataset.selectVariant===target)!;
      namedRow.style.setProperty('view-transition-name','active-contact','important');
      const start=performance.now();
      expect(ui.refreshCharacterColumns(target)).toBe(true);
      const elapsed=performance.now()-start;
      const retained=rows.filter(row=>root.contains(row)).length;
      console.log('CONTACT-REFRESH-SAMPLE '+JSON.stringify({rows:rows.length,groups:groups.mock.calls.length,owned:owned.mock.calls.length,variant:variant.mock.calls.length,retained,thread:thread===root.querySelector('[data-next-contact-thread]'),elapsedMs:Math.round(elapsed*100)/100}));
      expect(groups.mock.calls).toHaveLength(0);
      expect(owned.mock.calls.length).toBeLessThan(20);
      expect(variant.mock.calls.length).toBeLessThan(20);
      expect(owned.mock.calls.every(([,id])=>id===target||id==='Hoshino')).toBe(true);
      expect(retained).toBe(rows.length);
      expect(namedRow.style.getPropertyValue('view-transition-name')).toBe('active-contact');
      expect(namedRow.style.getPropertyPriority('view-transition-name')).toBe('important');
      groups.mockClear();owned.mockClear();variant.mockClear();
      // Real progression emits characterProgressChanged through the UI host.
      const result=game.mutations.addExp(target,10000);
      expect(result.ok).toBe(true);
      expect(root.querySelector('[data-contact-level="'+target+'"]')?.textContent).toBe('Lv.'+result.newLevel);
      expect(groups.mock.calls).toHaveLength(0);
      expect(owned.mock.calls.length).toBeLessThan(30);
      expect(rows.filter(row=>root.contains(row))).toHaveLength(rows.length);
      expect(root.querySelector('[data-next-contact-thread]')).toBe(thread);
      groups.mockClear();owned.mockClear();variant.mockClear();
      const selected=game.mutations.addExp('Hoshino',10000);
      expect(selected.ok).toBe(true);
      const affection=game.rosterSystem.cultivationOf(game.state,'Hoshino')!.affectionLevel;
      const badge=root.querySelector('.next-contact-profile-art .next-contact-avatar + .next-contact-affection');
      expect(badge?.getAttribute('aria-label')).toBe('好感等级 '+affection);
      expect(badge?.querySelector('b')?.textContent).toBe(String(affection));
      expect(root.querySelectorAll('.next-contact-profile-stats strong')).toHaveLength(2);
      expect(root.querySelector('.next-contact-row .next-contact-affection')).toBeNull();
      expect(root.querySelector('[data-next-contact-summary] .next-contact-profile-stats strong')?.textContent).toBe('Lv.'+selected.newLevel);
      expect(root.querySelector('[data-next-contact-thread]')).toBe(thread);
      expect(groups.mock.calls).toHaveLength(0);
      // Acquisition of a new real Variant requires roster structure projection.
      groups.mockClear();
      game.mutations.acquireCharacter('Shiroko','gacha');
      expect(root.querySelector('[data-select-variant="Shiroko"]')).not.toBeNull();
      expect(groups.mock.calls.length).toBeGreaterThan(0);
      expect(rows.filter(row=>root.contains(row))).toHaveLength(rows.length);
      expect(root.querySelector('[data-next-contact-thread]')).toBe(thread);
    }finally{ui.destroy();game.dispose();root.remove();localStorage.clear();vi.restoreAllMocks();}
  });
});