// Only this section is staged. The shared title and description keep their inline behavior.
function workspaceFields(n,ui){
  const {button,escape,resources,options}=ui;
  const rows=resources.rows();
  const table=key=>rows.filter(x=>x.table===key);
  const get=(key,id)=>table(key).find(x=>x.rawId===id);
  const jump=(key,id)=>{
    const item=get(key,id);
    return item?button('open',item.name,item.id):'<small>未找到 · '+escape(id)+'</small>';
  };
  const commits=ui.writes=[];
  function control(label,html,write){
    commits.push(write);
    return '<label>'+escape(label)+html+'</label>';
  }
  function number(label,obj,key,min=1){
    return control(label,`<input type="number" data-field="${key}" name="f${commits.length}" required min="${min}" step="1" value="${obj[key]??min}">`,
      value=>obj[key]=Number(value));
  }
  function choice(label,obj,key,choices){
    return control(label,`<select ${key==='navigationMapId'?'':'required'} data-field="${key}" name="f${commits.length}">${options(choices,obj[key])}</select>`,
      value=>{if(value)obj[key]=value;else delete obj[key]});
  }
  const material=row=>choice('物品',row,'itemId',table('items').map(x=>[x.rawId,x.name]));
  const kit={...ui,table,get,jump,number,choice,material,commits,control};
  const html=n.space==='packs'||n.space==='ias'?worldFields(n,kit):resourceFields(n,kit);
  if(!commits.length)return html;
  return `<form class="sampleEdit" novalidate>${html}
    <div class="labLine"><small role="status">尚未修改</small>
    <button type="reset" disabled>取消</button><button type="submit" class="primary" disabled>应用</button></div></form>`;
}

function bindWorkspaceFields(ui){
  const form=ui.body.querySelector('.sampleEdit');
  if(!form)return;
  const status=form.querySelector('[role=status]');
  function dirty(on){
    status.textContent=on?'修改尚未应用':'尚未修改';
    for(const b of form.querySelectorAll('button[type=reset],button[type=submit]'))b.disabled=!on;
  }
  form.oninput=e=>{
    dirty(true);
    if(e.target.type==='color')e.target.nextElementSibling.textContent=e.target.value;
  };
  form.onreset=()=>{
    dirty(false);
    for(const input of form.querySelectorAll('input[type=color]'))input.nextElementSibling.textContent=input.defaultValue;
  };
  form.onsubmit=e=>{
    e.preventDefault();
    const invalid=Array.from(form.elements).find(el=>el.willValidate&&
      (!el.validity.valid||(el.type==='number'&&!Number.isSafeInteger(el.valueAsNumber))));
    if(invalid){
      status.textContent=invalid.type==='number'?'请输入不小于 '+invalid.min+' 的整数':'请选择有效内容';
      const section=invalid.closest('details');
      if(section)section.open=true;
      invalid.focus();
      return;
    }
    for(const range of form.querySelectorAll('[data-range]')){
      const min=range.querySelector('[data-field=min]'),max=range.querySelector('[data-field=max]');
      if(max.valueAsNumber<min.valueAsNumber){
        status.textContent='最多数量不能低于最少数量';
        max.focus();
        return;
      }
    }
    const values=new FormData(form);
    ui.writes.forEach((write,i)=>write(values.get('f'+i),values));
    ui.refresh();
    const result=ui.body.querySelector('.sampleEdit [role=status]');
    if(result)result.textContent='已应用';
  };
}

function worldFields(n,kit){
  const {raw,table}=n;
  const {number,choice,material,table:all,jump,button,escape,resources,commits,atPlace}=kit;
  const scopes=[['global','档案共享'],['init','按世界线']];
  switch(table){
    case 'gearConfig':return heading('装备经验材料')+raw.expItems.map(row=>fields(material(row),number('获得经验',row,'exp'))).join('');
    case 'characterPersistConfig':return heading('数据保留范围')+fields(choice('角色名册',raw,'roster',scopes),choice('聊天已读',raw,'chatRead',scopes));
    case 'affectionConfig':return heading('好感成长')+fields(number('等级上限',raw,'maxLevel'),number('阶梯外每级经验',raw,'expBeyond'));
    case 'extras':return heading('扩展值 · festival')+fields(number('试玩席位 · seats',raw,'festival/seats',0));
    case 'inits':case 'areas':{
      const init=table==='inits',key=init?'defaultAreas':'defaultSpots';
      const children=all(init?'areas':'spots').filter(x=>x.raw[init?'initId':'areaId']===n.rawId);
      const name='f'+commits.length;
      commits.push((_,values)=>raw[key]=values.getAll(name));
      const maps=all('areaMaps').filter(x=>x.raw.initId===n.rawId);
      const navigation=init?heading('区域导航')+fields(choice('默认导航图',raw,'navigationMapId',
        [['','未指定'],...maps.map(x=>[x.rawId,x.name])])):'';
      return navigation+heading(init?'默认开放区域':'默认开放地点')+
        '<small>取消勾选后仍保留原归属。</small>'+children.map(x=>
          `<div class="pair"><label><input type="checkbox" name="${name}" value="${escape(x.rawId)}" ${raw[key].includes(x.rawId)?'checked':''}> ${escape(x.name)}</label>
          <code>${escape(x.rawId)}</code></div>`).join('');
    }
    case 'areaMaps':return heading('导航节点')+raw.nodes.map(node=>
      '<div class="pair"><code>'+escape(node.id)+'</code>'+(node.action.kind==='openMap'?jump('areaMaps',node.action.mapId):jump('areas',node.action.areaId))+'</div>').join('')+
      heading('连接')+(raw.edges.map(edge=>pair(escape(edge.fromNodeId),'→ '+escape(edge.toNodeId))).join('')||'<small>暂无连接</small>');
    case 'spots':{
      const place=resources.placeOf(n);
      const tags=resources.places[place]||[];
      const matches=[...atPlace(place)].map(resources.node);
      const direct=matches.filter(x=>x.links.includes(place));
      const inferred=matches.filter(x=>!x.links.includes(place)&&x.type==='抽取池'&&x.links.some(l=>l.startsWith('#')&&tags.includes(l.slice(1))));
      const link=x=>button('open',x.name,x.id);
      return heading('地点情境')+'<div class="linkChips">'+tags.map(t=>'<span class="tag">#'+escape(t)+'</span>').join('')+'</div>'+
        heading('直接关联的剧情')+(direct.map(link).join(' ')||'<small>暂无直接关联</small>')+
        heading('标签命中的抽取池')+(inferred.map(x=>'<div class="pair">'+link(x)+'<small>'+
          x.links.filter(l=>l.startsWith('#')&&tags.includes(l.slice(1))).map(escape).join(' ')+'</small></div>').join('')||'<small>暂无匹配</small>')+
        '<p>按标签推导候选，实际经历还需满足前置条件。</p>'+button('tryPlace','在这里试走',place);
    }
  }
}
