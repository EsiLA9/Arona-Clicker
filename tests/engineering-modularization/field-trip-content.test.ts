import { resolveTripCardSources } from '../../src/arona-clicker/content/gameplay-b/field-trip-sources';
import { describe, expect, it } from 'vitest';
import { ruinsFieldTrip, ruinsFieldTripMap, RUINS_TRIP_ID } from '../../src/arona-clicker/content/gameplay-b/ruins-field-trip';
import { gameplayBMapDatapack, GAMEPLAY_B_MAP_SPOT_ID } from '../../src/arona-clicker/content/gameplay-b/gameplay-b-map-datapack';
import { validateDatapack } from '../../src/data-services/registry/registry-validate';
import { fieldTripPictures } from '../../src/arona-clicker/content/field-trip-pics';
import { validateFieldTrip } from '../../src/data-services/validation/field-trip';

const characterIds = new Set(['arona','shiroko','hoshino','serika','yuuka','mika','iori','miyako']);
const verify = (value:unknown) => validateFieldTrip(value,'ruins',characterIds);

describe('正式废墟调查声明', () => {
  it('默认数据包从旧地图终端只开放一条废墟调查，并通过正式验证', () => {
    const terminal = gameplayBMapDatapack.spots.find(spot=>spot.id===GAMEPLAY_B_MAP_SPOT_ID)!;
    expect(terminal.functionalities?.filter(fn=>fn.kind==='mapEntry').map(fn=>fn.mapId)).toEqual([RUINS_TRIP_ID]);
    expect(gameplayBMapDatapack.maps?.find(map=>map.id===RUINS_TRIP_ID)?.fieldTrip).toEqual(ruinsFieldTrip);
    expect(()=>validateDatapack({...gameplayBMapDatapack,maps:[ruinsFieldTripMap]}, {
      characterIds, gearIds:new Set(['base:gear:defense-vest','base:gear:attack-hat']), areaIds:new Set(['base:area:schale_main']),
    })).not.toThrow();
  });
  it('正式牌面、场景头像和随行物品引用独立 Pic，且卡图背景仅有 default',()=>{
    const known=new Set(fieldTripPictures.map(p=>p.id));
    const d=ruinsFieldTrip;
    expect(d.cards.every(c=>c.art?.type==='default'&&known.has(c.art.centerPicId!))).toBe(true);
    expect(d.locations.flatMap(l=>l.scenes).flatMap(s=>s.units).every(u=>known.has(u.portraitPicId!))).toBe(true);
    expect(d.items?.every(i=>known.has(i.iconPicId!))).toBe(true);
    expect(known.has(ruinsFieldTripMap.entryInfo?.coverPicId!)).toBe(true);
    expect(()=>verify({...d,cards:[{...d.cards[0],art:{type:'damage',centerPicId:d.cards[0].art?.centerPicId}},...d.cards.slice(1)]})).toThrow('.art.type');
    expect(()=>verify({...d,cards:[{...d.cards[0],art:{type:'default',centerPicId:'path.svg'}},...d.cards.slice(1)]})).toThrow('.art.centerPicId');
    expect(fieldTripPictures.filter(p=>p.tintable).length).toBe(13);
  });
  it('只接受有限的站位与表现枚举，场景意图不能混入站位卡组',()=>{
    const d=ruinsFieldTrip;
    expect(()=>verify({...d,cards:[{...d.cards[0],row:'middle'},...d.cards.slice(1)]})).toThrow('.row');
    const intent=d.cards.find(c=>c.kind==='intent')!;
    expect(()=>verify({...d,cards:d.cards.map(c=>c===intent?{...c,row:'front'}:c)})).toThrow('.row');
    const l=d.locations[0];
    expect(()=>verify({...d,locations:[{...l,scenes:[{...l.scenes[0],skin:'foo'},...l.scenes.slice(1)]},...d.locations.slice(1)]})).toThrow('.skin');
  });
  it('路线只接受实际存在、向前且不重复的后继',()=>{
    const rest=ruinsFieldTrip.locations[0].scenes[2];
    for(const ids of [['nothing'],['rest'],['guard'],['student','student'],[]]){
      const bad={...rest,exits:ids.map(sceneId=>({sceneId,note:'选择下一步'}))};
      const loc=ruinsFieldTrip.locations[0];
      expect(()=>verify({...ruinsFieldTrip,locations:[{...loc,scenes:[...loc.scenes.slice(0,2),bad]},...ruinsFieldTrip.locations.slice(1)]})).toThrow('exits');
    }
  });
  it('声明目标指向当前场景的有状态对象',()=>{
    const next=structuredClone(ruinsFieldTrip);
    const first=next.locations[0].scenes[0];
    const broken={...next,locations:[{...next.locations[0],scenes:[{...first,goal:{...first.goal,targets:['other-scene']}},...next.locations[0].scenes.slice(1)]},...next.locations.slice(1)]};
    expect(()=>verify(broken)).toThrow('locations[0].scenes[0].goal.targets');
  });
  it('全队退场的软败退仅能由有临时状态恢复的演习场景使用',()=>{
    const next=structuredClone(ruinsFieldTrip);
    const first=next.locations[0].scenes[0];
    const route=(exercise:boolean)=>({...next,locations:[{...next.locations[0],scenes:[
      {...first,exercise,goal:{...first.goal,defeat:'timeout'}},...next.locations[0].scenes.slice(1)
    ]},...next.locations.slice(1)]});
    expect(()=>verify(route(false))).toThrow('locations[0].scenes[0].goal.defeat');
    expect(()=>verify(route(true))).not.toThrow();
  });
  it('未知行为不能由引擎猜测；错误路径指向牌中动作',()=>{
    const next=structuredClone(ruinsFieldTrip);
    const broken={...next,cards:[{...next.cards[0],actions:[{type:'sideQuest',target:'selected'}]},...next.cards.slice(1)]};
    expect(()=>verify(broken)).toThrow('cards[0].actions[0].type');
  });
  it('奖励不能引用账户背包或任意外部物品',()=>{
    const next=structuredClone(ruinsFieldTrip);
    const first=next.locations[0].scenes[0], [gate,crate]=first.units;
    const broken={...next,locations:[{...next.locations[0],scenes:[{...first,units:[gate,{...crate,finds:[{id:'base:item:credit',count:1}]}]},...next.locations[0].scenes.slice(1)]},...next.locations.slice(1)]};
    expect(()=>verify(broken)).toThrow('locations[0].scenes[0].units[1].finds[0].id');
  });
});

describe('牌来源',()=>{
  it('固有与已装备的同一张牌合并；移除装备保留其他来源',()=>{
    const equipped=resolveTripCardSources(ruinsFieldTrip,{characterId:'shiroko',learnedSkillIds:[],equippedGear:[
      {id:'base:gear:defense-vest',name:'防御装备'},
      {id:'base:gear:attack-hat',name:'攻击装备'},
    ]});
    const unequipped=resolveTripCardSources(ruinsFieldTrip,{characterId:'shiroko',learnedSkillIds:[],equippedGear:[]});
    expect(equipped.cards.filter(id=>id==='cover')).toEqual(['cover']);
    expect(equipped.sources.cover).toBe('固有 / 装备 · 防御装备');
    expect(unequipped.sources.cover).toBe('固有');
    expect(equipped.cards).toContain('quick-shot');
    expect(unequipped.cards).not.toContain('quick-shot');
    expect(unequipped.cards).toContain('aim-shot');
    expect(unequipped.cards).not.toContain('deep-inspect');
  });
});
