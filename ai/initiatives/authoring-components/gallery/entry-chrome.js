
(() => {
  const nav=document.querySelector('body > nav'), main=document.querySelector('main.demo');
  if(!nav || !main || document.querySelector('#entryChrome'))return;
  const icon=d=>'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="'+d+'"/></svg>';
  const paths={
    tree:'M4 3h6v5H4zM7 8v11h6M7 12h6M13 10h7v4h-7zM13 17h7v4h-7z',
    edit:'M12 4H4v16h16v-8M10 14l1-4 8-8 3 3-8 8z',
    reset:'M4 11a8 8 0 1 1 2 7M4 5v6h6',
    play:'M6 4v16l13-8z',
    history:'M3 11a9 9 0 1 1 2 7M3 5v6h6M12 7v5l4 2',
    both:'M3 4h18v16H3zM8 4v16m8-16v16',
    left:'M3 4h18v16H3zM9 4v16',
    focus:'M3 9V4h5m8 0h5v5m0 6v5h-5M8 20H3v-5M8 10h8m-8 4h6',
    directory:'M3 4h18v16H3zM9 4v16M6 8v8',
    inspector:'M3 4h18v16H3zM15 4v16M18 8v8',
    restore:'M20 10a8 8 0 1 0-2 8M20 4v6h-6M8 10v5h6'
  };
  for(const button of nav.querySelectorAll('[data-icon]'))
    button.insertAdjacentHTML('afterbegin',icon(paths[button.dataset.icon]));
  for(const group of nav.querySelectorAll('.ribbonGroup')){
    group.setAttribute('role','group');
    group.setAttribute('aria-label',group.querySelector('small').textContent);
  }
  const chrome=document.createElement('header');
  chrome.id='entryChrome';
  nav.before(chrome);
  chrome.append(nav);
  const fold=document.createElement('button');
  fold.id='foldRibbon';
  fold.innerHTML=icon('M5 15l7-7 7 7');
  nav.append(fold);
  const grip=document.createElement('div'),docs=document.createElement('div');
  grip.id='entryGrip';docs.id='entryDocs';
  docs.setAttribute('aria-label','已打开的入口');
  chrome.append(grip,docs);
  function size(expanded){
    chrome.dataset.size=expanded?'expanded':'compact';
    fold.setAttribute('aria-expanded',String(expanded));
    fold.title=expanded?'折叠功能区':'展开功能区';
    fold.setAttribute('aria-label',fold.title);
  }
  size(true);
  fold.onclick=()=>size(chrome.dataset.size==='compact');
  grip.title='上下拖动切换功能区高度';
  grip.ondblclick=fold.onclick;
  function drag(handle,begin){
    handle.onpointerdown=e=>{
      if(e.button!==0)return;
      e.preventDefault();
      const move=begin(e);
      const capture=e.target.closest("button")||handle;
      capture.setPointerCapture(e.pointerId);
      handle.classList.add('dragging');
      handle.onpointermove=move;
      handle.onlostpointercapture=()=>{
        handle.onpointermove=null;
        handle.classList.remove('dragging');
      };
    };
  }
  drag(grip,e=>event=>{
    if(Math.abs(event.clientY-e.clientY)>8)size(event.clientY>e.clientY);
  });
  const bench=document.createElement('div');
  bench.id='entryBench';
  main.before(bench);
  const rail=document.createElement('div');
  rail.className='demoRail';
  bench.append(rail,main);
  rail.setAttribute('role','group');
  rail.setAttribute('aria-label','工作区');
  // Both story demos share the same workspace. Grouping stays in the browser.
  for(const [key,label,path] of [
    ['packs','数据包','M3 7l9-5 9 5v10l-9 5-9-5zM3 7l9 5 9-5M12 12v10M7.5 4.5l9 5'],
    ['stories','故事','M12 6Q7 3 2 5v15q5-2 10 1 5-3 10-1V5Q17 3 12 6v15'],
    ['ias','IAS','M2 5l7-2 6 3 7-2v15l-7 2-6-3-7 2zM9 3v15M15 6v15']
  ]){
    const button=document.createElement('button');
    button.dataset.workspace=key;
    button.disabled=key!=='stories';
    button.title=button.disabled?label+' · 暂未开放':label+' · 当前工作区';
    button.setAttribute('aria-label',label);
    button.setAttribute('aria-pressed',String(!button.disabled));
    button.innerHTML=icon(path);
    rail.append(button);
  }
  let mode='both';
  const width=q('#width');
  const panes=[...main.children];
  const clamp=(n,min,max)=>Math.max(min,Math.min(max,n));
  const gap=18, minBody=420;
  function splitter(pane,label,direction,min){
    const el=document.createElement('div'),handle=document.createElement('button');
    const side={pane,el,handle,label,folded:false,min};
    el.className='demoSplit';
    el.dataset.side=direction===1?'left':'right';
    el.title='拖动调整'+label+'宽度 · 双击恢复默认宽度';
    handle.innerHTML=icon('M15 6l-6 6 6 6');
    el.append(handle);
    handle.onclick=()=>{
      if(!handleDragged){side.folded=!side.folded;layout()}
    };
    let handleDragged=false;
    drag(el,start=>{
      handleDragged=false;
      const folded=side.folded,original=side.width,initial=pane.offsetWidth;
      const preset=width.value;
      return e=>{
        const delta=(e.clientX-start.clientX)*direction;
        if(Math.abs(delta)<4&&!handleDragged)return;
        handleDragged=true;
        side.folded=folded?delta<12:initial+delta<min-48;
        if(!folded){
          side.width=side.folded?original:clamp(initial+delta,min,side.limit);
          if(side===right)width.value=side.folded?preset:'custom';
        }
        layout();
      };
    });
    el.ondblclick=e=>{
      if(handle.contains(e.target)||side.folded)return;
      side.width=undefined;
      if(side===right)width.selectedIndex=0;
      layout();
    };
    return side;
  }
  const left=splitter(panes[0],'目录',1,238),right=splitter(panes[2],'检查器',-1,260);
  panes[1].before(left.el);
  panes[1].after(right.el);
  left.toggle=q('#toggleDirectory');
  right.toggle=q('#toggleInspector');
  for(const side of [left,right])side.toggle.onclick=()=>{
    // Leave focus mode without reopening the opposite pane.
    for(const item of [left,right])item.folded=item.pane.hidden;
    mode='both';
    side.folded=!side.folded;
    layout();
  };
  function layout(){
    left.el.hidden=mode==='none';
    right.el.hidden=mode!=='both';
    const space=main.clientWidth-minBody-(left.el.hidden?0:gap)-(right.el.hidden?0:gap);
    for(const side of [left,right]){
      const {pane,el,folded,handle,label}=side;
      pane.hidden=el.hidden||folded;
      side.toggle.setAttribute('aria-pressed',String(!pane.hidden));
      el.classList.toggle('folded',folded);
      handle.title=(folded?'展开':'收起')+label;
      handle.setAttribute('aria-label',handle.title);
      handle.setAttribute('aria-expanded',String(!folded));
    }
    const l=left.pane.hidden?0:clamp(left.width??clamp(innerWidth*.2,238,340),left.min,space-(right.pane.hidden?0:right.min));
    const r=right.pane.hidden?0:clamp(right.width??clamp(innerWidth*.28,320,500),right.min,space-l);
    left.limit=space-r;
    right.limit=space-l;
    main.style.gridTemplateColumns=l+'px '+(left.el.hidden?0:gap)+'px minmax(0,1fr) '+(right.el.hidden?0:gap)+'px '+r+'px';
    width.disabled=right.pane.hidden;
    if(r&&width.value==='custom')width.selectedOptions[0].textContent=Math.round(r)+' px';
    for(const button of q('#views').children)
      button.setAttribute('aria-pressed',String(mode===button.dataset.view&&!left.folded&&!right.folded));
  }
  width.onchange=()=>{right.width=Number(width.value)||undefined;layout()};
  for(const button of q('#views').children)button.onclick=()=>{
    mode=button.dataset.view;
    left.folded=right.folded=false;
    layout();
  };
  q('#restoreLayout').onclick=()=>{
    mode='both';
    left.folded=right.folded=false;
    left.width=right.width=undefined;
    width.selectedIndex=0;
    size(true);
    layout();
  };
  new ResizeObserver(layout).observe(main);
  layout();

  // Only the strip changes on close. The scene retains its in-memory drafts.
  const sessions=new WeakMap();
  const reader=document.createElement('div'),references=document.createElement('div');
  reader.className=references.className='instanceReader';
  panes[1].append(reader);
  panes[2].append(references);
  function showReader(row,rows){
    reader.replaceChildren();
    references.replaceChildren();
    function text(host,tag,value){
      const el=document.createElement(tag);
      el.textContent=value;
      host.append(el);
    }
    text(reader,'small',row.type+' · '+row.category+' · 查阅');
    text(reader,'h2',row.name);
    text(reader,'code',row.key);
    text(reader,'p',row.detail);
    text(references,'strong','归属与关联');
    text(references,'p','世界线　'+(row.worlds.join('、')||'未指定'));
    text(references,'p','意群　'+(row.groups.join('、')||'未加入'));
    for(const other of rows){
      const label=row.edges?.find(([,id])=>id===other.id)?.[0]||
        (other.edges?.some(([,id])=>id===row.id)?'被引用':'');
      if(!label)continue;
      const jump=document.createElement('button');
      jump.textContent=label+' · '+other.name;
      jump.onclick=()=>activate(other);
      references.append(jump);
    }
  }
  function activate(row){
    previewKey=row.key;
    if(row.type==='Entry'&&hasEntryForm(row.id)){
      document.body.classList.remove('readingInstance');
      selectEntry(row.id);
    }else tabs(row);
    refreshBrowser(true);
  }
  document.addEventListener('openinstance',e=>activate(e.detail));
  function tabs(selected){
    const rows=browserRows();
    const current=selected??rows.find(r=>r.id===(state.row?.id??entryId));
    previewKey=current.key;
    const reading=!(current.type==='Entry'&&hasEntryForm(current.id));
    document.body.classList.toggle('readingInstance',reading);
    if(reading)showReader(current,rows);
    if(!sessions.has(sceneDrafts))sessions.set(sceneDrafts,new Map(
      [entryId,'plan','prepare'].map(id=>rows.find(r=>r.id===id)).map(row=>[row.key,row])));
    const opened=sessions.get(sceneDrafts);
    opened.set(current.key,current);
    docs.replaceChildren();
    for(const [key,row] of opened){
      const tab=document.createElement('div');
      const open=document.createElement('button'),close=document.createElement('button');
      open.innerHTML=icon('M5 3h10l4 4v14H5zM9 11h6M9 15h6');
      const name=row.name;
      open.append(name);
      open.title=name+' · '+key;
      open.setAttribute('aria-pressed',String(current.key===key));
      open.onclick=()=>activate(row);
      close.innerHTML=icon('M6 6l12 12M6 18L18 6');
      close.disabled=opened.size===1;
      close.title=close.disabled?'保留最后一个实例':'关闭 '+name+'（保留本页草稿）';
      close.onclick=()=>{
        const index=[...opened.keys()].indexOf(key);
        opened.delete(key);
        const remaining=[...opened.values()];
        if(key===current.key)activate(remaining[index]??remaining.at(-1));
        else tabs(current);
      };
      tab.onmousedown=e=>{if(e.button===1)e.preventDefault()};
      tab.onauxclick=e=>{if(e.button===1)close.click()};
      tab.append(open,close);
      docs.append(tab);
    }
    docs.querySelector('[aria-pressed=true]').parentElement.scrollIntoView({block:'nearest',inline:'nearest'});
  }
  docs.addEventListener('wheel',e=>{
    if(e.ctrlKey||e.shiftKey||e.altKey||e.metaKey||e.deltaX)return;
    const before=docs.scrollLeft;
    docs.scrollLeft+=e.deltaY;
    if(docs.scrollLeft!==before)e.preventDefault();
  },{passive:false});
  document.addEventListener('entrydraw',()=>tabs());
  tabs();
})();
