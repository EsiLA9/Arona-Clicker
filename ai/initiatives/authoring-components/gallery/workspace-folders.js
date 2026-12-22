function folderControls({button,escape,options,body,info,pathBar,inspectorTitle,layout,changed,close}){
  const dialog=document.createElement('dialog');
  dialog.id='createFolder';
  document.body.append(dialog);
  const root=l=>gallerySpaces[l.space].label+'目录';
  const path=(l,id)=>l.chain(id).map(x=>x.name).join(' / ')||root(l);
  function create(l,preferred){
    const hosts=l.hosts();
    const destinations=[...hosts,...l.folders.keys()].map(id=>[id,path(l,id)]);
    const initial=l.folders.has(preferred)||hosts.includes(preferred)?preferred:l.parent(preferred);
    dialog.innerHTML=`<form method="dialog"><strong>新建意群</strong>
      <div class="fields"><label class="wide">所在位置<select id="folderLocation">${options(destinations,initial)}</select></label>
      <label class="wide">名称<input id="folderName" maxlength="60" placeholder="意群名称" required pattern=".*\\S.*" autofocus></label></div>
      <div class="labLine"><small>仅整理作者目录，保留资源归属。</small>
      <button value="cancel" formnovalidate>取消</button><button value="create" class="primary">创建</button></div></form>`;
    dialog.returnValue='';
    dialog.onclose=()=>{
      if(dialog.returnValue!=='create')return;
      const f=l.create(q('#folderLocation').value,q('#folderName').value);
      if(f)changed(f.id);
    };
    dialog.showModal();
  }
  function show(f){
    const l=layout(f.space),at=l.parent(f.id),siblings=l.children(at),position=siblings.indexOf(f.id);
    const owner=f.owner,children=l.children(f.id);
    const entries=[...l.records(),...l.folders.values()];
    const candidates=entries.filter(x=>l.canMove(x.id,f.id));
    const targets=[owner,...l.folders.keys()].filter(id=>l.canMove(f.id,id));
    const count=id=>l.node(id).folder?l.children(id).reduce((total,k)=>total+count(k),0):1;
    const open=id=>button('open',l.node(id).name,id);
    const select=(id,pairs,hint)=>`<select id="${id}">${options([['-',hint],...pairs],'-')}</select>`;
    pathBar.innerHTML=escape(root(l))+l.chain(at).map(x=>' › '+open(x.id)).join('')+' › <b>'+escape(f.name)+'</b>';
    pathBar.scrollLeft=pathBar.scrollWidth;
    inspectorTitle.textContent='意群组织';
    const rows=children.map((id,i)=>{
      const x=l.node(id);
      return `<div class="member folderMember"><small>${x.type}</small>${open(id)}
        ${button('folder-up','↑',id,!i)}${button('folder-down','↓',id,i===children.length-1)}${button('folder-out','移出',id)}</div>`;
    }).join('');
    body.innerHTML=`<div class="banner labTitle"><span><strong>${escape(f.name)}</strong><code>${escape(f.id)}</code></span><b>意群</b></div>
      <div class="fields"><label class="wide">展示名<input id="labName" maxlength="60" value="${escape(f.name)}"></label>
      <label class="wide">施工说明<textarea id="labDetail" rows="2" placeholder="记录本组内容的组织方式">${escape(f.detail)}</textarea></label></div>
      ${heading('成员顺序 · '+children.length)}${rows||'<p>空意群。可以移入同一归属下的内容，或新建子意群。</p>'}
      <div class="labLine">${select('folderMember',candidates.map(x=>[x.id,x.type+' · '+path(l,x.id)]),'选择已有内容…')}
      ${button('folder-in','移入','',true)}${button('folder-new','新建子意群')}</div>
      <p>移入会离开原意群。这里的顺序只影响作者目录。</p>`;
    info.innerHTML=heading('所在位置')+'<p>'+escape(path(l,at))+'</p>'+
      '<div class="pair"><span>语义归属</span>'+(owner?open(owner):escape(root(l)))+'</div>'+
      heading('内容统计')+pair('直接成员',children.length)+pair('含子意群的资源',count(f.id))+
      pair('直接子意群',children.filter(id=>l.folders.has(id)).length)+heading('组织操作')+
      '<div class="labLine"><small>同级顺序 '+(position+1)+' / '+siblings.length+'</small>'+
      button('folder-up','上移',f.id,!position)+button('folder-down','下移',f.id,position===siblings.length-1)+'</div>'+
      (targets.length?'<div class="labLine">'+select('folderTarget',targets.map(id=>[id,path(l,id)]),'移动到…')+button('folder-move','移动','',true)+'</div>':'')+
      '<div class="labLine">'+button('folder-dissolve','解散意群')+'</div>';
    q('#folderMember').onchange=e=>body.querySelector('[data-do=folder-in]').disabled=e.target.value==='-';
    if(q('#folderTarget'))q('#folderTarget').onchange=e=>info.querySelector('[data-do=folder-move]').disabled=e.target.value==='-';
  }
  function act(action,id,f,target){
    const l=layout(f.space);
    switch(action){
      case 'folder-new':return create(l,f.id);
      case 'folder-in':l.move(q('#folderMember').value,f.id);break;
      case 'folder-out':l.move(id,l.parent(f.id));break;
      case 'folder-move':l.move(f.id,q('#folderTarget').value);break;
      case 'folder-up':case 'folder-down':l.shift(id,action==='folder-up'?-1:1);break;
      case 'folder-dissolve':
        target.parentElement.innerHTML='<small>成员保留在上一级。</small>'+button('folder-confirm','确认解散')+button('folder-cancel','取消');
        return;
      case 'folder-cancel':return changed(f.id);
      case 'folder-confirm':return close(f.id,l.dissolve(f.id));
    }
    changed(f.id);
  }
  function bindDrag(l,refs,controls,refresh){
    let source,over;
    const clear=()=>{
      over?.classList.remove('folderDrop');
      over=null;
    };
    for(const [key,n] of refs){
      const row=controls.get(key);
      // Only drag the unique placement. Extra story inclusions stay under their author.
      if(JSON.stringify(l.chain(n.id).map(x=>x.id))===key){
        row.draggable=true;
        row.ondragstart=e=>{
          source=n.id;
          e.dataTransfer.effectAllowed='move';
          e.dataTransfer.setData('text/plain',n.name);
        };
        row.ondragend=()=>{source=null;clear()};
      }
      if(!n.folder)continue;
      const target=row.parentElement;
      target.ondragover=e=>{
        if(!source||!l.canMove(source,n.id))return;
        e.preventDefault();
        e.dataTransfer.dropEffect='move';
        if(over!==target){clear();over=target;target.classList.add('folderDrop')}
      };
      target.ondragleave=e=>{if(!target.contains(e.relatedTarget))clear()};
      target.ondrop=e=>{
        if(!source||!l.canMove(source,n.id))return;
        e.preventDefault();
        l.move(source,n.id);
        clear();
        refresh();
      };
    }
  }
  return {show,create,act,bindDrag};
}
