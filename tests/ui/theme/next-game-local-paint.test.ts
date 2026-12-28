// @vitest-environment happy-dom
import { describe, expect, it } from 'vitest';
import { GameInstance } from '../../../src/arona-clicker/runtime/runtime-game-instance';
import { defaultDatapack } from '../../../src/arona-clicker/content/default-datapack';
import { createNextUIContext } from '../../../src/ui/runtime/context';
import { ConsumerThemeCache } from '../../../src/ui/presentation/next-consumer-bindings';
import { withRecipePalette } from '../../../src/ui/controller/theme-lab-draft';
import { contrast, serialize } from '../../../src/engine/theme-next/color';
import { checked, type Color } from '../../../src/engine/theme-next/types';
import type { ThemeDef } from '../../../src/engine/types/theme';
import { applyNextLocalPaint, applyNextPagePaint, buildNextEntityPaint, buildNextPagePaint, prepareNextLocalPaint, resolveNextLocalScheme } from '../../../src/ui/workspace/game-page-theme';

const areaId='base:area:schale_main',printer='base:spot:credit_printer',terminal='base:spot:comms_terminal';
const theme=(hex:string):ThemeDef=>({roleColors:{primary:{kind:'literal',hex}}});
const area={kind:'area',id:areaId,hostId:'left.panel'} as const;
const a={kind:'spot',id:printer,hostId:'card'} as const;
const b={kind:'spot',id:terminal,hostId:'card'} as const;
const key='--game-primary';
const colorOf=(scheme:ReturnType<typeof resolveNextLocalScheme>)=>checked(serialize(scheme.roles.primary.value));
function parseRGBA(value:string):Color {
  const parts=value.match(/^rgba\(([^,]+),\s*([^,]+),\s*([^,]+),\s*([^)]+)\)$/);
  if(!parts)throw Error('unexpected paint '+value);
  return {r:Number(parts[1])/255,g:Number(parts[2])/255,b:Number(parts[3])/255,a:Number(parts[4])};
}
function fixture(){
  const game=new GameInstance(),pack=structuredClone(defaultDatapack);
  const baseTheme=theme('#3672aa');
  const definition=pack.areas.find(row=>row.id===areaId)!;
  delete definition.themeId; definition.theme=baseTheme;if(definition.presentation?.default)definition.presentation.default.theme=baseTheme;
  for(const [spotId,color] of [[printer,'#b52840'],[terminal,'#198041']] as const){
    const def=pack.spots.find(row=>row.id===spotId)!;
    delete def.themeId; def.theme=theme(color);if(def.presentation?.default)def.presentation.default.theme=def.theme;
  }
  game.init([pack]);game.inits.startNewGame('base:init:schale_office');game.storyService.resetPlayback();
  const cache=new ConsumerThemeCache();
  const context=(revision='1',preview=false)=>{
    const raw=game.colorSystem.selectThemeInput({viewId:'local-paint-test',mode:'game',contentRevision:revision,sessionRevision:1});
    const input=preview?withRecipePalette(raw,[{id:'lab-test',role:'primary',color:{kind:'literal',hex:'#c29121'}}]):raw;
    return createNextUIContext(game,input,undefined,undefined,undefined,cache);
  };
  return {game,cache,context};
}
describe('Native Next game visual scopes',()=>{
  it('shares real Area root, keeps two facility colors and paired ink independent; local repaint and clear touch only owned keys',()=>{
    const {game,context}=fixture();
    const root=document.createElement('main'), left=document.createElement('article'), right=document.createElement('article');
    root.append(left,right);
    try{
      let ctx=context();
      const rootPaint=buildNextPagePaint(ctx);
      expect(buildNextPagePaint(ctx)).toBe(rootPaint);
      expect(resolveNextLocalScheme(ctx,area)).toBe(ctx.next!.root);
      expect(prepareNextLocalPaint(ctx,area)).toEqual({});
      expect(colorOf(resolveNextLocalScheme(ctx,a))).toBe('#b52840');
      expect(colorOf(resolveNextLocalScheme(ctx,b))).toBe('#198041');
      expect(resolveNextLocalScheme(ctx,a)).toBe(resolveNextLocalScheme(context(),a));
      const initialA=buildNextEntityPaint(ctx,a), initialB=buildNextEntityPaint(ctx,b);
      applyNextPagePaint(root,rootPaint);
      left.style.setProperty('--game-other-component','keep');
      left.style.setProperty('--game-line','custom prior');
      applyNextLocalPaint(left,prepareNextLocalPaint(ctx,a));
      applyNextLocalPaint(right,prepareNextLocalPaint(ctx,b));
      const rightBefore=right.style.cssText, rootBefore=root.style.cssText;
      expect(left.style.getPropertyValue(key)).toBe(initialA[key]);
      expect(right.style.getPropertyValue(key)).toBe(initialB[key]);
      for(const paint of [initialA,initialB])for(const role of ['paper','surface','active','accent','hud-round']){
        const ratio=checked(contrast(parseRGBA(paint['--game-'+role+'-ink']),parseRGBA(paint['--game-'+role])));
        expect(ratio).toBeGreaterThanOrEqual(ctx.next!.root.recipe.textMin-.001);
      }

      expect(game.mutations.setEntityThemeSlot('spot:'+printer,{kind:'custom',customTheme:theme('#6a31a8')})).toBe(true);
      ctx=context();
      expect(colorOf(resolveNextLocalScheme(ctx,a))).toBe('#6a31a8');
      expect(buildNextEntityPaint(ctx,b)).toBe(initialB);
      applyNextLocalPaint(left,prepareNextLocalPaint(ctx,a));
      expect(left.style.getPropertyValue(key)).not.toBe(initialA[key]);
      expect(right.style.cssText).toBe(rightBefore);
      expect(root.style.cssText).toBe(rootBefore);

      // An empty explicit override is a genuine removal of local semantic colors.
      expect(game.mutations.setEntityThemeSlot('spot:'+printer,{kind:'custom',customTheme:{}})).toBe(true);
      ctx=context();
      expect(prepareNextLocalPaint(ctx,a)).toEqual({});
      applyNextLocalPaint(left,prepareNextLocalPaint(ctx,a));
      expect(left.style.getPropertyValue(key)).toBe('');
      expect(left.style.getPropertyValue('--game-other-component')).toBe('keep');
      expect(left.style.getPropertyValue('--game-line')).toBe('custom prior');
      expect(right.style.cssText).toBe(rightBefore);
      expect(root.style.cssText).toBe(rootBefore);
    }finally{game.dispose();}
  });
  it('does not reapply root Area over page preview; distinct authored local host and content revision are resolved independently',()=>{
    const {game,context}=fixture();
    try{
      const original=context(), preview=context('1',true);
      expect(buildNextPagePaint(preview)[key]).not.toBe(buildNextPagePaint(original)[key]);
      expect(resolveNextLocalScheme(preview,area)).toBe(preview.next!.root);
      expect(prepareNextLocalPaint(preview,area)).toEqual({});
      expect(colorOf(resolveNextLocalScheme(preview,a))).toBe('#b52840');
      expect(buildNextPagePaint(context())[key]).toBe(buildNextPagePaint(original)[key]);

      const custom:ThemeDef={...theme('#b52840'),presentation:{hosts:[
        {id:'card',localTheme:{reach:'self',roleColors:{primary:{kind:'literal',hex:'#125d8c'}}}},
      ]}};
      game.mutations.setEntityThemeSlot('spot:'+printer,{kind:'custom',customTheme:custom});
      const one=context(),other=context('2');
      expect(colorOf(resolveNextLocalScheme(one,a))).toBe('#125d8c');
      expect(colorOf(resolveNextLocalScheme(one,{...a,hostId:'card.action'}))).toBe('#b52840');
      expect(resolveNextLocalScheme(one,a)).not.toBe(resolveNextLocalScheme(other,a));
      expect(buildNextEntityPaint(one,a)).toEqual(buildNextEntityPaint(other,a));
      expect(prepareNextLocalPaint(one,{kind:'spot',id:'base:spot:archive',hostId:'card'})).toEqual({});
    }finally{game.dispose();}
  });
});
