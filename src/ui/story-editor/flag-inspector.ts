import type { UIContext } from '../runtime/context-contracts';
import type { ModalManager } from '../interaction/modal';
import { currentDraft,editNodeFlag,type StoryDraft,type StoryEditorState,type StoryEditorTarget } from './model';
import { currentRelatedFlagCatalog } from './flag-catalog-view';
import { buildStoryFlagCatalog,flagImportKey,renameStoryCatalogFlag,storyFlagRenameUses } from './flag-catalog';
import { storyRelationsForView,relationEntry,storyRelationTarget } from './relations-model';
import { openLocalFlagNavi } from './local-flag-navi';

type FlagReveal={storyId:string;name:string;kind:string;renamed?:{scope:string;open:boolean}};
export interface FlagInspectorHost {
  readonly state:StoryEditorState;
  readonly root:HTMLElement;
  readonly modal:ModalManager;
  context():UIContext;
  inspectorBody():HTMLElement|null;
  writeBlocked():boolean;
  isOpen():boolean;
  refresh():void;
  closeRequiredDropdown():void;
  isWorkingClick(element:HTMLElement):boolean;
  workingDocument():StoryDraft['document']|undefined;
  setNaviOpen(open:boolean):void;
  navigate(source:StoryEditorTarget):void;
  revealNode(node:string):void;
  selectDocument(key:string):void;
}

/** The inspector owns ephemeral Flag selection and rename/reveal state.
 * Catalog facts are always computed from the selected author's current projection. */
export class StoryFlagInspector {
  private pending?:FlagReveal;
  constructor(private readonly host:FlagInspectorHost){}
  get hasReveal(){return this.pending!==undefined;}
  queueReveal(value:FlagReveal){this.pending=value;}
  discardReveal(){this.pending=undefined;}
  reveal(): void {
    const flag = this.pending;
    this.pending = undefined;
    if (!flag || this.host.state.target?.kind !== 'story' || this.host.state.target.id !== flag.storyId) return;
    const body = this.host.inspectorBody();
    if (!body) return;
    const rows = [...body.querySelectorAll<HTMLDetailsElement>('.story-editor-flag-item')].filter(row =>
      row.dataset.storyFlagName === flag.name && row.dataset.storyFlagKind === flag.kind
      && (flag.renamed ? row.dataset.storyFlagScope === flag.renamed.scope
        : [...row.querySelectorAll<HTMLElement>('[data-editor-story-target]')].some(card => card.dataset.editorStoryTarget === flag.storyId)));
    for (const row of rows) row.open = flag.renamed?.open ?? true;
    if (flag.renamed) {
      rows[0]?.parentElement?.querySelector<HTMLButtonElement>('[data-story-flag-rename]')?.focus({ preventScroll: true });
      return;
    }
    const summary = rows[0]?.querySelector('summary');
    if (!summary) return;
    const bounds = body.getBoundingClientRect(), heading = summary.getBoundingClientRect();
    if (heading.top < bounds.top || heading.bottom > bounds.bottom) body.scrollTop += heading.top - bounds.top;
  }

  clearFlagTableDrop(row:HTMLElement):void{
    row.classList.remove('is-drop-target', 'is-drop-invalid');
    delete row.dataset.storyFlagDropStatus;
    row.querySelector('summary')?.removeAttribute('data-drop-label');
  }

  openRename(slot: HTMLElement): void {
    const owner = currentDraft(this.host.state);
    const row = slot.parentElement?.querySelector<HTMLDetailsElement>('.story-editor-flag-item');
    if (!owner || !row || this.host.writeBlocked()) return;
    const { storyFlagName: name, storyFlagKind: kind, storyFlagScope: scope } = row.dataset;
    if (!name || !kind || !scope) return;
    const ctx = this.host.context();
    const catalog = () => currentRelatedFlagCatalog(this.host.context(), this.host.state);
    const { locations, external } = storyFlagRenameUses(catalog(), owner.document.id, kind, name, scope, owner.packSource?.packRecordId ?? owner.targetPackId);
    if (!locations.length) return;
    for (const form of this.host.root.querySelectorAll('.story-editor-flag-rename-form')) form.remove();
    const externalCount = new Set(external.map(use => JSON.stringify(use.source))).size;
    const form=slot.ownerDocument.createElement('form');
    form.className = 'story-editor-flag-rename-form';
    form.innerHTML = `<label class="editor-author-property">新 Flag ID<input data-story-flag-rename-input value="${ctx.escapeHtml(name)}" autocomplete="off"></label>
      <p>将更新本篇 ${locations.length} 处。${externalCount ? `已发现 ${externalCount} 个外部 Story／Entry 仍引用旧名。` : '查阅范围外可能还有引用。'}外部引用可能因此失效。</p>
      <p class="editor-author-error" role="alert" hidden></p>
      <div><button type="button" class="mini-action" data-story-flag-rename-cancel>取消</button><button type="submit" class="mini-action">确认重命名</button></div>`;
    const input = form.querySelector('input')!;
    form.addEventListener('submit', event => {
      event.preventDefault();
      if (!form.isConnected||!this.host.root.contains(form)||this.host.state.target?.kind !== 'story' || this.host.state.target.id !== owner.document.id || currentDraft(this.host.state) !== owner || this.host.writeBlocked()) return;
      const next = input.value.trim();
      const error = renameStoryCatalogFlag(owner, catalog(), kind, name, scope, next);
      if (error) {
        const message = form.querySelector<HTMLElement>('[role="alert"]')!;
        message.textContent = error; message.hidden = false; input.focus();
        return;
      }
      form.remove();
      if (next === name) {
        slot.querySelector<HTMLButtonElement>('[data-story-flag-rename]')?.focus({ preventScroll: true });
        return;
      }
      this.host.state.error = null;
      this.pending = { storyId: owner.document.id, name: next, kind, renamed: { scope, open: row.open } };
      this.host.refresh();
    });
    form.addEventListener('keydown', event => {
      if (event.key === 'Escape') {
        event.stopPropagation();
        form.querySelector<HTMLButtonElement>('[data-story-flag-rename-cancel]')?.click();
      }
    });
    slot.append(form);
    input.focus(); input.select();
  }

  openNavi(input: HTMLInputElement, includeInternal: boolean): void {
    this.host.closeRequiredDropdown();
    const target = this.host.state.target;
    const fileNode = () => this.host.isWorkingClick(input);
    if (!target || this.host.writeBlocked() && !fileNode()) return;
    const nodeId = this.host.state.selectedNodeId;
    const catalog = () => {
      const draft = currentDraft(this.host.state);
      const workingDocument=fileNode()?this.host.workingDocument():undefined;
      const projected=draft&&workingDocument?{...draft,document:workingDocument}:undefined;
      const state = projected ? { ...this.host.state, drafts: this.host.state.drafts.map(item => item === draft ? projected : item),
        prototypeDocument: this.host.state.prototypeDocument === draft ? projected : this.host.state.prototypeDocument } : this.host.state;
      return buildStoryFlagCatalog(state, storyRelationsForView(this.host.context(), state), storyRelationTarget(state, target));
    };
    const live = () => this.host.isOpen() && input.isConnected && !input.disabled && !input.readOnly && (!this.host.writeBlocked() || fileNode())
      && this.host.state.target?.kind === target.kind && this.host.state.target.id === target.id && this.host.state.selectedNodeId === nodeId;
    this.host.setNaviOpen(true);
    openLocalFlagNavi(this.host.modal,this.host.context(),catalog(),{
      current:input.value,includeInternal,
      close:()=>{ this.host.setNaviOpen(false); if (input.isConnected) input.focus({preventScroll:true}); },
      select:(name,scope)=>{
        if (!live()) { this.host.modal.close(); return; }
        if (!catalog().uses.some(use=>use.kind==='local' && use.name===name && use.scope===scope && (includeInternal || use.available))) return;
        this.host.modal.close();
        input.value = name;
        if (input.dataset.editorField==='local-flag-name') {
          // Selecting an existing writer name is a field assignment, not a cascading rename.
          editNodeFlag(this.host.state,'local-flag-name',name); this.host.refresh();
        } else input.dispatchEvent(new Event('input',{bubbles:true}));
      },
      navigate:(source,sourceNode)=>{
        this.host.modal.close();
        this.host.navigate(source);
        if (source.kind==='story' && currentDraft(this.host.state)?.document.id===source.id && sourceNode && currentDraft(this.host.state)!.document.nodes.some(node=>node.id===sourceNode)) {
          this.host.state.inspectorView='node'; this.host.state.selectedNodeId=sourceNode; this.host.revealNode(sourceNode);
        }
        this.host.refresh();
      },
    });
  }
  confirmImport(key: string): void {
    const owner = currentDraft(this.host.state);
    if (!owner || this.host.writeBlocked()) return;
    const relations = storyRelationsForView(this.host.context(), this.host.state);
    const boundary = buildStoryFlagCatalog(this.host.state, relations, storyRelationTarget(this.host.state, { kind: 'story', id: owner.document.id }),true).boundaries.find(item => item.key === key);
    if (!boundary || boundary.missing) return;
    const entry = relationEntry(relations, boundary.call.to)!;
    const name = entry.openingTitle || entry.id;
    this.host.modal.open({ appearance: 'editor', title: '获取 Entry 的 flag 信息', body: `<p>是否将“${this.host.context().escapeHtml(name)}”涉及的 flag 纳入当前故事的清单？内部局部标记仍属于该 Entry，不会自动添加到回传白名单。</p>`,
      footer: '<button type="button" class="mini-action" data-modal-action="flag-import-no">不获取</button><button type="button" class="mini-action" data-modal-action="flag-import-yes">获取信息</button>',
      onAction: action => {
        if (!['flag-import-no', 'flag-import-yes'].includes(action) || currentDraft(this.host.state)!==owner||this.host.writeBlocked()||!this.host.isOpen())return;
        // Materialize the source draft so action-row identities survive edits and reloads.
        const previousTarget = this.host.state.target;
        const previousNode = this.host.state.selectedNodeId;
        const previousGap = this.host.state.insertionBeforeNodeId;
        if (boundary.call.from.kind === 'story' && !this.host.state.drafts.some(draft => draft.document.id === boundary.call.from.id)) this.host.selectDocument(`source:${boundary.call.from.id}`);
        this.host.state.target = previousTarget; this.host.state.selectedNodeId = previousNode; this.host.state.insertionBeforeNodeId = previousGap;
        const stableKey = flagImportKey(this.host.state, relations, boundary.call);
        owner.flagImports ??= {};
        owner.flagImports[stableKey] = action === 'flag-import-yes'; owner.dirty = true;
        const source = this.host.state.drafts.find(draft => draft.document.id === boundary.call.from.id);
        if (source) source.dirty = true;
        this.host.state.notice = '已调整本次查看的 flag 信息；没有写入作者工作文件。';
        this.host.modal.close(); this.host.refresh();
      } });
  }
}
