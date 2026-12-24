const rehearsal=(()=>{
  const rows=[],main='r-2.3',extra='r-2.3-extra',shared='millennium';
  function add(id,name,category,folder,pack,detail,edges){
    const type=category==='池'?'抽取池':category==='演出'?'Story':'Entry';
    rows.push({id,name,category,type,kind:type==='抽取池'?undefined:type.toLowerCase(),pack,key:pack+'/'+id,
      path:['毕业前的试玩会',folder],worlds:pack===shared?['Kivotos-R','千禧 IF']:['Kivotos-R'],
      groups:folder==='共用演出'?['毕业的夏末','预算危机']:['毕业的夏末',folder],detail,edges});
  }
  const first='01　被退回的申请',prep='02　筹备试玩会',last='03　最后一场试玩';
  add('plan','被退回的申请','主动',first,main,'场地申请被退回。游戏开发部必须找到一台能用的投影仪，并凑齐三名试玩员。',[
    ['起始 Story','meeting'],['完成后开放','prepare']]);
  add('meeting','空白的预算栏','演出',first,main,'优香把申请表翻了过来。「如果预算真的是零，那你们打算拿什么放映？」',[]);
  add('prepare','零预算筹备','主动',prep,main,'完成本节后，开放两处随机遭遇。两项准备都完成，终章才可接取。',[
    ['起始 Story','list'],['设备线 · 缺投影仪时','equipment'],['招募线 · 缺试玩员时','people'],['两项齐备后','show']]);
  add('list','桃井的清单','演出',prep,main,'「旧设备去仓库找。至于试玩员……谁去食堂拦人？」',[]);
  add('equipment','仓库 · 借设备','池','设备线',main,'仓库场景快照。任一候选播完都取得投影仪，随后关闭这条线。',[
    ['权重 3 · 可抽','borrow'],['权重 1 · 可抽','fix'],['冷却中 · 排除','spare']]);
  add('people','食堂 · 找试玩员','池','招募线',extra,'午休场景快照。任一候选完成后，都有三名试玩员到场。',[
    ['权重 2 · 可抽','club'],['权重 1 · 可抽','poster']]);
  for(const [id,name,title,pack,folder,line] of [
    ['borrow','借用旧机','仓库的钥匙',main,'设备线','管理员递来钥匙，叮嘱她们放映完记得归还。'],
    ['fix','现场维修','最后一颗螺丝',extra,'设备线','柚子把松动的接口重新固定，白墙上出现了标题画面。'],
    ['spare','备用机归还','迟到的快递',shared,'设备线','送货单上签着上个学期的日期。'],
    ['club','邀请社团','隔壁桌的三人',extra,'招募线','三名学生端着餐盘坐过来，已经开始争论谁先玩。'],
    ['poster','张贴海报','报名表满了',main,'招募线','海报还没贴稳，三个名额就被划掉了。']
  ]){
    add(id,name,'被动',folder,pack,folder==='设备线'?'完成标记 · 已取得投影仪':'完成标记 · 试玩员已到齐',[
      ['起始 Story',id+'.story'],['完成条件被读取','show']]);
    add(id+'.story',title,'演出',folder,pack,line,[['转入共用收尾','sunset']]);
  }
  add('sunset','黄昏的走廊','演出','共用演出',shared,'夕阳把走廊分成两半。桃井在清单上打了一个勾。',[]);
  add('show','最后一场试玩','主动',last,main,'开放条件 · 已取得投影仪 且 试玩员已到齐。每条线只需完成一个候选。',[
    ['起始 Story','finale']]);
  add('finale','请按开始键','演出',last,main,'投影仪的风扇声盖住了掌声。爱丽丝把手柄交给第一位玩家。',[]);
  return rows;
})();
const rehearsalEntries=rehearsal.filter(r=>r.type==='Entry');
function poolFor(id){
  return rehearsal.find(r=>r.type==='抽取池'&&r.edges.some(([,target])=>target===id));
}

const departureStories = [
  ['白子 · 清晨的集合','shiroko.morning','base','带上饮料了吗？',[1,2],'has_drink'],
  ['白子 · 去往沙漠','shiroko.desert','base','我们出发吧。',[],'departed'],
  ['补给商店 · 临时采购','shop.supply','base','还需要再买点什么吗？',[1],'supply_ready'],
  ['白子 · 旧校舍','shiroko.school','base','绕道学校吧。',[],'school_open'],
  ['旧校舍 · 扩展包','extra.shiroko.school','extra','今天从后门走。',[],'gate_open'],
  ['白子 · 海边的集合','shiroko.beach','summer','海风好大。',[],'beach_ready'],
  ['白子 · 整理行装','shiroko.pack','base','再检查一次背包。',[],'packed'],
  ['白子 · 夜间巡逻','shiroko.patrol','base','天黑了。',[],'patrol']
];
