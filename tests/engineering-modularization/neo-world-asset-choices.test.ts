import {expect,it} from 'vitest';
import {readProject} from '../../src/data-services/datapack/project-source';
import {FolderPackSource} from '../../src/data-services/datapack/source';
import {createAuthoringProjectIndex} from '../../src/data-services/authoring/authoring-project-index';
import {authorWorldAssetChoices,neoWorldAmountRows} from '../../src/ui/workspace/neo-world-service-rows';

it('offers declared dependencies for an author price but not unrelated loaded author packs',async()=>{
  async function project(modName:string,dependencies:string[],ids:string[]){
    const files={'datapack.json':{name:modName,modName,version:'1.0.0',dependencies},'items.json':{items:ids.map(id=>({id,name:id,description:'',type:'material',rarity:'common'}))},'world.json':{areas:[{id:modName+':area:a',name:'区域'}],spots:[{id:modName+':spot:s',name:'设施'}]},'funclets.json':{funcletDefs:[{id:modName+':funclet:f',description:'函数',params:[],calc:{type:'const',value:1}}]}};
    return {recordId:modName,label:modName,revision:0,project:await readProject(new FolderPackSource(Object.entries(files).map(([path,value])=>({path,read:async()=>new TextEncoder().encode(JSON.stringify(value))}))))};
  }
  const index=createAuthoringProjectIndex([await project('owner',['supply'],[]),await project('supply',[],['supply:item:pencil']),await project('elsewhere',[],['elsewhere:item:pencil'])]);
  expect(authorWorldAssetChoices(index,'owner')('item').map(x=>x.value)).toEqual(['supply:item:pencil']);
  expect(authorWorldAssetChoices(undefined,'owner')('item')).toEqual([]);
  for(const [kind,ids] of [['area',['owner:area:a','supply:area:a']],['spot',['owner:spot:s','supply:spot:s']],['funclet',['owner:funclet:f','supply:funclet:f']]] as const)
    expect(authorWorldAssetChoices(index,'owner')(kind).map(x=>x.value).sort()).toEqual([...ids].sort());
});
it('describes a cost expression without mutating it, flattening alternative plans or inserting rendered HTML',()=>{
  const fmt={escapeHtml:(s:string)=>s.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;')};
  const group=[{type:'resource',resourceId:'<coin>',amount:{type:'add',left:{type:'const',value:3},right:{type:'const',value:4}}},{type:'item',itemId:'pencil',amount:{type:'const',value:2}}];
  const before=structuredClone(group);const out=neoWorldAmountRows(fmt,group,'payment-cost','方案一');
  expect(out).toContain('&lt;coin&gt;');expect(out).toContain('3');expect(out).toContain('4');expect(out).toContain('pencil');
  expect(group).toEqual(before);
});
