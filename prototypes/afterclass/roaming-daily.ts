import type {DialogueLine} from './engine'

export type StationaryEntry = {id:string, line:number, area:number, action?:string,finish:string,taps:number,lines:DialogueLine[]}
export const stationaryEntries:StationaryEntry[]=[
 {id:'ink',line:0,area:0,action:'抬起头',finish:'擦掉墨迹',taps:3,lines:[[0,'老师，别动。您脸上有个字。', 'sweat'],[3,'什么字？'],[0,'「急」。下次别趴在加急稿上睡了。', 'joy']]},
 {id:'bell',line:0,area:0,action:'听听铃声',finish:'按住播放键',taps:4,lines:[[2,'我把放学铃录下来了。', 'joy'],[1,'那能再放一遍吗？', 'question'],[1,'今天第一次响的时候，我还在考试。', 'gloom']]},
 {id:'extra',line:0,area:0,action:'翻开校刊',finish:'帮忙找找',taps:2,lines:[[1,'老师，校刊能加一栏寻物启事吗？', 'bow'],[0,'丢了什么？', 'question'],[1,'写好的寻物启事。', 'sweat']]},
 {id:'cat',line:0,area:1,action:'蹲下看看',finish:'铺好校刊',taps:3,lines:[[1,'刚才那位读者又来了。', 'joy'],[3,'要留一份吗？'],[1,'要两份。一份垫着睡，一份盖肚子。', 'love']]},
 {id:'fold',line:0,area:1,action:'抬头看',finish:'接住纸飞机',taps:2,lines:[[0,'有人把校刊折成飞机了！', 'sweat'],[1,'飞过马路了……', 'tremble'],[0,'记一下，今天第一次有校外读者。', 'joy']]},
 {id:'rain',line:0,area:1,action:'靠近一点',finish:'把校刊搬进来',taps:4,lines:[[1,'老师，往屋檐里站一点。', 'bow'],[1,'再往里一点。', 'tremble'],[3,'好好，给校刊腾个干燥的位置。']]},
 {id:'echo',line:1,area:0,action:'试着回应',finish:'走到走廊',taps:3,lines:[[2,'喂，听得到吗？', 'question'],[3,'听得到。'],[2,'老师，您得先走到走廊上去。', 'sweat']]},
 {id:'dark',line:1,area:0,action:'关掉台灯',finish:'数一数星星',taps:5,lines:[[0,'关灯以后，天花板上有星星。', 'love'],[2,'那是去年贴的夜光贴纸。', 'joy'],[0,'去年我们居然一次也没准时关过灯啊。', 'gloom']]},
 {id:'quiet',line:1,area:0,action:'戴上耳机',finish:'听雨',taps:3,lines:[[2,'刚才那十秒空白，我想留着。', 'bow'],[3,'为什么？'],[2,'仔细听，有雨落在话筒罩上的声音。', 'love']]},
 {id:'bus',line:1,area:1,action:'望向车站',finish:'挥挥手',taps:2,lines:[[1,'老师，刚才那辆空车也停了一下。', 'question'],[1,'司机问我是不是没带零钱。', 'sweat'],[3,'下次也朝他挥挥手吧。']]},
 {id:'sign',line:1,area:1,action:'弯下腰',finish:'贴好通知',taps:3,lines:[[0,'停课通知贴得够低吗？', 'question'],[1,'再低一点就只剩猫看得见了。', 'gloom'],[0,'它今天也白跑了一趟嘛。', 'love']]},
 {id:'light',line:1,area:1,action:'望向广播室',finish:'闪两下灯',taps:2,lines:[[1,'广播室的灯闪了两下。', 'tremble'],[2,'收到请闪两下！', 'joy'],[1,'老师，借我一下手电筒。', 'bow']]},
 {id:'hall-duty',line:0,area:3,action:'查看值日牌',finish:'夹好记录',taps:3,lines:[[2,'这张值日牌每天都有人重新写。'],[0,'不过今天的字已经开始倾斜了。','question'],[3,'把纸夹正一些吧。']]},
 {id:'hall-window',line:0,area:3,action:'看看窗外',finish:'关好窗户',taps:3,lines:[[0,'老师，阳光把黑板擦印成了云。','joy'],[3,'再看一眼。'],[0,'好，最后一扇窗也关好。']]},
 {id:'hall-stop-light',line:1,area:3,action:'查看教室',finish:'核对照明',taps:4,lines:[[2,'这间教室今天没人来，灯却还开着。'],[3,'把编号记下来。'],[2,'好了，停课日也不能浪费电。','bow']]},
 {id:'hall-stop-poster',line:1,area:3,action:'看看告示',finish:'贴牢边角',taps:2,lines:[[0,'通知纸被风吹出了一个小角。'],[3,'用这里的胶带。'],[0,'下周来的同学就能看到完整通知了。']]},
 {id:'river-ripples',line:0,area:4,action:'望向河面',finish:'数过水纹',taps:3,lines:[[1,'老师，水纹刚好一圈碰到另一圈。','joy'],[3,'像两条路汇合了。'],[1,'那就一起走一段吧。']]},
 {id:'river-tea',line:0,area:4,action:'坐到亭里',finish:'收好茶杯',taps:3,lines:[[1,'我把茶放在这里了，慢慢喝。'],[3,'这里的风很舒服。'],[1,'纸杯也记得带走哦。']]},
 {id:'river-rain-stop',line:1,area:4,action:'收起雨伞',finish:'抖掉水珠',taps:4,lines:[[1,'雨已经小了，不过地上还有积水。'],[3,'先把伞晾一会儿。'],[1,'再等几个钟摆，应该就能走了。']]},
 {id:'river-boat-stop',line:1,area:4,action:'看看纸船',finish:'放上干燥台',taps:3,lines:[[1,'纸船从雨里漂到了岸边。'],[3,'先让它干一干。'],[1,'天气好时再放它出发。']]},
 {id:'club-sign',line:0,area:5,action:'看看招募',finish:'理齐公告',taps:3,lines:[[0,'每张招募海报的字体都不一样！','joy'],[3,'这样比较容易找到感兴趣的社团。'],[0,'把翘起来的边角贴好吧。']]},
 {id:'club-brush',line:0,area:5,action:'整理画笔',finish:'洗净笔尖',taps:4,lines:[[2,'这支画笔留下了一点蓝色。'],[3,'先在水里洗干净。'],[2,'好，下次还能用它画晴天。']]},
 {id:'club-off-box',line:1,area:5,action:'看看纸箱',finish:'贴好标签',taps:3,lines:[[0,'闭馆前的材料都要分类。'],[3,'下次开放时，就知道箱子里有什么。'],[0,'老师帮我贴最后一张标签吧。']]},
 {id:'club-off-note',line:1,area:5,action:'读留言',finish:'写好便签',taps:2,lines:[[2,'有同学说下次还想来练琴。'],[3,'那就留一张开放时间。'],[2,'嗯，下次也许会有更多人。']]}

]

export const payout=3
