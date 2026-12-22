// Local experiment. A member owns its position in a container; reverse links are derived.
function sampleCatalog(alternate){
  const items=new Map();
  const places=alternate?{'千禧旧址 / 天台':['休息'],'千禧旧址 / 旧食堂':['用餐']}:
    {'千禧 / 第一仓库':['设备','室内'],'千禧 / 学生食堂':['用餐','室内'],
      '夏莱 / 休息室':['休息','用餐'],'千禧 / 天台':['休息'],'千禧 / 社团教室':['教学','设备']};
  const people=alternate?['桃井（未来）','游戏开发部 IF']:['桃井','绿','爱丽丝','桃井（夏日）','游戏开发部'];
  const phases=alternate?['重逢','离别']:['筹备期','试玩日','闭幕后'];
  const types=['分组','抽取池','入口','演出'];
  function add(id,name,type,parent,detail='',links=[],phase=phases[0]){
    const node={id,name,type,detail,links,phase,members:[],required:1};
    items.set(id,node);
    if(parent)items.get(parent).members.push({id,primary:true});
    return node;
  }
  const done=new Set();
  const [group,pool,entry,story]=types;
  if(alternate){
    add('future','十年后的千禧',group);
    add('reunion','最后一封未读消息',entry,'future','「老师，你还记得那台投影仪吗？」',[people[0],'聊天']);
    add('echo','旧址的回声',pool,'future','在旧校舍休息时抽取。',['#休息']);
    add('film','胶片里的夏天',entry,'echo','从旧设备里找到了那年试玩会的录像。',[people[1]],'离别');
    done.add('reunion');
  }else{
    add('main','主线',group);
    add('chapter','毕业前的试玩会',group,'main','从一张被退回的申请开始，到最后一次按下开始键。',['游戏开发部']);
    const copy=(id,parent,type,links=[],phase)=>{
      const r=rehearsal.find(x=>x.id===id);
      const text=type===entry?rehearsal.find(x=>x.id===r.edges[0][1]).detail:r.detail;
      return add(id,r.name,type,parent,text,links,phase);
    };
    copy('plan','chapter',entry,['桃井','聊天']);
    copy('list','chapter',story,['桃井']);
    copy('prepare','chapter',entry,['游戏开发部']);
    add('explore','自由探索 · 凑齐设备与人手',pool,'chapter','按地点找到候选池。两条线各经历一项后，再回到社团教室。');
    copy('equipment','explore',pool,['#设备']).after='prepare';
    copy('people','explore',pool,['#用餐']).after='prepare';
    for(const id of ['borrow','fix','spare'])copy(id,'equipment',entry,[id==='fix'?'绿':'爱丽丝']);
    for(const id of ['club','poster'])copy(id,'people',entry,['游戏开发部']);
    copy('show','chapter',entry,['千禧 / 社团教室'],'试玩日').requires=['equipment','people'];
    copy('sunset','chapter',story,[],'闭幕后');
    add('characters','角色故事',group);
    add('date','桃井 · 放学后的约定',group,'characters','聊天邀请、天台见面和回信合成一篇回忆。',['桃井']).episode=true;
    add('invite','还有十分钟放学',entry,'date','「老师，天台见！记得带上掌机。」',['聊天']);
    add('roof','两个人的联机模式',entry,'date','桃井把另一只手柄塞进老师的手里。',['千禧 / 天台']).after='invite';
    add('reply','今晚的最高分',entry,'date','「明天再来一局吧！」',['聊天']).after='roof';
    add('summer','桃井（夏日）· 冰汽水',entry,'characters','冰凉的玻璃瓶上挂着水珠。',['桃井（夏日）','聊天'],'试玩日');
    add('society','社团 · 游戏开发部',group,null,'这里收录社团关心的故事，不改变原来的归档。',['游戏开发部']).members.push({id:'explore'},{id:'date'});
    add('event','活动 · 夏日开放日',group).members.push({id:'poster'});
    add('after','散场后的教室',story,'event','门口还贴着第一天的海报。',['千禧 / 社团教室'],'闭幕后');
    add('daily','日常见闻',group);
    for(const [tag,objects] of [['用餐',['草莓牛奶','咖喱饭','限定布丁','饭团']],['休息',['耳机','漫画','午睡枕','掌机']],['教学',['作业本','粉笔','课表','试卷']]]){
      add(tag,tag+'时光',pool,'daily','地点有相同标签即可共用这组偶遇。',['#'+tag]);
      for(const [i,object] of objects.entries())for(const [j,action] of ['寻找','交换','分享','忘在角落的'].entries()){
        const who=people[(i+j)%4];
        add(tag+i+j,action+object,entry,tag,who+'指了指桌上的'+object+'。',[who],phases[j%3]);
      }
    }
    for(const id of ['plan','list','prepare','borrow','invite','roof','reply','用餐02'])done.add(id);
  }
  // One live index per Init. Scan current fields so inline edits need no cache invalidation.
  let serial=items.size;
  const all=()=>[...items.values()];
  function create(name,type,parent,phase){
    if(!name.trim()||!types.includes(type))return;
    if(parent){
      const owner=items.get(parent);
      if(owner?.type!==group&&!(owner?.type===pool&&[entry,pool].includes(type)))return;
    }
    return add('local-'+serial++,name.trim(),type,parent,'',[],phase);
  }
  function update(id,{name,detail}){
    const n=items.get(id);
    if(name?.trim())n.name=name.trim();
    if(detail!==undefined)n.detail=detail;
    return n;
  }
  function references(id){
    const outgoing=[],incoming=[];
    function edge(from,to,label,reverse){
      if(from===id)outgoing.push({item:items.get(to),label});
      if(to===id)incoming.push({item:items.get(from),label:reverse});
    }
    for(const n of all()){
      for(const m of n.members)edge(n.id,m.id,m.primary?'直属成员':'额外收录',m.primary?'主要归属':'收录于');
      if(n.after)edge(n.id,n.after,'先经历','后续内容');
      for(const key of n.requires||[])edge(n.id,key,'完成条件','用作完成条件');
    }
    return {outgoing,incoming};
  }
  function remove(id){
    if(!items.delete(id))return false;
    done.delete(id);
    for(const n of all()){
      n.members=n.members.filter(m=>m.id!==id);
      if(n.after===id)delete n.after;
      if(n.requires)n.requires=n.requires.filter(key=>key!==id);
    }
    return true;
  }
  function search(term='',type=''){
    const query=term.trim().toLowerCase();
    return all().filter(n=>(!type||n.type===type)&&
      [n.id,n.name,n.detail,n.phase,...n.links].some(v=>v.toLowerCase().includes(query)));
  }
  return {items,places,people,phases,types,done,create,update,remove,references,search,place:alternate?Object.keys(places)[0]:'千禧 / 学生食堂'};
}
