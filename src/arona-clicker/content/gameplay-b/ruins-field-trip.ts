import { tripCenterPicId, tripAvatarPicId, tripItemPicId, tripPropPicId, tripNotebookPicId, type TripCardArtFamily } from '../field-trip-pics';
import type { FieldTripDef, FieldTripMapDef, TripCardDef, TripSceneDef, TripUnitDef, TripGoal, TripSceneUnitDef } from '../../../data-services/contracts/field-trip';

export const RUINS_TRIP_ID = 'gameplay-b:map:ruins-field-trip';
export const RUINS_TRIP_ENTRY = 'ruins-trip-entry';

const opponent = { kind: 'otherActor', side: 'opponent', retarget: true } as const;
const ally = { kind: 'otherActor', side: 'ally', retarget: true } as const;
const owner = { kind: 'owner', retarget: false } as const;
// Authored values follow the prototype's grade ratios, preserving the existing B effects.
const ranked=(weights:readonly number[],amounts:readonly number[]):NonNullable<TripCardDef['rank']>=>({weights,scale:{actionIndex:0,amounts}});
const standardPower=[2,3,4,5,6,7,8,10,12];
const skillPower=[3,5,6,8,9,11,12,15,18];
const art=(family:TripCardArtFamily)=>({type:'default' as const,centerPicId:tripCenterPicId(family)});
const cards: readonly TripCardDef[] = [
  { id:'strike',art:art('damage'), rank:ranked([30,70,0,0,0,0],standardPower), name:'挥击', description:'阻碍和敌人均可削弱。', kind:'normal', themes:['战斗','探索','近身操作'], target:opponent, cost:0, gain:1, effect:'伤害', actions:[{type:'damage', target:'selected', amount:6}] },
  { id:'observe',art:art('observe'), rank:ranked([0,0,0,100,0,0],[1,1,1,2,2,2,3,3,4]), name:'观察周围', description:'发现薄弱处，为下一次有效推进提供加成。', kind:'normal', themes:['探索','调查','警戒','战斗','交流'], target:opponent, cost:0, gain:1, effect:'观察力', actions:[{type:'applyBuff',target:'selected',buff:'weakness',amount:2}], priority:1 },
  { id:'inspect',art:art('investigate'), rank:ranked([0,0,0,40,60,0],standardPower), name:'搜索物资', description:'查找机关、待查记录和藏匿物品。', kind:'normal', themes:['探索','调查','近身操作'], target:opponent, cost:0, gain:1, effect:'调查力', actions:[{type:'reduce',target:'selected',amount:6,effect:'调查力'}] },
  { id:'cover',art:art('shield'), rank:ranked([70,30,0,0,0,0],[1,2,3,3,4,5,5,7,8]), row:'back', innate:true, gearIds:['base:gear:defense-vest'], name:'保护队友', description:'为队友施加护盾。', kind:'normal', themes:['支援','警戒','战斗'], target:ally, cost:0, gain:1, effect:'护盾', actions:[{type:'applyBuff',target:'selected',buff:'shield',amount:4}] },
  { id:'ask',art:art('persuade'), rank:ranked([0,0,0,0,0,100],standardPower), name:'询问情况', description:'降低交谈者的疑虑。', kind:'normal', themes:['交流'], target:opponent, cost:0, gain:1, effect:'说服力', actions:[{type:'reduce',target:'selected',amount:6,effect:'说服力'}] },
  { id:'aim-shot',art:art('damage'),rank:ranked([0,0,25,75,0,0],standardPower.slice(0,5)),row:'front',name:'瞄准射击',description:'攻击警戒无人机。',kind:'normal',themes:['战斗','警戒'],target:opponent,cost:0,effect:'伤害',actions:[{type:'damage',target:'selected',amount:6}],characterIds:['shiroko'] },
  { id:'quick-shot',art:art('damage'),rank:ranked([0,0,70,30,0,0],[2,3,3,4,5,6,7,8,10]),row:'front',name:'快速射击',description:'装备支持下迅速射击。',kind:'normal',themes:['战斗','警戒'],target:opponent,cost:1,effect:'伤害',gearIds:['base:gear:attack-hat'],actions:[{type:'damage',target:'selected',amount:5}],priority:1 },
  { id:'deep-inspect',art:art('investigate'),rank:ranked([0,0,0,30,70,0],skillPower),row:'back', name:'深度调查', description:'对照线索还原现场经过。', kind:'skill', themes:['探索','调查'], target:opponent,cost:3,effect:'调查力',actions:[{type:'reduce',target:'selected',amount:9,effect:'调查力'}],characterIds:['hoshino'] },
  { id:'talk-skill',art:art('persuade'),rank:ranked([0,0,0,0,35,65],skillPower),row:'front',name:'引导话题',description:'把话题引向尚未解释的细节。',kind:'skill',themes:['交流'],target:opponent,cost:3,effect:'说服力',actions:[{type:'reduce',target:'selected',amount:9,effect:'说服力'}],characterIds:['serika','yuuka'] },
  { id:'snipe',art:art('damage'),rank:ranked([0,0,0,70,30,0],[3,5,7,8,10,12,13,17,20]),row:'back',name:'弱点狙击',description:'无视两点防御。',kind:'skill',themes:['战斗'],target:opponent,cost:4,effect:'伤害',actions:[{type:'damage',target:'selected',amount:10,pierce:2}],characterIds:['shiroko','iori'] },
  { id:'rest',art:art('heal'), rank:{weights:[100,0,0,0,0,0]}, name:'休整', description:'恢复身体状态和技力。', kind:'normal', themes:['休息'],target:owner,cost:0,actions:[{type:'recover',target:'self',resource:'hp',amount:3},{type:'recover',target:'self',resource:'sCost',amount:1}] },
  { id:'drone-shot',art:art('damage'),name:'普通射击',kind:'intent',target:{...opponent,retarget:false},cost:1,effect:'伤害',actions:[{type:'damage',target:'selected',amount:5}] },
  { id:'disrupt',art:art('interrupt'),name:'干扰行动',kind:'intent',target:{kind:'otherCard',side:'opponent',retarget:false},cost:1,actions:[{type:'controlAction',target:'selected'}] },
  { id:'lock-on',art:art('observe'),name:'锁定目标',kind:'intent',target:{...opponent,retarget:false},cost:1,actions:[{type:'applyBuff',target:'selected',buff:'weakness',amount:1}] },
  { id:'gate-close',art:art('neutral'),name:'缓慢合拢',kind:'intent',target:owner,cost:1,actions:[{type:'recover',target:'self',resource:'hp',amount:1}] },
  { id:'self-check',art:art('neutral'),name:'自检',kind:'intent',target:owner,cost:1,actions:[{type:'recover',target:'self',resource:'hp',amount:1}] },
  { id:'questioning',art:art('neutral'),name:'试探询问',kind:'intent',target:owner,cost:1,actions:[{type:'recover',target:'self',resource:'hp',amount:2}] },
];
const targets = (ids:readonly string[],limit:number,timeout:'timeout'|'failure'='timeout',any=false):TripGoal => ({kind:'targets',targets:ids,limit,timeout,any});
const drone = (id:string,name:string,hp:number,trait?:TripUnitDef['trait']): TripSceneUnitDef => ({
 id,name,portraitPicId:tripAvatarPicId(id==='heavy-drone'?'heavy-drone':'drone'),description:'警戒设施，锁定后射击。',unit:{kind:'enemy',hp,sCost:3,capacity:6,regen:1,speed:7,defense:0,...(trait?{trait}:{})},cardIds:['drone-shot','lock-on','disrupt'],
});
const scenes:readonly TripSceneDef[] = [
  { id:'entrance',name:'废墟入口',objective:'打开铁门',line:'老师，车辙一直通到门里。我们先打开铁门，想取货箱里的东西也可以一起处理。',
    themes:['探索','调查','警戒','近身操作'],goal:targets(['gate'],8,'failure'),units:[
      { portraitPicId:tripPropPicId('gate'),id:'gate',name:'生锈的铁门',description:'必须开启。调查机关或削弱阻碍。',unit:{kind:'openable',hp:10,capacity:2,sCost:2},cardIds:['gate-close'],complete:'铁门终于停住，通路打开了。' },
      { portraitPicId:tripItemPicId(0),id:'crate',name:'货箱',description:'可选开启。观察能找到薄弱处。',unit:{kind:'openable',hp:6,capacity:3},finds:[{id:'maintenance-part',count:1}] },
    ],success:'通路打开，可以进入废墟。',failure:'未能打开通路，调查中止。' },
  { id:'guard',name:'警戒无人机',objective:'击退两架无人机',line:'上面！两架无人机。先观察它们的动向，小心行动被打断。',
    themes:['战斗','警戒','支援'],goal:targets(['drone-a','drone-b'],6),units:[drone('drone-a','无人机 A',9),drone('drone-b','无人机 B',9,{name:'应急防护',when:'hit',buff:'shield',amount:2})],
    success:'无人机退出了通道，我们先找个地方休息。',timeout:'警戒尚未完全解除，调查队从侧门绕行。' },
  { id:'rest',name:'临时休息点',objective:'休整两轮',line:'先坐一会儿吧。长椅下面压着一张地下仓库的平面图。',
    themes:['休息'],goal:{kind:'rest',limit:2},units:[{portraitPicId:tripPropPicId('pin'),id:'bench',name:'候车长椅',description:'干燥，可以安心休整。'},{portraitPicId:tripPropPicId('pin'),id:'medbox',name:'旧医疗箱',description:'已取出可用补给。'}],
    finds:[{id:'warehouse-plan',count:1},{id:'medical-kit',count:1}],success:'休整结束。平面图上有两条路：进仓库查终端，或沿侧廊直接去出口附近。',
    exits:[{sceneId:'terminal',note:'调查控制终端，带着记录去见学生；还可以搜查储物柜。'},
           {sceneId:'student',note:'走侧廊直接去见学生。少走一站，但没有终端记录帮忙解释来意。'}] },
  { id:'terminal',name:'地下仓库',objective:'读取控制终端',line:'终端上刚多了一条留言，先查清内容。储物柜也能搜查。',
    themes:['探索','调查','近身操作'],goal:targets(['terminal'],5),units:[
      {portraitPicId:tripPropPicId('note'),id:'terminal',name:'控制终端',description:'必须查明信息，无法靠挥击读取。',unit:{kind:'information',hp:12,sCost:2,capacity:3},cardIds:['self-check'],complete:'终端记录显示，有位陌生的学生正在出口附近等待。'},
      {portraitPicId:tripItemPicId(0),id:'cabinet',name:'储物柜',description:'可选开启，似乎藏有备用电源。',unit:{kind:'openable',hp:6,capacity:2},finds:[{id:'spare-battery',count:1}]},
    ],success:'读完了记录，我们去见见留言的人。',timeout:'终端还有未读内容，先根据平面图找到出口方向。' },
  {id:'student',skin:'debate',name:'陌生的学生',objective:'消除陌生学生的疑虑',line:'门边有一位陌生的学生，她不确定我们为什么来到这里。',
   themes:['交流','探索'],goal:targets(['stranger'],5),units:[
    {portraitPicId:tripAvatarPicId('student-3'),id:'stranger',name:'陌生学生',description:'交谈降低疑虑，观察发现顾虑。',unit:{kind:'doubt',hp:10,sCost:2,capacity:4},cardIds:['questioning'],complete:'她终于放下戒心：“沿着黄色标线走，就能找到出口。”'},
   ],entryBenefit:{after:'terminal',target:'stranger',reduce:2,text:'拿出刚查明的终端记录，她的疑虑稍微减轻了。'},success:'取得了她的信任，也知道了通往出口的标线。',timeout:'她还没有完全相信我们，只好沿手绘地图继续调查。'},
  {id:'evacuation',name:'撤离遭遇',objective:'击退重型无人机，或打开安全门',line:'出口在墙边！是击退无人机，还是让同伴打开安全门？',
   themes:['战斗','探索','调查','近身操作','支援','警戒'],goal:targets(['heavy-drone','safety-gate'],6,'failure',true),
   units:[drone('heavy-drone','重型无人机',16,{name:'加固外壳',when:'enter',buff:'shield',amount:3}),
    {portraitPicId:tripPropPicId('gate'),id:'safety-gate',name:'安全门',description:'半开，调查或挥击可以打开。',unit:{kind:'openable',hp:6,capacity:2},complete:'安全门已经打开。'}],
   entryBenefit:{after:'student',target:'safety-gate',reduce:2,text:'顺着学生指示的黄色标线，找到了安全门的释放拉杆。'},
   successBranch:{target:'safety-gate',text:'安全门已经开启，调查队从门边安全撤离。'},
   success:'重型无人机退场，调查队安全撤离。',failure:'未能排除阻碍，撤离失败，调查中止。'},
  {id:'finish',name:'调查结束',objective:'返回通讯终端',line:'老师，我们抵达运输站了。收好这次的调查记录吧。',
    themes:[],goal:{kind:'end'},units:[{portraitPicId:tripPropPicId('pin'),id:'exit',name:'运输站出口',description:'已抵达。'}]},
];
export const ruinsFieldTrip:FieldTripDef = {
  party:{stats:[400,400,400,400,400,400],unit:{kind:'student',hp:23,sCost:3,capacity:10,regen:1,defense:2,speed:7},cardIds:cards.filter(card=>card.kind!=='intent').map(card=>card.id)},
  cards,
  items:[
    {id:'maintenance-part',iconPicId:tripItemPicId(0),name:'维修零件',description:'从废墟入口的货箱获得。'},
    {id:'warehouse-plan',iconPicId:tripItemPicId(3),name:'仓库平面图',description:'记录地下仓库的大致结构。'},
    {id:'medical-kit',iconPicId:tripItemPicId(1),name:'旧医疗包',description:'休整点医疗箱中取出的补给。'},
    {id:'spare-battery',iconPicId:tripItemPicId(4),name:'备用电源',description:'从仓库的储物柜获得。'},
  ],
  locations:[
    {id:'outer',name:'废墟外围',scenes:scenes.slice(0,3)},
    {id:'warehouse',name:'地下仓库',scenes:scenes.slice(3,5)},
    {id:'exit',name:'运输站',scenes:scenes.slice(5)},
  ],
};
export const ruinsFieldTripMap: FieldTripMapDef = {
  id:RUINS_TRIP_ID,name:'废墟调查',entryInfo:{coverPicId:tripNotebookPicId,description:'前往废墟调查，开启铁门，查明终端记录并安全撤离。',tips:['选择 1–3 名已拥有的学生出发。','通过一次 Click 确认当轮行动；货箱和储物柜是可选发现。']},
  resumeVersion:4,fieldTrip:ruinsFieldTrip,
};
