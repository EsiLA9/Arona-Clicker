import type { EditorExplorerNode } from './editor-explorer-nodes';
import {configPaths,validateEntityFile} from '../../data-services/datapack/entity-file-layout';
import {editableWorkingFile, workingFileText, type PackWorkingCopies, type PackWorkingCopy} from '../../data-services/datapack/working-copy';
import {isAuthorControl} from '../../data-services/datapack/author-organization';
import type { PackCatalogReadModel } from '../../arona-clicker/contracts/runtime/runtime';
import type {UIController} from '../controller/controller';
import type {UIContext} from '../runtime/context';
import type {WorkbenchToolProvider} from './editor-workbench';
import {createEditorWorkspaceColumn} from './editor-workspace-frame';
import {entityRoute} from './entity-routes';
import type {documentSeed} from './entity-document';

type Setting = keyof typeof configPaths;
export function readSetting(copy:PackWorkingCopy,key:Setting) {
  const found = copy.baseline.flatMap(file => {
    if (!editableWorkingFile(file.path) || isAuthorControl(file.path)
      || copy.entityFileMod && file.path !== configPaths[key]) return [];
    const doc = JSON.parse(workingFileText(copy,file));
    return doc && Object.prototype.hasOwnProperty.call(doc,key) ? [{path:file.path,doc,value:doc[key]}] : [];
  });
  if (found.length > 1) throw new Error('配置存在多个来源。');
  return found[0] ?? {path:configPaths[key],doc:{},value:undefined};
}

export function writeSetting(copies:PackWorkingCopies,id:string,key:Setting,path:string,original:unknown,text:string) {
  const copy = copies.get(id);
  if (!copy) throw new Error('工作副本不可用。');
  const current = readSetting(copy,key);
  if (current.path !== path || JSON.stringify(current.value) !== JSON.stringify(original)) throw new Error('配置已经变化，请重新核对。');
  const value = JSON.parse(text);
  if (!value || Array.isArray(value) || typeof value !== 'object') throw new Error('配置必须为对象。');
  const doc = {...current.doc,[key]:value};
  if (copy.entityFileMod) validateEntityFile(path,doc,copy.entityFileMod);
  if (original === undefined && (!copy.entityFileMod || copy.baseline.some(f=>f.path===path))) throw new Error('无法安全创建，请从源文件添加配置。');
  return copies.write(id,copy.revision,[{path,text:JSON.stringify(doc,null,2)+'\n',...(original===undefined?{create:true as const}:{})}]);
}

interface SettingDraft {id:string;key:Setting;path:string;original:unknown;text:string;savedText?:string;message:string}
function enabled(ctrl:UIController,id:string) {
  const query = ctrl.game as Partial<PackCatalogReadModel>;
  return !query.isPackInteractionBlocked?.() && query.getRunningPackSources?.().some(p=>p.packRecordId===id);
}

export function settingsPane(ctrl:UIController,ctx:UIContext,open:(seed:ReturnType<typeof documentSeed>)=>boolean) {
  const e = ctx.escapeHtml;
  const packs = (ctrl.game as Partial<PackCatalogReadModel>).getRunningPackSources?.() ?? [];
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
      return draft.text !== (draft.savedText ?? JSON.stringify(draft.original ?? {}, null, 2));
    },
    project(ctx,state){
      const draft=state.tool as SettingDraft;
      const e=ctx.escapeHtml;
      const columns=(['center','right'] as const).map(slot=>createEditorWorkspaceColumn(ctx,{
        slot,key:'settings-'+slot,hostId:'settings-'+slot,bindingKey:JSON.stringify([slot,draft.id,draft.key]),
        workspaceOwner:'editor-workbench',themeScope:slot+'.editor',title:slot==='center'?entityRoute(draft.key)!.label:'设置来源',
        content:slot==='right'?`<p>${e(draft.id)}</p><code>${e(draft.path)}</code>`:
          `<label class="story-editor-property">${draft.key}<textarea rows="18" data-setting-value>${e(draft.text)}</textarea></label>
          <button class="mini-action" data-save-setting>${draft.original===undefined?'未声明 · 创建配置':'保存配置'}</button>
          <p role="status">${e(draft.message)}</p>`,
        bind(root,signal){
          if(slot!=='center')return;
          root.addEventListener('input',event=>{
            if(event.target instanceof HTMLTextAreaElement)draft.text=event.target.value;
          },{signal});
          root.addEventListener('click',async event=>{
            if(!(event.target instanceof Element)||!event.target.closest('[data-save-setting]'))return;
            try {
              const copies=host().workbenchContentRuntime?.workingCopies;
              if(!copies||!enabled(host(),draft.id))throw new Error('来源已停用。');
              const next=writeSetting(copies,draft.id,draft.key,draft.path,draft.original,draft.text);
              draft.original=JSON.parse(draft.text);
              draft.savedText = draft.text;
              await copies.flush(next);
              draft.message='已保存 r'+next.revision;
            }catch(error){draft.message=String(error);}
            if(!signal.aborted)root.querySelector('[role=status]')!.textContent=draft.message;
          },{signal});
        },
      }));
      return {columns,commands:'',status:draft.id,canDuplicate:false};
    }};
}
