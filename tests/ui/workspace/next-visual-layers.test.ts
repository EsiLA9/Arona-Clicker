import {describe,it,expect,vi} from 'vitest';
import { GameInstance } from '../../../src/arona-clicker/runtime/runtime-game-instance';
import { defaultDatapack } from '../../../src/arona-clicker/content/default-datapack';
import { createUIContext } from '../../../src/ui/runtime/context';
import { buildNextVisualStacks } from '../../../src/ui/components/world/next-visual-layers';
import type { BackgroundLayerDef,ThemeDef } from '../../../src/engine/types/theme';

const area={kind:'area' as const,id:'base:area:schale_main'};
const spot={kind:'spot' as const,id:'base:spot:credit_printer'};
const pic=(id:string,value='base:background(pic):hoshino',extra:Partial<BackgroundLayerDef>={}):BackgroundLayerDef=>({id,kind:'image',value,...extra});
const solid=(id:string,value='#4488cc'):BackgroundLayerDef=>({kind:'solid',id,value});
const fallback:ThemeDef={background:[pic('background')]};
function setup(){
  const game=new GameInstance();game.init([structuredClone(defaultDatapack)]);
  return {game,ctx:createUIContext(game)};
}
describe('native Play visual-stack contract uses the authored Next compiler',()=>{
  it('keeps five independently ordered paints, group opacity and all three picture identities without URL lookup',()=>{
    const {game,ctx}=setup();
    try{
      const query=vi.spyOn(game.pics,'urlOf');
      const layers:BackgroundLayerDef[]=[
        pic('image-1','base:background(pic):hoshino',{opacity:.7,position:'72% 50%',size:'auto 92%',rotation:14,scale:1.1,repeat:'no-repeat',blendMode:'screen'}),
        solid('base','#113355'),
        pic('image-2','base:overlay(pic):triangles',{blendMode:'multiply'}),
        {id:'gradient',kind:'gradient',value:'linear-gradient(35deg, #123456 0%, var(--ac-primary) 100%)'},
        pic('image-3','base:background(pic):not_registered',{opacity:.4,attachment:'fixed'}),
      ];
      const theme:ThemeDef={...fallback,presentation:{hosts:[
        {id:'left.panel',opacity:.6,layers,layerOrder:['base','image-1','gradient','image-2','image-3']},
        {id:'centerPanel.area.main',layers:[solid('panorama','#ff9900')]},
        {id:'card',layers:[pic('card')]},
      ]}};
      const [cover,panorama]=buildNextVisualStacks(ctx,area,theme);
      expect(cover).toMatchObject({hostId:'left.panel',opacity:.6,cleared:false});
      expect(cover.layers.map(l=>l.paint.kind)).toEqual(['solid','image','gradient','image','image']);
      expect(cover.layers.filter(l=>l.paint.kind==='image').map(l=>l.paint.kind==='image'&&l.paint.picId)).toEqual(['base:background(pic):hoshino','base:overlay(pic):triangles','base:background(pic):not_registered']);
      expect(cover.layers[1]).toMatchObject({opacity:.7,size:'auto 92%',rotation:14,scale:1.1,position:[.72,.5],blendMode:'screen'});
      expect(cover.layers[4]).toMatchObject({attachment:'fixed',opacity:.4});
      expect(panorama).toMatchObject({hostId:'centerPanel.area.main',layers:[{paint:{kind:'solid'}}]});
      expect(buildNextVisualStacks(ctx,spot,theme)[0]).toMatchObject({hostId:'card',layers:[{size:'contain'}]});
      expect(query).not.toHaveBeenCalled();
    }finally{game.dispose();}
  });
  it('distinguishes absent declaration, inherited cover, deliberate blank, disabled/zero, and invalid-only',()=>{
    const {game,ctx}=setup();
    try{
      const cases:{layers:BackgroundLayerDef[]|undefined;opacity?:number;hostId:string;clear:boolean;kinds:string[]}[]=[
        {layers:undefined,hostId:'global',clear:false,kinds:['image']},
        {layers:[],hostId:'left.panel',clear:true,kinds:[]},
        {layers:[{kind:'empty',value:''}],hostId:'left.panel',clear:true,kinds:['empty']},
        {layers:[pic('off',undefined,{enabled:false})],hostId:'left.panel',clear:true,kinds:[]},
        {layers:[pic('zero',undefined,{opacity:0})],hostId:'left.panel',clear:true,kinds:[]},
        {layers:[pic('nonempty')],opacity:0,hostId:'left.panel',clear:true,kinds:[]},
        {layers:[pic('late','base:background(pic):missing')],hostId:'left.panel',clear:false,kinds:['image']},
        {layers:[pic('malicious','javascript:alert(1)')],hostId:'left.panel',clear:false,kinds:[]},
      ];
      for(const row of cases){
        const [left,panorama]=buildNextVisualStacks(ctx,area,{...fallback,presentation:{hosts:[{id:'left.panel',layers:row.layers,opacity:row.opacity}]}});
        expect(left.hostId).toBe(row.hostId);
        expect(left.cleared).toBe(row.clear);
        expect(left.layers.map(l=>l.paint.kind)).toEqual(row.kinds);
        expect(panorama.layers).toEqual(left.layers);
        expect(panorama.cleared).toBe(left.cleared);
      }
      const [none]=buildNextVisualStacks(ctx,area,undefined);
      expect(none).toMatchObject({source:'none',cleared:false,layers:[]});
      const [mixed]=buildNextVisualStacks(ctx,area,{background:[{kind:'empty',value:''},solid('s')]});
      expect(mixed.cleared).toBe(false);
      expect(mixed.layers.map(l=>l.paint.kind)).toEqual(['empty','solid']);
    }finally{game.dispose();}
  });
  it('keeps duplicates distinct, preserves anonymous original identity through rejected layers and merges active state',()=>{
    const {game,ctx}=setup();
    try{
      const first=[solid('same','#123456'),pic('same'),{kind:'solid' as const,value:'bad color'},{kind:'image' as const,value:'base:overlay(pic):triangles'},pic('named')];
      const theme:ThemeDef={presentation:{hosts:[{id:'card',layers:first,layerOrder:['same','named'],states:{active:{layers:[pic('named','base:background(pic):alternate')],layerOrder:['named','same']}}}]}};
      const [base]=buildNextVisualStacks(ctx,spot,theme);
      const [selected]=buildNextVisualStacks(ctx,spot,theme,'active');
      expect(base.layers).toHaveLength(4);
      expect(new Set(base.layers.map(l=>l.key)).size).toBe(4);
      expect(base.issues.some(i=>i.code==='duplicate-layer')).toBe(true);
      expect(base.layers.map(l=>l.paint.kind)).toEqual(['solid','image','image','image']);
      expect(selected.layers[0].key).toBe(base.layers[1].key);
      expect(selected.layers[0].paint).toMatchObject({kind:'image',picId:'base:background(pic):alternate'});
      const anonymous=base.layers.find(l=>l.paint.kind==='image'&&l.paint.picId==='base:overlay(pic):triangles');
      const amended:ThemeDef={presentation:{hosts:[{id:'card',layers:first.map((l,i)=>i===2?solid('new-valid'):l)}]}};
      const [next]=buildNextVisualStacks(ctx,spot,amended);
      expect(next.layers.find(l=>l.paint.kind==='image'&&l.paint.picId==='base:overlay(pic):triangles')?.key).toBe(anonymous?.key);
      expect(next.layers.find(l=>l.paint.kind==='image'&&l.paint.picId==='base:overlay(pic):triangles')?.key).toContain('/layers');
    }finally{game.dispose();}
  });
});
it('keeps independent percent and pixel coordinates and resolves direction words on their own axes',()=>{
  const {game,ctx}=setup();
  try{
    const cases:[string|undefined,unknown][]=[
      [undefined,[.5,.5]],['25% 70%',[.25,.7]],['12px -4px',['12px','-4px']],
      ['50% 12px',[.5,'12px']],['-2.5px 75%',['-2.5px',.75]],['12px',['12px',.5]],
      ['top',[.5,0]],['bottom',[.5,1]],['left',[0,.5]],['right',[1,.5]],
      ['top right',[1,0]],['right top',[1,0]],['center left',[0,.5]],['bottom center',[.5,1]],
      ['12px top',['12px',0]],['left 75%',[0,.75]],[' +.5px  75% ',['0.5px',.75]]
    ];
    for(const [position,expected] of cases){
      const [cover]=buildNextVisualStacks(ctx,area,{background:[pic('photo',undefined,{position})]});
      expect(cover.layers[0]?.position,position).toEqual(expected);
      expect(cover.layers[0]?.paint,position).toMatchObject({kind:'image',position:expected});
      expect(cover.issues,position).toEqual([]);
    }
    for(const position of ['top bottom','left right','top 12px','12px left','10em 20%','Infinitypx','NaN%','calc(50% + 2px)','0% 0% 0%','12px; color:red']){
      const [cover]=buildNextVisualStacks(ctx,area,{background:[pic('photo',undefined,{position})]});
      expect(cover.layers,position).toEqual([]);
      expect(cover.issues.some(issue=>issue.path.endsWith('/position')),position).toBe(true);
    }
  }finally{game.dispose();}
});
