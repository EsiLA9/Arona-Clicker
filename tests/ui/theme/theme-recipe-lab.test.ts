// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ThemeTool } from '../../../src/ui/controller/theme-lab';
import { RecipeDraft, withRecipePalette } from '../../../src/ui/controller/theme-lab-draft';
import { css, defaultRecipe, resolveScheme, roles, type Recipe, type SchemeInput } from '../../../src/engine/theme-next';
import type { UIController } from '../../../src/ui/controller/controller';

const input:SchemeInput={local:{
  id:'fixture',revision:'1',palette:[{id:'original',color:{kind:'literal',hex:'#273c76'},role:'primary'}],
  roles:{primary:{kind:'slot',id:'original'},text:{kind:'literal',hex:'#030503'}},surfaces:[],omitCanvasBase:false
}};
const tools:ThemeTool[]=[];
function fixture() {
  const tool=new ThemeTool(), requestThemeRecipe=vi.fn((_recipe?:Recipe,_palette?:unknown)=>{});
  const ctrl={game:{world:{areas:new Map(),inits:new Map()},colorSystem:{selectThemeInput:()=>input}},requestThemeRecipe,requestThemePipeline:vi.fn()};
  tools.push(tool);tool.publish(true,'fixture','#273c76',input);tool.open(ctrl as unknown as UIController);
  const lab=tool.panel!;
  const el=<T extends HTMLElement=HTMLElement>(selector:string)=>lab.querySelector<T>(selector)!;
  el<HTMLButtonElement>('[data-recipe-open]').click();
  return {tool,lab,el,requestThemeRecipe,ctrl};
}
async function frame() { await new Promise<void>(resolve=>requestAnimationFrame(()=>resolve()));await Promise.resolve(); }
afterEach(()=>{for(const tool of tools.splice(0))tool.close();vi.restoreAllMocks();document.body.replaceChildren();});

describe('0724 recipe draft / preview',()=>{
  it('compares and exports a replayable declaration and independent recipe without changing source',()=>{
    const draft=new RecipeDraft();
    const original=JSON.stringify(input);
    for(const preset of ['blue','yellow','pink','gray'] as const){
      draft.selectPalette(preset);
      const before=draft.compare(input);
      const paletteIds=draft.palette!.map(s=>s.id);
      expect(draft.setParameter('canvas',.72).ok).toBe(true);
      const after=draft.compare(input);
      expect(css(after.baseline.roles.bg.value)).toBe(css(before.baseline.roles.bg.value));
      expect(css(after.draft.roles.bg.value)).not.toBe(css(after.baseline.roles.bg.value));
      expect(after.draft.roles.text.value).toEqual(after.baseline.roles.text.value);
      draft.moveSlot(0,1);
      expect(draft.palette!.map(s=>s.id)).toEqual([paletteIds[1],paletteIds[0],paletteIds[2]]);
      const exported=draft.export(input,[]);
      const replay=JSON.parse(exported.split('export const themeRecipeReplay = ')[1].replace(/ as const;\n$/,''));
      const scheme=resolveScheme({...replay.input,groups:new Map(replay.input.groups)},replay.recipe);
      for(const role of roles)expect(css(scheme.roles[role].value)).toBe(replay.roles[role].value);
      draft.reset();
      expect(draft.compare(input).baseline).toEqual(draft.compare(input).draft);
    }
    expect(draft.setParameter('panel',NaN).ok).toBe(false);
    expect(draft.lastValid.panel).toBe(defaultRecipe.panel);
    expect(JSON.stringify(input)).toBe(original);
  });

  it('builds identical local projection for real preview and comparison and preserves existing slot references',()=>{
    const draft=new RecipeDraft();draft.selectPalette('pink');
    const projection=withRecipePalette(input,draft.palette);
    expect(projection.local?.roles.primary).toEqual({kind:'slot',id:'recipe-1'});
    expect(projection.local?.palette.some(s=>s.id==='original')).toBe(true);
    expect(draft.compare(input).draft).toEqual(resolveScheme(projection,draft.lastValid));
  });

  it('does not preview by default; coalesces real preview requests, persists draft on back, and restores on close',async()=>{
    const {tool,el,requestThemeRecipe}=fixture();
    const live=el<HTMLInputElement>('[data-live-preview]'), slider=el<HTMLInputElement>('[data-recipe-param=canvas]');
    const bg=()=>el('[data-samples] [data-role=bg]').textContent;
    const baseline=bg();
    slider.value='.7';slider.dispatchEvent(new Event('input'));await frame();
    expect(bg()).not.toBe(baseline);
    expect(requestThemeRecipe).not.toHaveBeenCalled();
    live.click();
    slider.value='.68';slider.dispatchEvent(new Event('input'));
    slider.value='.66';slider.dispatchEvent(new Event('input'));
    await frame();
    expect(requestThemeRecipe).toHaveBeenCalledTimes(1);
    expect(requestThemeRecipe.mock.calls[0][0]?.canvas).toBe(.66);
    el<HTMLButtonElement>('[data-back]').click();
    el<HTMLButtonElement>('[data-recipe-open]').click();
    expect(slider.valueAsNumber).toBe(.66);
    tool.close();
    expect(requestThemeRecipe.mock.calls[requestThemeRecipe.mock.calls.length-1]?.[0]).toBeUndefined();
    expect(document.querySelector('.theme-lab')).toBeNull();
  });

  it('switch, failed preview, queued cancellation, and reset do not leave ephemeral state active',async()=>{
    const {tool,el,requestThemeRecipe}=fixture();
    const live=el<HTMLInputElement>('[data-live-preview]');
    requestThemeRecipe.mockImplementationOnce(()=>{throw Error('injected preview failure');});
    live.click();await frame();
    expect(live.checked).toBe(false);
    expect(el('[data-error]').textContent).toContain('injected preview failure');
    expect(requestThemeRecipe.mock.calls[requestThemeRecipe.mock.calls.length-1]?.[0]).toBeUndefined();
    requestThemeRecipe.mockClear();
    live.click();el<HTMLButtonElement>('[data-reset]').click();await frame();
    expect(requestThemeRecipe).not.toHaveBeenCalled();
    live.click();await frame();
    expect(requestThemeRecipe).toHaveBeenCalledTimes(1);
    tool.publish(false,'fixture','#273c76',input);
    expect(live.disabled).toBe(true); expect(live.checked).toBe(false);
    tool.close();
  });

  it('offers selectable TS when clipboard denied, never silently applies or saves',async()=>{
    const {el,requestThemeRecipe}=fixture();
    const clipboard=vi.spyOn(navigator.clipboard,'writeText').mockRejectedValue(Error('denied'));
    el<HTMLButtonElement>('[data-copy]').click();await Promise.resolve();await Promise.resolve();
    expect(clipboard).toHaveBeenCalledTimes(1);
    const fallback=el<HTMLTextAreaElement>('[data-copy-fallback]');
    expect(fallback.hidden).toBe(false);
    expect(fallback.value).toContain('export const themeRecipeReplay');
    expect(requestThemeRecipe).not.toHaveBeenCalled();
  });
});

