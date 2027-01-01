import type {AuthorLocalField} from './author-local-input';

/** Existing professional controls name their pending candidates explicitly.
 * Only confirmation buttons share a group with the inputs they consume. */
export function professionalLocalField(control:HTMLElement):AuthorLocalField|undefined {
 const d=control.dataset;
 const field=(...parts:(string|undefined)[]):AuthorLocalField=>({group:JSON.stringify(parts),key:'value'});
 const candidate=(group:string,key:string):AuthorLocalField=>({group,key});
 const button=control instanceof HTMLButtonElement;
 if(d.neoThemeNew!==undefined)return candidate('theme:add-map:'+d.neoThemeNew,'key');
 if(d.neoThemeAction!==undefined){
   const a=d.neoThemeAction;
   if(a==='role-new'||a==='role-add')return candidate('theme:add-role','role');
   if(a==='map-add')return candidate('theme:add-map:'+d.key,'key');
   if(!button)return field('theme',a,d.index,d.key);
 }
 if(d.neoLayerList!==undefined&&d.neoLayerAction!==undefined){
   const a=d.neoLayerAction,id=d.neoLayerList;
   if(a==='order-target'||a==='order-add')return candidate('layer:order:'+id,'target');
   if(a==='collection-add'||['collection-target','collection-id','collection-parent','collection-asset'].includes(a))
     return candidate('layer:add:'+id,a);
   if(!button)return field('layer',id,a,d.layerIndex);
 }
 if(d.playFocus!==undefined)return field('play-view','focus',d.playFocus);
 if(d.playTitle!==undefined)return field('play-view','title');
 if(d.playRole!==undefined||d.playRoleSlot!==undefined)return field('play-view','role',d.playRole??d.playRoleSlot);
 if(d.neoPresentationField!==undefined)return field('presentation',d.neoPresentationIndex,d.neoPresentationField);
 if(d.growthNewId!==undefined||d.growthNewName!==undefined||d.growthAction==='add')return candidate('growth:new-skill',d.growthNewId!==undefined?'id':'name');
 if(d.growthSelect?.startsWith('gear:')||d.growthAction==='gear')return candidate('growth:gear',d.growthSelect??'gear');
 if(d.growthTraitNew!==undefined||d.growthAction==='addTrait')return candidate('growth:trait','id');
 if(d.growthMember!==undefined)return field('growth',d.growthIndex,d.growthMember);
 if(d.growthSelect!==undefined)return field('growth-select',d.growthSelect);
 if(d.neoCurveField!==undefined)return field('curve',d.neoCurveField);
 if(d.neoCurveTable!==undefined)return field('curve',d.neoCurveTable,d.neoCurveIndex);
 if(d.neoCurveAppendValue!==undefined||d.neoCurveAppend!==undefined)return candidate('curve:add:'+(d.neoCurveAppendValue??d.neoCurveAppend),'value');
}
export function professionalLocalGroup(control:HTMLElement):string|undefined{return professionalLocalField(control)?.group;}
