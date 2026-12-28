import { expect,test } from 'vitest';
import { buildBackgroundView,renderBackground } from '../../../src/ui/presentation/background-service';
import { renderRegionDecoration } from '../../../src/ui/presentation/presentation-service';
import type { UIContext } from '../../../src/ui/runtime/context';
import type { PicQueryPort } from '../../../src/arona-clicker/contracts/presentation/pic-query';
import type { BackgroundLayerDef,ComponentPlacementDef } from '../../../src/engine/types/theme';
const pics={defOf:()=>({id:'demo:asset(pic):sample',src:'/sample.png',defaultFit:'cover'}),urlOf:()=>'/sample.png'} as unknown as PicQueryPort;

test('0744 Legacy background attachment only emits its three named CSS values',()=>{
  for(const attachment of ['local','fixed','scroll','sticky']){
    const layer={kind:'solid',value:'#ffffff',attachment} as BackgroundLayerDef;
    const expected=attachment==='sticky'?'fixed':attachment;
    expect(renderBackground(buildBackgroundView([layer],pics))).toContain('background-attachment:'+expected+';');
  }
});
test('0744 Next actual component projection emits finite supported geometry and fit even on malformed direct input',()=>{
  const render=(component:unknown)=>renderRegionDecoration({
    game:{pics},next:{input:{components:[component]}}
  } as unknown as UIContext,'header');
  const valid:ComponentPlacementDef={id:'sample',asset:'demo:asset(pic):sample',parent:'header',anchor:'center',fit:'contain',
    offset:{x:2,y:3,unit:'percent'},size:{width:42,unit:'px'}};
  expect(render(valid)).toContain('object-fit:contain');
  expect(render(valid)).toContain('left:calc(50% + 2%)');
  expect(render(valid)).toContain('width:42px');
  const malformed={...valid,fit:'stretch',offset:{x:'2',y:3,unit:'em'},size:{width:42,unit:'em'}};
  const cleaned=render(malformed);
  expect(cleaned).toContain('object-fit:cover');
  expect(cleaned).toContain('left:calc(50% + 0%)');
  expect(cleaned).not.toContain('object-fit:stretch');
  expect(cleaned).not.toContain('width:42em');
});
