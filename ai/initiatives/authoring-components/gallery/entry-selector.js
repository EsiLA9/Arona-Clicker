// Adapters keep source identity separate from the ID written to an Entry.
function picker(query='',options=linkedOptions()){
  hideQuick();
  const {rows,label,current,folder,chooseRow}=options;
  const story=rows===stories;
  const items=rows.map(row=>{
    const [name,id,source,preview]=row;
    const info=story?contextOf(row):null;
    return {id,name,row,source:source+'/'+folder+'/'+id+'.json',preview,
      branch:story?info.init||'未标明 Init':source,
      note:info?.label||source,conflict:rows.filter(r=>r[1]===id).length>1,
      groups:story?groups.filter(([,ids])=>ids.includes(id)).map(g=>g[0]):[]};
  });
  selectDialog({title:label,key:story?'story':folder==='variant'?'owner':folder,
    query,items,single:true,required:true,initial:[current],
    find:term=>matchesFor(rows,term).map(row=>items.find(i=>i.row===row)),
    save:chosen=>chooseRow(chosen[0].row)});
}
function openCollection({key,title,single,isTag,query,catalog,selected,name,matches,commit}){
  const items=catalog().map(id=>{
    const part=id.split('/')[0];
    let branch='角色变体',preview='用于指定故事归属和角色阶段。';
    if(isTag){branch=tagNames[part]||part;preview='层级标签 · '+name(id)}
    if(key==='init'){branch='世界线';preview='适用于此世界线的入口可以单独设置故事目录与排序。'}
    if(key==='group'){
      branch='作者意群';
      const members=groups.find(g=>g[0]===id)[1];
      preview='关联剧情 · '+stories.filter(r=>members.includes(r[1])).map(r=>r[0]).join('、');
    }
    return {id,name:name(id),branch,preview,source:isTag?'base:'+id:key==='group'?'作者工作区':'base / '+id,
      note:branch,groups:[]};
  });
  selectDialog({title,key,query,items,single,initial:selected(),
    find:term=>matches(term).map(id=>items.find(i=>i.id===id)),
    save:chosen=>commit(chosen.map(i=>i.id))});
}
function selectDialog({title,key,query,items,single,required=false,initial,find,save}){
  const draft=new Set(items.filter(i=>!i.conflict&&initial.includes(i.id)));
  let active=[...draft][0],branch='',group='';
  const glyph=glyphs[key]||glyphs.tag;
  const icon='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="'+glyph+'"/></svg>';
  search.setAttribute('aria-label',title);
  search.innerHTML=`<header>${icon}<strong>${title.split(' · ')[0]}</strong>
    <span class="tag">${state.read?'只读查阅':single?'仅限单选':'允许多选'}</span>
    <small>${key==='story'?'仅限剧情 · ':key==='owner'?'仅限角色变体 · ':''}${state.read?'可查看来源与详情':required?'须选择一个唯一目标':key==='init'?'不选时适用于全部世界线':'确认后回填当前字段'}</small>
    <button aria-label="关闭">×</button></header>
    <div class="selector-grid">
      <div class="catalog"><div class="filters"></div><div class="branches"></div></div>
      <div class="middle"><div class="line"><input type="search" aria-label="搜索候选" placeholder="搜索名称或 ID"><button class="reset-query">清除筛选</button></div>
      <small class="total"></small><div class="hits"></div></div>
      <div class="review"><div class="review-scroll"><div class="description"></div><div class="chosen"></div></div>
        <div class="actions"><button id="dismiss">${state.read?'关闭':'取消'}</button><button id="accept" class="primary">确认选择</button></div>
      </div>
    </div>`;
  const el=s=>search.querySelector(s);
  const input=el('input'),accept=el('#accept'),tree=el('.branches'),hits=el('.hits');
  input.value=query;

  const button=(text,action,cls='')=>{
    const b=document.createElement('button');
    b.textContent=text;b.onclick=action;b.className=cls;return b;
  };
  function line(host,tag,text){
    const child=document.createElement(tag);child.textContent=text;host.append(child);return child;
  }
  function locate(item){directory.reveal('item/'+items.indexOf(item))}
  function focusItem(item,select){
    active=item;
    if(select&&!state.read&&!item.conflict){
      if(single)draft.clear();
      draft.add(item);
    }
    locate(item);render();
  }
  function discard(item){
    draft.delete(item);
    render();
  }
  const filters=el('.filters');
  const allGroups=[...new Set(items.flatMap(i=>i.groups))];
  let groupMenu;
  if(allGroups.length){
    const label=line(filters,'label','意群');
    groupMenu=document.createElement('select');
    groupMenu.add(new Option('全部意群',''));
    groupMenu.add(new Option('与当前入口同意群','*'));
    for(const g of allGroups)groupMenu.add(new Option(g,g));
    groupMenu.onchange=()=>{group=groupMenu.value;render()};
    label.append(groupMenu);
  }
  const all=button('全部目录 · '+items.length,()=>{branch='';render()},'all-folders');
  filters.append(all);
  const branches=[...new Set(items.map(i=>i.branch))];
  const directory=EntryDirectory.mountStaticDirectory(tree,branches.map((name,n)=>{
    const members=items.filter(i=>i.branch===name);
    return {key:'folder/'+n,label:name,note:String(members.length),children:members.map(item=>({
      key:'item/'+items.indexOf(item),label:item.name,kind:key,note:item.conflict?'多来源':undefined
    }))};
  }),placement=>{
    const [type,n]=placement.split('/');
    if(type==='item')focusItem(items[Number(n)],false);
    else{
      const name=branches[Number(n)];
      branch=branch===name?'':name;
      render();
    }
  });
  function render(){
    const matches=find(input.value).filter(i=>(!branch||branch===i.branch)&&
      (!group||(group==='*'?entryGroups().some(([name])=>i.groups.includes(name)):i.groups.includes(group))));
    all.setAttribute('aria-pressed',String(!branch));
    el('.total').textContent=matches.length+' 条结果　·　'+(branch||'全部目录')+(group?'　·　'+groupMenu.selectedOptions[0].text:'');
    const pos=hits.scrollTop;
    hits.replaceChildren();
    if(!matches.length)line(hits,'p','没有匹配结果。清除筛选后可重新查找。');
    for(const item of matches){
      const row=document.createElement('div');
      row.className='hit';
      const b=button('',()=>focusItem(item,true),'hit-main');
      b.innerHTML=icon+'<span></span>';
      const body=b.lastChild;
      line(body,'span',item.name);line(body,'code',item.id);
      line(body,'small',item.conflict?'同 ID 多来源 · 仅查阅':item.note);
      b.setAttribute('aria-pressed',String(draft.has(item)));
      b.setAttribute('aria-current',String(active===item));
      row.append(b);
      if(!state.read&&draft.has(item))row.append(button('放弃',()=>discard(item),'drop'));
      hits.append(row);
    }
    hits.scrollTop=pos;
    const info=el('.description'),chosen=el('.chosen');
    info.replaceChildren();chosen.replaceChildren();
    if(active){
      const card=document.createElement('div');
      card.className='banner';card.innerHTML=icon+'<span></span>';
      line(card.lastChild,'strong',active.name);line(card.lastChild,'code',active.id);
      info.append(card);
      line(info,'p',active.preview);
      line(info,'small',active.note);line(info,'code',active.source);
      if(active.groups.length)line(info,'p','意群 · '+active.groups.join(' / '));
      if(active.conflict)line(info,'p','同 ID 存在多个来源，无法唯一回填。').className='error';
      else if(!state.read&&!draft.has(active))info.append(button(single?'选择此项':'加入选择',()=>focusItem(active,true)));
    }else line(info,'p','点击目录查看简介，点击搜索结果选择。');
    line(chosen,'small',(state.read?'当前关联':'已选')+' · '+draft.size);
    for(const item of draft){
      const row=document.createElement('div');row.className='line';
      row.append(button(item.name,()=>focusItem(item,false),'chosen-name'));
      if(!state.read)row.append(button('放弃',()=>discard(item),'drop'));
      chosen.append(row);
    }
    accept.disabled=required&&!draft.size;
    accept.textContent=single&&draft.size?'确认已选项':'确认选择';
    if(!state.read&&single&&draft.size&&active&&!draft.has(active))
      line(info,'p','当前仅预览，确认将使用「'+[...draft][0].name+'」。').className='notice';
  }
  input.oninput=()=>{hits.scrollTop=0;render()};
  el('.reset-query').onclick=()=>{
    input.value=branch=group='';
    if(groupMenu)groupMenu.value='';
    render();input.focus();
  };
  el('#dismiss').onclick=el('header button').onclick=()=>search.close();
  accept.hidden=state.read;
  accept.onclick=()=>{if(state.read||accept.disabled)return;search.close();save([...draft])};
  render();search.showModal();if(active)locate(active);input.focus();
}
