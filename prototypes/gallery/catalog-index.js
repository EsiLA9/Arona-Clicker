function catalogIndex({escape,button,pick,list,select,created,remove}){
  const indexDialog=document.createElement('dialog');
  indexDialog.id='contentBrowser';
  document.body.append(indexDialog);

  function showIndex(resources,active){
    const {node}=resources;
    let current=active;
    indexDialog.innerHTML=`<div class="line"><strong>内容索引 · ${escape(q('#catalogInit').value)}</strong>
      ${button('exit','关闭')}</div>
      <div class="labLine"><input type="search" id="indexFind" autofocus placeholder="名称、ID、正文、阶段或关联">
      ${pick('indexType',[['','全部类型'],...list(resources.types)])}${button('new','＋ 新建')}</div>
      <div class="historyList"></div><article></article>`;
    const results=indexDialog.querySelector('.historyList'),detail=indexDialog.querySelector('article');
    const search=q('#indexFind'),kind=q('#indexType');
    function refresh(){
      const matches=resources.search(search.value,kind.value);
      results.innerHTML='<small>'+matches.length+' 项</small>'+matches.map(n=>
        `<button data-do="inspect" data-id="${escape(n.id)}" aria-pressed="${n.id===current}">
        <small>${n.type} · ${escape(n.id)}</small>${escape(n.name)}</button>`).join('');
    }
    function inspect(id){
      current=id;
      refresh();
      results.querySelector('[aria-pressed=true]')?.scrollIntoView({block:'nearest'});
      detail.scrollTop=0;
      const n=node(id);
      if(!n){detail.textContent='暂无内容，可在上方新建。';return}
      const {outgoing,incoming}=resources.references(id);
      const section=(label,edges)=>heading(label+' · '+edges.length)+edges.map(({item,label,missing})=>!item?'<p>'+escape(missing)+'</p>':
        `<div class="pair"><small>${label}</small>${button('inspect',item.name+' · '+item.id,item.id)}</div>`).join('');
      detail.innerHTML=`<small>${n.type} · ${escape(id)} · ${escape(n.phase)}</small>
        <h3>${escape(n.name)}</h3><p>${escape(n.detail||'暂无说明')}</p>
        <div class="linkChips">${n.links.map(l=>button('related',l,l)).join('')}</div>
        <div class="labLine">${button('edit','打开编辑',id)}${resources.canDelete(n)?button('delete','删除',id):''}</div>
        ${section('引用',outgoing)}${section('被引用',incoming)}`;
    }
    search.oninput=kind.onchange=()=>{refresh();results.scrollTop=0};
    indexDialog.onclick=e=>{
      const target=e.target.closest('[data-do]');
      if(!target)return;
      const {do:action,id}=target.dataset;
      switch(action){
        case 'exit':return indexDialog.close();
        case 'inspect':return inspect(id);
        case 'related':search.value=id;kind.value='';return search.oninput();
        case 'edit':indexDialog.close();return select(id);
        case 'new':
          detail.innerHTML=heading('新建顶层内容')+`<div class="labLine">${pick('indexNewType',list(resources.createTypes),kind.value)}
            <input id="indexName" maxlength="60" placeholder="名称"></div>
            <div class="labLine">${button('create','创建并编辑')}${button('inspect','取消',current)}</div>`;
          detail.scrollTop=0;
          return q('#indexName').focus();
        case 'create':{
          const n=resources.create(q('#indexName').value,q('#indexNewType').value);
          if(!n)return q('#indexName').focus();
          indexDialog.close();
          return created(n.id);
        }
        case 'delete':
          if(!resources.canDelete(node(id)))return;
          if(resources.blocked(id)){
            target.parentElement.textContent='仍有内容引用此资源，可能来自其他世界线。请先解除引用再删除。';
            return;
          }
          target.parentElement.innerHTML=`<span>${node(id).space?'确定删除此资源？':'保留成员，解除下列全部引用并移除经历记录。确定删除？'}</span>
            ${button('confirm','确认删除',id)}${button('inspect','取消',id)}`;
          return;
        case 'confirm':
          inspect(remove(id));
      }
    };
    indexDialog.showModal();
    inspect(current);
  }

  return showIndex;
}
