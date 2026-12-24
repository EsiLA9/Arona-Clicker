(()=>{
  const panes=[...document.querySelectorAll('main.demo>.pane')];
  const [left,body,info]=panes.map(p=>{
    const div=document.createElement('div');
    div.className='catalogPane';
    p.append(div);
    return div;
  });
  const strip=q('#entryDocs'),pathBar=q('.labPath'),inspectorTitle=q('.inspectorTop b');
  left.innerHTML=`<div class="panelTop browse-controls">
    <div class="line"><b>故事目录</b><button id="newFolder" aria-label="新建意群" title="新建意群"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 6h7l2 3h9v11H3zM9 14h6m-3-3v6"/></svg></button><button id="newRoot" title="新建顶层主题">＋</button></div>
    <div hidden><select id="lens" aria-label="分组方式">
      <option>叙事目录</option><option>角色与社团</option><option>区域与地点</option><option>剧情阶段</option><option>抽取池</option>
    </select>
    <input type="search" id="findStory" placeholder="名称、路径、人物或地点">
    <div class="line"><select id="scope" aria-label="工作范围"></select><select id="kindFilter" aria-label="资源类型"></select></div>
    <div class="browse-legend"><output id="matchCount"></output></div></div>
    </div>${EntryDirectory.renderOverlayScrollbar(
      '<div id="browseTreeLab" class="overlay-scrollbar__viewport" tabindex="-1" aria-label="故事目录"><div data-overlay-scrollbar-content></div></div>'
    )}<div id="labHint"></div>`;
  const tree=q('#browseTreeLab'),lens=q('#lens'),scope=q('#scope'),filter=q('#kindFilter'),find=q('#findStory');
  const treeContent=tree.querySelector('[data-overlay-scrollbar-content]');
  EntryDirectory.bindOverlayScrollbars(left);
  // A folded pane cannot scroll until it has a layout box again.
  let pendingReveal=false;
  new ResizeObserver(()=>{
    if(!pendingReveal||!tree.clientHeight)return;
    pendingReveal=false;
    tree.querySelector('[data-editor-placement-select][aria-pressed=true]')?.scrollIntoView({block:'nearest'});
  }).observe(tree);
  const escape=value=>String(value).replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
  const button=(action,text,id='',disabled=false)=>`<button type="button" data-do="${action}" data-id="${escape(id)}" ${disabled?'disabled':''}>${escape(text)}</button>`;
  const options=(pairs,value)=>pairs.map(([key,name])=>`<option value="${escape(key)}" ${key===value?'selected':''}>${escape(name)}</option>`).join('');
  const list=values=>values.map(v=>[v,v]);
  const newGroup=document.createElement('dialog');
  newGroup.id='newGroup';
  newGroup.innerHTML=`<form method="dialog"><strong>新建顶层主题</strong>
    <div class="labLine"><input placeholder="主题名称" maxlength="60" required autofocus>
    <button value="cancel" formnovalidate>取消</button><button value="create" class="primary">创建</button></div></form>`;
  document.body.append(newGroup);
  q('#newRoot').onclick=()=>{newGroup.querySelector('input').value='';newGroup.returnValue='';newGroup.showModal()};
  newGroup.onclose=()=>{
    const name=newGroup.querySelector('input').value.trim();
    if(newGroup.returnValue!=='create'||!name)return;
    mountedTree=null;
    const n=db.create(name,'分组');
    db.scope='';db.view=lens.selectedIndex=0;
    select(n.id);
  };
  const sessions=[];
  let db,active,open,folds,resources,store=galleryResources();
  const node=id=>resources.node(id);
  const folders=folderControls({button,escape,options,body,info,pathBar,inspectorTitle,
    layout:space=>resources.layout(space),
    changed(id){mountedTree=null;select(id)},
    close(id,at){
      for(const session of sessions){
        if(!session||session.resources.node(id))continue;
        session.paths.delete(id);
        const i=session.open.indexOf(id);
        if(i>=0)session.open.splice(i,1);
        if(session.active===id)session.active=at||session.open.at(-1)||session.items.keys().next().value||session.resources.rows()[0]?.id;
        if(session.active&&!session.open.includes(session.active))session.open.push(session.active);
      }
      mountedTree=null;
      select(db.active);
    }});
  q('#newFolder').onclick=()=>{
    const key=db.selection[db.space];
    const id=key?JSON.parse(key).at(-1):'';
    folders.create(resources.layout(db.space),id);
  };
  const railButtons=[...document.querySelectorAll('.demoRail [data-workspace]')];
  function browse(space){
    db.space=space;
    pendingReveal=false;
    for(const b of railButtons)b.setAttribute('aria-pressed',String(b.dataset.workspace===space));
    const title=gallerySpaces[space].label+'目录';
    left.querySelector('.browse-controls b').textContent=title;
    tree.setAttribute('aria-label',title);
    q('#newRoot').hidden=space!=='stories';
  }
  for(const b of railButtons)b.onclick=()=>{
    if(db.space===b.dataset.workspace)return;
    tree.onscroll?.();
    browse(b.dataset.workspace);
    drawTree();
  };
  const all=()=>[...db.items.values()];
  const container=n=>n.type==='分组'||n.type==='抽取池';
  const parents=id=>all().filter(n=>n.members.some(m=>m.id===id));
  const home=id=>all().find(n=>n.members.some(m=>m.id===id&&m.primary));
  function lineage(id){
    const chain=[node(id)];
    while(home(chain[0].id))chain.unshift(home(chain[0].id));
    return chain;
  }
  function descendants(id,seen=new Set()){
    if(seen.has(id))return seen;
    seen.add(id);
    for(const member of node(id).members)descendants(member.id,seen);
    return seen;
  }
  const entries=id=>[...descendants(id)].filter(key=>node(key).type==='入口');
  const completed=id=>entries(id).filter(key=>db.done.has(key)).length;
  const matchesPlace=(n,place)=>n.links.includes(place)||db.places[place].some(tag=>n.links.includes('#'+tag));
  // A location can serve multiple pools. Only draw membership propagates to candidates.
  function atPlace(place){
    const ids=new Set();
    for(const n of all())if(matchesPlace(n,place)&&resources.available(n)){
      ids.add(n.id);
      if(n.type==='抽取池')for(const id of entries(n.id))if(resources.available(node(id)))ids.add(id);
    }
    return ids;
  }
  function prerequisites(n){
    const missing=(n.requires||[]).filter(id=>completed(id)<node(id).required);
    if(n.after&&!db.done.has(n.after))missing.push(n.after);
    return missing;
  }
  function availableAfter(n,other){
    const seen=new Set([n.id]);
    while(other){
      if(seen.has(other.id))return false;
      seen.add(other.id);
      other=node(other.after);
    }
    return true;
  }
  function allowed(parent,child){
    return parent&&container(parent)&&!parent.members.some(m=>m.id===child.id)
      &&(parent.type!=='抽取池'||child.type==='抽取池'||channels.indexOf(child.form?.values.kind)>0)
      &&!descendants(child.id).has(parent.id);
  }
  function select(id){
    if(!node(id))return;
    if(!open.includes(id))open.push(id);
    active=db.active=id;
    const space=node(id).space||'stories';
    if(space!==db.space){tree.onscroll?.();browse(space)}
    body.scrollTop=info.scrollTop=0;
    render(true);
  }
  function openWorld(reset=false){
    tree.onscroll?.();
    const index=q('#catalogInit').selectedIndex;
    if(reset){sessions.length=0;store=galleryResources()}
    if(!sessions[index]){
      const sample=sampleCatalog(index===1);
      const id=index?'future':'chapter';
      sessions[index]={...sample,resources:store.attach(sample,index===1),space:'stories',selection:{},active:id,open:index?[id]:[id,'explore','date'],folds:new Map(),paths:new Map(),view:0};
    }
    db=sessions[index];
    ({active,open,folds,resources}=db);
    browse(db.space);
    lens.selectedIndex=db.view;
    find.value=db.query||'';
    filter.innerHTML=options([['','全部类型'],...list(db.types)],db.filter);
    render();
  }
  // Reuse the mounted rows across document switches and non-structural edits.
  let mountedTree;
  tree.addEventListener('keydown',e=>{
    if(e.key!=='F2'||e.repeat||e.isComposing||e.defaultPrevented||
      e.ctrlKey||e.altKey||e.metaKey||e.shiftKey)return;
    if(e.target.closest('input'))return;
    if(mountedTree?.rename())e.preventDefault();
  });
  function drawTree(follow=false){
    const space=db.space,session=db;
    if(mountedTree?.world===db&&mountedTree.space===space&&!lens.selectedIndex&&!scope.value){
      if(follow)mountedTree.reveal();
      return;
    }
    const mode=space==='stories'?lens.selectedIndex:0;
    const top=db.scroll?.get(JSON.stringify([space,mode,db.scope||'']))||0;
    const groups=all().filter(container);
    scope.innerHTML=options([['','全部范围'],...groups.map(n=>[n.id,n.name])],db.scope);
    const range=scope.value?descendants(scope.value):new Set(db.items.keys());
    const rows=all().filter(n=>range.has(n.id));
    const refs=new Map();
    function item(n,path=[],alias=false,deep=false){
      const key=JSON.stringify([...path,n.id]);
      refs.set(key,n);
      const children=deep?n.members.map(m=>item(node(m.id),[...path,n.id],!m.primary,true)):[];
      return {key,label:n.name,kind:n.type==='入口'?'entry':n.type==='演出'?'story':undefined,
        note:(alias?'收录 · ':'')+n.type,children:children.length?children:undefined};
    }
    function grouped(labels,predicate){
      return labels.flatMap(label=>{
        const items=rows.filter(n=>predicate(n,label));
        if(!items.length)return [];
        const key=JSON.stringify([label]);

        return [{key,label,note:String(items.length),children:items.map(n=>item(n,[label]))}];
      });
    }
    const layout=resources.layout(space);
    let roots;
    if(mode===0)roots=space==='stories'&&scope.value?[item(node(scope.value),[],false,true)]:layout.roots(refs);
    if(mode===1)roots=grouped(db.people,(n,label)=>lineage(n.id).some(p=>p.links.includes(label)));
    if(mode===2){
      const places=new Map(Object.keys(db.places).map(place=>[place,atPlace(place)]));
      roots=grouped([...places.keys()],(n,label)=>places.get(label).has(n.id));
    }
    if(mode===3)roots=grouped(db.phases,(n,label)=>n.phase===label);
    if(mode===4)roots=rows.filter(n=>n.type==='抽取池').map(n=>item(n,[],false,true));
    // A folder may have focus without owning the current document.
    function instanceKey(){
      const remembered=db.paths.get(active);
      if(refs.has(remembered))return remembered;
      if(!active)return;
      const primary=JSON.stringify(layout.chain(active).map(n=>n.id));
      return refs.has(primary)?primary:[...refs].find(([,n])=>n.id===active)?.[0];
    }
    if(follow||(!refs.has(session.selection[space])&&active&&(node(active)?.space||'stories')===space)){
      session.selection[space]=instanceKey();
      follow=true;
    }
    const initial=session.selection[space];
    // Keep the shared tree renderer and its fold controls. Only Gallery rows use these gestures.
    const hadFocus=tree.contains(document.activeElement);
    const directory=EntryDirectory.mountStaticDirectory(treeContent,roots,()=>{},initial);
    if(hadFocus)tree.focus({preventScroll:true});
    const controls=new Map([...tree.querySelectorAll('[data-editor-placement-select]')].map(el=>[el.dataset.editorPlacementKey,el]));
    if(mode===0&&!scope.value)folders.bindDrag(layout,refs,controls,()=>{
      mountedTree=null;
      if(node(active)?.folder)render();
      else drawTree();
    });
    const foldKey=key=>JSON.stringify([space,mode,scope.value,key]);
    function focusRow(key){
      controls.get(session.selection[space])?.setAttribute('aria-pressed','false');
      session.selection[space]=key;
      controls.get(key)?.setAttribute('aria-pressed','true');
    }
    for(const toggle of tree.querySelectorAll('[data-editor-expand]')){
      const key=toggle.dataset.editorPlacementKey;
      const closed=folds.get(foldKey(key))??(mode===0&&!scope.value&&['daily','society','event','characters','explore','abydos','scripts'].includes(refs.get(key)?.id));
      if(closed)toggle.click();
      // The shared handler toggles aria-expanded during bubbling, after this listener.
      toggle.addEventListener('click',()=>{
        const closing=toggle.ariaExpanded==='true';
        folds.set(foldKey(key),closing);
        if(!closing)focusRow(key);
      });
    }
    function rename(){
      const row=controls.get(session.selection[space]),n=refs.get(session.selection[space]);
      if(!n||!row?.getClientRects().length||tree.querySelector('input'))return false;
      row.scrollIntoView({block:'nearest'});
      q('#labHint').textContent='';
      const input=document.createElement('input');
      input.className='treeRename';
      input.setAttribute('aria-label','重命名 '+n.name);
      input.maxLength=60;
      input.value=n.name;
      row.after(input);
      input.focus({preventScroll:true});
      input.select();
      // A pointer blur precedes click. Keep the next control mounted until its click runs.
      let pressing=false;
      const pressed=()=>{pressing=true};
      document.addEventListener('pointerdown',pressed,true);
      input.onpointerdown=()=>{pressing=false};
      function finish(save){
        document.removeEventListener('pointerdown',pressed,true);
        input.onblur=null;
        input.remove();
        if(!save)return;
        const value=input.value.trim();
        if(!value){
          q('#labHint').textContent='名称不能为空，已保留原名。';
          return;
        }
        if(value===n.name)return;
        mountedTree=null;
        resources.update(n.id,{name:value});
        if(!pressing)return render();
        for(const [placement,item] of refs){
          if(item===n)controls.get(placement).querySelector('.editor-directory-name').textContent=value;
        }
        const refresh=()=>{
          if(row.isConnected&&!tree.querySelector('.treeRename'))render();
        };
        document.addEventListener('pointerup',()=>setTimeout(refresh,0),{once:true});
      }
      input.onkeydown=e=>{
        if(e.isComposing)return;
        if(e.key==='Enter'||e.key==='Escape'){
          e.preventDefault();
          finish(e.key==='Enter');
          tree.focus({preventScroll:true});
        }
      };
      input.onblur=()=>finish(true);
      return true;
    }
    for(const [key,row] of controls){
      const heading=row.parentElement,n=refs.get(key);
      const toggle=heading.querySelector('[data-editor-expand]');
      if(n?.folder)row.classList.add('intentFolder');
      if(n)row.setAttribute('aria-keyshortcuts','F2');
      function openItem(){
        db.paths.set(n.id,key);
        select(n.id);
      }
      // Only rows with visible hierarchy controls need separate actions.
      if(n&&!toggle){
        heading.onclick=e=>{
          e.stopPropagation();
          if(!e.target.closest('input')&&e.detail<=1)openItem();
        };
        continue;
      }
      if(n){
        const note=row.querySelector('.editor-directory-note');
        row.title=n.name+' · '+note.textContent+' · '+n.id;
        note.remove();
        const actions=document.createElement('span');
        actions.className='treeActions';
        const action=document.createElement('button');
        action.title='打开实例 · '+n.name;
        action.setAttribute('aria-label',action.title);
        action.innerHTML='<svg viewBox="0 0 22 22" aria-hidden="true"><path d="M3 4h13v12H3zM6 7h7M8 19h11V9"/></svg>';
        action.onclick=openItem;
        actions.append(action);
        heading.append(actions);
      }
      heading.onclick=e=>{
        if(e.target.closest('[data-editor-expand]'))return;
        e.stopPropagation();
        if(e.target.closest('.treeActions,input')||e.detail>1)return;
        if(!toggle)return;
        toggle.click();
      };
      heading.ondblclick=e=>{
        if(e.target.closest('button:not(.editor-directory-row),.treeActions,input'))return;
        if(toggle?.ariaExpanded==='false')toggle.click();
        if(n)openItem();
      };
    }
    const placements=[];
    for(const [key,n] of refs){
      const li=controls.get(key).closest('li');
      const path=JSON.parse(key).slice(0,-1).map(k=>node(k)?.name||k);
      placements.push({li,n,text:[...path,n.id,n.pack,n.name,...n.links,n.phase].join(' ').toLowerCase()});
    }
    function highlight(){
      const term=find.value.trim().toLowerCase(),searching=term||filter.value;
      const unique=new Set();
      let count=0;
      tree.querySelectorAll('.labCount').forEach(el=>el.remove());
      const totals=new Map();
      for(const {li,n,text} of placements){
        const hit=!!searching&&text.includes(term)&&(!filter.value||filter.value===n.type);
        li.toggleAttribute('data-editor-search-hit',hit);
        if(!hit)continue;
        unique.add(n.id);count++;
        for(let p=li.parentElement.closest('li');p;p=p.parentElement.closest('li'))totals.set(p,(totals.get(p)||0)+1);
      }
      for(const [li,total] of totals){
        const badge=document.createElement('small');
        badge.className='labCount';badge.textContent=total;
        const heading=li.firstElementChild;
        heading.insertBefore(badge,heading.querySelector('.treeActions'));
      }
      q('#matchCount').textContent=searching?count+' 处 · '+unique.size+' 项':'';
    }
    find.oninput=()=>{db.query=find.value;highlight()};
    filter.onchange=()=>{db.filter=filter.value;highlight()};
    highlight();
    tree.scrollTop=top;
    function reveal(){
      const key=instanceKey();
      if(!controls.has(key))return;
      focusRow(key);
      directory.reveal(key);
      pendingReveal=!tree.clientHeight;
      // reveal expands ancestors directly, without dispatching their click events.
      for(let li=controls.get(key).closest('li').parentElement.closest('li');li;li=li.parentElement.closest('li'))
        folds.set(foldKey(li.dataset.editorPlacementKey),false);
    }
    mountedTree=mode===0&&!scope.value?{world:db,space,reveal,rename}:null;
    if(follow)reveal();
    const scrollKey=JSON.stringify([space,mode,scope.value]);
    tree.onscroll=()=>(session.scroll??=new Map()).set(scrollKey,tree.scrollTop);
    q('#labHint').textContent='';
  }
  lens.onchange=()=>{db.view=lens.selectedIndex;tree.scrollTop=0;drawTree()};
  scope.onchange=()=>{db.scope=scope.value;tree.scrollTop=0;drawTree()};

  const pick=(id,pairs,value)=>`<select id="${id}">${options(pairs,value)}</select>`;
  const choices=items=>items.map(n=>[n.id,n.name]);
  function family(n){
    const pool=n.type==='抽取池';
    const rows=n.members.map(({id,primary,weight},i)=>{
      const child=node(id);
      return `<div class="member">
        <small class="kind${db.types.indexOf(child.type)}">${child.type}</small>
        ${button('open',child.name,id)}
        <small>${pool&&weight?'权重 '+weight+' · ':''}${!primary?'收录':container(child)?entries(id).length+' 个入口':db.done.has(id)?'已经历':'主归属'}</small>
        ${button('up','↑',id,!i)}${button('down','↓',id,i===n.members.length-1)}
        ${button('remove',primary?'移出':'取消',id)}
      </div>`;
    }).join('');
    const types=pool?['入口','抽取池']:db.types.filter(t=>t!=='演出');
    const route=n.episode?n.members.filter(m=>m.primary).map(m=>node(m.id)).filter(child=>child.type==='入口'):[];
    const journey=route.map(child=>child.links.filter(l=>l==='聊天'||db.places[l]).map(resources.placeLabel).join('、')||child.name);
    const candidates=all().filter(child=>allowed(n,child));
    return '<div class="group">'+(pool?'抽取候选':'成员顺序')+'</div>'+
      `<p>${pool?'池内只接纳被动入口或其他池。修改候选会同步改变地点和进度预览。':'按阅读顺序混排。移出主归属后，内容回到目录顶层。'}</p>
      ${route.length?'<div class="pair"><span>'+escape(journey.join(' → '))+'</span>'+button('restart','从头试走')+'</div>':''}
      ${rows||'<p>尚无成员</p>'}
      <div class="labLine">${pick('newType',list(types))}<input id="newName" placeholder="新成员名称" maxlength="60">${button('create','新建')}</div>
      <div class="labLine">${pick('include',[['','选择已有内容…'],...choices(candidates)])}${button('include','额外收录')}</div>
      <small>收录保留原归属。已排除重复项和会造成循环的内容。</small>`;
  }
  function transitions(n){
    if(n.type!=='演出')return '';
    const ids=n.transitions||[];
    const choicesLeft=all().filter(x=>x.type==='演出'&&x!==n&&!ids.includes(x.id));
    return heading('转入演出')+ids.map(id=>'<div class="labLine">'+button('open',node(id).name,id)+
      button('detachScene','移除',id)+'</div>').join('')+
      '<div class="labLine">'+pick('nextScene',[['','选择演出…'],...choices(choicesLeft)])+button('attachScene','添加')+'</div>';
  }
  function progress(n){
    const total=entries(n.id).length,count=completed(n.id);
    const users=all().filter(x=>x.requires?.includes(n.id));
    return heading('完成条件')+`<div class="pair">已经历入口（按对象去重）<b>${count} / ${total}</b></div>
      <progress value="${count}" max="${total||1}"></progress>
      <div class="labLine">至少 ${pick('required',list(Array.from({length:Math.max(total,n.required)},(_,i)=>i+1)),n.required)} 项
      <strong>${count>=n.required?'已达成':'未达成'}</strong></div>
      ${users.length?'用于 '+users.map(u=>button('open',u.name,u.id)).join(' '):''}`;
  }
  function inspectorFor(n){
    const primary=home(n.id);
    const extra=parents(n.id).filter(p=>p!==primary);
    const eligible=all().filter(p=>p===primary||extra.includes(p)||allowed(p,n));
    const tags=[...new Set(Object.values(db.places).flat())].map(t=>'#'+t);
    const links=n.type==='分组'?db.people:[...db.people,'聊天',...Object.keys(db.places),...tags];
    const inherited=[...new Set(lineage(n.id).slice(0,-1).flatMap(parent=>parent.links.filter(l=>db.people.includes(l)&&!n.links.includes(l))))];
    const locations=Object.keys(db.places).filter(p=>atPlace(p).has(n.id));
    const requirements=n.requires||[];
    const possible=all().filter(p=>container(p)&&!descendants(p.id).has(n.id)&&!requirements.includes(p.id));
    return `<div class="fields">
      <label class="wide">主要归属${pick('parent',[['','目录顶层'],...choices(eligible)],primary?.id||'')}</label>
      <label class="wide">剧情阶段${pick('phase',list(db.phases),n.phase)}</label></div>
      ${extra.length?'<div>额外收录</div>'+extra.map(p=>button('open',p.name,p.id)).join(' '):''}
      <p>关联不会把故事加入主线。${n.type==='分组'?'本组的主要成员继承人物与社团关联。':'以 # 开头的标签匹配所有同类地点。'}</p>
      ${inherited.length?'<p>继承自上层 · '+inherited.join('、')+'</p>':''}
      <div class="linkChips">${n.links.map(l=>button('unlink',resources.placeLabel(l)+' ×',l)).join('')}</div>
      <div class="labLine">${pick('linkTo',[['','角色、社团、地点或标签…'],...links.filter(l=>!n.links.includes(l)).map(l=>[l,resources.placeLabel(l)])])}${button('link','关联')}</div>
      ${locations.length?heading('发生地点')+locations.map(p=>'<div class="pair">'+button('open',resources.placeLabel(p),resources.spots.get(p).id)+'<small>'+db.places[p].map(t=>'#'+t).join(' ')+'</small></div>').join(''):''}
      ${n.type==='分组'?'':'<div class="fields"><label class="wide">先经历入口'+pick('after',[['','无先后限制'],...choices(all().filter(x=>x.type==='入口'&&availableAfter(n,x)&&!descendants(n.id).has(x.id)))],n.after)+'</label></div>'}
      ${container(n)?progress(n):heading('前置条件 · 同时满足')+
        requirements.map(id=>'<div class="labLine">'+button('open',node(id).name,id)+'<small>'+completed(id)+' / '+node(id).required+'</small>'+button('unrequire','×',id)+'</div>').join('')+
        '<div class="labLine">'+pick('condition',[['','引用分组或池…'],...choices(possible)])+button('require','添加')+'</div>'}`;
  }
  function syncTabs(n){
    for(const tab of strip.querySelectorAll('[data-do=open]')){
      const item=node(tab.dataset.id);
      tab.textContent=open.some(id=>id!==item.id&&node(id).name===item.name)?item.name+' · '+item.type:item.name;
      tab.setAttribute('aria-pressed',String(item===n));
      tab.title=item.type+' · '+item.name+' · '+item.id;
    }
    strip.querySelector('.current')?.scrollIntoView({block:'nearest',inline:'nearest'});
  }
  function render(follow=false){
    saveEntryPosition();
    const n=node(active);
    document.body.classList.toggle('editingEntry',!!n?.form);
    document.body.classList.remove('organizing');
    strip.innerHTML=open.map(id=>`<div class="${id===active?'current':''}">${button('open',node(id).name,id)}${open.length>1?button('close','×',id):''}</div>`).join('');
    syncTabs(n);
    drawTree(follow);
    pathBar.textContent=q('#catalogInit').value;
    inspectorTitle.textContent=n?.form?'基本信息':'归属与关联';
    if(!n){
      body.innerHTML='<p>尚未打开内容。</p>'+button('index','新建内容');
      info.replaceChildren();
      return;
    }
    if(n.folder){
      folders.show(n);
      bindIdentity(n);
      return;
    }
    if(n.space){
      showWorkspaceRecord(n,{body,info,pathBar,inspectorTitle,button,escape,options,resources,atPlace,refresh:()=>render(),refs:resources.references(active)});
      bindIdentity(n);
      return;
    }
    const path=lineage(n.id).slice(0,-1);
    const ready=resources.available(n)&&!prerequisites(n).length;
    const seen=db.done.has(active);
    if(!n.form){
      pathBar.innerHTML=escape(q('#catalogInit').value)+path.map(p=>' › '+button('open',p.name,p.id)).join('')+' › <b>'+escape(n.name)+'</b>';
      pathBar.scrollLeft=pathBar.scrollWidth;
    }
    body.innerHTML=`<div class="banner labTitle"><span><strong>${escape(n.name)}</strong><code>${n.type} · ${escape(n.id)}</code></span>
      <b>${escape(n.phase)}</b></div>
      <div class="fields"><label class="wide">名称<input id="labName" maxlength="60" value="${escape(n.name)}"></label>
      <label class="wide">${container(n)?'编排说明':'回顾文本'}<textarea id="labDetail" rows="2">${escape(n.detail)}</textarea></label></div>
      ${container(n)?family(n):heading('经历模拟')+`<div class="pair">${seen?'已加入本世界的玩家历史':ready?'前置已满足':resources.available(n)?'仍有未达成的前置条件':'不适用于当前世界线'}
      ${button('experience',seen?'撤回经历':'模拟经历',active,!seen&&!ready)}</div>`}
      ${transitions(n)}
      ${n.type==='分组'?'<label class="labEpisode"><input type="checkbox" id="episode" '+(n.episode?'checked':'')+'> 在历史中合为一篇，按编排顺序回顾已经历的片段</label>':''}`;
    info.innerHTML=inspectorFor(n)+heading('内容索引')+'<div id="refCount"></div>';
    if(n.form){
      const pool=home(active)?.type==='抽取池'?home(active):parents(active).find(p=>p.type==='抽取池');
      drawEntry(db,n,pool);
    }else renderReferences();
    bindIdentity(n);
    bindOrganization(n);
  }
  function bindIdentity(n){
    q('#labName').onchange=e=>{
      mountedTree=null;
      resources.update(active,{name:e.target.value});
      e.target.value=n.name;
      q('.labTitle strong').textContent=n.name;
      if(n.form)q('.identity strong').textContent=n.name;
      else{
        pathBar.querySelector('b').textContent=n.name;
        pathBar.scrollLeft=pathBar.scrollWidth;
      }
      syncTabs(n);
      drawTree();
    };
    q('#labDetail').oninput=e=>resources.update(active,{detail:e.target.value});
  }
  function bindOrganization(n){
    q('#phase').onchange=e=>{n.phase=e.target.value;render()};
    q('#parent').onchange=e=>{
      const next=node(e.target.value),previous=home(active);
      if(next===previous)return;
      const alias=next?.members.find(m=>m.id===active);
      if(next&&!alias&&!allowed(next,n))return;
      mountedTree=null;
      if(previous)previous.members=previous.members.filter(m=>m.id!==active);
      if(alias)alias.primary=true;
      else next?.members.push({id:active,primary:true});
      render();
    };
    if(q('#after'))q('#after').onchange=e=>{n.after=e.target.value;render()};
    if(container(n))q('#required').onchange=e=>{n.required=Number(e.target.value);render()};
    if(q('#episode'))q('#episode').onchange=e=>{n.episode=e.target.checked;render()};
  }
  function act(event){
    const target=event.target.closest('[data-do]');
    if(!target)return;
    const {do:action,id}=target.dataset,n=node(active);
    if(action==='index')return showIndex();
    if(action.startsWith('folder-')&&n?.folder)return folders.act(action,id,n,target);
    const i=n?.members.findIndex(m=>m.id===id);
    if(['up','down','remove','include','create'].includes(action))mountedTree=null;
    switch(action){
      case 'open':return select(id);
      case 'tryPlace':db.place=id;return previews.testScene(db);
      case 'close':{
        const index=open.indexOf(id);
        open.splice(index,1);
        if(id===active)return select(open[index]||open.at(-1));
        break;
      }
      case 'up':case 'down':n.members.splice(i+(action==='up'?-1:1),0,n.members.splice(i,1)[0]);break;
      case 'remove':n.members.splice(i,1);break;
      case 'create':{
        const name=q('#newName').value.trim();
        if(!name){q('#newName').focus();return}
        const child=db.create(name,q('#newType').value,active,n.phase);
        return select(child.id);
      }
      case 'attachScene':
        if(q('#nextScene').value)(n.transitions??=[]).push(q('#nextScene').value);
        break;
      case 'detachScene':n.transitions=n.transitions.filter(key=>key!==id);break;
      case 'include':{
        const child=node(q('#include').value);
        if(child&&allowed(n,child))n.members.push({id:child.id,primary:false});
        break;
      }
      case 'link':if(q('#linkTo').value)n.links.push(q('#linkTo').value);break;
      case 'unlink':n.links=n.links.filter(l=>l!==id);break;
      case 'restart':{
        const route=n.members.filter(m=>m.primary).map(m=>node(m.id)).filter(child=>child.type==='入口');
        for(const part of route)db.done.delete(part.id);
        db.place=route[0].links.find(l=>l==='聊天'||db.places[l])||db.place;
        render();
        return previews.testScene(db);
      }
      case 'experience':if(!resources.available(n)&&!db.done.has(id))return;if(db.done.has(id))db.done.delete(id);else db.done.add(id);break;
      case 'require':if(q('#condition').value)(n.requires??=[]).push(q('#condition').value);break;
      case 'unrequire':n.requires=n.requires.filter(key=>key!==id);break;
    }
    render();
  }
  function renderReferences(){
    if(!node(active)||node(active).space||!q('#refCount'))return;
    const {outgoing,incoming}=resources.references(active);
    const count=button('index','引用 '+outgoing.length+' · 被引用 '+incoming.length,active);
    q('#refCount').innerHTML=count;
    if(!node(active).form)return;
    q('#entryIncoming').innerHTML=incoming.map(({item,label})=>
      '<div class="pair"><small>'+label+'</small>'+button('open',item.name,item.id)+'</div>').join('')||'<p>暂无引用</p>';
    q('#entryLinks').innerHTML=heading('引用与来源')+count;
  }
  document.addEventListener('entrydraw',renderReferences);
  pageScroll.addEventListener('change',renderReferences);
  editor.addEventListener('close',renderReferences);
  for(const panel of [body,info,pathBar,strip,q('#calls'),q('#entryIncoming'),q('#entryLinks')])panel.onclick=act;
  strip.onmousedown=e=>{if(e.button===1)e.preventDefault()};
  strip.onauxclick=e=>{
    if(e.button===1)e.target.closest('#entryDocs>div')?.querySelector('[data-do=close]')?.click();
  };

  function removeRecord(id){
    mountedTree=null;
    if(!resources.remove(id))return active;
    for(const other of sessions){
      if(!other||other===db||!id.startsWith('demo/'))continue;
      other.open=other.open.filter(key=>key!==id);
      if(other.active===id){
        other.active=other.open.at(-1)||other.items.keys().next().value;
        if(other.active&&!other.open.length)other.open.push(other.active);
      }
    }
    db.paths.delete(id);
    const changed=active===id;
    if(db.scope===id)db.scope='';
    if(open.includes(id))open.splice(open.indexOf(id),1);
    if(active===id){
      active=db.active=open.at(-1)??all()[0]?.id;
      if(active&&!open.length)open.push(active);
    }
    if(changed)browse(node(active)?.space||'stories');
    render(changed);
    return active;
  }
  const openIndex=catalogIndex({escape,button,pick,list,select,remove:removeRecord,
    created(id){mountedTree=null;select(id)}});
  function showIndex(){openIndex(resources,active)}
  q('#contentIndex').onclick=showIndex;
  const previews=catalogPreview({node,all,home,container,prerequisites,pick,escape,button,render});
  q('#walkPreview').onclick=()=>previews.testScene(db);
  q('#historyPreview').onclick=()=>previews.preview(db);
  q('#reset').onclick=()=>openWorld(true);
  q('#catalogInit').onchange=()=>openWorld();

  openWorld();
  if(location.hash==='#entry')select(entryId);
})();
