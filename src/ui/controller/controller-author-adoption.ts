import type { PackConfigurationDraft } from '../../data-services/datapack/pack-manager';
import type { WorkspaceApplyPhase, WorkspaceApplyResult, PackWorkState } from '../../arona-clicker/contracts/runtime/runtime';
import { describePackWorkState, packApplyNotice } from '../workspace/pack-work-state';
import type { UIController } from './controller';

type AdoptionNavigation = {
  readonly current: () => boolean;
  readonly confirmCurrent: () => boolean;
  readonly finish: (newTest: boolean) => void;
  readonly returnOnSuccess: boolean;
};

const phases: Record<WorkspaceApplyPhase, string> = {
  'resolve-inputs': '固定采用输入', 'save-working-files': '保存工作文件', 'build-candidate': '构建候选版本',
  'validate-candidate': '校验候选内容', 'protect-working-drafts': '封存工作稿', 'install-candidate': '准备候选运行内容',
  'resume-current-test': '续接当前局', 'record-applied-version': '提交采用记录',
};

export function openAuthorAdoption(ctrl: UIController, nav: AdoptionNavigation): void {
  const port = ctrl.host.adoption, packs = ctrl.host.packs, configuration = ctrl.packConfiguration;
  const selection = configuration.read();
  if (!port || !packs.readPackWorkStates || !selection || selection.busy || selection.conflicts?.length
    || !nav.confirmCurrent() || ctrl.packInteractionBlocked()) return;
  const draft = { enabledIds: selection.draftEnabledIds, order: selection.draftOrder };
  const working = ctrl.host.author?.workingCopies;
  const copies = new Map(draft.enabledIds.map(id => [id, working?.get(id)]));
  const basis = ({ enabledIds, order }: PackConfigurationDraft) => {
    const enabled = new Set(enabledIds);
    const records = new Map(packs.getPackCatalog?.().entries.map(entry => [entry.id, entry.contentDigest]));
    // The dialog describes only enabled inputs. Directory-only additions/ordering
    // are taken from the live draft at confirmation and still use normal commit CAS.
    return JSON.stringify([packs.getRunningPackRevision?.(), [...enabled].sort(),
      order.filter(id => enabled.has(id)).map(id => [id, records.has(id), records.get(id)])]);
  };
  const observed = basis(draft);
  const enabled = new Set(draft.enabledIds);
  const modules = new Set((packs.getPackCatalog?.().entries ?? []).filter(entry => enabled.has(entry.id)).map(entry => entry.modName));
  const getChoices = () => (ctrl.host.author?.getAuthorContentSession?.()?.choices() ?? []).filter(choice => modules.has(choice.key.mod));
  const versions = getChoices();
  const versionsUnchanged = () => {
    const latest = getChoices();
    return latest.length === versions.length && versions.every((choice, i) => choice === latest[i]);
  };
  const confirmedSelection = () => {
    const latest = configuration.read();
    if (!latest || latest.busy || latest.conflicts?.length || !versionsUnchanged()) return;
    const latestDraft = { enabledIds: latest.draftEnabledIds, order: latest.draftOrder };
    return basis(latestDraft) === observed ? { revision: latest.revision, draft: latestDraft } : undefined;
  };
  const showLocal = ctrl.hasUnsubmittedAuthorInput();
  let states: readonly PackWorkState[] | undefined;
  let inspecting = false;
  const notifyStale = () => {
    ctrl.modal.close();
    ctrl.toast.show('采用前的选择或工作稿已变化，请重新核对后再采用。', 'info');
  };
  const run = async (save: boolean, newTest: boolean): Promise<void> => {
    if (!states || inspecting || !nav.confirmCurrent()) return;
    if (save && (ctrl.hasUnsubmittedAuthorInput() || [...copies].some(([id, copy]) => working?.get(id) !== copy))) {
      notifyStale();
      return;
    }
    const latest = confirmedSelection();
    const ticket = latest && configuration.begin(latest.revision, observed);
    if (!ticket) { notifyStale(); return; }
    const release = ctrl.lockWorkspaceAdoption();
    if (!release) {
      const message = '当前游戏不能开始采用。';
      configuration.finish(ticket, { ok: false, message, validation: { ok: false, errors: [message], warnings: [] } },
        packs.getPackCatalog?.().entries ?? [], packs.getPackConfiguration?.());
      notifyStale();
      return;
    }
    const notice = ctrl.toast.showProgress(save ? '正在保存并采用工作版本…' : '正在采用已保存的版本…');
    const stamps = states.flatMap(row => row.savedStamp ? [row.savedStamp] : []);
    let result: WorkspaceApplyResult;
    try {
      result = await configuration.apply(ticket, () => save
        ? port.saveAndApply(ticket.draft, newTest, { source: 'save', selected: stamps })
        : port.applySaved(ticket.draft, stamps, newTest));
    } catch (error) {
      result = { ok: false, message: error instanceof Error ? error.message : String(error) };
    } finally {
      release();
    }
    const unconfirmedSave = result.saveFailure?.failed.some(row => row.code === 'unconfirmed') ?? false;
    const warning = Boolean(result.committed && !result.ok || result.pendingOperationId || result.observationWarning || unconfirmedSave);
    const currentSelection = configuration.read()?.revision === ticket.revision;
    configuration.finish(ticket, { ...result, validation: { ok: result.ok || warning,
      errors: result.ok || warning ? [] : [result.message], warnings: warning ? [result.message] : [] } },
    packs.getPackCatalog?.().entries ?? [], packs.getPackConfiguration?.());
    if (!nav.current()) return;
    if (!currentSelection && !result.committed && !result.pendingOperationId) {
      notice.finish('先前的采用已结束；未替换现在的启用草案。', 'info');
      if (result.ok && newTest) nav.finish(true);
      return;
    }
    const message = result.phase ? phases[result.phase] + ' · ' + result.message : result.message;
    notice.finish(message, unconfirmedSave ? 'info' : packApplyNotice(result));
    if (result.ok) {
      if (newTest || nav.returnOnSuccess) nav.finish(newTest);
      else { ctrl.reconcileOpenedPackSources(); ctrl.render(); }
      return;
    }
    const revisions = (() => {
      const ul = document.createElement('ul');
      for (const row of states) {
        const item = document.createElement('li');
        item.textContent = row.name + ' · ' + describePackWorkState(row, { localInput: ctrl.packHasLocalInput(row.recordId) });
        ul.append(item);
      }
      return ul.outerHTML;
    })();
    const durable = Boolean(result.committed || result.pendingOperationId);
    const canReturn = !durable && nav.returnOnSuccess && !ctrl.packInteractionBlocked();
    const canRetry = !durable && !ctrl.packInteractionBlocked();
    const trouble = ctrl.modal.open({
      title: result.committed ? '采用已提交，需重新打开' : result.pendingOperationId ? '采用结果尚未核定'
        : ctrl.packInteractionBlocked() ? '当前游戏已失去写入授权'
          : unconfirmedSave ? '作者保存结果待核对，尚未采用' : '未采用新版本',
      appearance: ctrl.workbench.isOpen ? 'editor' : undefined,
      body: '<p role="alert" data-workbench-apply-failure></p>'
        + (unconfirmedSave ? '<p>继续等候或重试会核查原保存动作，不会重复提交不确定的写入。</p>' : '')
        + (canRetry ? '<p>已保存的作者文件不会回退。可以继续编辑，或重新核对后再采用。</p>' : '')
        + '<details data-workbench-revisions><summary>本次确认时的工作、保存与运行修订</summary>' + revisions + '</details>',
      footer: '<button type="button" class="modal-close">' + (durable ? '知道了' : '继续编辑') + '</button>'
        + (canReturn ? '<button type="button" class="mini-action" data-modal-action="use-previous">用当前运行版本返回</button>' : '')
        + (canRetry ? '<button type="button" class="mini-action" data-modal-action="review-adoption">重新核对采用</button>' : ''),
      onAction: action => {
        if (!nav.current()) return;
        if (action === 'use-previous' && canReturn && !ctrl.packInteractionBlocked()) nav.finish(false);
        else if (action === 'review-adoption' && canRetry) ctrl.openWorkspaceAdoption(nav.returnOnSuccess);
      },
    });
    trouble.querySelector('[data-workbench-apply-failure]')!.textContent = message;
  };
  const dialog = ctrl.modal.open({
    title: nav.returnOnSuccess ? '采用工作版本并返回' : '确认采用版本',
    appearance: ctrl.workbench.isOpen ? 'editor' : undefined,
    body: '<p>只采用下列启用包。作者文件保存与游戏采用是两步；校验失败不改写当前运行版本。</p>'
      + (port.mode === 'session-only' ? '<p>当前为临时会话，不写正式采用及玩家进度。</p>' : '')
      + (showLocal ? '<p>还有未提交的标签输入。可继续编辑，或只采用已保存的文件。未提交输入只留在本页面。</p>' : '')
      + '<ul data-pack-application-states></ul>'
      + (versions.length ? '<p>这次采用会使用下列历史内容，其它声明仍取本次选定的文件。</p><ul data-adoption-author-versions></ul>' : '')
      + '<p data-pack-preflight-status role="status"></p>',
    footer: '<button type="button" class="modal-close">继续编辑</button>'
      + (port.preflight ? '<button type="button" class="mini-action" data-modal-action="preflight-datapack" disabled>检查已保存版本</button>' : '')
      + '<button type="button" class="mini-action" data-modal-action="apply-datapack-saved" disabled>只采用已保存版本</button>'
      + '<button type="button" class="primary-button" data-modal-action="apply-datapack" disabled>保存并采用' + (nav.returnOnSuccess ? '后返回' : '') + '</button>'
      + '<button type="button" class="mini-action" data-modal-action="apply-datapack-new" disabled>用已保存版本开新局，不续接</button>',
    onAction: action => {
      if (!dialog.isConnected) return;
      if (action === 'preflight-datapack' && port.preflight && states && !inspecting && nav.confirmCurrent()) {
        const latest = confirmedSelection();
        if (!latest) { notifyStale(); return; }
        const button = dialog.querySelector<HTMLButtonElement>('[data-modal-action="preflight-datapack"]')!;
        const status = dialog.querySelector('[data-pack-preflight-status]')!;
        inspecting = button.disabled = true;
        status.textContent = '正在检查已保存版本；本检查不写入文件或进度。';
        void port.preflight(latest.draft, states.flatMap(row => row.savedStamp ? [row.savedStamp] : [])).then(result => {
          if (dialog.isConnected && nav.confirmCurrent()) status.textContent = result.message;
        }).finally(() => { inspecting = false; button.disabled = false; });
      } else if (action === 'apply-datapack-saved') void run(false, false);
      else if (action === 'apply-datapack' && !showLocal) void run(true, false);
      else if (action === 'apply-datapack-new') void run(false, true);
    },
  });
  dialog.querySelector('[data-adoption-author-versions]')?.replaceChildren(...versions.map(choice => {
    const item = document.createElement('li');
    const row = choice.value as { name?: unknown; openingTitle?: unknown; title?: unknown } | null;
    const name = [row?.name, row?.openingTitle, row?.title].find(value => typeof value === 'string' && value.trim());
    item.textContent = (name ?? choice.key.id) + ' · ' + (choice.mode === 'baseline' ? '上一大版本' : '上次可运行') + ' · ' + choice.source.label;
    return item;
  }));
  const list = dialog.querySelector<HTMLUListElement>('[data-pack-application-states]')!;
  list.textContent = '正在核对将采用的已保存修订…';
  void packs.readPackWorkStates(draft.enabledIds).then(rows => {
    if (!dialog.isConnected || !nav.confirmCurrent()) return;
    if (!confirmedSelection() || rows.length !== draft.enabledIds.length) {
      list.textContent = '来源选择或目录已改变，请关闭后重新核对。';
      return;
    }
    states = rows;
    list.replaceChildren(...rows.map(row => {
      const li = document.createElement('li');
      li.textContent = row.name + ' · ' + describePackWorkState(row, { localInput: ctrl.packHasLocalInput(row.recordId) });
      return li;
    }));
    for (const button of dialog.querySelectorAll<HTMLButtonElement>('[data-modal-action]')) {
      button.disabled = button.dataset.modalAction === 'apply-datapack' && showLocal;
    }
  }, error => {
    if (dialog.isConnected && nav.confirmCurrent()) list.textContent = '不能核定已保存修订：' + String(error);
  });
}
