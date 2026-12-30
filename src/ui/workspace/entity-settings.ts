import type { EditorExplorerNode } from './editor-explorer-nodes';
import {configPaths} from '../../data-services/datapack/entity-file-layout';
import {readSetting, type Setting} from '../../data-services/datapack/entity-setting-working';
import {changeSettingMember} from '../../data-services/datapack/working-members';
import type {PackWorkingCopy} from '../../data-services/datapack/working-copy-contract';
import { contentIdForDeclaration } from '../../data-services/authoring/content-id';
import type { EntityWorkbenchActions } from './entity-sources';
import type {UIContext} from '../runtime/context';
import { authorPackAvailable, editorPackSources } from './runtime-pack-source';
import type {WorkbenchToolProvider} from './editor-workbench';
import {createEditorWorkspaceColumn} from './editor-workspace-frame';
import {entityRoute} from './entity-routes';
import type {documentSeed} from './entity-document';
import { openPackWorkingFile } from './pack-working-files';
import { browsePackHint,currentBrowsePack,noteBrowseSource,withBrowsePackHint,rememberedBrowsePack } from './runtime-pack-source';
import {neoDocumentColumns} from './neo-document-columns';
import {neoAction,neoValue} from '../components/shared/neo-controls';
import {renderNeoSettingFields,settingChangeFromControl} from './neo-setting-fields';
import {authorWorldAssetChoices} from './neo-world-service-rows';
import {AuthorViewSave,authorViewSaveLabel} from './author-view-save';
import {AuthorLocalInput,bindAuthorLocalInput} from './author-local-input';

interface SettingDraft {id:string;key:Setting;path:string;invalid:Map<string,string>;invalidCopy?:PackWorkingCopy;localInput?:AuthorLocalInput;message:string;receipt?:symbol;accepted?:PackWorkingCopy;save?:AuthorViewSave}
const pending = (draft: SettingDraft) => draft.invalid.size>0||!!draft.localInput?.pending;
function enabled(ctrl:EntityWorkbenchActions,id:string) {
  const query = ctrl.packs;
  return authorPackAvailable(query,id) && Boolean(ctrl.runtime?.workingCopies.owns(id));
}

export function settingDocumentSeed(ctrl:EntityWorkbenchActions, id:string, key:Setting) {
  if (!enabled(ctrl,id)) return;
  const copy=ctrl.runtime?.workingCopies.get(id);
  if (!copy) return;
  try {
    const {path}=readSetting(copy,key);
    const tool:SettingDraft={id,key,path,invalid:new Map(),message:''};
    return withBrowsePackHint({ kind:'tool' as const, providerKey:'entity-settings',reuseKey:JSON.stringify([id,key]),state:{tool},
      presentation:{title:entityRoute(key)!.label} },browsePackHint(ctrl.packs,id),key,key);
  } catch (error) { ctrl.files.toast(String(error),'error'); }
}

export function settingsPane(ctrl:EntityWorkbenchActions,ctx:UIContext,open:(seed:ReturnType<typeof documentSeed>)=>boolean) {
  const packs = editorPackSources(ctrl.packs);
  const positions:EditorExplorerNode[]=[];
  for (const pack of packs.filter(p=>ctrl.runtime?.workingCopies.owns(p.packRecordId))) {
    const id=pack.packRecordId;
    const parentKey='settings:'+id;
    positions.push({placementKey:parentKey,label:pack.name,folder:{},searchableText:[pack.name,id],
      presentation:{auxiliaryLabel:id}});
    for (const key of Object.keys(configPaths) as Setting[]) {
      // Extras is a package-owned extension file, not a fourth typed singleton.
      if(key==='extras'){
        try{const copy=ctrl.runtime?.workingCopies.get(id);if(!copy||readSetting(copy,key).value===undefined)continue;}
        catch{continue;}
      }
      const label=entityRoute(key)!.label;
      positions.push({placementKey:JSON.stringify(['setting',id,key]),parentKey,label,
        searchableText:[label,key,id,pack.name],presentation:{setting:{record:id,key}},
        select:()=>{
          if (!ctrl.files.openDeclaration(id,key,key)) {
            const seed = settingDocumentSeed(ctrl,id,key);
            if (seed) open(seed);
          }
        }});
    }
  }
  return {pane:{key:'settings',title:'包级设置',scrollKey:'settings',listKey:'settings',
    tree:{positions,options:{defaultExpanded:()=>true},emptyMessage:'暂无已加载的编辑包。',noMatchMessage:'无匹配设置。'}},
    choices:[{value:'settings',label:'包级设置'}]};
}

export function settingsTool(host:()=>EntityWorkbenchActions):WorkbenchToolProvider {
  return {id:'entity-settings',documentOnly:true,name:'包级设置',icon:'',create(){throw new Error('请选择来源包。');},
    supportsNeo:()=>true,
    describeRecord(instance) {
      const { id, key } = (instance.state as { tool: SettingDraft }).tool;
      return [id,key,instance.packHint?.modName??'',instance.packHint?.version??'',instance.packHint?.digest??''];
    },
    restoreRecord([id,key,mod,version,digest]) {
      if(!id||!Object.prototype.hasOwnProperty.call(configPaths,key))return;
      const ctrl=host(),current=currentBrowsePack(ctrl.packs,id,mod);
      const seed=settingDocumentSeed(ctrl,current?.recordId??id,key as Setting);
      return seed&&noteBrowseSource(seed,rememberedBrowsePack(ctrl.packs,id,mod,version,digest));
    },
    hasPendingInput(state,recordId) {
      const draft = state.tool as SettingDraft;
      return (!recordId||recordId===draft.id)&&pending(draft);
    },
    hasComposingInput: state => !!(state.tool as SettingDraft).localInput?.composing,
    closePlan(state){
      const draft=state.tool as SettingDraft,copies=host().runtime?.workingCopies,copy=copies?.get(draft.id);
      if(!copies||!copy)return;
      const save=draft.save??=new AuthorViewSave(copies);
      const localInput=pending(draft);
      if(!localInput&&(!draft.accepted||draft.accepted!==copy||['saved','fenced','superseded'].includes(save.state(copy).kind)))return;
      return {localInput,save:async observer=>{
        if(pending(draft))throw new Error('请先修正或放弃不能接受的输入。');
        if(!enabled(host(),draft.id)||copies.get(draft.id)!==copy)throw new Error('原配置来源已变化。');
        return ['failed','checking'].includes(save.state(copy).kind)?save.retry(copy,observer):save.save(copy,observer);
      },cancelWait:()=>save.invalidate()};
    },
    dispose(state){(state.tool as SettingDraft).save?.dispose();},
    fileVersions(_ctx,state) {
      const ctrl = host();
      const draft = state.tool as SettingDraft;
      const runtime = ctrl.runtime;
      const copy = runtime?.workingCopies.get(draft.id);
      if (!runtime || !copy || !enabled(ctrl,draft.id)) return;
      const same = () => enabled(ctrl,draft.id) && runtime.workingCopies.get(draft.id)===copy && ctrl.runtime === runtime;
      try {
        const source = readSetting(copy,draft.key);
        if (source.value === undefined || source.path !== draft.path) return;
        const mod = editorPackSources(ctrl.packs).find(pack => pack.packRecordId === draft.id)?.modName;
        const contentId = contentIdForDeclaration(mod, { table:draft.key, key:draft.key, value:source.value });
        if (!contentId) return;
        return { runtime, copy, path: source.path, isCurrent: same, contentId, contentValue:source.value,
          declarationRestoreBlocked: () => pending(draft) ? '请先保存或处理此页还没有提交的设置文本。' : undefined,
          replacementBlocked: () => pending(draft) ? '此页有未提交的包级设置输入。请先保存或处理输入。' : undefined,
          onChanged: next => {
            draft.receipt = Symbol();
            try {
              const updated = readSetting(next,draft.key);
              draft.path = updated.path;
              draft.invalid.clear();
              draft.invalidCopy=undefined;
              draft.accepted=next;
              draft.message = '已替换此设置，未采用到当前游戏。';
            } catch { draft.message = '已替换设置，请在文件工具核对。'; }
            ctrl.files.refresh();
          } };
      } catch { return; }
    },
    project(ctx,state,_slots,fileView){
      const draft=state.tool as SettingDraft, ctrl=host(), copies=ctrl.runtime?.workingCopies;
      const e=ctx.escapeHtml, copy=copies?.get(draft.id);
      const historical = fileView?.declaration?.mode !== 'current' ? fileView?.declaration : undefined;
      let source:ReturnType<typeof readSetting>|undefined;
      try{if(copy)source=readSetting(copy,draft.key);}catch(error){draft.message=String(error);}
      if(source)draft.path=source.path;
      const value=historical?historical.value:source?.value;
      const canWrite=()=>!historical&&!!copies&&!!copy&&ctrl.canWriteDocument(state)&&enabled(ctrl,draft.id)&&copies.get(draft.id)===copy;
      const readOnly=!!historical||!copy||!source||!enabled(ctrl,draft.id);
      const versionLabel=historical?.mode==='baseline'?'上一大版本 · 只读':historical?'上次可运行 · 只读':'当前工作副本';
      const choices=authorWorldAssetChoices(ctrl.index(),draft.id)('item').map(i=>({id:i.value,label:i.label,disabled:i.disabled}));
      const create=(slot:'center'|'right')=>createEditorWorkspaceColumn(ctx,{
        slot,key:'settings-'+slot,hostId:'settings-'+slot,bindingKey:JSON.stringify([slot,draft.id,draft.key,fileView?.generation,copy?.revision]),
        workspaceOwner:'editor-workbench',themeScope:slot+'.editor',title:slot==='center'?entityRoute(draft.key)!.label:'配置来源',content:'',
      });
      const label=entityRoute(draft.key)!.label;
      const save=copy&&copies?(draft.save??=new AuthorViewSave(copies)):undefined;
      const saveState=save&&copy?save.state(copy):undefined;
      const status=historical?historical.unavailable?.message??versionLabel:draft.message|| (saveState?authorViewSaveLabel(saveState):'来源不可用');
      const retry=saveState&&['failed','checking','conflict'].includes(saveState.kind);
      const body=draft.key==='extras'?'<p>Extras 是整个数据包拥有的扩展声明。按文件管理，不建立虚假的实体 ID 或自动生成未知扩展字段。</p>':
        historical?.unavailable?'<p>'+e(historical.unavailable.message)+'</p>':renderNeoSettingFields(ctx,draft.key,value,readOnly,choices,historical?undefined:draft.invalid);
      const columns=neoDocumentColumns(ctx,{key:'setting:'+draft.id+':'+draft.key,
        center:{column:create('center'),label,viewportClass:'neo-fields',
          body:'<h3>'+e(label)+'</h3>'+body+
            (!readOnly?neoAction(ctx,'打开源文件','data-setting-file'):'')+
            (!readOnly&&retry?neoAction(ctx,'重试保存','data-save-setting'):'')+
            (!readOnly?neoAction(ctx,'放弃未完成输入','data-setting-discard'+(pending(draft)?'':' hidden')):'')+
            '<p role="status">'+e(status)+'</p>',
          bind(root,signal){
            if(readOnly||!copy||!copies)return;
            // Columns may bind while a candidate workbench is still preparing.
            // AuthorFileView guards the exact mounted document; capture navigation
            // only when a real input/save starts, not before the candidate commits.
            const current=()=>ctrl.captureView(true)();
            const active=()=>!signal.aborted&&current()&&canWrite();
            const local=draft.localInput??=new AuthorLocalInput();
            const witness=JSON.stringify([draft.id,draft.key,draft.path,copies.workingStamp(copy),copy.revision]);
            const fieldKey=(input:HTMLElement)=>input.closest<HTMLElement>('[data-editor-key]')?.dataset.editorKey?.replace(/^field:/,'');
            const report=(message:string)=>{draft.message=message;const el=root.querySelector('[role=status]');if(el)el.textContent=message;};
            const changed=(blocked=false)=>{const discard=root.querySelector<HTMLElement>('[data-setting-discard]');if(discard)discard.hidden=!pending(draft);report(blocked?'请先处理另一项输入。':pending(draft)?'存在未确认输入。':'');};
            const refreshLocalInput=bindAuthorLocalInput(root,signal,local,witness,control=>{
              const group=control.closest<HTMLElement>('[data-setting-gear-new]')?.dataset.settingGearNew;
              return group&&(control.hasAttribute('data-setting-new-item')||control.hasAttribute('data-setting-new-number'))?{group,key:control.hasAttribute('data-setting-new-item')?'item':'amount'}:undefined;
            },active,changed,()=>!draft.invalid.size);
            // The accepted write changes the capture's revision itself. The document
            // refresh checks actual active state, so it remains safe after that change.
            const refresh=()=>ctrl.updateDocument(state);
            const submit=async(next:PackWorkingCopy,retrying=false)=>{
              if(!save)return;
              const receipt=draft.receipt=Symbol();draft.accepted=next;
              const navigation=ctrl.captureView(true);
              const owns=()=>draft.receipt===receipt&&navigation()&&!signal.aborted&&copies.get(draft.id)===next;
              const result=await (retrying?save.retry(next,{current:owns,publish:r=>report(authorViewSaveLabel(r))}):
                save.save(next,{current:owns,publish:r=>report(authorViewSaveLabel(r))}));
              if(owns()){draft.message=authorViewSaveLabel(result);refresh();}
            };
            const release=save?.watchPending(copy,{current:active,publish:r=>{report(authorViewSaveLabel(r));if(r.kind!=='saving')refresh();}});
            signal.addEventListener('abort',()=>release?.(),{once:true});
            const handle=async(event:Event)=>{
              const input=event.target instanceof HTMLElement?event.target:undefined;if(!input||!active())return;
              const button=event.type==='click'?input.closest<HTMLButtonElement>('button'):undefined;
              if(event.type==='click'&&!button)return;
              if(button?.hasAttribute('data-setting-file')){
                if(ctrl.runtime&&source&&copy.baseline.some(file=>file.path===source!.path))openPackWorkingFile(ctrl.files,ctrl.runtime,draft.id,source.path,active);
                else report('当前设置尚无独立源文件。');return;
              }
              if(button?.hasAttribute('data-setting-discard')){if(local.composing)return report('请先完成输入法组字。');draft.invalid.clear();local.discard();draft.invalidCopy=undefined;draft.message='';refresh();return;}
              if(button?.hasAttribute('data-save-setting')){await submit(copy,true);return;}
              if(draft.key==='extras')return;
              if(local.composing)return;
              try{
                if(draft.invalidCopy&&draft.invalidCopy!==copy)throw new Error('源配置已经改变，请先放弃此前未完成的输入。');
                const change=settingChangeFromControl(button??input,draft.key,value);if(!change)return;
                const group=button?.dataset.settingGearAdd;
                if(!local.permits(group,witness))throw new Error('请先确认或放弃局部编辑，来源变化时不得覆盖。');
                const touched=fieldKey(input);
                if([...draft.invalid.keys()].some(key=>key!==touched))throw new Error('请先修正或放弃其他未完成输入。');
                const freshChoices=authorWorldAssetChoices(ctrl.index(),draft.id)('item').filter(i=>!i.disabled);
                const next=changeSettingMember(copies,copy,draft.key,change as never,{itemIds:new Set(freshChoices.map(i=>i.value))});
                if(group)local.accept(group);
                draft.invalid.clear();draft.invalidCopy=undefined;draft.message='';
                const saving=submit(next);refresh();await saving;
              }catch(error){
                if(input instanceof HTMLInputElement){const field=fieldKey(input);if(field){draft.invalid.set(field,input.value);draft.invalidCopy??=copy;}}
                report(String(error));
              }
            };
            root.addEventListener('input',event=>{
              const input=event.target;
              if(!active()||!(input instanceof HTMLInputElement)||input.hasAttribute('data-setting-new-number'))return;
              if(!local.permits(undefined,witness)&&!local.composing){input.value=input.defaultValue;changed(true);return;}
              const key=fieldKey(input);if(key){draft.invalid.set(key,input.value);draft.invalidCopy??=copy;changed();}
            },{signal});
            root.addEventListener('compositionstart',event=>{const t=event.target;if(active()&&t instanceof HTMLInputElement&&!t.hasAttribute('data-setting-new-number')&&local.permits(undefined,witness)){const key=fieldKey(t);if(key){local.begin('scalar',key);t.setAttribute('data-author-composing','');changed();}}},{signal});
            root.addEventListener('compositionend',event=>{const t=event.target;if(t instanceof HTMLInputElement){const key=fieldKey(t);if(key){local.end('scalar',key);if(!t.hasAttribute('data-setting-new-number'))t.removeAttribute('data-author-composing');changed();}}},{signal});
            signal.addEventListener('abort',()=>{root.querySelectorAll<HTMLInputElement>('input[data-author-composing]').forEach(t=>{const key=fieldKey(t);if(key)local.end('scalar',key);t.removeAttribute('data-author-composing');});},{once:true});
            root.addEventListener('change',event=>{void handle(event);},{signal});
            root.addEventListener('click',event=>{void handle(event);},{signal});
            return {afterContentUpdate:refreshLocalInput,dispose:()=>{}};
          }},
        right:{column:create('right'),label:'配置身份与来源',body:'<h3>来源</h3><div class="neo-fields">'+
          neoValue(ctx,'name','配置',label,'reference')+neoValue(ctx,'pack','所属数据包',draft.id,'reference')+
          neoValue(ctx,'source','文件',historical?.source?.path??draft.path,'reference')+
          neoValue(ctx,'version','版本',versionLabel,'reference')+'</div>'}});
      return {columns,status:draft.id,canDuplicate:false};
    }};
}
