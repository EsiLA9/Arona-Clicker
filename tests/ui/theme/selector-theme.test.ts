// @vitest-environment happy-dom
import { expect,it } from 'vitest';
import { GameInstance } from '../../../src/arona-clicker/runtime/runtime-game-instance';
import { baseDatapack } from '../../../src/data/test-datapack';
import { createUIContext } from '../../../src/ui/runtime/context';
import { renderSelectorPage } from '../../../src/ui/components/navigation/selector-page';
import { preferredInitId } from '../../../src/ui/presentation/selector-theme';

it('renders one atlas with its actual graph, overview and Next painting slots',()=>{
  const game=new GameInstance();
  try{
    game.init([structuredClone(baseDatapack)]);
    expect(game.inits.startNewGame('base:init:schale_office')).toBe(true);
    const ctx=createUIContext(game),id=preferredInitId(ctx);
    expect(id).toBe('base:init:schale_office');
    const parsed=document.createElement('div');
    parsed.innerHTML=renderSelectorPage(ctx,'restart',id,null,true,'init');
    expect(parsed.querySelector('[data-next-selector-page]')).not.toBeNull();
    expect(parsed.querySelector('[data-next-selector-background]')).not.toBeNull();
    expect(parsed.querySelector('[data-selector-graph]')).not.toBeNull();
    expect(parsed.querySelector('[data-selector-workbench]')).not.toBeNull();
    expect(parsed.querySelector('[data-selector-init-overview]')).not.toBeNull();
    expect(parsed.querySelector('.selector-topbar,.selector-super-background,.selector-graph-meta')).toBeNull();
  }finally{game.dispose();}
});
