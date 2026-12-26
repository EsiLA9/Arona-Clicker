import type {TripSkin} from '../../../data-services/contracts/field-trip';
export type {TripSkin} from '../../../data-services/contracts/field-trip';

/** The two alternate vocabularies follow the Afterclass concept. Only exact
 * authored labels are looked up; arbitrary names, prose, IDs and rules stay intact.
 * The same functions feed the hand, round receipts, actor labels and cultivation. */
export const tripSkinNames:Record<TripSkin,string>={standard:'标准',debate:'校园辩论',baseball:'校园棒球'};
const words:Record<string,[string,string]>={
  前排:['主辩','内野'],后排:['辅辩','外野'],
  生命:['可信度','体力'],防御:['严密性','守备'],速度:['反应','脚程'],技力:['论据','气力'],
  回应余力:['回应论据','回应气力'],伤害:['质疑','压制'],护盾:['佐证','掩护'],治疗量:['补强','恢复'],
  调查力:['考证','分析'],观察力:['洞察','读球'],说服力:['说服','协调'],
  弱点:['漏洞','空当'],打断行动:['打断发言','截断传球'],
  战斗:['交锋','攻防'],探索:['研判','侦察'],支援:['协辩','协防'],交流:['陈词','沟通'],
  普通射击:['提出质疑','正面投球'],锁定目标:['点名质询','牵制跑者'],干扰行动:['打断发言','截断传球'],
  试探询问:['追问立场','试探暗号'],自检:['复核材料','核对记分'],缓慢合拢:['发言倒计时','封锁垒线'],
  待命:['候场','待球'],休整:['整理论点','调整状态'],技能封存:['本轮暂不发言','本轮技能封存'],
};
const copy:Record<string,[string,string,string,string]>={
  瞄准射击:['锁定论点','选定对方的一条主张。','定点长传','看准接球手的位置再传球。'],
  快速射击:['即席回应','用一句话回应质疑。','快速出手','接住球后立刻传向一垒。'],
  挥击:['正面驳斥','直接反驳对方的主张。','挥棒','迎着来球挥出球棒。'],
  观察周围:['观察反应','留意对方听到论点时的反应。','观察投手','留意投手的起手动作。'],
  搜索物资:['查找引文','翻找可引用的资料。','查阅记录','查找对手此前的打击落点。'],
  保护队友:['补充论据','为队友的发言补上一条证据。','协防补位','移动到队友身后补位。'],
  询问情况:['请求澄清','请对方解释关键概念。','确认暗号','向对方确认战术信号。'],
  弱点狙击:['致命质询','要求对方解释互相冲突的证据。','决胜长传','抢在跑者之前送球。'],
  深度调查:['追溯出处','核对引文原意与上下文。','破解配球','从记录中找出配球规律。'],
  引导话题:['引导追问','把讨论带回核心争议。','战术暗号','向队友传达下一步安排。'],
};
const index=(skin:TripSkin|undefined)=>skin==='debate'?0:skin==='baseball'?1:-1;
export function tripWord(skin:TripSkin|undefined,key:string):string{
  const i=index(skin);return i===-1?key:words[key]?.[i]??copy[key]?.[i*2]??key;
}
export function tripCardCopy(skin:TripSkin|undefined,name:string,description=''){
  const i=index(skin);
  return {name:tripWord(skin,name),description:i<0?description:copy[name]?.[i*2+1]??description};
}
/** These are the content's semantic scene keywords, not individual scene IDs.
 * Minor eligibility tags (such as 警戒 and 近身操作) do not invent another skin. */
export const tripThemeKeywords=['探索','战斗','交流','支援','休息'] as const;
export const tripThemeName=(key:string)=>key==='战斗'?'作战':key;
const themeCopies:Partial<Record<string,Record<string,readonly [string,string]>>> = {
  探索:{
    挥击:['清除阻碍','清除挡住道路、可以破坏的障碍。'],
  },
  战斗:{
    挥击:['挥击','直接攻击近身目标。'],
    观察周围:['观察敌情','观察对手的动作，为下一次有效攻击寻找薄弱处。'],
    保护队友:['保护队友','在交战时为受到威胁的同伴施加护盾。'],
  },
  交流:{
    观察周围:['观察反应','观察交谈者的反应，找出尚未解释的顾虑。'],
  },
  支援:{
    保护队友:['掩护同伴','为正在行动的同伴提供防护。'],
  },
};
export function tripThemeCopy(theme:string|undefined,skin:TripSkin|undefined,name:string,description=''){
  const themed=tripCardCopy(skin,name,description);
  if(themed.name!==name||themed.description!==description)return themed;
  const group=theme&&Object.prototype.hasOwnProperty.call(themeCopies,theme)?themeCopies[theme]:undefined;
  const copy=group&&Object.prototype.hasOwnProperty.call(group,name)?group[name]:undefined;
  return copy?{name:copy[0],description:copy[1]}:themed;
}
export function tripRowLabel(row:'front'|'back',skin?:TripSkin){return tripWord(skin,row==='front'?'前排':'后排');}
