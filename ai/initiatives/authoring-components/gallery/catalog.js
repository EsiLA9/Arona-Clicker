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
    <div class="line"><b>故事目录</b><button id="newRoot" title="新建顶层主题">＋</button></div>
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
  const history=document.createElement('dialog');
  history.id='catalogHistory';
  document.body.append(history);
  const escape=value=>String(value).replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
  const button=(action,text,id='',disabled=false)=>`<button data-do="${action}" data-id="${escape(id)}" ${disabled?'disabled':''}>${escape(text)}</button>`;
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
  let db,active,open,folds;
  const node=id=>db.items.get(id);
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
    for(const n of all())if(matchesPlace(n,place)){
      ids.add(n.id);
      if(n.type==='抽取池')for(const id of entries(n.id))ids.add(id);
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
      &&(parent.type!=='抽取池'||['入口','抽取池'].includes(child.type))
      &&!descendants(child.id).has(parent.id);
  }
  function select(id){
    if(!node(id))return;
    if(!open.includes(id))open.push(id);
    active=db.active=id;
    body.scrollTop=info.scrollTop=0;
    render(true);
  }
  function openWorld(reset=false){
    const index=q('#catalogInit').selectedIndex;
    if(reset||!sessions[index]){
      const sample=sampleCatalog(index===1);
      const id=index?'future':'chapter';
      sessions[index]={...sample,active:id,open:index?[id]:[id,'explore','date'],folds:new Map(),paths:new Map(),view:0};
    }
    db=sessions[index];
    ({active,open,folds}=db);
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
    if(mountedTree?.world===db&&!lens.selectedIndex&&!scope.value){
      if(follow)mountedTree.reveal();
      return;
    }
    const mode=lens.selectedIndex;
    const top=db.scroll?.get(JSON.stringify([mode,db.scope||'']))||0;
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
    let roots;
    if(mode===0)roots=(scope.value?[node(scope.value)]:rows.filter(n=>!home(n.id))).map(n=>item(n,[],false,true));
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
      return refs.has(remembered)?remembered:active&&JSON.stringify(lineage(active).map(n=>n.id));
    }
    if(follow||!refs.has(db.selectedKey)){
      db.selectedKey=instanceKey();
      follow=true;
    }
    const initial=db.selectedKey;
    // Keep the shared tree renderer and its fold controls. Only Gallery rows use these gestures.
    const hadFocus=tree.contains(document.activeElement);
    const directory=EntryDirectory.mountStaticDirectory(treeContent,roots,()=>{},initial);
    if(hadFocus)tree.focus({preventScroll:true});
    const controls=new Map([...tree.querySelectorAll('[data-editor-placement-select]')].map(el=>[el.dataset.editorPlacementKey,el]));
    const foldKey=key=>JSON.stringify([mode,scope.value,key]);
    function focusRow(key){
      controls.get(db.selectedKey)?.setAttribute('aria-pressed','false');
      db.selectedKey=key;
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
      const row=controls.get(db.selectedKey),n=refs.get(db.selectedKey);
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
        db.update(n.id,{name:value});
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
    mountedTree=mode===0&&!scope.value?{world:db,reveal,rename}:null;
    if(follow)reveal();
    const scrollKey=JSON.stringify([mode,scope.value]);
    tree.onscroll=()=>(db.scroll??=new Map()).set(scrollKey,tree.scrollTop);
    q('#labHint').textContent='';
  }
  lens.onchange=()=>{db.view=lens.selectedIndex;tree.scrollTop=0;drawTree()};
  scope.onchange=()=>{db.scope=scope.value;tree.scrollTop=0;drawTree()};

  const pick=(id,pairs,value)=>`<select id="${id}">${options(pairs,value)}</select>`;
  const choices=items=>items.map(n=>[n.id,n.name]);
  function family(n){
    const pool=n.type==='抽取池';
    const rows=n.members.map(({id,primary},i)=>{
      const child=node(id);
      return `<div class="member">
        <small class="kind${db.types.indexOf(child.type)}">${child.type}</small>
        ${button('open',child.name,id)}
        <small>${!primary?'收录':container(child)?entries(id).length+' 个入口':db.done.has(id)?'已经历':'主归属'}</small>
        ${button('up','↑',id,!i)}${button('down','↓',id,i===n.members.length-1)}
        ${button('remove',primary?'移出':'取消',id)}
      </div>`;
    }).join('');
    const types=pool?['入口','抽取池']:db.types;
    const route=n.episode?n.members.filter(m=>m.primary).map(m=>node(m.id)).filter(child=>child.type==='入口'):[];
    const journey=route.map(child=>child.links.filter(l=>l==='聊天'||db.places[l]).join('、')||child.name);
    const candidates=all().filter(child=>allowed(n,child));
    return '<div class="group">'+(pool?'抽取候选':'成员顺序')+'</div>'+
      `<p>${pool?'池内只接纳入口或其他池。修改候选会同步改变地点和进度预览。':'按阅读顺序混排。移出主归属后，内容回到目录顶层。'}</p>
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
      <div class="linkChips">${n.links.map(l=>button('unlink',l+' ×',l)).join('')}</div>
      <div class="labLine">${pick('linkTo',[['','角色、社团、地点或标签…'],...list(links.filter(l=>!n.links.includes(l)))])}${button('link','关联')}</div>
      ${locations.length?heading('发生地点')+locations.map(p=>'<div class="pair">'+p+'<small>'+db.places[p].map(t=>'#'+t).join(' ')+'</small></div>').join(''):''}
      ${n.type==='分组'?'':'<div class="fields"><label class="wide">先经历入口'+pick('after',[['','无先后限制'],...choices(all().filter(x=>x.type==='入口'&&availableAfter(n,x)&&!descendants(n.id).has(x.id)))],n.after)+'</label></div>'}
      ${container(n)?progress(n):heading('前置条件 · 同时满足')+
        requirements.map(id=>'<div class="labLine">'+button('open',node(id).name,id)+'<small>'+completed(id)+' / '+node(id).required+'</small>'+button('unrequire','×',id)+'</div>').join('')+
        '<div class="labLine">'+pick('condition',[['','引用分组或池…'],...choices(possible)])+button('require','添加')+'</div>'}`;
  }
  function render(follow=false){
    saveEntryPosition();
    const n=node(active);
    document.body.classList.toggle('editingEntry',!!n?.form);
    document.body.classList.remove('organizing');
    strip.innerHTML=open.map(id=>`<div class="${id===active?'current':''}">${button('open',node(id).name,id)}${open.length>1?button('close','×',id):''}</div>`).join('');
    for(const tab of strip.querySelectorAll('[data-do=open]')){
      const item=node(tab.dataset.id);
      tab.setAttribute('aria-pressed',String(item===n));
      tab.title=item.type+' · '+item.name+' · '+item.id;
    }
    strip.querySelector('.current')?.scrollIntoView({block:'nearest',inline:'nearest'});
    drawTree(follow);
    pathBar.textContent=q('#catalogInit').value;
    inspectorTitle.textContent=n?.form?'基本信息':'归属与关联';
    if(!n){
      body.innerHTML='<p>当前世界线暂无内容。</p>'+button('index','新建内容');
      info.replaceChildren();
      return;
    }
    const path=lineage(n.id).slice(0,-1);
    const ready=!prerequisites(n).length;
    const seen=db.done.has(active);
    if(!n.form){
      pathBar.innerHTML=escape(q('#catalogInit').value)+path.map(p=>' › '+button('open',p.name,p.id)).join('')+' › <b>'+escape(n.name)+'</b>';
      pathBar.scrollLeft=pathBar.scrollWidth;
    }
    body.innerHTML=`<div class="banner labTitle"><span><strong>${escape(n.name)}</strong><code>${n.type} · ${escape(n.id)}</code></span>
      <b>${escape(n.phase)}</b></div>
      <div class="fields"><label class="wide">名称<input id="labName" maxlength="60" value="${escape(n.name)}"></label>
      <label class="wide">${container(n)?'编排说明':'回顾文本'}<textarea id="labDetail" rows="2">${escape(n.detail)}</textarea></label></div>
      ${container(n)?family(n):heading('经历模拟')+`<div class="pair">${seen?'已加入本世界的玩家历史':ready?'前置已满足':'仍有未达成的前置条件'}
      ${button('experience',seen?'撤回经历':'模拟经历',active,!seen&&!ready)}</div>`}
      ${transitions(n)}
      ${n.type==='分组'?'<label class="labEpisode"><input type="checkbox" id="episode" '+(n.episode?'checked':'')+'> 在历史中合为一篇，按编排顺序回顾已经历的片段</label>':''}`;
    info.innerHTML=inspectorFor(n)+heading('内容索引')+'<div id="refCount"></div>';
    if(n.form){
      const pool=home(active)?.type==='抽取池'?home(active):parents(active).find(p=>p.type==='抽取池');
      drawEntry(db,n,pool);
    }else renderReferences();
    q('#labName').onchange=e=>{
      mountedTree=null;
      db.update(active,{name:e.target.value});
      e.target.value=n.name;
      q('.labTitle strong').textContent=n.name;
      if(n.form)q('.identity strong').textContent=n.name;
      else{
        pathBar.querySelector('b').textContent=n.name;
        pathBar.scrollLeft=pathBar.scrollWidth;
      }
      strip.querySelector('.current button').title=n.type+' · '+n.name+' · '+n.id;
      strip.querySelector('.current button').textContent=n.name;
      drawTree();
    };
    q('#labDetail').oninput=e=>db.update(active,{detail:e.target.value});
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
    const i=n.members.findIndex(m=>m.id===id);
    if(['up','down','remove','include','create'].includes(action))mountedTree=null;
    switch(action){
      case 'open':return select(id);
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
        return testScene();
      }
      case 'experience':if(db.done.has(id))db.done.delete(id);else db.done.add(id);break;
      case 'require':if(q('#condition').value)(n.requires??=[]).push(q('#condition').value);break;
      case 'unrequire':n.requires=n.requires.filter(key=>key!==id);break;
    }
    render();
  }
  function renderReferences(){
    if(!node(active))return;
    const {outgoing,incoming}=db.references(active);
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

  const indexDialog=document.createElement('dialog');
  indexDialog.id='contentBrowser';
  document.body.append(indexDialog);
  q('#contentIndex').onclick=showIndex;
  function showIndex(){
    let current=active;
    indexDialog.innerHTML=`<div class="line"><strong>内容索引 · ${escape(q('#catalogInit').value)}</strong>
      ${button('exit','关闭')}</div>
      <div class="labLine"><input type="search" id="indexFind" autofocus placeholder="名称、ID、正文、阶段或关联">
      ${pick('indexType',[['','全部类型'],...list(db.types)])}${button('new','＋ 新建')}</div>
      <div class="historyList"></div><article></article>`;
    const results=indexDialog.querySelector('.historyList'),detail=indexDialog.querySelector('article');
    const search=q('#indexFind'),kind=q('#indexType');
    function refresh(){
      const matches=db.search(search.value,kind.value);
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
      const {outgoing,incoming}=db.references(id);
      const section=(label,edges)=>heading(label+' · '+edges.length)+edges.map(({item,label})=>
        `<div class="pair"><small>${label}</small>${button('inspect',item.name+' · '+item.id,item.id)}</div>`).join('');
      detail.innerHTML=`<small>${n.type} · ${escape(id)} · ${escape(n.phase)}</small>
        <h3>${escape(n.name)}</h3><p>${escape(n.detail||'暂无说明')}</p>
        <div class="linkChips">${n.links.map(l=>button('related',l,l)).join('')}</div>
        <div class="labLine">${button('edit','打开编辑',id)}${button('delete','删除',id)}</div>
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
          detail.innerHTML=heading('新建顶层内容')+`<div class="labLine">${pick('indexNewType',list(db.types),kind.value)}
            <input id="indexName" maxlength="60" placeholder="名称"></div>
            <div class="labLine">${button('create','创建并编辑')}${button('inspect','取消',current)}</div>`;
          detail.scrollTop=0;
          return q('#indexName').focus();
        case 'create':{
          mountedTree=null;
          const n=db.create(q('#indexName').value,q('#indexNewType').value);
          if(!n)return q('#indexName').focus();
          indexDialog.close();
          return select(n.id);
        }
        case 'delete':
          target.parentElement.innerHTML=`<span>保留成员，解除下列全部引用并移除经历记录。确定删除？</span>
            ${button('confirm','确认删除',id)}${button('inspect','取消',id)}`;
          return;
        case 'confirm':
          mountedTree=null;
          db.remove(id);
          db.paths.delete(id);
          const changed=active===id;
          if(db.scope===id)db.scope='';
          if(open.includes(id))open.splice(open.indexOf(id),1);
          if(active===id){
            active=db.active=open.at(-1)??all()[0]?.id;
            if(active&&!open.length)open.push(active);
          }
          render(changed);
          inspect(active);
      }
    };
    indexDialog.showModal();
    inspect(current);
  }

  const walk=document.createElement('dialog');
  walk.id='catalogWalk';
  document.body.append(walk);
  function testScene(){
    const targets=['聊天',...Object.keys(db.places)];
    walk.innerHTML=`<div class="line"><strong>情境试走 · ${q('#catalogInit').value}</strong><button>返回编排</button></div>
      <div class="labLine">${pick('place',list(targets),db.place)}<button id="drawOne" class="primary">随机经历一项</button></div>
      <p id="sceneTags"></p><div id="played" role="status"></div><div id="candidates"></div>`;
    walk.querySelector('button').onclick=()=>walk.close();
    function update(){
      const place=db.place;
      const tags=db.places[place]||[];
      const reason=n=>n.links.filter(l=>l===place||tags.some(t=>l==='#'+t));
      const routes=new Map();
      function collect(n,path,missing){
        const blockers=[...missing,...prerequisites(n)];
        if(n.type==='抽取池'){
          for(const m of n.members)collect(node(m.id),[...path,n.name],blockers);
        }else if(n.type==='入口'){
          if(!routes.has(n.id))routes.set(n.id,[]);
          routes.get(n.id).push({path,blockers});
        }
      }
      for(const n of all())if(reason(n).length)collect(n,[reason(n).join('、')],[]);
      const eligible=[];
      const cards=[];
      for(const [id,paths] of routes){
        const seen=db.done.has(id);
        const locked=paths.every(p=>p.blockers.length);
        if(!seen&&!locked)eligible.push(id);
        const notes=paths.map(p=>escape(p.path.join(' › '))+
          (p.blockers.length?' · 待完成 '+escape(p.blockers.map(k=>node(k).name).join('、')):''));
        cards.push(`<div class="pair"><span>${escape(node(id).name)}<small>${notes.join('<br>')}</small></span>
          ${button('play',seen?'已经历':locked?'未开放':'经历',id,seen||locked)}</div>`);
      }
      q('#sceneTags').textContent=[...tags.map(t=>'#'+t),eligible.length+' 项可经历','同一入口只计一次，等概率试抽'].join('　');
      q('#candidates').innerHTML=cards.join('')||'<p>此处没有关联入口或抽取池。</p>';
      q('#drawOne').disabled=!eligible.length;
      function play(id){
        if(!eligible.includes(id))return;
        db.done.add(id);
        const n=node(id);
        const next=all().find(x=>x.after===id&&!db.done.has(x.id)&&!prerequisites(x).length);
        const destination=next?.links.find(l=>l==='聊天'||db.places[l]);
        q('#played').textContent=n.name+'　'+n.detail;
        if(destination){
          const jump=document.createElement('button');
          jump.textContent='继续前往 · '+destination;
          jump.onclick=()=>{q('#place').value=destination;q('#place').dispatchEvent(new Event('change'))};
          q('#played').append(jump);
        }
        render();
        update();
      }
      q('#drawOne').onclick=()=>play(eligible[Math.floor(Math.random()*eligible.length)]);
      q('#candidates').onclick=e=>{
        const b=e.target.closest('button');
        if(b)play(b.dataset.id);
      };
    }
    q('#place').onchange=e=>{db.place=e.target.value;q('#played').textContent='';update()};
    update();
    walk.showModal();
  }
  q('#walkPreview').onclick=testScene;
  function preview(){
    const chapters=new Map();
    function visit(n,path,episode){
      if(n.episode&&!episode)episode=n;
      if(container(n)){
        const next=n.type==='分组'&&!episode?[...path,n.name]:path;
        for(const m of n.members)if(m.primary)visit(node(m.id),next,episode);
      }else if(db.done.has(n.id)){
        const key=episode?.id||n.id;
        if(!chapters.has(key))chapters.set(key,{name:episode?.name||n.name,path:path.join(' › '),parts:[]});
        chapters.get(key).parts.push(n);
      }
    }
    for(const n of all())if(!home(n.id))visit(n,[]);
    history.innerHTML=`<div class="line"><strong>故事回顾　·　${q('#catalogInit').value}</strong>
      <button>返回编排</button></div><div class="historyList"></div><article></article>`;
    history.querySelector('button').onclick=()=>history.close();
    const content=history.querySelector('article');
    for(const chapter of chapters.values()){
      const b=document.createElement('button');
      b.innerHTML='<small>'+escape(chapter.path||'其他故事')+'</small>'+escape(chapter.name);
      b.onclick=()=>{
        history.querySelectorAll('.historyList button').forEach(el=>el.ariaPressed=String(el===b));
        content.innerHTML='<h2>'+escape(chapter.name)+'</h2>'+chapter.parts.map(n=>
          (n.name!==chapter.name?'<h3>'+escape(n.name)+'</h3>':'')+'<p>'+escape(n.detail||'暂无回顾文本')+'</p>').join('');
        content.scrollTop=0;
      };
      history.querySelector('.historyList').append(b);
    }
    if(!chapters.size)content.textContent='还没有可回顾的故事。';
    history.querySelector('.historyList button')?.click();
    history.showModal();
  }
  q('#reset').onclick=()=>openWorld(true);
  q('#catalogInit').onchange=()=>openWorld();
  q('#historyPreview').onclick=preview;
  openWorld();
  if(location.hash==='#entry')select(entryId);
})();
