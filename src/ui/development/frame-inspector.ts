import type { WitnessDeclaration, WitnessHandle, WitnessRecord, WitnessRequest, WitnessRead, WitnessStep } from '../../engine/contracts/witness';

export interface WitnessPort {
  start(request: WitnessRequest): WitnessHandle;
  stop(handle: WitnessHandle): void;
  list(handle: WitnessHandle): WitnessRead<{ records: readonly WitnessRecord[]; latest: number; evictionFloor: number; dropped: number }>;
  pin(handle: WitnessHandle, key: WitnessRecord['key']): WitnessRead<WitnessRecord>;
  openSource(source: WitnessDeclaration, scope: WitnessRecord['scope'], current: () => boolean): Promise<string>;
}

const missing = {
  closed:'采集已关闭或被其他诊断替换', 'expired-scope':'采集所属世界或内容版本已变化',
  evicted:'证据已淘汰', 'unknown-key':'当前捕获没有此证据', 'in-progress':'执行尚未完成',
};

export function witnessStepText(step: WitnessStep): string {
  switch (step.kind) {
    case 'fold': return `${step.lane} · ${step.op}：${step.before} → ${step.after}（操作数 ${step.operand}）`;
    case 'node': return `计算 ${step.node} · ${step.op} = ${step.value}`;
    case 'input': return `输入 ${step.source} ${step.key ?? ''} = ${step.value}`;
    case 'formula': return `公式 ${step.op}(${step.operands.join(', ')}) = ${step.value}`;
    case 'cache': return `缓存 ${step.node} = ${step.value} · ${step.origin === 'not-recorded' ? '原始明细未采集' : '原步骤 #' + step.origin.recordSeq + '/' + step.origin.step}`;
    case 'bound': return `约束 ${step.route} · 下界 ${step.min ?? '无'} / 上界 ${step.max ?? '无'}`;
    case 'clamp': return `边界限制 ${step.before} → ${step.after}${step.conflict ? ' · 约束冲突' : ''}`;
    case 'tested': return `${step.passed ? '已求值：通过' : '已求值：不通过'} · 条件 ${step.path.join('.')} · ${step.target} ${step.key} · ${step.actual} ${step.comparator} ${step.expected}`;
    case 'not-run': return `未求值 · ${step.reason} · 分支 ${step.path?.join('.') || '根'}${step.count === undefined ? '' : ' · 自 ' + step.from + ' 起 ' + step.count + ' 项'}`;
    case 'decision': return `规则 ${step.rule} · ${step.result} · ${step.origin.join('/')}`;
    case 'event-value': return `事件 ${step.event} · ${step.key} · ${step.before} → ${step.after}`;
    case 'effect': return `效果 ${step.index} · ${step.op} ${step.target} · ${step.result}${step.delta === undefined ? '' : ' · 变化 ' + step.delta}`;
    case 'settle': return `正式结算 ${step.resource} · 计算 ${step.computed} / 实际 ${step.actual} · ${step.before} → ${step.after}`;
    case 'fault': return `执行错误 ${step.code}`;
  }
}

export function mountFrameInspector(parent: HTMLElement, port: WitnessPort): () => void {
  const root = parent.ownerDocument.createElement('details');
  root.dataset.frameInspector = '';
  root.className = 'developer-frame-inspector';
  root.innerHTML = `<summary title="展开或收起真实帧检查，不停止采集">
    <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round" aria-hidden="true"><rect x="2.5" y="3.5" width="15" height="13" rx="3"/><path d="M5.5 11h2.6l1.8-4 2.3 6 1.8-3h1"/></svg>
    <span>真实帧检查</span><small class="frame-inspector-live">采集</small>
    <svg class="frame-inspector-chevron" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" aria-hidden="true"><path d="m4 10 4-4 4 4"/></svg>
  </summary><div class="frame-inspector-content">
    <form><label>资源 ID <input name="resource" value="base:resource:credit"></label> <label>设施 ID（可选） <input name="spot"></label> <label>触发规则 ID（可选） <input name="rule"></label> <button>开始采集</button> <button type="button" data-witness-stop>停止</button></form><p role="status"></p><ol data-witness-records></ol><section aria-label="已固定的真实证据"></section>
  </div>`;
  parent.append(root);
  const form = root.querySelector('form')!;
  const status = root.querySelector('[role=status]')!;
  const list = root.querySelector('ol')!;
  const detail = root.querySelector('section')!;
  const abort = new AbortController();
  let capture: WitnessHandle | undefined;
  let timer: ReturnType<typeof setInterval> | undefined;
  let shown = '';
  let pinned: WitnessRecord | undefined;
  let visibilityEpoch = 0;
  const rowNodes = new Map<number, HTMLElement>();
  const outcomes = { committed:'已提交', 'read-only':'只读', 'rejected-attempt':'尝试被拒绝（未入账）', indeterminate:'结果待核对' };
  const pausePolling = () => {
    if (timer !== undefined) clearInterval(timer);
    timer = undefined;
  };
  const stop = () => {
    pausePolling();
    if (capture) port.stop(capture);
    capture = undefined;
    delete root.dataset.capturing;
    list.replaceChildren();
    rowNodes.clear();
    shown = '';
  };
  const button = (label: string, action: () => void) => {
    const node = root.ownerDocument.createElement('button');
    node.type = 'button'; node.textContent = label; node.onclick = action; return node;
  };
  const renderRecord = (row: WitnessRecord) => {
    pinned = row;
    const heading = root.ownerDocument.createElement('p');
    heading.textContent = `实例 ${row.scope.instanceId} · 帧 ${row.frame} · 运行修订 ${row.scope.contentRevision ?? '未记录'} · ${outcomes[row.outcome]} · ${row.operation?.id ?? '无命令'} · ${row.result ?? '未记录结果'} · ${row.coverage === 'complete' ? '采集完成' : row.coverage === 'truncated' ? '采集已截断' : '采集异常，明细不全'}`;
    if (row.fact) heading.textContent += ` · 事件 #${row.fact.sequence}（${row.fact.type}）${row.fact.cause === null ? '' : ' · 源事件 #' + row.fact.cause}`;
    const steps = root.ownerDocument.createElement('ol');
    detail.replaceChildren(heading, steps);
    for (const step of row.steps) {
      const line = root.ownerDocument.createElement('li');
      line.textContent = witnessStepText(step);
      const sources = step.kind === 'decision' ? [step.declaration]
        : step.kind === 'fold' || step.kind === 'bound' ? [step.contributedBy?.effectiveRule, step.contributedBy?.ownerDeclaration] : [];
      for (const source of sources) {
        if (!source) continue;
        const address = root.ownerDocument.createElement('small');
        const where = source.location;
        address.textContent = ` · 包 ${source.recordId} · ${source.table}/${source.key} · 声明 ${source.occurrence} · ` +
          (where.kind === 'file' ? `${where.path}#${where.pointer} · 文件 r${where.fileRevision}`
            : where.kind === 'compiled' ? `编译材料 ${where.materialDigest} · 序号 ${where.ordinal}（没有作者文件证据）`
            : where.kind === 'fixed-file' ? `${where.path}#${where.pointer}（固定材料，不是可写作者文件）` : '未取得来源位置');
        line.append(address);
        if (where.kind === 'file') {
          const result = root.ownerDocument.createElement('small');
          let check = 0;
          line.append(button('核对并打开作者原文', () => {
            const attempt = ++check, visible = visibilityEpoch;
            const attached = () => !abort.signal.aborted && pinned === row && check === attempt;
            const current = () => attached() && root.open && visibilityEpoch === visible;
            const finish = (message: string) => {
              if (attached()) result.textContent = current() ? message : '本次核对已取消，请重新核对。';
            };
            result.textContent = '正在核对当前作者修订…';
            void port.openSource(source, row.scope, current).then(finish, error => finish(String(error)));
          }), result);
        }
      }
      steps.append(line);
    }
  };
  const refresh = () => {
    const owner = capture;
    if (!owner || !root.open) return;
    const response = port.list(owner);
    if (response.status !== 'ok') {
      stop();
      status.textContent = missing[response.why] + '；已固定证据仍是当时的快照。';
      return;
    }
    const { latest, dropped, evictionFloor, records } = response.value;
    const signature = JSON.stringify([latest, dropped, evictionFloor, records.map(row => row.key.recordSeq)]);
    if (shown === signature) return;
    shown = signature;
    status.textContent = `记录 ${records.length} 项 · 淘汰至 #${evictionFloor} · 未保留 ${dropped} 项${records.length ? '' : ' · 尚未采到目标证据，不代表零贡献'}`;
    const retained = new Set(records.map(row => row.key.recordSeq));
    for (const [seq, node] of rowNodes) if (!retained.has(seq)) {
      node.remove(); rowNodes.delete(seq);
    }
    for (const row of records) {
      const key = row.key;
      const seq = key.recordSeq;
      if (rowNodes.has(seq)) continue;
      const line = root.ownerDocument.createElement('li');
      const target = row.subject;
      const label = target.kind === 'rule' ? target.rule : target.kind === 'event' ? target.type : target.resource;
      line.append(button(`#${seq} · 帧 ${row.frame} · ${row.purpose} · ${label}`, () => {
        if (capture !== owner) return;
        const result = port.pin(owner, key);
        if (result.status === 'ok') renderRecord(result.value);
        else status.textContent = missing[result.why];
      }));
      rowNodes.set(seq, line);
      list.append(line);
    }
  };
  const resumePolling = () => {
    if (!capture || !root.open || timer !== undefined) return;
    refresh();
    if (capture) timer = setInterval(refresh, 400);
  };
  form.addEventListener('submit', event => {
    event.preventDefault();
    stop();
    const data = new FormData(form);
    const value = (key: string) => String(data.get(key) ?? '').trim();
    const [resource, spot, rule] = [value('resource'), value('spot'), value('rule')];
    const targets: WitnessRequest['targets'][number][] = [];
    if (resource) targets.push(spot ? { kind:'spot', spot, resource } : { kind:'resource', resource });
    if (rule) targets.push({ kind:'rule', rule });
    if (!targets.length) { status.textContent = '请输入资源或触发规则 ID。'; return; }
    try { capture = port.start({ targets, maxRecords: 32 }); root.dataset.capturing = ''; resumePolling(); }
    catch (error) { stop(); status.textContent = String(error); }
  }, { signal: abort.signal });
  root.querySelector('[data-witness-stop]')!.addEventListener('click', () => {
    stop(); status.textContent = '采集已停止；已固定的证据仍可查看。';
  }, { signal: abort.signal });
  root.addEventListener('toggle', () => {
    if (root.open) resumePolling();
    else { visibilityEpoch++; pausePolling(); }
  }, { signal: abort.signal });
  return () => { stop(); pinned = undefined; abort.abort(); root.remove(); };
}
