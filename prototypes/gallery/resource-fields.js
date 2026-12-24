// Table-specific summaries share the Gallery inspector, record identity and staged controls.
function resourceFields(n,kit){
  const {table,get,jump,escape,material,number,control,commits}=kit;
  const r=n.raw;
  const detail=(label,value)=>'<div class="pair"><span>'+label+'</span>'+value+'</div>';
  const link=(label,key,id)=>id?detail(label,jump(key,id)):'';
  const missing=title=>heading(title)+'<small>未模拟</small>';
  switch(n.table){
    case 'characters':
      return heading('角色变体')+table('characterVariants').filter(v=>v.raw.proto===r.id)
        .map(v=>link(escape(v.rawId),v.table,v.rawId)).join('')+
        heading('演出档案')+jump('charaProfiles',r.id);
    case 'characterVariants':{
      const p=r.progression||{};
      function owned(label,key,id){
        if(!id)return '';
        return link(label,key,id)+(get(key,id)?.raw.owner===r.id?'':'<small>持有变体与当前记录不一致</small>');
      }
      const progress=link('培养曲线','cultivateCurves',r.curve)+owned('爱用品','favoriteItems',p.favoriteItem)+
        owned('专属武器','uniqueWeapons',p.uniqueWeapon)+(p.initialTraits||[]).map(id=>link('初始特质','traits',id)).join('');
      return heading('角色归属')+link('原型','characters',r.proto)+link('头像配色','colorGroups',r.colorGroupId)+
        heading('培养与装备')+(progress||'<small>未模拟</small>');
    }
    case 'charaProfiles':
      return heading('演出角色')+link('原型','characters',r.id)+heading('头像')+
        r.avatars.map(a=>link(escape(a.id)+(r.activeAvatar===a.id?' · 当前':''),'pics',a.pic)).join('');
    case 'favoriteItems':case 'uniqueWeapons':{
      const field=n.table==='favoriteItems'?'favoriteItem':'uniqueWeapon';
      const match=get('characterVariants',r.owner)?.raw.progression?.[field]===r.id;
      return heading('持有关系')+link('所属变体','characterVariants',r.owner)+pair('培养配置',match?'已双向关联':'尚未对应')+missing('成长阶段');
    }
    case 'cultivateCurves':return missing('等级与消耗');
    case 'gears':return missing('装备阶段');
    case 'traits':return missing('特质效果');
    case 'items':return heading('物品信息')+pair('物品 ID',escape(r.id))+pair('使用效果','未模拟');
    case 'shops':
      return heading('商品 · '+r.entries.length)+r.entries.map(entry=>
        '<details class="block" open><summary>'+escape(entry.name)+'　<code>'+escape(entry.id)+'</code></summary>'+
        fields(material(entry.offer),number('数量',entry.offer,'amount'))+
        '<small>价格与库存未模拟</small></details>').join('');
    case 'dropTables':
      return heading('掉落候选')+r.entries.map(entry=>'<div class="block" data-range>'+
        fields(material(entry),number('权重',entry,'weight'),number('最少数量',entry,'min',0),number('最多数量',entry,'max'))+'</div>').join('');
    case 'gachaPools':
      return heading('招募成员 · '+r.members.length)+r.members.map(id=>
        detail(r.featured.includes(id)?'<span class="tag">精选</span>':'常规',jump('characterVariants',id))).join('')+missing('招募概率');
    case 'pics':
      return heading('图片预览')+'<div class="samplePicture"><svg viewBox="0 0 48 40" aria-hidden="true"><rect x="2" y="2" width="44" height="36" rx="4"/><circle cx="32" cy="12" r="4"/><path d="m2 30 12-13 12 12 7-7 13 12"/></svg>图片占位 · '+escape(n.rawId)+'</div>';
    case 'resourceDefinitions':return heading('资源定义')+pair('资源 ID',escape(r.resourceId))+pair('钱包归属',r.wallet==='Global'?'档案共享':'当前世界轮次');
    case 'tags':return heading('标签信息')+pair('标签路径',escape(r.id))+pair('上级标签',escape(r.parent||'无'));
    case 'colorGroups':
      return heading('配色 · 双色')+'<div class="samplePalette">'+r.slots.map(slot=>
        control(slot.role==='primary'?'主色':'辅色',
          `<input type="color" name="f${commits.length}" value="${escape(slot.color)}"><code>${escape(slot.color)}</code>`,
          value=>slot.color=value)).join('')+'</div>';
    case 'colorEquipments':
      return heading('装备配色')+link('色组','colorGroups',r.colorGroupId)+pair('分类',r.category==='common'?'普通':'未模拟')+pair('装备效果','未模拟');
    case 'themeDesigns':return heading('主题设计')+pair('适用对象',escape(r.entityKey||'未指定'))+pair('主题参数','未模拟');
    case 'enhancements':return heading('强化规则')+fields(number('最大层数',r,'maxStacks'))+pair('强化效果','未模拟');
    case 'triggerDefs':return heading('触发器摘要')+pair('事件声明','未模拟')+pair('附加条件','未模拟');
    case 'affectorPacks':return heading('效果包摘要')+pair('效果条目',r.entries.length+' 项')+pair('能力授予','未模拟');
    case 'funcletDefs':return heading('函数参数')+r.params.map(param=>pair(escape(param.name),escape(param.type))).join('')+missing('计算表达式');
    case 'milestones':return missing('达成条件');
    case 'milestoneListeners':return heading('监听目标')+link('里程碑','milestones',r.milestoneId)+link('区域','areas',r.areaId)+missing('执行效果');
    case 'achievements':return heading('达成线索')+pair('线索',escape(r.clue))+link('监听','milestoneListeners',r.listenerId)+missing('奖励');
    default:return missing('样例字段');
  }
}
