// Local presentation fixtures. No project or runtime writes.
const channels=['主动接取','随机抽取','好感触发'];
const areas=['阿拜多斯高中','补给商店','沙漠公路'];
const yes=['是','否'];
const pageScroll=document.querySelector('section.viewport');
const inspector=document.querySelector('aside.viewport');
const pages=['basic','rewards','gates','organize'];
function openPage(page){
  if(state.page!=='organize')state.scroll[state.page]=pageScroll.scrollTop;
  if(page==='organize')state.right=inspector.scrollTop;
  const returning=state.page==='organize';
  state.page=page;
  hideQuick();
  displayPage();
  if(returning)inspector.scrollTop=state.right;
}
function displayPage(){
  document.body.classList.toggle('organizing',state.page==='organize');
  q('.inspectorTop b').textContent=state.page==='organize'?'归属与关联':'基本信息';
  for(const page of pages){
    if(page!=='organize')q('#'+page).hidden=state.page!==page;
    q('[data-page='+page+']').setAttribute('aria-selected',String(state.page===page));
  }
  pageScroll.scrollTop=state.scroll[state.page]||0;
}
document.querySelectorAll('[data-page]').forEach(button=>button.onclick=()=>openPage(button.dataset.page));
function field(key,label,source,type='text'){
  if(['nextEntry','child','guard','required','before'].includes(key)){
    const selected=state.values[key]||'';
    return '<label>'+label+'<select data-key="'+key+'"><option value="">未指定</option>'+
      source.map(([id,name])=>'<option value="'+htmlText(id)+'" '+(id===selected?'selected':'')+'>'+htmlText(name)+' · '+htmlText(id)+'</option>').join('')+'</select></label>';
  }
  const options=Array.isArray(source);
  const value=state.values[key]??=(options?source[0]:source);
  const attr='data-key="'+key+'"'+(state.read?' disabled':'');
  const control=options?'<select '+attr+'>'+source.map(v=>'<option '+(v===value?'selected':'')+'>'+v+'</option>').join('')+'</select>':
    type==='area'?'<textarea rows="3" '+attr+'></textarea>':'<input type="'+type+'" '+attr+'>';
  return '<label class="'+(type==='area'?'wide':'')+'">'+label+control+'</label>';
}
const fields=(...controls)=>'<div class="fields">'+controls.join('')+'</div>';
const num=(key,label,n)=>field(key,label,String(n),'number');
const heading=title=>'<div class="group">'+title+'</div>';
const block=(title,content)=>'<div class="block"><strong>'+title+'</strong>'+content+'</div>';
const pair=(name,value)=>'<div class="pair"><span>'+name+'</span><b>'+value+'</b></div>';
function effect(key,title,amount){
  return block(title,fields(field(key+'Op','动作',['增加物品','扣除物品']),field(key+'Item','物品',['战术能量饮料','草莓牛奶','补给兑换券']),num(key+'Amount','数量',amount)));
}
function details(){
  const v=state.values;
  const pool=entryContext.pool;
  const next=entryContext.targets.map(n=>[n.id,n.name]);
  const storyNames=stories.map(([name,id])=>[id,name]);
  const kind=field('kind','激活方式',channels);
  const random=v.kind===channels[1], affection=v.kind===channels[2], passive=random||affection;
  const mode=random?[num('weight','基础权重',10),field('repeat','正式重复触发',yes)]:
    affection?[field('when','触发依据',['好感等级','前置剧情']),v.when==='好感等级'?num('level','好感等级',5):field('before','前置剧情',storyNames)]:
    [field('fallback','兜底接取',['当前区域','固定区域','不设置']),v.fallback==='固定区域'?field('area','兜底区域',areas):''];
  q('#kind').textContent=passive?'被动入口':'主动入口';
  q('#channel').textContent=v.kind;
  renderMembership();
  q('#activation').innerHTML=heading(state.membership.profile===0?'接取方式':v.kind)+
    fields(...(state.membership.profile===0?[kind]:[]),...mode,passive?num('cooldown','冷却帧数',300):'');
  q('#display').innerHTML=fields(field('desc','公开简介','集合前，白子在补给商店门口停下了脚步。今天要带哪种饮料去沙漠？','area'),
    field('replay','重读',['按已读记录开放','允许重读','不开放重读']),field('travel','前往起始场景',yes))+
    heading('身份卡配色')+fields(field('start','起始颜色','#dceaff','color'),field('end','结束颜色','#5975b4','color'))+
    block('扩展数据',fields(field('key','键名','route'),field('extra','文本值','morning')));
  q('#rewards').innerHTML=heading('完结奖励')+fields(field('strategy','完成策略',['条件','简单']))+
    effect('first','首次完成',5)+effect('repeatReward','重复完成',1)+
    (v.strategy==='条件'?heading('条件奖励')+'<p>每条满足条件的规则都会发放对应奖励。</p>'+
    fields(conditionButton('rewardIf','命中条件'))+effect('bonus','额外奖励',2):'')+
    heading('完结反应')+block('完成后激活',fields(field('reaction','反应 ID','after_departure'),field('event','监听事件',['进入区域','获得物品']),field('lifetime','有效期',['当前 Init','直到消耗']),field('once','仅一次',yes),conditionButton('reactionIf','生效条件')))+
    effect('reactionEffect','反应效果',1)+heading('独立后续')+
    fields(field('nextId','后续 ID','next_visit'),field('nextArea','下次进入区域',areas),field('nextEntry','启动入口',next));
  q('#gates').innerHTML=heading('触发与限制')+
    (passive?fields(field('interrupt','可打断',yes),field('leave','允许离开区域',yes),field('lock','阻塞玩家交互',['否','是']),conditionButton('unblock','解除阻塞条件')):
    '<p>主动入口由玩家接取。播放阻塞与打断设置仅用于被动入口。</p>')+
    (random?block('所在抽取池',pair('池名称',htmlText(pool?.name??'未指定'))+pair('来源',pool?pool.pack+' / pools.json':'—')):'')+
    heading('揭示条件')+fields(field('reveal','揭示内容',['名称','存在','条件','用途','解锁']),conditionButton('revealIf','满足条件'))+
    heading('分支门控')+block('进入分支前检查',fields(field('guard','目标剧情',storyNames),field('required','前置剧情',storyNames),num('index','前置演出序号',2),field('denial','未满足时提示','先去商店备好补给吧。','area')))+
    heading('羁绊邀请')+fields(field('child','子入口',next),field('invite','接受邀请区域',areas),field('returns','回传 Flag','supply_ready'));
  document.querySelectorAll('input[data-key],textarea[data-key]').forEach(el=>el.value=v[el.dataset.key]);

  if(entryContext.pool&&q('[data-key=kind]'))q('[data-key=kind]').options[0].disabled=true;
  refreshConditionButtons();
  overview();
}
function overview(){
  contextHint();
  const v=state.values;
  const identity=q('.identity');
  identity.style.background='linear-gradient(110deg,'+v.start+' 0%, '+v.start+' 70%, '+v.end+')';
  identity.style.color=[1,3,5].reduce((n,k,i)=>n+parseInt(v.start.slice(k,k+2),16)*[.299,.587,.114][i],0)>145?'#203953':'white';
  q('.identity code').style.color='inherit';
  membershipSummary();
  const target=id=>htmlText(entryContext.targets.find(n=>n.id===id)?.name||'未指定');
  q('#related').innerHTML=heading('独立后续')+pair('进入区域',v.nextArea)+pair('启动入口',target(v.nextEntry))+heading('羁绊邀请')+pair('子入口',target(v.child))+pair('邀请区域',v.invite);
}
pageScroll.addEventListener('input',e=>{
  const key=e.target.dataset.key;
  if(!key || state.read)return;
  state.values[key]=e.target.value;
  if(['kind','when','fallback','strategy'].includes(key)){
    details();
    q('[data-key='+key+']').focus({preventScroll:true});
  }else overview();
});
function attachScroll(view){
  const rail=document.createElement('div'), thumb=document.createElement('div');
  rail.className='rail';
  thumb.className='thumb';
  rail.append(thumb);
  view.parentElement.append(rail);
  let scale=0, drag;
  function refresh(){
    const h=view.clientHeight, total=view.scrollHeight;
    rail.hidden=total<=h;
    rail.style.top=view.offsetTop+'px';
    const size=Math.max(24,h*h/total);
    scale=(h-size)/(total-h||1);
    thumb.style.height=size+'px';
    thumb.style.transform='translateY('+view.scrollTop*scale+'px)';
  }
  rail.onpointerdown=e=>{
    if(e.button!==0 || !scale)return;
    e.preventDefault();
    if(e.target===rail)view.scrollTop=(e.clientY-rail.getBoundingClientRect().top-thumb.offsetHeight/2)/scale;
    drag={y:e.clientY,top:view.scrollTop};
    rail.setPointerCapture(e.pointerId);
  };
  rail.onpointermove=e=>{if(drag)view.scrollTop=drag.top+(e.clientY-drag.y)/scale};
  rail.onlostpointercapture=()=>drag=null;
  rail.onwheel=e=>{view.scrollTop+=e.deltaY;e.preventDefault()};
  view.addEventListener('scroll',refresh);
  const observer=new ResizeObserver(refresh);
  observer.observe(view);
  observer.observe(view.firstElementChild);
  refresh();
}
attachScroll(pageScroll);
attachScroll(inspector);
