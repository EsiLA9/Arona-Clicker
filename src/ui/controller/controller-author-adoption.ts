import type { PackConfigurationDraft } from '../../data-services/datapack/pack-manager';
import type { WorkspaceApplyResult, PackWorkState } from '../../arona-clicker/contracts/runtime/runtime';
import { describePackWorkState, packApplyNotice, packWorkSummary } from '../workspace/pack-work-state';
import type { PackConfigurationSession } from '../../arona-clicker/services/runtime/pack-configuration-session';
import type { createRuntimeUiHost } from '../../arona-clicker/runtime/runtime-ui-host';
import type { ModalManager } from '../interaction/modal';
import type { ToastService } from '../components/shared/toast';
type RuntimeHost=ReturnType<typeof createRuntimeUiHost>;
export interface AuthorAdoptionActions {
  readonly adoption:RuntimeHost['adoption'];
  readonly packs:Pick<RuntimeHost['packs'],'readPackWorkStates'|'getPackCatalog'|'getRunningPackRevision'|'getRunningPackSources'|'getPackConfiguration'>;
  readonly configuration:Pick<PackConfigurationSession,'read'|'begin'|'finish'|'apply'>;
  readonly working?:Pick<NonNullable<RuntimeHost['author']>['workingCopies'],'get'>;
  choices():ReturnType<NonNullable<ReturnType<NonNullable<NonNullable<RuntimeHost['author']>['getAuthorContentSession']>>>['selections']>;
  readonly modal:Pick<ModalManager,'open'|'close'>;
  readonly toast:Pick<ToastService,'show'|'showProgress'>;
  blocked():boolean;
  hasUnsubmittedAuthorInput():boolean;
  lockWorkspaceAdoption():false|(()=>void)|undefined;
  reconcileAndRender():void;
  packHasLocalInput(id:string):boolean;
  editorOpen():boolean;
  openWorkspaceAdoption(returnOnSuccess:boolean):void;
}

type AdoptionNavigation = {
  readonly current: () => boolean;
  readonly confirmCurrent: () => boolean;
  readonly finish: (newTest: boolean) => void;
  readonly returnOnSuccess: boolean;
};

const enabledOrder = ({ enabledIds, order }: PackConfigurationDraft): readonly string[] => {
  const enabled = new Set(enabledIds);
  return order.filter(id => enabled.has(id));
};

export function openAuthorAdoption(ctrl: AuthorAdoptionActions, nav: AdoptionNavigation): void {
  const port = ctrl.adoption, packs = ctrl.packs, configuration = ctrl.configuration;
  const selection = configuration.read();
  if (!port || !packs.readPackWorkStates || !selection || selection.busy || selection.conflicts?.length
    || !nav.confirmCurrent() || ctrl.blocked()) return;
  const draft = { enabledIds: selection.draftEnabledIds, order: selection.draftOrder };
  const working = ctrl.working;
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
  const ordered = enabledOrder(draft);
  const enabled = new Set(draft.enabledIds);
  const catalog = new Map((packs.getPackCatalog?.().entries ?? []).map(entry => [entry.id, entry]));
  const running = packs.getRunningPackSources?.();
  const formal = packs.getPackConfiguration?.();
  const currentIds = new Set(running?.map(row => row.packRecordId) ?? formal?.enabledIds ?? []);
  const added = ordered.filter(id => !currentIds.has(id));
  const removed = [...currentIds].filter(id => !enabled.has(id));
  const sameRelativeOrder = !formal || enabledOrder(formal).filter(id => enabled.has(id)).join('\n')
    === ordered.filter(id => formal.enabledIds.includes(id)).join('\n');
  const getChoices = () => ctrl.choices()
    .filter(choice => enabled.has(choice.source.recordId));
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
  let mainSaves = false;
  let useSessionFiles = false;
  let canUseOnlySaved = false;
  let canApply = false;
  let savingConflict = false;
  const notifyStale = () => {
    ctrl.modal.close();
    ctrl.toast.show('数据包选择或编辑内容刚刚变了，请重新查看再应用。', 'info');
  };
  const run = async (save: boolean, newTest: boolean): Promise<void> => {
    if (!states || inspecting || !nav.confirmCurrent() || newTest && ctrl.hasUnsubmittedAuthorInput()) return;
    if (save && (ctrl.hasUnsubmittedAuthorInput() || [...copies].some(([id, copy]) => working?.get(id) !== copy))) {
      notifyStale();
      return;
    }
    const latest = confirmedSelection();
    const ticket = latest && configuration.begin(latest.revision, observed);
    if (!ticket) { notifyStale(); return; }
    const release = ctrl.lockWorkspaceAdoption();
    if (!release) {
      const message = '当前窗口暂时不能应用数据包。';
      configuration.finish(ticket, { ok: false, message, validation: { ok: false, errors: [message], warnings: [] } },
        packs.getPackCatalog?.().entries ?? [], packs.getPackConfiguration?.());
      notifyStale();
      return;
    }
    const notice = ctrl.toast.showProgress(newTest ? '正在准备新游戏…' : save && mainSaves ? '正在保存文件并应用到游戏…' : '正在应用到游戏…');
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
    const message = (result.ok
      ? result.unchanged ? '游戏已在使用这些内容，没有改动进度。'
        : result.observationWarning ? '游戏已更新，部分界面没能刷新。'
          : newTest ? '可以选择世界线开始新游戏。' : '已应用到游戏，当前进度保留。'
      : result.committed ? '更改已写入，请重新打开游戏。'
        : result.pendingOperationId ? '还不能确认是否应用成功，请重新打开游戏核对。'
          : unconfirmedSave ? '文件保存结果待核对，游戏没有更换数据包。'
            : result.phase === 'save-working-files' ? '文件没能全部保存，未应用到游戏。'
              : result.resumeIncompatible ? '这组数据包不能接着当前进度玩。'
                : result.phase === 'resolve-inputs' || result.phase === 'protect-working-drafts'
                  ? '文件或编辑内容在应用期间有变化。请重新核对后再应用。'
                  : result.phase === 'build-candidate' || result.phase === 'validate-candidate'
                    ? '没通过内容检查。可展开详情查看哪里需要修正。' : '没能应用到游戏。可展开详情查看原因。')
      + (result.authorHistoryWarning ? '「上次可运行」的记录没有更新。' : '');
    configuration.finish(ticket, { ...result, message, validation: { ok: result.ok || warning,
      errors: result.ok || warning ? [] : [result.message], warnings: warning ? [result.message] : [] } },
    packs.getPackCatalog?.().entries ?? [], packs.getPackConfiguration?.());
    if (!nav.current()) return;
    if (!currentSelection && !result.committed && !result.pendingOperationId) {
      notice.finish('上一次应用已结束，新的数据包选择仍然保留。', 'info');
      if (result.ok && newTest) nav.finish(true);
      return;
    }
    notice.finish(message, unconfirmedSave || result.authorHistoryWarning ? 'info' : packApplyNotice(result));
    if (result.ok) {
      if (newTest || nav.returnOnSuccess) nav.finish(newTest);
      else { ctrl.reconcileAndRender(); }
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
    const canReturn = !durable && nav.returnOnSuccess && !ctrl.blocked();
    const canRetry = !durable && !ctrl.blocked();
    const trouble = ctrl.modal.open({
      title: result.committed ? '已写入，请重新打开游戏' : result.pendingOperationId ? '还不能确认是否应用成功'
        : ctrl.blocked() ? '当前窗口不能继续'
          : unconfirmedSave ? '文件保存结果待核对' : '没有应用到游戏',
      appearance: ctrl.editorOpen() ? 'editor' : undefined,
      body: (canRetry ? '<p>游戏仍在使用原来的数据包，进度没有更换。已经保存的文件仍然保留。</p>' : '')
        + (result.resumeIncompatible ? '<p>这些数据包不能接着当前进度玩。可以调整数据包，或在「其他选项」里另选开始新游戏。</p>' : '')
        + '<p role="alert" data-workbench-apply-failure></p>'
        + (unconfirmedSave ? '<p>重试会先核对上一次保存，不会重复写入。</p>' : '')
        + '<details data-workbench-revisions><summary>具体原因与文件详情</summary><p data-workbench-apply-detail></p>'
        + revisions + '</details>',
      footer: '<button type="button" class="modal-close">' + (durable ? '知道了' : '继续编辑') + '</button>'
        + (canReturn ? '<button type="button" class="mini-action" data-modal-action="use-previous">不应用，返回游戏</button>' : '')
        + (canRetry ? '<button type="button" class="mini-action" data-modal-action="review-adoption">重新查看应用</button>' : ''),
      onAction: action => {
        if (!nav.current()) return;
        if (action === 'use-previous' && canReturn && !ctrl.blocked()) nav.finish(false);
        else if (action === 'review-adoption' && canRetry) ctrl.openWorkspaceAdoption(nav.returnOnSuccess);
      },
    });
    trouble.querySelector('[data-workbench-apply-failure]')!.textContent = message;
    trouble.querySelector('[data-workbench-apply-detail]')!.textContent = result.message;
  };
  // The destructive option never shares the ordinary confirmation footer.
  const reviewNewGame = () => {
    if (!states || inspecting || savingConflict || !nav.confirmCurrent() || ctrl.hasUnsubmittedAuthorInput()) return;
    if (!confirmedSelection()) { notifyStale(); return; }
    const confirm = ctrl.modal.open({
      title: port.mode === 'formal' ? '开始新游戏？' : '重新开始临时测试？',
      appearance: ctrl.editorOpen() ? 'editor' : undefined,
      body: (port.mode === 'formal'
        ? '<p><strong>这会替换当前存档，不能接着这局玩。</strong></p>'
        : '<p><strong>本次测试会从头开始，不会更改正式存档。</strong></p>')
        + '<p>将使用刚才列出的数据包和已保存的文件，不包含未保存的修改。</p>',
      footer: '<button type="button" class="mini-action" data-modal-action="back-to-pack-review">返回应用选项</button>'
        + '<button type="button" class="mini-action mini-action--danger" data-modal-action="apply-datapack-new">'
          + (port.mode === 'formal' ? '替换当前进度并开始' : '重新开始测试') + '</button>',
      onAction: action => {
        if (!confirm.isConnected || !nav.confirmCurrent()) return;
        if (action === 'back-to-pack-review') openAuthorAdoption(ctrl, nav);
        else if (action === 'apply-datapack-new') void run(false, true);
      },
    });
  };
  const dialog = ctrl.modal.open({
    title: nav.returnOnSuccess ? '应用数据包后返回' : '应用到游戏',
    appearance: ctrl.editorOpen() ? 'editor' : undefined,
    panelClass: 'pack-application-modal',
    body: '<p data-pack-application-summary role="status">正在查看数据包…</p>'
      + (port.mode === 'session-only' ? '<p>这是临时会话；更改不会写入正式游戏存档。</p>' : '')
      + '<ol class="pack-application-list" aria-label="这次使用的数据包顺序" data-pack-application-states></ol>'
      + (versions.length ? '<details><summary>本次选择的历史内容</summary><ul data-adoption-author-versions></ul></details>' : '')
      + '<p data-pack-author-input hidden></p>'
      + '<details data-pack-application-options hidden><summary>其他选项</summary><div class="editor-actions">'
      + (port.preflight ? '<button type="button" class="mini-action" data-modal-action="preflight-datapack" disabled>先检查已保存的文件</button>' : '')
      + '<button type="button" class="mini-action" data-modal-action="review-datapack-new" disabled>'
      + (port.mode === 'formal' ? '不用当前进度，开始新游戏…' : '重新开始临时测试…')
      + '</button></div><p data-pack-preflight-status role="status" hidden></p></details>',
    footer: '<button type="button" class="modal-close">返回</button>'
      + '<button type="button" class="mini-action" data-modal-action="apply-datapack-saved" hidden disabled>只用已保存的文件</button>'
      + '<button type="button" class="primary-button" data-modal-action="apply-datapack" disabled>应用到游戏</button>',
    onAction: action => {
      if (!dialog.isConnected || !states || inspecting || !nav.confirmCurrent()) return;
      if (action === 'preflight-datapack' && port.preflight) {
        const latest = confirmedSelection();
        if (!latest) { notifyStale(); return; }
        const status = dialog.querySelector<HTMLElement>('[data-pack-preflight-status]')!;
        inspecting = true;
        reflect();
        status.hidden = false;
        status.textContent = '正在检查。游戏和文件都不会改变。';
        void port.preflight(latest.draft, states.flatMap(row => row.savedStamp ? [row.savedStamp] : [])).then(result => {
          if (dialog.isConnected && nav.confirmCurrent()) {
            status.textContent = result.ok ? '检查通过。还没有应用到游戏。' : '已保存的文件未通过检查：' + result.message;
          }
        }, error => {
          if (dialog.isConnected && nav.confirmCurrent()) status.textContent = '没能检查文件：' + String(error);
        }).finally(() => { inspecting = false; if (dialog.isConnected) reflect(); });
      } else if (action === 'apply-datapack' && canApply) void run(mainSaves || useSessionFiles, false);
      else if (action === 'apply-datapack-saved' && canUseOnlySaved) void run(false, false);
      else if (action === 'review-datapack-new') reviewNewGame();
    },
  });
  const button = (action: string) => dialog.querySelector<HTMLButtonElement>('[data-modal-action="' + action + '"]');
  const reflect = () => {
    const apply = button('apply-datapack')!;
    const saved = button('apply-datapack-saved')!;
    const check = button('preflight-datapack');
    const newGame = button('review-datapack-new');
    const available = !!states && !inspecting;
    apply.disabled = !available || !canApply;
    saved.hidden = !canUseOnlySaved;
    saved.disabled = !available || saved.hidden;
    if (check) check.disabled = !available;
    if (newGame) newGame.disabled = !available || showLocal || savingConflict;
  };
  dialog.querySelector('[data-adoption-author-versions]')?.replaceChildren(...versions.map(choice => {
    const item = document.createElement('li');
    const row = choice.kind === 'ready' ? choice.value as { name?: unknown; openingTitle?: unknown; title?: unknown } | null : null;
    const name = [row?.name, row?.openingTitle, row?.title].find(value => typeof value === 'string' && value.trim());
    item.textContent = (name ?? choice.key.id) + ' · ' + (choice.mode === 'baseline' ? '上一大版本' : '上次可运行')
      + (choice.kind === 'unavailable' ? '（暂时无法读取）' : '');
    return item;
  }));
  const summary = dialog.querySelector('[data-pack-application-summary]')!;
  const options = dialog.querySelector<HTMLElement>('[data-pack-application-options]');
  const nameOf = (id: string) => catalog.get(id)?.name ?? running?.find(row => row.packRecordId === id)?.name ?? id;
  void packs.readPackWorkStates(ordered).then(rows => {
    if (!dialog.isConnected || !nav.confirmCurrent()) return;
    const byId = new Map(rows.map(row => [row.recordId, row]));
    if (!confirmedSelection() || ordered.length !== enabled.size || ordered.some(id => !byId.has(id))) {
      summary.textContent = '数据包名单刚刚变了，请返回后重新查看。';
      return;
    }
    states = ordered.map(id => byId.get(id)!);
    const temporary = running?.some(row => row.temporary) ?? false;
    const changes = removed.length > 0 || added.length > 0 || !sameRelativeOrder || temporary
      || states.some(row => row.running && row.running.name !== row.name);
    const hasDirtyFiles = states.some(row => row.hasUnsavedInput || row.saveStatus === 'checking');
    const hasSavedChanges = states.some(row => row.editing && row.savedRevision !== row.runningRevision);
    savingConflict = states.some(row => row.saveStatus === 'conflict');
    // Temporary editor adapters without a durable author stamp can only prepare
    // their currently attached work files through the existing workspace path.
    useSessionFiles = port.mode === 'session-only'
      && states.some(row => row.editing && row.workingRevision !== undefined && !row.savedStamp);
    mainSaves = hasDirtyFiles && !showLocal;
    // Known identical membership/order and author heads are only a UI hint.
    // Keep the Runtime's real identity/receipt check whenever a change is offered.
    const savedChanges = changes || hasSavedChanges || versions.length > 0
      || !formal || !running || ctrl.configuration.read()?.validation?.ok === false;
    canApply = !savingConflict && !(useSessionFiles && showLocal) && (savedChanges || mainSaves);
    canUseOnlySaved = !savingConflict && !useSessionFiles && savedChanges && mainSaves;
    const list = dialog.querySelector('[data-pack-application-states]')!;
    list.replaceChildren(...states.map(row => {
      const li = document.createElement('li');
      const name = document.createElement('strong');
      name.textContent = row.name;
      li.append(name);
      const status = [added.includes(row.recordId) ? '将启用' : '', packWorkSummary(row)].filter(Boolean).join(' · ');
      if (status) {
        const note = document.createElement('small');
        note.textContent = status;
        li.append(note);
      }
      return li;
    }));
    const planned = [
      added.length ? '加入 ' + added.map(nameOf).join('、') : '',
      removed.length ? '停用 ' + removed.map(nameOf).join('、') : '',
      !sameRelativeOrder ? '调整加载顺序' : '',
      temporary ? '改用正式数据包，不再使用临时内容' : '',
    ].filter(Boolean);
    const changeList = planned.length < 2 ? planned[0] : planned.slice(0, -1).join('，') + '，并' + planned[planned.length - 1];
    summary.textContent = savingConflict ? '有文件保存冲突。处理后再应用，游戏目前不变。'
      : useSessionFiles && showLocal ? '先返回处理未提交的输入。当前测试没有改变。'
        : !canApply ? '没有要应用的改动。游戏会继续使用当前的数据包。'
        : changeList ? '这次会' + changeList + '。接着当前进度玩。'
          : '数据包名单不变。应用后接着当前进度玩。';
    const author = dialog.querySelector<HTMLElement>('[data-pack-author-input]')!;
    author.hidden = !showLocal && !hasDirtyFiles;
    author.textContent = showLocal ? '还有未提交的输入，只留在本页，不会用于这次应用。想一起更新，先返回编辑并保存。'
      : hasDirtyFiles ? (canUseOnlySaved ? '有文件还没保存。可以一并保存，也可以只使用已保存的文件。'
        : '有文件还没保存。保存并应用后，游戏才会用到这些改动。') : '';
    const apply = button('apply-datapack')!;
    apply.textContent = mainSaves ? (nav.returnOnSuccess ? '保存文件，应用后返回' : '保存文件并应用')
      : canApply && showLocal ? '应用已保存的文件' : nav.returnOnSuccess ? '应用后返回' : '应用到游戏';
    if (options) options.hidden = false;
    reflect();
  }, error => {
    if (dialog.isConnected && nav.confirmCurrent()) summary.textContent = '暂时读不到数据包。没有改动游戏：' + String(error);
  });
}
