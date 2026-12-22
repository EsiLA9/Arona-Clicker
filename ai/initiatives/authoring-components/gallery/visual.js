const samples = [
  ['战术能量饮料','tactical_drink','饮品',5,'M8 3h8v4l2 3v10H6V10l2-3z M8 7h8 M13 11l-3 3h4l-3 3'],
  ['草莓牛奶','strawberry_milk','饮品',12,'M5 9l4-6h7l3 6v12H5z M5 9h14 M14 9v12 M9 3l5 6'],
  ['特制便当','lunch_box','食品',3,'M3 8h18v12H3z M8 8V5h8v3 M3 13h18 M12 13v7'],
  ['初级战术教育光盘','tactical_disc','教材',99,'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0 M15 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0 M5 11l5-5'],
  ['补给兑换券','supply_ticket','票券',20,'M2 6h20v4a2 2 0 0 0 0 4v4H2v-4a2 2 0 0 0 0-4z M15 6v3m0 3v1m0 3v2']
];
const icon = path => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${path}"/></svg>`;
const clip = '<img alt="" src="../../../../src/ui/components/shared/assets/clapperboard.svg">';
const $ = selector => document.querySelector(selector);
function create(key) {
  const items = structuredClone(samples);
  if (key === 4) {
    items[0][0] += ' · 阿拜多斯特别行动小组远距离沙漠巡逻专用补给装';
    items[0][1] += '_abydos_desert_patrol_extended_supply_edition_001';
  }
  return {items, read:key === 1, missing:key === 2, selected:0,
    drafts:key === 3 ? {0:'-1'} : {}, removed:false};
}
function draw(s) {
  const {items,selected:i,read} = s;
  const [name,id,type,count,path] = items[i];
  $('.group').innerHTML = '补给商店　/　商品清单 <small>5 件</small>';
  $('#rows').innerHTML = items.map(([title,code,kind,n,p],j) =>
    `<button class="row tone${j}" aria-pressed="${j===i}">
      <i>${icon(p)}</i><span><strong>${title}</strong><code>${code}</code></span>
      <small>${kind}</small><b>${j in s.drafts?'待确认':'堆叠 '+n}</b></button>`).join('');
  document.querySelectorAll('.row').forEach((row,j) => row.onclick = () => {
    s.selected = j;
    draw(s);
    document.querySelectorAll('.row')[j].focus({preventScroll:true});
  });
  const linked = i === 0 && !s.removed;
  $('#story').innerHTML = !linked ? '<p>此商品未关联剧情。</p>' :
    `<div class="banner story ${s.missing?'missing':''}"><span><strong>${s.missing?'找不到关联剧情':'白子 · 出发前的饮料'}</strong>
    <code>shiroko.before_departure</code></span>${clip}</div>`;
  $('aside').innerHTML = `<div class="banner tone${i}"><span><strong>${name}</strong><code>${id}</code></span>${icon(path)}</div>
    <div class="group">基本信息 <small>${read?'只读 · 上次可运行':'当前编辑'}</small></div>
    <p>来源　<code>base / items.json</code></p>
    <p>分类　${type}</p>
    <label for="stack">最大堆叠</label>
    <div class="field"><input id="stack" inputmode="numeric" aria-describedby="hint" ${read?'readonly':''}> 个 / 格</div>
    <p id="hint" aria-live="polite"></p>
    <div class="actions"><button id="cancel">取消</button><button class="primary" id="ok">确认</button></div>
    <div class="group">剧情关联</div>
    <p>${!linked?'暂无关联':s.missing?'目标缺失，已保留原 ID。':'白子 · 出发前的饮料'}</p>
    <div id="link"></div>`;
  const input = $('#stack');
  input.value = s.drafts[i] ?? count;
  function update() {
    const dirty = input.value !== String(count);
    const invalid = !/^[1-9]\d*$/.test(input.value) || !Number.isSafeInteger(Number(input.value));
    input.setAttribute('aria-invalid',String(invalid));
    $('#hint').textContent = read?'只读版本，无法修改。':invalid?'请输入大于 0 的安全整数。':dirty?'原值 '+count+'，确认后更新清单。':'每个背包格可放置的数量。';
    $('#ok').disabled = read || invalid || !dirty;
    $('#cancel').disabled = read || !dirty;
    if (dirty) s.drafts[i] = input.value;
    else delete s.drafts[i];
    $('.row[aria-pressed=true] b').textContent = dirty?'待确认':'堆叠 '+count;
  }
  input.oninput = update;
  update();
  function finish(save) {
    if (save) items[i][3] = Number(input.value);
    delete s.drafts[i];
    draw(s);
    $('#stack').focus({preventScroll:true});
  }
  $('#cancel').onclick = () => finish(false);
  $('#ok').onclick = () => finish(true);
  if (i !== 0) return;
  const link = $('#link');
  function idle() {
    link.innerHTML = `<button class="danger" ${read?'disabled':''}>${linked?'解除关联':'恢复关联'}</button>`;
    link.firstChild.onclick = () => {
      if (!linked) return toggle();
      link.innerHTML = '<p>仅解除关联，保留剧情文件。</p><button>取消</button> <button class="danger">确认解除</button>';
      link.querySelector('button').onclick = idle;
      link.lastChild.onclick = toggle;
    };
  }
  function toggle() {
    s.removed = !s.removed;
    draw(s);
    $('#link button').focus({preventScroll:true});
  }
  idle();
}
mountSample(create,draw);
