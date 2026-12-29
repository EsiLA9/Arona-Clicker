import type { UIContext } from '../runtime/context';
import type { EntityWorkbenchActions } from './entity-sources';
import type { NeoMapNodeEditor } from './neo-map-node-edit';
import { reviewWorkingIdentityChange, type IdentityPreview } from '../story-editor/working-identity-dialog';
import { reviewAuthorDeclarationChange, type WorkingDeclarationReview } from '../story-editor/working-declaration-dialog';
import { neoLine,neoTextControl,neoValue } from '../components/shared/neo-controls';

type Operation='create'|'copy'|'rename'|'delete';
type Target={path:string;generation:number;mapId:string};
type Plan={id:string;impacts:string[]};

export function openMapNodeIdentity(ctx:UIContext,ctrl:EntityWorkbenchActions,editor:NeoMapNodeEditor,
  operation:Operation,trigger:HTMLElement,current:string|undefined|null,onSelect:(id:string|null)=>void, position={x:0,y:0}):void {
  if(!editor.writable()||operation!=='create'&&!current)return;
  const active=ctrl.captureView(), map=editor.map;
  const opened={path:editor.path,generation:editor.generation(),mapId:map.id};
  let panel:HTMLElement|undefined;
  const canWrite=()=>active()&&trigger.isConnected&&editor.writable()&&editor.generation()===opened.generation&&editor.map.id===opened.mapId;
  const review:WorkingDeclarationReview<Target>=(...args)=>reviewAuthorDeclarationChange({
    modal:ctrl.files.modal,get dialog(){return panel;},set dialog(value){panel=value;},
    canWrite,current:target=>canWrite()?target:undefined,
  },...args);
  function validateId(id:string){
    const pattern=map.type==='atlas'?/^[a-zA-Z0-9_-]+(?::[a-zA-Z0-9_-]+)*$/:/^[a-zA-Z0-9_-]+$/;
    if(!pattern.test(id)||editor.map.nodes.some(n=>n.id===id))throw Error('局部 ID 格式无效或已存在。');
  }
  async function mutate(id:string|null,fn:()=>void|Promise<void>){
    if(!canWrite())throw Error('声明已变化，请重新打开。');
    onSelect(id);
    try{await fn();}catch(error){onSelect(current??null);throw error;}
    ctrl.files.modal.close();
  }
  if(operation==='copy'||operation==='rename'){
    const prepare=({name}:{name:string}):IdentityPreview<Plan>=>{
      if(!canWrite())return {state:'blocked',text:'声明已变化，请重新打开。'};
      if(name===current)return {state:'noop',text:'请输入新的局部 ID。'};
      validateId(name);
      const refs=operation==='rename'?editor.referenceImpact(current!):{edges:[],local:[],external:[]};
      const impacts=[...refs.edges,...refs.local,...refs.external];
      if(refs.external.length)return {state:'blocked',text:'存在图外引用，不能安全更名：\n'+impacts.join('\n')};
      return {state:'ready',plan:{id:name,impacts},text:current+' → '+name+'\n'+(impacts.join('\n')||'没有需要迁移的引用。')};
    };
    reviewWorkingIdentityChange<Plan,Target>({
      ctx,trigger,opened,reviewChange:review,getPanel:()=>panel,kind:'节点',title:operation==='copy'?'复制节点':'更改局部 ID',
      ownerLabel:'所属地图 ID',mod:map.id,name:operation==='rename'?current!:'',
      nameAttribute:'data-map-node-id',planAttribute:'data-map-node-plan',actionName:'confirm-map-node-id',
      help:operation==='copy'?'复制独立声明，不复制连线与授权。':'仅修改本图节点及其确切的引用，不影响其他地图同名节点。',
      prepare,commit:async(_panel,_current,_guard,previous,request)=>{
        const result=prepare(request);
        if(result.state!=='ready'||JSON.stringify(result.plan)!==JSON.stringify(previous))throw Error('引用检查结果已变化，请重新打开。');
        await mutate(previous.id,()=>operation==='copy'?editor.copy(current!,previous.id):editor.rename(current!,previous.id));
      }
    });
    return;
  }
  if(operation==='delete'){
    const impact=editor.referenceImpact(current!);
    // The removed declaration's own local links disappear with it.
    const local=impact.local.filter(x=>!x.includes('$['+editor.map.nodes.findIndex(n=>n.id===current)+']'));
    if(impact.external.length||local.length){
      ctrl.files.modal.open({title:'无法删除节点',appearance:'editor',body:'<p>仍有其他声明引用此节点。</p><ul>'+[...impact.external,...local].map(x=>'<li>'+ctx.escapeHtml(x)+'</li>').join('')+'</ul>'});
      return;
    }
    review(trigger,'删除节点','<div class="neo-fields">'+neoValue(ctx,'nodeId','局部 ID',current!,'fixed')+'</div>'+
      (impact.edges.length?'<p>以下连线也会删除：</p><ul>'+impact.edges.map(x=>'<li>'+ctx.escapeHtml(x)+'</li>').join('')+'</ul>':'<p>该节点没有关联连线。</p>'),opened,async()=>{
        if(JSON.stringify(editor.referenceImpact(current!))!==JSON.stringify(impact))throw Error('引用检查结果已变化，请重新打开。');
        await mutate(null,()=>editor.remove(current!));
      },'confirm-map-node-delete',undefined,'story-id-dialog');
    return;
  }
  review(trigger,'新建节点','<div class="neo-fields">'+neoValue(ctx,'mapId','所属地图 ID',map.id,'fixed')+
    neoLine(ctx,'nodeId','局部 ID','edit',neoTextControl(ctx,'data-map-create-id',''))+
    neoLine(ctx,'x','X','edit',neoTextControl(ctx,'data-map-create-x',String(position.x)))+
    neoLine(ctx,'y','Y','edit',neoTextControl(ctx,'data-map-create-y',String(position.y)))+'</div>',opened,async p=>{
      const read=(k:string)=>p.querySelector<HTMLInputElement>('[data-map-create-'+k+']')!.value.trim();
      const id=read('id'),x=read('x'),y=read('y');
      validateId(id);if(!x||!y||!Number.isFinite(Number(x))||!Number.isFinite(Number(y)))throw Error('请输入完整的地面坐标。');
      await mutate(id,()=>editor.create({id,position:{x:Number(x),y:Number(y)}}));
    },'confirm-map-node-create',undefined,'story-id-dialog');
}
