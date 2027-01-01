import {matchVariant,type CardContext,type CardVariant} from './card-rules'
export const skins=['标准','校园辩论','校园棒球'] as const
export type Skin=typeof skins[number]
export function skinSelect(skin:Skin){
  return `<select class="skinSelect" aria-label="表现套皮">${skins.map(s=>`<option ${s===skin?'selected':''}>${s}</option>`).join('')}</select>`
}

// Stable keys match the original prototype save and card catalog. Only display strings change.
const words:Record<string,[string,string]>={
  生命:['可信度','体力'],防御:['严密性','守备'],速度:['反应','脚程'],技力:['论据','气力'],
  每轮恢复:['每轮整理','每轮回气'],伤害:['质疑','压制'],护盾:['佐证','掩护'],治疗量:['补强','恢复'],
  调查力:['考证','分析'],观察力:['洞察','读球'],说服力:['说服','协调'],
  战斗:['交锋','攻防'],探索:['研判','侦察'],支援:['协辩','协防'],交涉:['陈词','沟通'],
  远距离射击:['远端质询','外野长传'],中距离射击:['正面论证','中继传球'],近距离射击:['即时反驳','内野快传'],
  近身格斗:['短兵相接','打击'],观察:['分析对手','读球'],调查:['查阅资料','战术分析'],
  掩护:['论据支援','补位'],治疗:['整理论点','调整状态'],对话:['自由发言','场上沟通'],
  狙击步枪:['专题资料集','外野手套'],突击步枪:['辩论提纲','中继手套'],手枪:['速记本','内野手套'],
  望远镜:['对手档案','球探手册'],医疗包:['备用论据','补给箱'],防暴盾牌:['核查报告','捕手护具'],
  远射:['专题','长传'],中射:['提纲','中继'],近射:['速记','快传'],观测:['档案','球探'],医疗:['论据','补给'],盾牌:['核查','护具'],
  普通射击:['提出质疑','正面投球'],锁定目标:['点名质询','牵制跑者'],干扰行动:['打断发言','截断传球'],试探询问:['追问立场','试探暗号'],
  自检:['复核材料','核对记分'],缓慢合拢:['发言倒计时','封锁垒线'],待命:['候场','待球'],
}
const copy:Record<string,[string,string,string,string]>={
  瞄准射击:['锁定论点','选定对方的一条主张。','定点长传','看准接球手的位置再传球。'],
  精确射击:['犀利反驳','在对方停顿时指出漏洞。','精准回传','对准接球手的胸口回传。'],
  精确狙击:['直击要害','揭示论证中的根本矛盾。','本垒直送','从外野直接封住回本垒的路线。'],
  连续射击:['连续举证','逐条列出支持观点的证据。','接力传球','接住外野回传后迅速转送。'],
  快速射击:['即席回应','用一句话回应质疑。','快速出手','接住滚地球后立刻传向一垒。'],
  仓促反击:['简短反驳','抢先指出一个小漏洞。','短打','仓促触球，轻推过线。'],
  挥击:['正面驳斥','直接反驳对方的主张。','挥棒','迎着来球挥出球棒。'],
  观察周围:['观察反应','留意对方听到论点时的反应。','观察投手','留意投手的起手动作。'],
  敏锐观察:['识别迟疑','从停顿中找到对方的顾虑。','预判球路','从出手角度判断球路。'],
  搜索物资:['查找引文','翻找可引用的原始资料。','查阅记录','查找对手此前的打击落点。'],
  远方侦察:['研究对手','查看对方过去的发言。','外野观察','确认外野手的站位。'],
  保护队友:['补充论据','为队友的发言补上一条证据。','协防补位','移动到队友身后防止漏球。'],
  紧急包扎:['修补论证','补上推理中遗漏的前提。','短暂调整','利用暂停恢复呼吸。'],
  熟练包扎:['重整论证','迅速理顺前提与结论。','节奏恢复','重新找回投打节奏。'],
  询问情况:['请求澄清','请对方解释关键概念。','确认暗号','向队友确认战术信号。'],
  弱点狙击:['致命质询','要求对方解释互相冲突的证据。','决胜长传','抢在跑者之前把球送到本垒。'],
  深度调查:['追溯出处','核对引文原意与上下文。','破解配球','从记录中找出配球规律。'],
  紧急救援:['紧急接辩','替陷入困境的队友接过话题。','暂停整备','帮助队友重新调整姿势。'],
  引导话题:['引导追问','把讨论带回核心争议。','战术暗号','向队友传达下一步安排。'],
}
export function word(s:Skin,key:string){
  if(s==='标准')return key
  const n=s==='校园辩论'?0:1
  return words[key]?.[n]??copy[key]?.[n*2]??key
}
export function description(s:Skin,key:string,fallback:string){
  return s==='标准'?fallback:copy[key]?.[s==='校园辩论'?1:3]??fallback
}


export const tripThemeKeywords=['探索','战斗','交流','支援','休息','运动'] as const;
export const tripThemeName=(key:string)=>key==='战斗'?'作战':key;

// Each card owns alternate prose, not a duplicate card or a scene ID.
// Longer matches win. Equal matches follow authored order, not the ordering
// of keywords on a scene. A selected exercise skin is an explicit override.
const variants:Record<string,readonly CardVariant[]>={
  询问情况:[
    {requires:['指路'],name:'询问目的地',description:'先问清访客要去哪里，再说明最近的路线。',actions:['指路']},
    {requires:['亲近'],name:'轻声呼唤',description:'蹲下来，轻轻唤它。',actions:['呼唤']},
  ],
  引导话题:[
    {requires:['指路'],name:'梳理路线',description:'用几个熟悉的地标，把复杂路线讲得明白。',actions:['指路']},
  ],
  搜索物资:[
    {requires:['整理'],name:'归档散页',description:'依照编号把文件排好。',actions:['归档']},
    {requires:['调频'],name:'微调旋钮',description:'一点点调回清晰的频段。',actions:['调频']},
    {requires:['维修'],target:['机械'],name:'查找故障',description:'沿着传动部件寻找卡住的位置。',actions:['检查']},
  ],
  深度调查:[
    {requires:['维修'],target:['机械','积灰'],name:'拆检除尘',description:'拆开盖板，清掉齿轮间的积灰。',actions:['清洁']},
    {requires:['维修'],target:['机械'],name:'深入检修',description:'拆开盖板，逐个排查故障。',actions:['检修']},
  ],
  挥击:[
    {requires:['追赶'],name:'伸手够取',description:'向垂下的丝带伸手。',actions:['够取']},
    {requires:['搬运'],name:'合力推移',description:'用力推开挡路的物件。',actions:['搬运']},
    {requires:['运动','战斗'],name:'挥击练习',description:'把握时机，向面前的训练目标做一次挥击。'},
    {requires:['战斗','近身操作'],name:'近身突破',description:'攻击近身目标，必要时清除可破坏的阻碍。'},
    {requires:['探索','近身操作'],name:'清除阻碍',description:'清除挡住道路、可以破坏的障碍。'},
    {requires:['战斗'],name:'挥击',description:'直接攻击近身目标。'},
    {requires:['探索'],name:'清除阻碍',description:'清除挡住道路、可以破坏的障碍。'},
  ],
  观察周围:[
    {requires:['搜寻'],name:'辨认反光',description:'俯下身，看清柜底闪光的物件。',actions:['观察']},
    {requires:['维修'],target:['机械'],name:'检查结构',actions:['观察']},
    {requires:[],common:true,actions:['观察']},
    {requires:['运动','探索'],name:'观察局势',description:'观察训练中的动作和空当，寻找下一次行动机会。'},
    {requires:['交流','探索'],name:'观察反应',description:'观察交谈者的反应，找出尚未解释的顾虑。'},
    {requires:['战斗'],name:'观察敌情',description:'观察对手的动作，为下一次有效攻击寻找薄弱处。'},
    {requires:['交流'],name:'观察反应',description:'观察交谈者的反应，找出尚未解释的顾虑。'},
  ],
  保护队友:[
    {requires:['搬运','支援'],name:'稳住纸箱',description:'托住上层纸箱，和搭档配合搬运。',actions:['协作']},
    {requires:['运动','支援'],name:'协作补位',description:'及时补上同伴留下的空位，为同伴提供掩护。'},
    {requires:['战斗'],name:'保护队友',description:'在交战时为受到威胁的同伴施加护盾。'},
    {requires:['支援'],name:'掩护同伴',description:'为正在行动的同伴提供防护。'},
  ],
}
type CardExpression={id?:string;name:string;stage:string;baseText:string}
export function resolveCardContext(card:CardExpression,context:CardContext,skin:Skin,
  rules:readonly CardVariant[]=variants[card.id??card.name]??[]){
  const rule=matchVariant(context,rules)
  const entry=skin==='标准'?undefined:copy[card.stage]
  const i=skin==='校园辩论'?0:2
  // Stage-specific copy keeps the actual low/upgrade description. Eligibility always uses the original card.
  const prose=card.stage===card.name?rule:undefined
  return {
    rule,applicable:!!rule,actions:rule?.actions??[],
    display:entry?'skin':prose?.name||prose?.description?'variant':'stage',
    name:entry?.[i]??prose?.name??word(skin,card.stage),
    description:entry?.[i+1]??prose?.description??description(skin,card.stage,card.baseText),
  }
}

export function tripThemeCopy(themes:readonly string[],skin:Skin,stage:string,text:string,base=stage,baseName=base){
  const {name,description}=resolveCardContext({id:base,name:baseName,stage,baseText:text},{activity:themes},skin)
  return {name,description}
}
