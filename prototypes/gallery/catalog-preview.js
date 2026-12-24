// Player-side experiments consume the story session only.
function catalogPreview({node,all,home,container,prerequisites,pick,escape,button,render}){
  const history=document.createElement('dialog');
  history.id='catalogHistory';
  document.body.append(history);
  const walk=document.createElement('dialog');
  walk.id='catalogWalk';
  document.body.append(walk);
  function testScene(db){
    const targets=['聊天',...Object.keys(db.places)];
    walk.innerHTML=`<div class="line"><strong>情境试走 · ${q('#catalogInit').value}</strong><button>返回编排</button></div>
      <div class="labLine">${pick('place',targets.map(t=>[t,db.resources.placeLabel(t)]),db.place)}<button id="drawOne" class="primary">随机经历一项</button></div>
      <p id="sceneTags"></p><div id="played" role="status"></div><div id="candidates"></div>`;
    walk.querySelector('button').onclick=()=>walk.close();
    function update(){
      const place=db.place;
      const tags=db.places[place]||[];
      const reason=n=>n.links.filter(l=>l===place||tags.some(t=>l==='#'+t));
      const routes=new Map();
      function collect(n,path,missing){
        if(!db.resources.available(n))return;
        const blockers=[...missing,...prerequisites(n)];
        if(n.type==='抽取池'){
          for(const m of n.members)collect(node(m.id),[...path,n.name],blockers);
        }else if(n.type==='入口'){
          if(!routes.has(n.id))routes.set(n.id,[]);
          routes.get(n.id).push({path,blockers});
        }
      }
      for(const n of all())if(reason(n).length)collect(n,[reason(n).map(db.resources.placeLabel).join('、')],[]);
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
        const next=all().find(x=>x.after===id&&db.resources.available(x)&&!db.done.has(x.id)&&!prerequisites(x).length);
        const destination=next?.links.find(l=>l==='聊天'||db.places[l]);
        q('#played').textContent=n.name+'　'+n.detail;
        if(destination){
          const jump=document.createElement('button');
          jump.textContent='继续前往 · '+db.resources.placeLabel(destination);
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

  function preview(db){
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
  return {testScene,preview};
}
