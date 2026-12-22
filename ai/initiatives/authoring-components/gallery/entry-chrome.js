
(() => {
  const nav=document.querySelector('body > nav'), main=document.querySelector('main.demo');
  if(!nav || !main || document.querySelector('#entryChrome'))return;
  const css=document.createElement('style');
  css.textContent=`
  body:has(#entryChrome){padding:0;gap:0}
  #entryChrome{flex:none;background:white;color:#203953;font:12px/1.4 "Microsoft YaHei UI",sans-serif}
  #entryChrome nav{display:flex;align-items:center;gap:12px;overflow-x:auto;width:100%;padding:0 8px;margin:0;height:100px;box-sizing:border-box}
  #entryChrome button,#entryChrome select,#entryChrome a{font:inherit;border-radius:4px;white-space:nowrap;color:inherit}
  #entryChrome nav :is(button,select,a){height:24px;min-height:24px;box-sizing:border-box;padding:2px 5px}
  #entryChrome select{max-width:175px}
  #entryChrome nav label{display:flex;align-items:center;gap:6px;white-space:nowrap}
  #entryChrome nav strong{margin-right:auto;white-space:nowrap}
  #entryChrome a{display:inline-flex;align-items:center;gap:5px;text-decoration:none}
  #entryChrome nav button,#entryBench .demoRail button{border:0;background:transparent;cursor:pointer}
  #entryChrome nav :is(a,button):hover,#entryBench .demoRail button:hover{background:#edf7fd}
  #entryChrome svg,.demoRail svg{display:block;width:16px;height:16px;fill:none;stroke:currentColor;stroke-width:1.7;stroke-linecap:round;stroke-linejoin:round}
  #entryChrome[data-size=expanded] nav a{height:68px;flex-direction:column;justify-content:center;padding-inline:12px}
  #entryChrome[data-size=expanded] nav a svg{width:26px;height:26px}
  #entryChrome[data-size=expanded] nav label{align-items:flex-start;flex-direction:column}
  #entryChrome[data-size=compact] nav{height:34px}
  #entryChrome[data-size=compact] #foldRibbon svg{transform:rotate(180deg)}
  #entryGrip{height:7px;display:grid;place-items:center;cursor:row-resize;touch-action:none;user-select:none}
  #entryGrip:before{content:'';width:28px;height:2px;border-radius:2px;background:#99afc1}
  #entryGrip:hover:before{background:#009bc9}
  #entryDocs{height:36px;box-sizing:border-box;border-top:1px solid var(--line);display:flex;background:#eaf1f6;align-items:stretch;padding:3px 0 0 39px}
  #entryDocs span{display:flex;align-items:center;gap:8px;background:white;padding:0 16px;box-shadow:inset 0 2px #009bc9;border-radius:4px}
  #entryBench{display:flex;min-height:0;min-width:0;flex:1}
  #entryBench main.demo{flex:1 1 0;min-width:0;width:auto;margin:0}
  #entryBench .demoRail{flex:0 0 39px;box-sizing:border-box;border:1px solid var(--line);background:white;overflow:auto;scrollbar-width:thin}
  #entryBench .demoRail button{display:grid;place-items:center;height:39px;width:100%;padding:0;border-radius:0;color:#526980}
  #entryBench .demoRail button[aria-pressed=true]{color:#006b91;box-shadow:inset 2px 0 #00a4cf;background:#e7f6fd}
  #entryBench .demoRail svg{width:22px;height:22px}
  #entryBench[data-closed] .outline-pane{display:none}
  #entryBench[data-closed] main.demo{grid-template-columns:minmax(0,1fr) var(--inspector,340px)}
  `;
  document.head.append(css);
  const icon=d=>'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="'+d+'"/></svg>';
  const chrome=document.createElement('header');
  chrome.id='entryChrome';
  nav.before(chrome);
  chrome.append(nav);
  nav.querySelector('a')?.insertAdjacentHTML('afterbegin',icon('M20 12H4m7-7-7 7 7 7'));
  const fold=document.createElement('button');
  fold.id='foldRibbon';
  fold.innerHTML=icon('M5 15l7-7 7 7');
  nav.append(fold);
  const grip=document.createElement('div'),docs=document.createElement('div');
  grip.id='entryGrip';docs.id='entryDocs';
  docs.innerHTML='<span>'+icon('M5 3h10l4 4v14H5zM9 11h6M9 15h6')+'<b></b></span>';
  chrome.append(grip,docs);
  const title=main.querySelector('.identity strong');
  const sync=()=>docs.querySelector('b').textContent=title?.textContent||'StoryEntry';
  if(title)new MutationObserver(sync).observe(title,{childList:true,characterData:true,subtree:true});
  sync();
  function size(expanded){
    chrome.dataset.size=expanded?'expanded':'compact';
    fold.setAttribute('aria-expanded',String(expanded));
    fold.title=expanded?'折叠功能区':'展开功能区';
    fold.setAttribute('aria-label',fold.title);
  }
  size(true);
  fold.onclick=()=>size(chrome.dataset.size==='compact');
  grip.title='上下拖动切换功能区高度';
  let start;
  grip.onpointerdown=e=>{
    if(e.button!==0)return;
    start=e.clientY;grip.setPointerCapture(e.pointerId);
  };
  grip.onpointermove=e=>{
    if(grip.hasPointerCapture(e.pointerId)&&Math.abs(e.clientY-start)>8)size(e.clientY>start);
  };
  const bench=document.createElement('div');
  bench.id='entryBench';
  main.before(bench);
  const rail=document.createElement('div');
  rail.className='demoRail';
  bench.append(rail,main);
  const view=document.querySelector('#browseView');
  for(const [label,path] of [
    ['剧情组织','M3 6h7l2 2h9v12H3zM3 10h18'],
    ['按世界线','M2 12h20M12 2c-6 5-6 15 0 20 6-5 6-15 0-20M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0'],
    ['按数据包','M3 7l9-5 9 5v10l-9 5-9-5zM3 7l9 5 9-5M12 12v10']
  ]){
    const b=document.createElement('button');
    b.title=label+' · 再次点击收放左栏';
    b.setAttribute('aria-label',label);
    b.innerHTML=icon(path);
    b.onclick=()=>{
      if(view.value===label)bench.toggleAttribute('data-closed');
      else{
        bench.removeAttribute('data-closed');
        view.value=label;
        view.dispatchEvent(new Event('change'));
      }
      update();
    };
    rail.append(b);
  }
  function update(){
    for(const b of rail.children)b.setAttribute('aria-pressed',String(!bench.hasAttribute('data-closed')&&view.value===b.getAttribute('aria-label')));
  }
  view.addEventListener('change',update);
  update();
})();
