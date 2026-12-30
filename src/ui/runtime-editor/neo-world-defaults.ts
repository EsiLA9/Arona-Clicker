import type {UIContext} from '../runtime/context';
import type {ModalManager} from '../interaction/modal';
import type {AuthorFileView,AuthorRelationRow} from '../workspace/author-view-contracts';
import {encodedTarget} from '../workspace/neo-author-relations';
import {neoRelationCard,neoRelationRow} from '../components/shared/neo-relation-card';
import {neoAction} from '../components/shared/neo-controls';
import {bindNaviChooser,naviMatches,renderNaviChooser,type NaviItem,type NaviChooserState,type NaviProvider} from '../components/shared/navi';
import type {EntitySources} from '../workspace/entity-sources';
import {worldDefaultIds,type WorldFields} from './world-edit-model';
import type {WorldEditAccess} from './world-edit-ports';

type Modal=Pick<ModalManager,'open'|'close'>;
export interface WorldNeoDefaultsPort {modal:Modal;view:()=>AuthorFileView;index?:()=>import('../../data-services/authoring/authoring-project-index').AuthoringProjectIndex|undefined;refresh?:()=>void;openReference?:(recordId:string,table:string,id:string)=>boolean;referenceDirectory?<T extends NaviItem>(ctx:UIContext):NonNullable<NaviProvider<T>['directory']>;pictures?:EntitySources}

/** Ownership is the child's indexed declaration, not the parent's ordered defaults. */
function children(working:WorldFields,view?:AuthorFileView):{ready:boolean;rows:AuthorRelationRow[]} {
  const info=view?.relations?.();
  const defaults=working.defaults;
  if(!defaults||!info||info.status!=='ready')return {ready:false,rows:[]};
  return {ready:true,rows:info.incoming.filter(row=>row.reference.source.table===defaults.table
    && row.reference.source.path==='$.'+defaults.parent
    && row.reference.value===working.value.id)};
}

type ChildCandidate=NaviItem & {revision:number};
function candidateRows(working:WorldFields,view?:AuthorFileView):ChildCandidate[]{
  const ids=worldDefaultIds(working),defaults=working.defaults;
  if(!ids||!defaults)return [];
  const rows=children(working,view).rows;
  return rows.flatMap(row=>{
    const child=row.peer;
    if(!child||ids.includes(child.content.id))return [];
    const resolution=view?.semanticReference?.resolve([defaults.table],child.content.id);
    if(resolution?.kind!=='one'||resolution.owner!==child.owner)return [];
    return [{value:child.content.id,label:row.label,source:child.owner,path:child.path,occurrence:child.occurrenceId,revision:child.revision,description:child.content.id}];
  });
}

export function renderNeoWorldDefaults(ctx:UIContext,working:WorldFields,view:AuthorFileView|undefined,readOnly:boolean,includeOther=true):string{
  const defaults=working.defaults;if(!defaults)return '';
  const e=ctx.escapeHtml,ids=worldDefaultIds(working);
  if(!ids)return '<p role="status">默认名单无法读取，请查看作者文件。</p>';
  const owned=readOnly?{ready:false,rows:[]}:children(working,view);
  const row=(id:string,index:number|undefined,peer?:AuthorRelationRow)=>{
    const address=peer&&encodedTarget(view?.generation??-1,'in',peer);
    const label=peer?.label??id;
    const card=neoRelationCard(ctx,address?'type="button" data-author-semantic-reference="'+e(address)+'"':'type="button" disabled',
      '<span>'+e(label)+'</span>',label===id?'':id,Boolean(address));
    const state=index===undefined?'非默认':peer?'默认':readOnly?'原声明默认':owned.ready?'默认 · 归属无法确认':'默认 · 尚未核实';
    const attrs=index===undefined?'':` data-ias-default-index="${index}" data-ias-default-id="${e(id)}"`;
    const tools=readOnly||index===undefined?'':neoAction(ctx,'上移','data-ias-move-default="up"'+attrs+(index?'':' disabled'))
      +neoAction(ctx,'下移','data-ias-move-default="down"'+attrs+(index+1<ids.length?'':' disabled'))
      +neoAction(ctx,'移出默认',`data-ias-remove-default="${index}"`+attrs);
    return neoRelationRow(card+'<small>'+e(state)+'</small>'+tools);
  };
  const byId=(id:string)=>{const matches=owned.rows.filter(item=>item.reference.source.key===id);return matches.length===1?matches[0]:undefined;};
  const defaultsMarkup=ids.map((id,index)=>row(id,index,byId(id))).join('')||'<p>未指定默认项。</p>';
  const siblings=owned.rows.filter(item=>item.reference.source.key&&!ids.includes(item.reference.source.key)).map(item=>row(item.reference.source.key!,undefined,item)).join('');
  return '<section class="neo-relations" data-neo-world-defaults><h3>'+e(defaults.label)+'</h3>'+defaultsMarkup
    +(!readOnly?neoAction(ctx,'添加默认项','data-neo-world-default-add'+(candidateRows(working,view).length?'':' disabled')):'')
    +(includeOther?'<h3>其他所属'+(defaults.table==='areas'?'区域':'设施')+'</h3>'
      +(owned.ready?siblings||'<p>当前已索引来源无其他所属项。</p>':'<p role="status">当前来源没有完整的归属索引，不能判断其他所属项。</p>'):'')+'</section>';
}

export function openNeoWorldDefaults(ctx:UIContext,access:WorldEditAccess,trigger:HTMLElement,port:WorldNeoDefaultsPort):void{
  const opened=access.workingFields(), view=port.view();
  if(!opened?.defaults||!view.canWrite())return;
  const ids=worldDefaultIds(opened);if(!ids)return;
  const rows=candidateRows(opened,view);
  if(!rows.length)return;
  const {copy,table,path,pointer,value,defaults}=opened;
  const state:NaviChooserState<ChildCandidate>={
    p:{escape:ctx.escapeHtml,context:ctx,rows:()=>rows,save:()=>false,directory:port.referenceDirectory?.<ChildCandidate>(ctx)},
    f:{key:defaults.field,kind:defaults.table==='areas'?'area':'spot',label:defaults.label,scope:copy.recordId,owner:value.id,
      values:[],multiple:true,required:true,recent:false},
    rows,matches:query=>naviMatches(rows,query),
    commit(picked){
      const now=access.workingFields(),fresh=port.view();
      if(access.signal.aborted||!trigger.isConnected||!fresh.canWrite()||fresh.generation!==view.generation
        ||!now||now.copy!==copy||now.path!==path||now.pointer!==pointer||now.value.id!==value.id)
        return '当前声明已变化，请重新选择。';
      const latest=candidateRows(now,fresh);
      if(!picked.length||picked.some(id=>{const original=rows.filter(row=>row.value===id),same=latest.filter(row=>row.value===id);
        return original.length!==1||same.length!==1||JSON.stringify(original[0])!==JSON.stringify(same[0]);}))
        return '候选所属关系已变化，请重新选择。';
      try{
        access.editWorkingDefinitions(access.copies,copy.recordId,copy.revision,[{kind:'field',table,path,pointer,id:value.id,
          field:defaults.field,raw:JSON.stringify([...ids,...picked])}]);
        port.modal.close();return '';
      }catch(error){return error instanceof Error?error.message:String(error);}
    }
  };
  let binding:ReturnType<typeof bindNaviChooser<ChildCandidate>>|undefined;
  const panel=port.modal.open({title:'添加'+defaults.label,appearance:'editor',panelClass:'nv-picker',overlayScrollbar:true,
    returnFocus:()=>trigger.isConnected?trigger:null,onClose:()=>binding?.release(),body:renderNaviChooser(state),
    onAction:action=>{if(action==='apply')binding?.confirm();}});
  binding=bindNaviChooser(panel,state);
}
