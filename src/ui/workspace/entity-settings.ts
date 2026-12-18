import type { EditorExplorerNode } from './editor-explorer-nodes';
import {configPaths} from '../../data-services/datapack/entity-file-layout';
import {readSetting, writeSetting, type Setting} from '../../data-services/datapack/entity-setting-working';
import type { PackCatalogReadModel } from '../../arona-clicker/contracts/runtime/runtime';
import type {UIController} from '../controller/controller';
import type {UIContext} from '../runtime/context';
import type {WorkbenchToolProvider} from './editor-workbench';
import {createEditorWorkspaceColumn} from './editor-workspace-frame';
import {entityRoute} from './entity-routes';
import type {documentSeed} from './entity-document';
import { openPackWorkingFile } from './pack-working-files';

interface SettingDraft {id:string;key:Setting;path:string;original:unknown;text:string;savedText?:string;message:string;receipt?:symbol}
const settingField = (ctx: UIContext, key: Setting, text: string, readOnly = false) =>
  `<label class="editor-author-property">${key}<textarea rows="18" data-setting-value${readOnly ? ' readonly' : ''}>${ctx.escapeHtml(text)}</textarea></label>`;
const pending = (draft: SettingDraft) => draft.text !== (draft.savedText ?? JSON.stringify(draft.original ?? {}, null, 2));
function enabled(ctrl:UIController,id:string) {
  const query = ctrl.host.packs;
  return !query.isPackInteractionBlocked?.() && Boolean(query.getRunningPackSources?.().some(p=>p.packRecordId===id));
}

export function settingsPane(ctrl:UIController,ctx:UIContext,open:(seed:ReturnType<typeof documentSeed>)=>boolean) {
  const e = ctx.escapeHtml;
  const packs = ctrl.host.packs.getRunningPackSources?.() ?? [];
  const positions:EditorExplorerNode[]=[];
  for (const pack of packs.filter(p=>ctrl.workbenchContentRuntime?.workingCopies.owns(p.packRecordId))) {
    const id=pack.packRecordId;
    const parentKey='settings:'+id;
    positions.push({placementKey:parentKey,label:pack.name,folder:{},searchableText:[pack.name,id],
      presentation:{auxiliaryLabel:id}});
    for (const key of Object.keys(configPaths) as Setting[]) {
      const label=entityRoute(key)!.label;
      positions.push({placementKey:JSON.stringify(['setting',id,key]),parentKey,label,
        searchableText:[label,key,id,pack.name],presentation:{setting:{record:id,key}},
        select:()=>{
        if (!enabled(ctrl,id)) return ctrl.toast.show('来源包已停用。','error');
        const copy=ctrl.workbenchContentRuntime?.workingCopies.get(id);
        if (!copy) return;
        try {
          const {value,path}=readSetting(copy,key);
          const tool:SettingDraft={id,key,path,original:value,text:JSON.stringify(value ?? {},null,2),message:''};
          open({kind:'tool',providerKey:'entity-settings',reuseKey:JSON.stringify([id,key]),state:{tool},
            presentation:{title:entityRoute(key)!.label+' · '+id}});
        } catch(error){ctrl.toast.show(e(String(error)),'error');}
        }});
    }
  }
  return {pane:{key:'settings',title:'包级设置',scrollKey:'settings',listKey:'settings',
    tree:{positions,options:{defaultExpanded:()=>true},emptyMessage:'暂无已加载的编辑包。',noMatchMessage:'无匹配设置。'}},
    choices:[{value:'settings',label:'包级设置'}]};
}

export function settingsTool(host:()=>UIController):WorkbenchToolProvider {
  return {id:'entity-settings',documentOnly:true,name:'包级设置',icon:'',create(){throw new Error('请选择来源包。');},
    hasPendingInput(state) {
      const draft = state.tool as SettingDraft;
      return pending(draft);
    },
    fileVersions(_ctx,state) {
      const ctrl = host();
      const draft = state.tool as SettingDraft;
      const runtime = ctrl.workbenchContentRuntime;
      const copy = runtime?.workingCopies.get(draft.id);
      if (!runtime || !copy || !enabled(ctrl,draft.id)) return;
      const revision = ctrl.host.packs.getRunningPackRevision?.();
      const same = () => enabled(ctrl,draft.id) && ctrl.host.packs.getRunningPackRevision?.() === revision
        && ctrl.workbenchContentRuntime === runtime;
      try {
        const source = readSetting(copy,draft.key);
        if (source.value === undefined || source.path !== draft.path) return;
        return { runtime, copy, path: source.path, isCurrent: same,
          renderReadOnly: (ctx, history) => {
            const value = history.value?.[draft.key];
            if (value === undefined) throw new Error('这份历史文件没有该配置。');
            return settingField(ctx, draft.key, JSON.stringify(value, null, 2), true);
          },
          replacementBlocked: () => pending(draft) ? '此页有未提交的包级设置输入。请先保存或处理输入。' : undefined,
          onChanged: next => {
            const receipt = draft.receipt = Symbol();
            const active = ctrl.captureActiveWorkbenchView();
            try {
              const updated = readSetting(next,draft.key);
              draft.path = updated.path;
              draft.original = updated.value;
              draft.savedText = draft.text = JSON.stringify(updated.value ?? {},null,2);
              draft.message = '已替换工作文件，正在保存。';
            } catch { draft.message = '已替换工作文件，请在文件编辑器核对配置。'; }
            ctrl.render();
            void runtime.workingCopies.flush(next).then(() => {
              if (draft.receipt !== receipt || !same() || pending(draft)) return;
              draft.message = '已保存 r' + next.revision;
              if (active()) ctrl.render();
            }, error => {
              if (draft.receipt !== receipt) return;
              draft.message = '包级设置保存失败：' + String(error);
              if (active()) ctrl.render();
            });
          } };
      } catch { return; }
    },
    project(ctx,state,_slots,fileView){
      const draft=state.tool as SettingDraft;
      const e=ctx.escapeHtml;
      const historical = fileView?.historical;
      const value = historical?.document?.value?.[draft.key];
      const canWrite = () => !historical && (fileView?.canWrite() ?? true);
      const versionLabel = historical?.source === 'baseline' ? '上一大版本 · 只读' : '上次可运行 · 只读';
      const columns=(['center','right'] as const).map(slot=>createEditorWorkspaceColumn(ctx,{
        slot,key:'settings-'+slot,hostId:'settings-'+slot,bindingKey:JSON.stringify([slot,draft.id,draft.key,fileView?.generation]),
        workspaceOwner:'editor-workbench',themeScope:slot+'.editor',title:slot==='center'?entityRoute(draft.key)!.label:'设置来源',
        content:slot==='right'?`<p>${e(draft.id)}</p><code>${e(historical?.path ?? draft.path)}</code>${historical ? '<p>' + versionLabel + '</p>' : ''}`:
          `${settingField(ctx, draft.key, historical ? value === undefined ? '' : JSON.stringify(value,null,2) : draft.text, Boolean(historical))}
          <button class="mini-action" data-setting-file${historical?' disabled':''}>打开源文件</button>
          <button class="mini-action" data-save-setting${historical?' disabled':''}>${draft.original===undefined&&!historical?'未声明 · 创建配置':'保存配置'}</button>
          <p role="status">${e(historical ? historical.document && value === undefined ? '这份历史文件没有该配置。' : versionLabel : draft.message)}</p>`,
        bind(root,signal){
          if(slot!=='center'||historical)return;
          root.addEventListener('input',event=>{
            if(canWrite() && event.target instanceof HTMLTextAreaElement)draft.text=event.target.value;
          },{signal});
          root.addEventListener('click',async event=>{
            if(!(event.target instanceof Element)||!canWrite())return;
            if(event.target.closest('[data-setting-file]')) {
              const ctrl = host();
              const runtime = ctrl.workbenchContentRuntime;
              const current = ctrl.captureActiveWorkbenchView();
              const copy = runtime?.workingCopies.get(draft.id);
              if (copy?.baseline.some(file => file.path === draft.path) && runtime) {
                openPackWorkingFile(ctrl,runtime,draft.id,draft.path,() => canWrite() && current() && enabled(ctrl,draft.id));
              } else ctrl.toast.show('当前设置还没有可打开的源文件。','error');
              return;
            }
            if(!event.target.closest('[data-save-setting]'))return;
            const ctrl = host();
            const current = ctrl.captureActiveWorkbenchView();
            const created = draft.original === undefined;
            const receipt = draft.receipt = Symbol();
            try {
              const copies=ctrl.workbenchContentRuntime?.workingCopies;
              if(!copies||!enabled(ctrl,draft.id))throw new Error('来源已停用。');
              const next=writeSetting(copies,draft.id,draft.key,draft.path,draft.original,draft.text);
              draft.original=JSON.parse(draft.text);
              draft.savedText = draft.text;
              await copies.flush(next);
              if (draft.receipt !== receipt) return;
              if (!pending(draft)) draft.message='已保存 r'+next.revision;
              // The first real source makes the version group part of this document's chrome.
              if (created && canWrite() && !signal.aborted && current()) { ctrl.render(); return; }
            }catch(error){
              if (draft.receipt !== receipt) return;
              draft.message=String(error);
            }
            if(!signal.aborted&&canWrite())root.querySelector('[role=status]')!.textContent=draft.message;
          },{signal});
        },
      }));
      return {columns,commands:'',status:draft.id,canDuplicate:false};
    }};
}
