import {stage,say} from './roaming-replies'
import type {Challenge,Target} from './challenge'
import type {Episode} from './roaming-content'

const defaults={success:'done',failure:'stop',timeout:'stop'}
const papers=(ref:string,local:Omit<Target,'id'>)=>({ref,local,weight:1,problems:[
 {id:'mixed',weight:3,prefix:'顺序打乱的'},
 {id:'date',weight:2,prefix:'跨了年的',delta:2,cards:['wrongDate'],exits:[{action:'观察',bonus:4,prefer:true}]}
]})
const cat=(ref:string,local:Omit<Target,'id'>)=>({ref,local,weight:1,problems:[
 {id:'shy',weight:3,prefix:'怕生的',cards:['retreat']},
 {id:'familiar',weight:1,prefix:'似曾相识的',exits:[{action:'呼唤',result:'friend',prefer:true}]}
]})
function short(activity:string,meter:string,targets:Challenge['targets'],done:string,stop:string,extra:Challenge['results']=[]):Challenge{
 return {activity:[activity],meter,budget:14,targets,defaults,results:[{id:'done',text:done},{id:'stop',text:stop},...extra]}
}
export const dailyEpisodes:Record<string,Episode>={
 sortForms:{echo:{scope:'same-site',hint:'回原处看看整理好的表格',opening:'再次经过办理表格的地方，桌上已经整理得很整齐。',action:'我记得这批表格当时差点被吹散了。去看看有没有顺利归档。',verb:'核对归档编号',text:'柜台已经收到了那批整理好的表格。店员照着编号，很快就找到了要的那份。',stat:5,amount:2},authoring:['搜寻', '普通'],verbs:['拾起地上的散页'],
  title:'整理散落文件',
  lines:[[-1,'风把文件夹吹开了。地上散落着一叠{目标}。']],
  challenge:{...short('整理','待整理',[papers('forms',{name:'申请表',progress:16,cards:['extraPage']}),papers('receipts',{name:'报销单',progress:18,cards:['extraPage']})],'最后一张也归档了。夹子这回扣紧了。','把剩下的纸压好，留了张待办便签。'),objectMeter:[0,0,0,2,3,0],teamMeter:{name:'条理',weights:[0,0,1,2,3,0]},presets:[{id:'extraPage',label:'漏了一页',effect:'治疗量',amount:2,sCost:0},{id:'wrongDate',label:'日期有误',effect:'伤害',amount:4,sCost:0}]},
  interaction:{goal:'按日期整理散页',opponent:'怎么数都多出一页的文件',growth:{done:[4,3]},
   rules:{cards:{搜索物资:{weight:3}}},dialogue:{
    搜索物资:stage({by:'uses',steps:[
     {at:0,lines:['先按日期分几摞吧。','别让风再吹散了，先压住这边。']},
     {at:1,lines:['这页是附件，得跟前面那张放一起。','顺着页码往下排……']},
     {at:3,lines:['再核一遍编号吧。','夹子借我一下。']}
    ]}),
    观察周围:say([{text:'等一下，年份好像不一样。',when:{problem:'date'},weight:4},'看看页脚的编号……']),
    extraPage:['……又从文件夹里滑出来一张。','背面还粘着一页。'],wrongDate:['一月一日，去年。']
   }}
 },
 meetCat:{echo:{scope:'same-site',hint:'再到原来的地点找小猫',opening:'老师在上次遇到小猫的地方慢下脚步。',action:'它今天还在吗？不要吓到它。',verb:'轻声呼唤小猫',text:'长椅下面又探出一颗小脑袋。这次，猫没有躲开，自己蹭了过来。',stat:0,amount:3},authoring:['交流', '轻松'],verbs:['蹲下打个招呼'],
  title:'试着接近小猫',
  lines:[[-1,'不远处，一只{目标}正盯着你看。']],
  challenge:{...short('亲近','警惕',[cat('ginger',{name:'橘猫',progress:15,cards:['hiss']}),cat('tuxedo',{name:'黑白猫',progress:18,cards:['hiss']})],'它把脑袋轻轻靠在了你的手上。','它从眼前跑开，钻进了遮蔽物。下次再见吧。',[{id:'friend',text:'它渐渐熟悉了你的声音，翻过身来露出了肚皮。'}]),objectMeter:[0,0,0,1,0,3],teamMeter:{name:'耐心',weights:[0,0,0,2,1,3]},presets:[{id:'hiss',label:'虚张声势',effect:'伤害',amount:3,sCost:0},{id:'retreat',label:'退后半步',effect:'治疗量',amount:2,sCost:0}]},
  interaction:{goal:'让猫愿意靠近',opponent:'想亲近人，又有些犹豫',growth:{done:[5,3],friend:[5,4]},
   rules:{cards:{询问情况:{weight:3}}},dialogue:{
    询问情况:stage({by:'progress',steps:[
     {at:0,lines:['咪咪？','我就蹲在这里，好不好？',{text:'这个花色……好像在哪儿见过。',when:{problem:'familiar'},weight:3}]},
     {at:.3,lines:['别怕，我不动。','慢慢来，我等你。']},
     {at:.65,lines:['要闻闻我的手吗？',{text:'好乖。再靠近一点点？',emotion:'love'}]}
    ]}),
    观察周围:['耳朵竖起来了。','先别动，等它自己过来吧。'],
    hiss:stage({by:'progress',steps:[
     {at:0,lines:['哈——！','喵嗷！']},{at:.4,lines:['喵？','咪呜……']},{at:.75,lines:['呜噜……','喵～']}
    ]}),retreat:['沙沙……','喵？']
   }}
 },
 stopCart:{echo:{scope:'same-site',hint:'再到原处看手推车',opening:'上次那辆差点失控的手推车已经停在路边。',action:'纸箱应该送到了吧？去问问值日生。',verb:'询问配送结果',text:'那辆手推车上的纸箱已经送到了。值日生特地给老师留了一支笔试写。',stat:2,amount:2},authoring:['运动', '普通'],verbs:['追上手推车'],
  title:'拦住失控推车',
  lines:[[-1,'一辆{目标}向前滑了起来，松动的刹车似乎不起作用！']],
  challenge:{...short('搬运','滑行速度',[{ref:'cart',local:{name:'手推车',progress:14,cards:['bump']},weight:1,problems:[
   {id:'empty',weight:2,prefix:'空着的'},{id:'heavy',weight:3,prefix:'满载纸箱的',delta:4,cards:['roll'],exits:[{action:'观察',bonus:3}]}
  ]}],'车轮终于停住了。把刹车踩到底吧。','推车终于撞上低矮的障碍停下。幸好没人受伤。'),objectMeter:[1,3,0,0,0,0],teamMeter:{name:'支撑力',weights:[2,3,1,0,0,0]},presets:[{id:'bump',label:'颠簸',effect:'伤害',amount:4,sCost:0},{id:'roll',label:'继续滑行',effect:'护盾',amount:2,sCost:0}]},
  interaction:{goal:'拦住下坡的推车',opponent:'刹车松了，越滑越快',growth:{done:[1,4]},
   rules:{cards:{挥击:{weight:4}}},dialogue:{
    挥击:stage({by:'energy',steps:[
     {at:0,lines:[{text:'手要抓不住了……',emotion:'sweat'},'再使点劲……']},
     {at:.4,lines:['握紧了，慢慢往回拉！','往这边推！',{text:'纸箱太沉了，小心！',when:{problem:'heavy'}}]},
     {at:.85,lines:['先抓住扶手！','靠边，别让它冲出去！']}
    ]}),
    观察周围:['前面正好有能减速的地方！','刹车在左边。'],bump:['咣当！','哐啷——'],roll:['轱辘轱辘……']
   }}
 },
 catchBalloon:{echo:{scope:'same-site',hint:'回原来的地方看看气球',opening:'老师又来到当初追气球的地方，目光扫过经过的人群。',action:'那只星形气球还在吗？',verb:'寻找星形气球',text:'孩子把那只星形气球系在了书包上，隔着人群朝老师挥手。',stat:3,amount:2},authoring:['运动', '轻松'],verbs:['伸手够住丝带'],
  title:'追赶飘走的气球',
  lines:[[-1,'一根细线从眼前晃过。谁的{目标}飞走了？']],
  challenge:{...short('追赶','距离',[{ref:'balloon',local:{name:'星形气球',progress:12,cards:['wind']},weight:1,problems:[
   {id:'low',weight:2,prefix:'低飞的'},{id:'high',weight:2,prefix:'随风打转的',cards:['gust'],delta:3},
   {id:'caught',weight:1,prefix:'缠住丝带的',exits:[{action:'观察',result:'done'}]}
  ]}],'丝带落进掌心。把它还给追上来的孩子吧。','星星越飘越远，成了天边的一个小点。'),objectMeter:[2,0,1,0,0,0],teamMeter:{name:'耐力',weights:[3,1,2,0,0,0]},presets:[{id:'wind',label:'逆风',effect:'伤害',amount:3,sCost:0},{id:'gust',label:'突然升高',effect:'治疗量',amount:2,sCost:0}]},
  interaction:{goal:'抓住飘走的丝带',opponent:'下一阵风会把它吹到哪里？',growth:{done:[2,3]},
   rules:{cards:{挥击:{weight:3}}},dialogue:{
    挥击:stage({by:'progress',steps:[
     {at:0,lines:['先跟着丝带跑！','从这边绕过去。']},
     {at:.5,lines:['差一点就够到了！','再靠近一点……']}
    ]}),观察周围:say([{text:'丝带好像挂住了。',when:{problem:'caught'},weight:4},'风向变了！']),
    wind:['呼——','沙啦啦……'],gust:['嗖！']
   }}
 },
 tuneRadio:{echo:{scope:'tags',hint:'去室外听听广播',opening:'走到室外，校园广播站的音乐从附近传来。',action:'正好听听上次调好的广播有没有杂音。',verb:'听完校园广播',tags:['室外'],text:'从窗里飘出的校园广播清清楚楚。老师跟着那台旧收音机哼完了最后一句。',stat:3,amount:2},authoring:['修理', '普通'],verbs:['打开收音机'],
  title:'调回广播频率',
  lines:[[-1,'角落传来断断续续的广播声。是一台{目标}。']],
  challenge:{...short('调频','杂音',[{ref:'radio',local:{name:'旧收音机',progress:16,cards:['static']},weight:1,problems:[
   {id:'dial',weight:3,prefix:'跑了台的'},{id:'antenna',weight:2,prefix:'天线松动的',cards:['drift'],exits:[{action:'观察',bonus:5,prefer:true}]}
  ]}],'「这里是校园广播站。今天也辛苦大家了！」','先关掉电源，耳边终于安静下来了。'),objectMeter:[0,0,2,3,1,0],teamMeter:{name:'专注',weights:[0,0,1,3,2,0]},presets:[{id:'static',label:'刺耳杂音',effect:'伤害',amount:3,sCost:0},{id:'drift',label:'频率漂移',effect:'护盾',amount:2,sCost:0}]},
  interaction:{goal:'找回校园广播的频率',opponent:'只能收到一阵阵沙沙声',growth:{done:[3,3]},
   rules:{cards:{搜索物资:{weight:3}}},dialogue:{
    搜索物资:stage({by:'round',steps:[
     {at:1,lines:['先把音量调低一点。','慢慢转一下旋钮……']},
     {at:2,lines:['刚才有说话声！往回一点。','调慢一点，听听看。',{text:'把天线拉长试试。',when:{problem:'antenna'}}]}
    ]}),
    观察周围:say([{text:'天线的接头松了吗？',when:{problem:'antenna'}},'再听听，能听见什么？']),static:['滋滋……','沙沙沙——'],drift:['这里……广播……']
   }}
 }
}
