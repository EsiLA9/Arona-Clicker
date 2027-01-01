import type {Thread} from './roaming-memories'
import type {Check,CheckPlan} from './roaming-check'
import {itemThreads,type Kind} from './roaming-belongings'
import {stationaryEntries,payout} from './roaming-daily'
import {say,group,teacher,companion,type Speech,type Reply} from './roaming-replies'
import type {Phase,Pace} from './roaming-pace'
import {dailyEpisodes} from './challenge-daily'
import {workshop} from './challenge-sample'
import type {Rules} from './challenge-rules'
import type {TemporaryCards} from './training'
import type {Challenge} from './challenge'
import type {DialogueLine} from './engine'

type Growth=readonly [stat:number,amount:number]
export type Option={label:string,say:string,value?:string,growth?:Growth,check?:CheckPlan & {stat:number,difficulty:number,result?:readonly [string,string,string]};result?:string}
type EventCheck=CheckPlan & {key:string;stat:number;difficulty:number;unless?:{check:string;difficulty:number;text?:string}}
export type EventBehavior=
 | {kind:'acquire';node:number;items:readonly Kind[];origin:'拾取'|'领取';check?:string;successItems?:readonly Kind[];miss?:{text:string;fact?:string};successField?:{template:Kind;key:string;value:string}}
 | {kind:'meet';fullText?:string}
 | {kind:'identify'|'farewell'|'dispose'|'use-item'|'key-door'|'key-return'|'key-clue'}
 | {kind:'follow-up';thread:string}
 | {kind:'checked-reward';check:string;fact?:string;results:Record<Check['outcome'],{text:string;coins?:number}>}
export type Episode={story?:import('./roaming-story').StoryTemplate;local?:import('./roaming-local').LocalTemplate;allowNoTarget?:boolean;echo?:Thread;freeRead?:boolean;behavior?:EventBehavior;checks?:Record<number,EventCheck>;requiresFact?:string;requiresSeason?:boolean;authoring?:Pacing;nodePacing?:readonly Pacing[];verbs?:readonly string[];stationary?:{finish:string;taps:number;action?:string;stock:number};replies?:Record<number,Reply>;title?:string;explicitChoice?:boolean;pace?:Partial<Record<Phase,Pace>>;nodes?:Record<number,Pace>;challenge?:Challenge;interaction?:{
 goal?:string;opponent?:string;dialogue?:Record<string,Speech>;ending?:Speech
 taps?:number;finishTaps?:number;rules?:Partial<Rules>;grants?:TemporaryCards['itemGrants'];growth?:Record<string,Growth>
};lines:DialogueLine[],options?:Option[],growth?:Growth}
export const episodes:Record<string,Episode>={
 ...dailyEpisodes,
 ...Object.fromEntries(stationaryEntries.map(e=>[e.id,{lines:e.lines,stationary:{finish:e.finish,taps:e.taps,action:e.action,stock:payout}}])),
 service:{authoring:['修理', '普通'],verbs:['接上电源检查故障'],...workshop.service,challenge:{...workshop.service.challenge!,budget:20}},
 clock:{echo:{scope:'tags',hint:'去高处听钟声',opening:'走到高处时，远处的钟楼恰好映入眼帘。',action:'上次校准的挂钟好像慢了一分钟。等一等，听听这里的钟声。',verb:'等到整点钟声',tags:['室外','高处'],text:'天台传来准点的钟声。果然，走廊上那只挂钟慢了整整一分钟。',stat:4,amount:1},authoring:['观察', '轻松'],verbs:['留意墙上的挂钟', '校准时间'],replies:{1:group([
  {when:{item:'watch'},weight:3,rows:[teacher('掏出怀表，对一下时间……'),teacher('两只表，两个答案。','gloom')]},
  [companion('老师，您也觉得它慢了吗？','question'),teacher('嗯。要是下课铃也慢了，你们可不答应吧？')],
  [teacher('该对一下时间了。')],[teacher('秒针每走一格，都要犹豫一下呢。')]
 ])},title:"校准走廊挂钟",growth:[4,2],lines:[[-1,'墙上的挂钟慢了一拍。玻璃上倒映着窗外的云。'],[3,'该对一下时间了。']]},
 find:{behavior:{kind:'acquire',node:1,items:['badge'],successItems:['badge','badge','lens'],origin:'拾取',check:'look',miss:{fact:'柜底反光线索',text:'摸到的只是窗框的反光。老师记下位置，改天再找。'},successField:{template:'badge',key:'背面刻字',value:'放课值日组'}},checks:{1:{key:'look',stat:3,difficulty:2,context:{activity:['探索','搜寻']},cardIds:['观察周围']}},authoring:['搜寻', '普通'],verbs:['低头寻找金属光泽', '拾起遗落的物件'],nodePacing:[['搜寻', '普通'], ['搜寻', '普通']],replies:{0:say(['文件柜底下闪过一点金属光泽。','光从柜子底下一闪，又不见了。',{when:{past:{event:'find'}},text:'又有东西滚到柜子下面去了？'}])},title:"柜底的反光",growth:[3,3],lines:[[-1,'文件柜底下闪过一点金属光泽。'],[3,'等一下，这是哪个学生掉的东西？']]},
 greet:{behavior:{kind:'meet',fullText:'老师！原来大家都在散步呀！'},authoring:['交流', '普通'],verbs:['向远处的学生挥手', '聊聊放学后的安排'],nodePacing:[['观察', '轻松'], ['交流', '普通']],title:"路上遇见同学",growth:[5,3],lines:[[-1,'远处有人停下脚步，踮起脚向你挥手。'],[1,'老师！您今天也散步吗？','joy']],options:[{value:'邀请',label:'一起走一段',say:'走吧，路上慢慢聊。'},{label:'聊两句就好',say:'看见你精神不错就好。'}]},
 sky:{authoring:['观察', '轻松'],verbs:['仰望纸飞机', '追随风的方向'],replies:{1:group([
  [teacher('猜猜它能飞到哪里？'),companion('我赌它能过那棵树！','joy'),teacher('那我就赌它飞得更远。')],
  {when:{scene:['高处']},rows:[teacher('从这么高的地方出发，能飞到校门口吧？')]},
  [teacher('今天的风向，是往学校。')],[teacher('转弯了。谁折的呀，真厉害。','joy')]
 ])},title:"纸飞机乘风",growth:[3,2],lines:[[-1,'一架纸飞机滑过视野。落地前，它借着风又抬了一下头。'],[3,'今天的风向，是往学校。']]},
 identify:{behavior:{kind:'identify'},authoring:['搜寻', '普通'],verbs:['端详物件上的印记', '请学生辨认图案'],nodePacing:[['搜寻', '普通'], ['交流', '普通']],title:"辨认旧物的印记",growth:[3,3],lines:[[-1,'斜光照亮了物件边上的印记。'],[3,'老师，这个{印记}，我好像见过。']]},
 finish:{behavior:{kind:'dispose'},authoring:['交流', '轻松'],verbs:['处理随身的小物件'],title:"随身物品的去向",lines:[[-1,'老师取出了「{物品}」。']]},
 farewell:{behavior:{kind:'farewell'},authoring:['交流', '轻松'],verbs:['停在街角', '向同学道别'],nodePacing:[['观察', '轻松'], ['交流', '轻松']],title:"同行告别",growth:[5,1],lines:[[-1,'街角响起一阵自行车铃声。'],[3,'我得从这条路回去了。明天见，老师！','bow']]},
 repair:{behavior:{kind:'checked-reward',check:'repair',fact:'检修:',results:{顺利:{coins:1,text:'门廊的灯亮起来了。管理员留下了一枚谢礼社章。'},勉强:{text:'灯闪了两下，终于稳住了。'},失手:{text:'没有修好。老师挂好告示，记下明天再来。'}}},checks:{0:{key:'inspect',stat:3,difficulty:3,context:{activity:['维修'],target:['机械']},cardIds:['观察周围']},1:{key:'repair',stat:4,difficulty:3,context:{activity:['维修'],target:['机械']},cardIds:['深度调查','搜索物资'],unless:{check:'inspect',difficulty:5,text:'先把接头重新固定一下，看看能不能亮起来。'}}},authoring:['修理', '费力'],verbs:['检查值班灯的接口', '试着修好值班灯'],nodePacing:[['搜寻', '普通'], ['修理', '费力']],title:"检修值班灯",growth:[4,4],lines:[[-1,'门廊的值班灯忽明忽暗。先看看接口。'],[3,'找到松动的地方了；试一下。']]},
 letter:{freeRead:true,requiresFact:'物品已交接',authoring:['观察', '轻松'],verbs:['查看转交回执'],title:"交接后的回执",lines:[[-1,'告示板上多了一张转交回执。老师在旧记录旁添了一枚小小的对号。']]},
 returnLetter:{freeRead:true,requiresFact:'已归还徽章',authoring:['观察', '轻松'],verbs:['读一读感谢便签'],title:"感谢便签",lines:[[-1,'告示板上贴着一张手写的感谢便签：「谢谢把徽章还回来的人。」']]},
 snack:{behavior:{kind:'acquire',node:0,items:['ticket'],origin:'领取'},authoring:['交流', '轻松'],verbs:['问问剩下的饮料券'],title:"柜台的饮料券",growth:[5,2],lines:[[3,'今天的饮料券还有剩吗？']]},
 lantern:{requiresSeason:true,authoring:['协助', '普通'],verbs:['欣赏转动的纸灯', '点亮最后一盏灯'],nodePacing:[['观察', '轻松'], ['协助', '普通']],growth:[2,3],lines:[[-1,'纸灯上的星星借着晚风，一盏接一盏地转起来。'],[3,'让最后一盏也亮起来吧。']]},
 rest:{authoring:['观察', '轻松'],verbs:['找个地方歇脚', '享受片刻休息'],replies:{1:say(['晚点回办公室也没关系。','再坐一小会儿吧。',{text:'要是现在有人找我……就说我还在巡逻。',emotion:'sweat',weight:0.4},{text:'你也坐。今天走了好远。',when:{companion:true}}],2)},title:"片刻歇脚",growth:[0,2],lines:[[-1,'在不妨碍行人的地方停一停。远处传来轻轻的车铃。'],[3,'晚点回办公室也没关系。']]},
 stairs:{authoring:['运动', '普通'],verbs:['走上天桥', '继续爬台阶'],nodePacing:[['运动', '普通'], ['运动', '普通']],title:"走过天桥",growth:[0,4],lines:[[-1,'通向天桥的台阶一级接一级。老师加快了脚步。'],[3,'再走一小段，就当作放课后的锻炼吧。']]},
 carry:{authoring:['协助', '费力'],verbs:['看看堆放的纸箱'],title:"帮忙搬纸箱",lines:[[-1,'小卖部门前堆着一摞纸箱，最底下的箱子快要塌了。']],options:[{label:'试着帮忙搬到柜台',say:'我来搬吧！',growth:[1,4],check:{stat:1,difficulty:3,context:{activity:['搬运']},cardIds:['挥击'],result:['箱子太沉了。老师稳住纸箱，和店员一起清出了通道。','分了两趟，总算把纸箱送到了柜台。','一口气搬完了！店员惊讶地竖起拇指。']}},{label:'先帮忙腾出一条路',say:'先让搬运车进来吧。',result:'搬运车顺利进了门，店员终于能腾出手。',growth:[4,2]},{label:'两人协作搬起整摞纸箱',say:'我从下面抬，你帮忙稳住上面。',growth:[1,4],check:{mode:'combo',stat:1,difficulty:4,context:{activity:['搬运','支援']},cardIds:['挥击','保护队友'],result:['箱子仍有点摇晃，先放下来分批搬吧。','两人配合，总算把纸箱送到了柜台。','稳稳当当一起搬完！店员向两人道谢。']}}]},
 ribbon:{authoring:['修理', '普通'],verbs:['检查打结的缎带', '解开缎带'],nodePacing:[['观察', '轻松'], ['修理', '普通']],title:"理顺缎带",growth:[2,4],lines:[[-1,'栏杆上的装饰缎带被风打成了结。'],[3,'沿着线头慢慢解开……好了！']]},
 directions:{authoring:['交流', '普通'],verbs:['查看路口指示牌'],title:"为访客指路",lines:[[-1,'路口的指示牌转了半圈，一位访客正对着地图发愁。']],options:[{label:'试着解释最便捷的路线',say:'从这里穿过去，应该更近。',growth:[5,4],check:{stat:5,difficulty:3,context:{activity:['交流','指路']},cardIds:['询问情况'],result:['绕小路的说法太复杂了。老师改为指向大路，访客记下了方向。','访客在地图上圈出两个路口，道谢后出发。','访客终于看懂了地图，还顺手纠正了另一个错误路标！']}},{label:'带他走到路口',say:'跟我来，走大路比较稳妥。',result:'访客跟着老师走到路口，挥手道谢。',growth:[0,2]},{label:'用地标梳理路线（特殊解法）',say:'不用记复杂路名，记住这些地标就好。',growth:[5,5],check:{mode:'silver',stat:5,difficulty:3,context:{activity:['交流','指路']},cardIds:['引导话题']},result:'访客一下就记住了顺序，还能复述每个地标。'}]}
}

// Authoring categories describe the effort rather than the reward/check result.
export type RoamBehavior='观察'|'交流'|'搜寻'|'协助'|'运动'|'修理'
export type RoamDifficulty='轻松'|'普通'|'费力'
const base:Record<RoamBehavior,number>={'观察':4,'交流':4,'搜寻':5,'协助':5,'运动':5,'修理':6}
const effort:Record<RoamDifficulty,number>={'轻松':0,'普通':1,'费力':2}
type Pacing=readonly [RoamBehavior,RoamDifficulty]

// Each additional entry is its own small authored scene, with concrete local action.
const short=(id:string,behavior:RoamBehavior,difficulty:RoamDifficulty,growth:Growth,opening:string,say:string,ending:string,verbs:readonly string[])=>{
 episodes[id]={authoring:[behavior,difficulty],verbs,growth,lines:[[-1,opening],[3,say],[-1,ending]],
  nodes:{0:{taps:3,cost:0,verb:'发现'},1:{taps:behavior==='观察'?3:difficulty==='费力'?6:4,cost:behavior==='搜寻'?5:3},2:{taps:2,cost:0,verb:'确认'}}}
}
short('sortLetters','协助','普通',[4,3],'值班桌堆满了盖错颜色的信封。','红的是急件，蓝的放另一边。','最后一封信回到自己的格子，值班桌终于空出一角。',['看看值班桌', '按颜色整理信封', '确认信件归位'])
short('stamp','修理','普通',[2,3],'日期章只印出半圈数字，印油卡在边缘。','先在废纸上试一试。','一张完整的日期印记落在试印纸上。',['检查日期章', '试印并补好印油', '确认日期印记'])
short('window','运动','普通',[1,3],'走廊尽头的窗开了一条缝，风正在卷走桌上的登记表。','先把窗卡紧。','窗锁咔哒一声合上，登记表安静下来。',['察觉走廊的风', '关紧窗锁', '收好登记表'])
short('archive','搜寻','普通',[3,3],'几册旧记录被倒着塞进书架。','寻找去年冬天的那一本……','老师在封底发现了正确的索引号，把书归还原位。',['查看旧书架', '寻找冬季记录', '确认索引号'])
short('noticeBoard','观察','轻松',[4,2],'本周的活动表贴反了，旧纸条还压在胶带下面。','看来得重新按日期排一遍。','活动表从周一到周五整齐排列，下一位路人不必猜了。',['查看活动表', '重新排列日期', '读一遍新公告'])
short('fountain','观察','轻松',[3,2],'公园的喷泉突然停了，水面浮起一圈小涟漪。','原来是定时休息。','几只麻雀落在池沿，趁机喝了几口水。',['留意喷泉', '看看停歇的水面', '观察池边麻雀'])
short('fallenLeaves','协助','普通',[0,3],'长椅周围落满了湿叶，地上有一把借用的扫帚。','扫出一条不滑的路吧。','落叶聚在树根旁，露出干净的石板。',['看看湿叶', '扫出一条小路', '把扫帚归位'])
short('pigeon','观察','轻松',[3,2],'一只灰鸽总在同一块石砖上踱步。','它是在等同伴吗？','另一只鸽子从围栏飞下来，两只一起走远。',['观察灰鸽', '等待它的同伴', '目送鸽子飞远'])
short('lostGlove','搜寻','普通',[3,3],'长椅扶手上搭着一只小手套，树下有失物招领箱。','放在显眼的地方，别让风吹走。','手套被安稳地放进失物箱，箱盖轻轻扣上。',['发现遗落的手套', '送入失物招领箱', '合上箱盖'])
short('stretch','运动','普通',[0,3],'公园一角的健身器材没有人在用。','今天就简单拉伸一下。','肩膀松了下来，老师握紧又松开双手。',['看看健身器材', '做一组拉伸', '舒展肩膀'])
short('chalk','协助','普通',[2,3],'广场的地砖上画着一排跳格子，最后一格被鞋印擦掉。','把终点补上就好了。','粉笔落下一颗歪歪的小星星，格子完整了。',['看看跳格子', '补画终点', '欣赏粉笔星星'])
short('poster','协助','普通',[2,3],'活动公告的四角有两处脱胶，正被风反复掀起。','这边也得按牢。','海报重新贴稳，过路的人终于能读清标题。',['留意被风掀起的海报', '按牢海报四角', '看看新贴好的公告'])
short('queue','交流','普通',[5,3],'排队的人把另一条小路也堵住了。','请各位留出这一侧的通道。','队伍给行人让开半步，广场又能自由通行。',['看看拥挤的小路', '请大家让出通道', '确认行人能通行'])
short('lostRoute','搜寻','普通',[4,3],'广场的两个出口都指向同一个地名。','一个是近路，一个应该是无障碍通道。','老师把两条路线记进随身笔记，下一次就不会找错。',['对照广场指示牌', '辨认两条通道', '记下正确路线'])
short('clockSquare','观察','轻松',[3,2],'广场的钟每到整点就会轻轻响一次。','还差几十秒。','一圈学生同时望向钟楼，几辆自行车从旁经过。',['抬头看钟楼', '等待整点钟声', '听完钟声'])
short('roofCloud','观察','轻松',[3,2],'晾衣绳后的云被夕阳镶上橙色边缘。','今天的天空真漂亮。','云慢慢遮住楼顶天线，四周一下子暗了些。',['仰望夕阳里的云', '欣赏天空', '目送云掠过天线'])
short('clips','协助','普通',[2,3],'一排衣夹被风吹落了两个。','把夹子捡回来，夹紧一点。','晾衣绳上的布旗不再拍打栏杆。',['看看落下的衣夹', '捡回并夹紧衣夹', '确认布旗不再摇晃'])
short('roofWater','运动','费力',[1,4],'天台角落的浇花桶装得太满了。','沿着边慢慢搬过去。','几盆快干的花喝到了水，水面不再摇晃。',['看看浇花桶', '搬水浇花', '把水桶放稳'])
short('roofEcho','观察','普通',[4,2],'通风口里传出远处广播的回声。','最后一句只剩下一个音节了。','老师试着跟着节拍敲了两下栏杆。',['侧耳听广播', '寻找回声的节拍', '敲两下栏杆'])
short('toolRack','协助','普通',[2,3],'仓库墙上挂满工具，几把扳手放错了编号。','按尺寸归回去。','墙上的空位恰好被填满，颜色标签又对齐了。',['查看工具墙', '按尺寸归还工具', '检查工具编号'])
short('wheel','修理','费力',[2,4],'运输车的一只轮子被一圈细线缠住。','先别推，把线绕出来。','最后一截线被抽走，车轮重新转动。',['检查运输车轮', '耐心拆开细线', '试着转动车轮'])
short('crateList','搜寻','普通',[4,3],'货架上的箱号和清单差了一位。','对一下入库日期，应该是昨天那箱。','老师找到漏写的条目，在记录旁补了一行。',['对照箱号', '查找漏写的入库记录', '补上清单'])
short('dust','运动','普通',[0,3],'门廊积了薄薄一层灰，备用擦布挂在水龙头旁。','顺手擦一下台阶吧。','门前显出原来的石砖纹理，擦布也洗干净了。',['看看门廊台阶', '擦干净石砖', '洗净擦布'])
short('switchLabel','修理','普通',[4,3],'配电箱旁的标签已经褪色，但开关编号还清楚。','照着清单补回标识。','值班灯旁重新出现一排清楚的名称。',['查看褪色标签', '补写开关名称', '核对新标识'])
short('shelf','协助','普通',[1,3],'货架最下面的饮料箱向外滑出半截。','往里推一点，别挡住人。','箱子重新贴住货架，过道宽敞了。',['留意突出的饮料箱', '把箱子推回货架', '确认过道畅通'])
short('menu','观察','轻松',[4,2],'今日菜单把已经售完的商品也写在最上面。','这儿可以加一个小勾。','菜单上多了几个清晰的售罄标记。',['查看今日菜单', '标记售罄商品', '检查菜单'])
short('change','交流','普通',[5,3],'柜台的零钱盒里混着几枚游戏代币。','先把不同的硬币分开。','店员把多出来的代币收进另一只盒子。',['看看零钱盒', '分拣硬币与代币', '把代币交给店员'])
short('cup','协助','普通',[2,3],'空纸杯被挤在取餐口，一次会带出三个。','把杯底轻轻分开。','纸杯一只只落进取杯槽，不再卡住。',['检查卡住的纸杯', '逐个分开纸杯', '试用取杯槽'])
short('awning','修理','费力',[1,4],'遮阳棚的一端没有完全展开，布面不断鼓起来。','把旁边的拉环扣紧。','布棚恢复平整，柜台上落下一片柔和的阴影。',['查看鼓起的遮阳棚', '扣紧遮阳棚拉环', '看看平整的棚面'])
short('alleyLamp','观察','轻松',[3,2],'四街钟巷的灯一盏接一盏亮起。','看来差不多到晚饭时间了。','最后一扇小窗也点亮了。',['看看逐渐亮起的灯', '感受晚间街巷', '望向亮起的小窗'])
short('signboard','修理','普通',[2,3],'小店外的营业牌被风吹成了侧面。','把字转向巷口吧。','营业牌重新朝向来路，不再碰到门框。',['查看转歪的营业牌', '把营业牌转回来', '确认字面朝向巷口'])
short('delivery','协助','费力',[1,4],'一辆手推车卡在路沿石旁，车上的包裹摇摇晃晃。','我帮忙抬一下前轮。','车轮越过路沿，包裹稳稳地送到了门前。',['看看卡住的手推车', '帮忙抬起前轮', '护送包裹到门前'])
short('wrongClock','观察','普通',[4,3],'巷口的钟比手机慢了五分钟，但旁边的钟又快了三分钟。','原来每家店有自己的时间。','老师记下实际时间，绕过还没开门的小店。',['对比巷口时钟', '核对真实时间', '记下开门时间'])
short('catTracks','搜寻','普通',[3,3],'墙边有几串深浅不一的小爪印。','是刚才那只猫走过的吗？','爪印一直通到花盆背后，那里留着一个干燥的小窝。',['发现墙边的小爪印', '沿着爪印寻找', '看看花盆后的猫窝'])
short('paperStar','协助','普通',[2,3],'灯市桌上堆着还没折好的彩纸。','先沿虚线对折两次。','一颗略歪的纸星挂在了义卖摊上。',['看看义卖桌的彩纸', '折一颗纸星', '挂上纸星'])
short('lanternLine','修理','费力',[2,4],'彩灯串有两截绕在一起，电源还没有接通。','不着急，从没有打结的一端开始。','灯串理顺，五颜六色的小灯依次亮起。',['检查打结的彩灯', '理顺灯串', '欣赏亮起的彩灯'])
short('festivalQueue','交流','普通',[5,3],'义卖摊前的孩子都踮着脚想看最后一盏星灯。','慢慢来，每个人都有机会。','大家排成一小列，摊主把灯举得更高了一点。',['看看义卖摊前的孩子', '请大家排好队', '一起看看星灯'])
short('wishCard','观察','轻松',[4,2],'灯市的留言墙挂着手写的小愿望。','希望明天也能有好天气。','老师在角落留下一张新的纸签。',['读一读留言墙', '写下小愿望', '挂上新的纸签'])

// Road encounters are short authored scenes with their own actions, not narration between visits.
short('roadWind','观察','轻松',[3,1],'路边的旗子朝同一个方向轻轻飘着。','今天的风正好呢。','老师继续沿路走去。',['留意路边旗帜','感受风向','继续前行'])
short('roadSteps','运动','轻松',[0,1],'前面是一段平整的路面。','稍微加快一点脚步吧。','脚步渐渐轻快起来。',['看看前路','加快脚步','放慢脚步'])
short('roadShortcut','观察','轻松',[4,1],'小路尽头露出一条近路。','原来从这里就能穿过去。','老师记下了这个转角。',['发现近路','辨认方向','记住转角'])
short('roadShade','观察','轻松',[0,1],'步道旁的树影随着风摆动。','从阴凉处走吧。','树叶的影子从肩上掠过。',['看看树影','沿着树荫走','走出树荫'])
short('roadEcho','观察','轻松',[3,1],'连廊里传来几声清脆的脚步回音。','听起来像在打拍子。','回音渐渐落在身后。',['听见回音','跟着节奏走','穿过连廊'])
short('roadCrossing','观察','轻松',[4,1],'沿街路口的行人灯亮了。','等大家先走过去。','路口重新宽敞起来。',['观察路口','等待通行','穿过路口'])
short('roadSigns','搜寻','普通',[4,2],'几处分岔的指示牌朝着不同方向。','看看哪一条是通路。','老师辨认出较顺畅的路线。',['发现分岔口','辨认指路牌','确认路线'])
short('roadCrowd','交流','普通',[5,2],'一群行人停在通道中间，后面的人走不动了。','大家往一边让一点吧。','一条能通行的小路逐渐空出来。',['察觉拥挤','提醒行人让路','确认通道畅通'])
short('roadLongWalk','运动','费力',[0,3],'眼前的路一直延伸到远方。','一口气走到下一处转角吧。','走过了长长的一段路，老师舒了口气。',['看看远处路口','走过长路','稍作喘息'])
short('warehouseRow','搜寻','普通',[4,3],'成排货架间有几个编号被挡住了。','沿着每一排对照一下。','老师补齐了缺失的货架标记。',['查看货架编号','逐排核对','补好标记'])
short('marketRound','交流','普通',[5,3],'几处摊位的价目牌写法各不相同。','帮大家问清楚吧。','摊主互相核对，整理出了清楚的价格。',['看看各摊价目','逐一询问','核对价格'])
short('benchCorner','观察','轻松',[0,1],'角落里只有一张小长椅。','这里很安静呢。','树下的光影慢慢移动。',['发现安静角落','坐下片刻','整理衣角'])

// The new loot entries use the same local episode service and one exact generated instance.
episodes.deskFind={behavior:{kind:'acquire',node:1,items:['watch','pencil','bookmark'],origin:'领取'},authoring:['搜寻','轻松'],verbs:['查看共享文具盒', '挑选一件实用物品'],growth:[4,2],lines:[[-1,'共享文具盒旁贴着便签：闲置的小东西可以自由领取。'],[3,'挑一件散步时可能用得上的吧。']]}
episodes.workshopFind={behavior:{kind:'acquire',node:1,items:['lens','watch','pencil','cloth'],origin:'领取'},authoring:['搜寻','普通'],verbs:['查看备用工具', '领走可用的小工具'],growth:[2,2],lines:[[-1,'维修台旁放着一盒管理员留出的免费备用品。'],[3,'带上一件小工具，也许之后有用。']]}
episodes.parkFind={behavior:{kind:'acquire',node:1,items:['seed','bookmark','sticker'],origin:'领取'},authoring:['观察','轻松'],verbs:['看看公园交换台', '挑选交换物品'],growth:[3,2],lines:[[-1,'公园的交换台今天摆了几件可自由领取的小物。'],[3,'挑一件合眼缘的。']]}
episodes.marketGift={behavior:{kind:'acquire',node:1,items:['paperbag','sticker','ticket'],origin:'领取'},authoring:['交流','轻松'],verbs:['看看摊位赠品', '领取小礼物'],growth:[5,2],lines:[[-1,'摊主把一盒小赠品放到柜台边，请路过的人随意挑选。'],[3,'谢谢，那我就收下一个吧。']]}
episodes.itemUse={behavior:{kind:'use-item'},authoring:['协助','普通'],verbs:['查看随身物品', '按现场需要使用'],lines:[[-1,'随身物品恰好派上用途。'],[3,'试试看。']]}

// Every declared continuation becomes a normal local entry with its own beats and reward.
const threads=[...Object.entries(episodes).flatMap(([id,e])=>e.echo?[[id,e.echo] as const]:[]),...itemThreads]
episodes.machineTrouble={title:'{machine} · {problem}',local:{slots:[
 {id:'machine',values:[{id:'printer',name:'校刊打印机',weight:1,tags:['机械','打印']},{id:'air',name:'窗边空调',weight:1,tags:['机械','空调']},{id:'dispenser',name:'办公室饮水机',weight:1,tags:['机械','饮水']}]},
 {id:'problem',values:[{id:'paper',name:'卡纸',weight:2,requires:{machine:['printer']}},{id:'ink',name:'墨盒偏移',weight:1,requires:{machine:['printer']}},{id:'filter',name:'滤网堵塞',weight:1,requires:{machine:['air']}},{id:'tap',name:'出水不畅',weight:1,requires:{machine:['dispenser']}}]},
 {id:'reason',values:[{id:'dust',name:'积了灰',weight:2},{id:'loose',name:'接头松动',weight:1}]}
]},authoring:['修理','普通'],verbs:['查看机器','清理故障'],growth:[4,3],lines:[[-1,'{machine}出现了{problem}。'],[3,'原来是{reason}。先检查一下。']]}
episodes.machineTrouble.story={body:[
 {kind:'line',row:[-1,'{machine}出现了{problem}。'],pace:{verb:'查看机器',taps:4}},
 {kind:'choice',options:[
  {id:'inspect',label:'先检查接头',say:'先好好看看。',then:[{kind:'check',key:'inspect',plan:{stat:3,difficulty:2,cardIds:['观察周围'],context:{activity:['探索','搜寻'],target:['机械']}}},{kind:'when',key:'inspect',cases:{'顺利':[{kind:'line',row:[-1,'原来是{reason}。']}], '勉强':[{kind:'line',row:[-1,'大致看出故障在哪。']}]},otherwise:[{kind:'line',row:[-1,'没看清，只好打开说明书。']}]}]},
  {id:'manual',label:'查看使用说明',say:'先找说明书吧。',then:[{kind:'line',row:[3,'故障指示就在这页。']},{kind:'random',branches:[{weight:1,then:[{kind:'line',row:[-1,'旁边还夹着一张维修便签。']}]},{weight:1,then:[{kind:'line',row:[-1,'说明书上有一份简单检查表。']}]}]}]},
  {id:'ask',label:'请教值日生',say:'有人会修吗？',then:[{kind:'line',row:[-1,'值日生指向一处小开关。']}]}
 ]},
 {kind:'when',key:'machine',cases:{printer:[{kind:'line',row:[3,'重新放好纸张和墨盒。'],pace:{verb:'重新整理纸张'}}],air:[{kind:'line',row:[3,'先把滤网冲洗干净。'],pace:{verb:'清理空调滤网'}}],dispenser:[{kind:'line',row:[3,'检查出水口和卡住的按钮。'],pace:{verb:'检查出水口'}}]}},
 {kind:'call',fragment:'finish'}
],fragments:{finish:[{kind:'line',row:[3,'调整好{machine}，重新启动看看。'],pace:{verb:'修好机器',taps:5}},{kind:'line',row:[-1,'机器安静地恢复了运转。'],pace:{verb:'确认修复',cost:0,taps:3}}]}}
episodes.strangeBox={...episodes.stopCart,echo:undefined,verbs:['查看旧纸箱'],title:'走廊里的纸箱',lines:[[-1,'路上有个纸箱。']],story:{body:[
 {kind:'line',row:[-1,'走廊角落放了一个旧纸箱。']},
 {kind:'choice',options:[{id:'lost',label:'查看标签',say:'先看看是谁的。',then:[{kind:'line',row:[-1,'纸箱里有一件遗失的小东西，可以带去招领处。']},{kind:'acquire',items:['badge','key']},{kind:'end'}]},{id:'cart',label:'协助运走',say:'我来搭把手。',then:[{kind:'challenge'}]}]},
 {kind:'line',row:[-1,'纸箱终于有了合适的去处。']}
]}}
episodes.miracleVisitor={title:'偶然重聚的小庆祝',authoring:['交流','普通'],growth:[5,5],lines:[[-1,'人群中忽然响起一阵熟悉的掌声。'],[3,'原来是放学后的小小庆祝会。'],[-1,'大家约定，下一次也要一起分享好消息。']]}
episodes.keyFind={title:'捡到一把陌生钥匙',behavior:{kind:'acquire',node:1,items:['key'],origin:'拾取'},authoring:['搜寻','普通'],growth:[3,2],lines:[[-1,'靠墙的地砖上有一枚金属小物。'],[3,'上面刻了号码，带去失物招领处吧。']]}
episodes.keyDoor={title:'钥匙与储物间',behavior:{kind:'key-door'},authoring:['观察','普通'],growth:[4,3],lines:[[-1,'储物间门上的编号与「{物品}」一致。'],[3,'请管理员确认一下，再把钥匙交给他。']],explicitChoice:true,options:[{value:'open',label:'交给管理员并开门',say:'这是您丢失的钥匙吗？'},{value:'defer',label:'先保管',say:'还需要再确认一下。'}]}
episodes.keyClue={title:'钥匙的线索',behavior:{kind:'key-clue'},authoring:['交流','轻松'],lines:[[-1,'值日生注意到「{物品}」。'],[3,'储物间门上似乎有同样的刻号。']]}
episodes.keyReturn={title:'失物招领 · 钥匙',behavior:{kind:'key-return'},authoring:['交流','普通'],explicitChoice:true,lines:[[-1,'值日联络处愿意代为保管「{物品}」。'],[3,'把编号和拾到地点告诉管理员，就能留下回执。']],options:[{value:'return',label:'登记并交还',say:'麻烦帮我登记一下。'},{value:'defer',label:'暂时保管',say:'我想再找一找失主。'},{value:'abandon',label:'不再追查',say:'暂时不寻找了。'}]}
short('riverRipple','观察','轻松',[3,2],'风吹过河面，水纹一圈圈散开。','站在护栏边听一会儿水声吧。','水波带走了最后一点喧闹。',['看到水纹','聆听河水','沿河继续走'])
short('riverBoat','运动','普通',[2,3],'河边有只纸船被卡在浅水处。','用一根树枝轻轻拨一下。','纸船自由地漂向下游。',['找到纸船','拨动树枝','看纸船漂远'])
short('riverRain','观察','普通',[3,3],'细雨落在河面上，护栏旁的水珠像一串玻璃珠。','从有遮挡的地方慢慢走。','等了一会儿，雨势逐渐缓和。',['观察雨点','寻找避雨处','确认雨势'])
short('gardenWater','协助','普通',[0,3],'社区花圃的几株小苗有点渴。','先看看旁边的浇水说明。','老师沿着花盆慢慢浇了一圈水。',['查看小苗','给花圃浇水','收回工具'])
short('gardenSeeds','搜寻','普通',[3,3],'园艺角放着一盒标好日期的种子。','不同的花种适合不同的土。','记下了其中几种有趣的花名。',['辨认花种','阅读标签','记下花名'])
short('riverMarket','交流','普通',[5,3],'亭子里有人下棋，旁边还摆着两杯茶。','可以围观一会儿吗？','棋局结束，大家向老师告别。',['留意棋局','交谈片刻','向大家道别'])
short('clubDust','观察','轻松',[3,2],'旧桌椅之间浮着细小的灰尘。','先开窗，然后把桌面擦干净。','阳光照进活动室，空气清新了一些。',['发现积尘','开窗通风','确认桌面'])
short('clubClean','协助','费力',[0,4],'桌子下面堆着很久没有动过的旧纸箱。','把有用的东西分类，再扫干净地板。','活动室比刚进门时整洁了许多。',['检查堆放','整理活动室','确认整洁'])
short('clubLamp','修理','普通',[4,3],'天花板上的灯一闪一闪。','找值日生一起检查安全开关。','灯终于安定地亮起来。',['检查灯具','协助检修','确认照明'])
short('clubVisit','交流','普通',[5,3],'有学生从门外打量活动室。','里面已经收拾过一些，要进来看看吗？','学生在留言板留下报名意向。',['看到访客','介绍活动室','记录意向'])
short('clubPerformance','交流','普通',[5,4],'活动室传出小提琴的调音声。','今天已经开始社团活动了吗？','同学们进行了第一次小型演出。',['听见琴声','欣赏演出','为表演鼓掌'])
short('clubNight','观察','轻松',[3,3],'修好的灯照亮了窗边的旧画。','夜晚的活动室也很温暖。','老师替大家检查了关窗情况。',['观看灯光','查看窗边','确认安全'])
short('clubNotice','搜寻','普通',[4,3],'社团街贴出了新的招募海报。','把被风吹卷的边角抚平。','各社团的公告重新整齐了。',['发现海报','修整边角','阅读招募'])
short('studioColors','观察','普通',[3,3],'工坊里晾着几张色彩实验。','看看冷暖两种颜色重叠会是什么效果。','老师记下了一组喜欢的色彩。',['观察画纸','比较配色','记下配色'])
short('studioSketch','协助','普通',[2,3],'有人在为展览绘制一张小小的导览图。','帮忙把展览入口描得更清楚。','图纸上多出了醒目的箭头。',['查看草图','协助绘制','确认箭头'])
for(const [id,verbs] of Object.entries({miracleVisitor:['发现庆祝会','回应邀请','留下约定'],keyFind:['发现遗失钥匙','辨认钥匙刻号'],keyDoor:['比对钥匙刻号','请管理员确认'],keyClue:['出示拾到的钥匙','听取新线索'],keyReturn:['联系管理员','登记拾取来源']}))episodes[id].verbs=verbs
export const followUpEntries=threads.map(([id,rule])=>{
 const key='later-'+id
 episodes[key]={title:rule.hint,behavior:{kind:'follow-up',thread:id},authoring:['观察','轻松'],
  verbs:['留意旧线索',rule.verb,'确认回访结果'],nodePacing:[['观察','轻松'],['观察','普通'],['观察','轻松']],
  lines:[[-1,rule.opening],[3,rule.action],[-1,rule.text]],growth:[rule.stat,rule.amount],
  nodes:{0:{taps:3,cost:0,verb:'留意旧线索'},1:{taps:4,cost:3,verb:rule.verb},2:{taps:2,cost:0,verb:'确认回访结果'}}}
 return key
})

// A narration/dialogue beat owns the next Click interaction, like a StoryNode.
// Most scenes establish context, perform the local action, then show its result.

// Local action copy is independent of dialogue and effort category.

export function nodePace(id:string,node:number){
 const e=episodes[id],line=e?.lines[node]
 if(!e||!line)throw Error('节点内容未定义：'+id+'/'+node)
 const p=e.authoring??([line[0]<0?'观察':'交流','轻松'] as const)
 const [behavior,difficulty]=e.nodePacing?.[node]??(e.lines.length>1&&node===0?['观察','轻松']:e.lines.length>2&&node===e.lines.length-1?['观察','轻松']:p)
 const textLength=[...line[1]].length
 const total=Math.max(4,Math.min(8,base[behavior]+effort[difficulty]+(textLength>=24?1:0)))
 return {behavior,difficulty,textLength,total,node,verb:e.verbs?.[node]??(e.stationary?(node===0?e.stationary.action??'聊一会儿':e.stationary.finish):behavior)}
}
