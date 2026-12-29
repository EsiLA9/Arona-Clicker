import {resolveAreaMapOwners} from './area-map-ownership';
import {normalizeAreaMap} from '../contracts/map-node-art-migration';
import { expandMapDiscovery, areaOnly, areaMapFunctionKinds, mapNodeShapes, elevationStyles, atlasStarMotions, atlasStarDepths, type AreaMapDef } from '../contracts/area-map';
import type { AreaDef } from '../contracts/world';
import { parseEntityId } from '../../engine/core/entity-id';
import { parsePicId } from '../contracts/pic';
import { isWorldCondition, validateWorldReveal } from './world-reveal-validation';

type Fail = (message: string) => never;
const record = (value: unknown): value is Record<string, unknown> =>
  value !== null && typeof value === 'object' && !Array.isArray(value);

function validateArt(art:Record<string,unknown>,path:string,fail:Fail):void {
  const number=(value:unknown,key:string,min:number)=>{
    if(value!==undefined&&(typeof value!=='number'||!Number.isFinite(value)||value<min))fail(`${path}.${key} 数值非法`);
  };
  number(art.elevation,'elevation',-Infinity);
  const color=(value:unknown,key:string)=>{if(value!==undefined&&(typeof value!=='string'||!/^#(?:[\da-f]{3,4}|[\da-f]{6}|[\da-f]{8})$/i.test(value)))fail(path+'.'+key+' 必须是十六进制颜色');};
  const shape=(value:unknown,key:string)=>{if(!mapNodeShapes.some(v=>v===value))fail(path+'.'+key+' 未知形状');};
  if(['kind','symbol','iconPicId','footprint','pillar'].some(key=>key in art))fail(path+' 仍含旧外观字段');
  if(art.compensateScale!==undefined&&typeof art.compensateScale!=='boolean')fail(path+'.compensateScale 必须是布尔值');
  if(art.hideRings!==undefined&&typeof art.hideRings!=='boolean')fail(path+'.hideRings 必须是布尔值');
  number(art.size,'size',Number.MIN_VALUE);
  if(art.art!==undefined){
    const main=art.art;if(!record(main))fail(path+'.art 必须是对象');
    if(main.kind==='picture'){
      if(typeof main.picId!=='string'||!parsePicId(main.picId)||'shape' in main||'color' in main)fail(path+'.art 需要唯一合法 Pic ID');
    }else if(main.kind==='shape'){
      if('picId' in main)fail(path+'.art 不允许混填图片');
      shape(main.shape,'art.shape');color(main.color,'art.color');
    }else fail(path+'.art.kind 非法');
  }
  if(art.plate!==undefined){
    const plate=art.plate;if(!record(plate))fail(path+'.plate 必须是对象');
    shape(plate.shape,'plate.shape');color(plate.color,'plate.color');number(plate.expand,'plate.expand',0);
  }
  const height=art.elevationDecoration;
  if(height!==undefined){
    if(art.elevation===undefined||!record(height)||!elevationStyles.some(v=>v===height.style))fail(path+'.elevationDecoration 需要开启高程并选择风格');
    if(height.projection!==undefined){
      if(height.style==='support'||!record(height.projection))fail(path+'.elevationDecoration.projection 不适用');
      number(height.projection.width,'projection.width',Number.MIN_VALUE);number(height.projection.height,'projection.height',Number.MIN_VALUE);color(height.projection.color,'projection.color');
    }
    if(height.support!==undefined){
      if(height.style==='projection'||!record(height.support))fail(path+'.elevationDecoration.support 不适用');
      if(height.support.style!==undefined&&!['solid','dashed'].includes(String(height.support.style)))fail(path+'.support.style 非法');
      number(height.support.width,'support.width',Number.MIN_VALUE);color(height.support.color,'support.color');
    }
  }
  for(const key of ['constellation','sourceBackdrop']){
    const part=art[key];if(part===undefined)continue;
    if(!record(part))fail(path+'.'+key+' 必须是对象');
    if(part.motion!==undefined&&!atlasStarMotions.some(v=>v===part.motion))fail(path+'.'+key+'.motion 非法');
    if(part.depth!==undefined&&!atlasStarDepths.some(v=>v===part.depth))fail(path+'.'+key+'.depth 非法');
  }
  for(const key of ['shadow','ring']){
    const part=art[key];
    if(part===undefined)continue;
    if(!record(part))fail(path+'.'+key+' 必须是对象');
    if(part.color!==undefined&&(typeof part.color!=='string'||!/^#(?:[\da-f]{3,4}|[\da-f]{6}|[\da-f]{8})$/i.test(part.color)))fail(path+'.'+key+'.color 必须是十六进制颜色');
    number(part.width,key+'.width',Number.MIN_VALUE);
    if(key==='shadow'){
      number(part.height,'shadow.height',Number.MIN_VALUE);
      number(part.offsetX,'shadow.offsetX',-Infinity);
      number(part.offsetY,'shadow.offsetY',-Infinity);
    }else{
      number(part.gap,'ring.gap',0);
      if(part.style!=='solid'&&part.style!=='dashed')fail(path+'.ring.style 非法');
    }
  }
}

/** Per-pack shape validation deliberately does not resolve external references. */
export function validateAreaMapShapes(input: unknown, fail: Fail): void {
  if (input === undefined) return;
  if (!Array.isArray(input)) fail('areaMaps 必须是数组');
  const maps = new Set<string>();
  const ref = (value: unknown, type: string, path: string): void => {
    if (typeof value !== 'string' || parseEntityId(value)?.type !== type) fail(`${path} 必须是完整 ${type} ID`);
  };
  const text = (value: unknown, path: string): void => {
    if (value !== undefined && typeof value !== 'string') fail(`${path} 必须是字符串`);
  };
  const condition = (value: unknown, path: string): void => {
    if (value !== undefined && !isWorldCondition(value)) fail(`${path} 必须是有效条件`);
  };
  for (const [index, raw] of input.entries()) {
    const value=normalizeAreaMap(raw);
    const path = `areaMaps[${index}]`;
    if (!record(value)) fail(`${path} 必须是对象`);
    const atlas = value.type === 'atlas';
    if(value.type !== undefined && value.type !== 'area' && !atlas) fail(path+'.type 非法');
    if(value.atlasRoot !== undefined && (!atlas || typeof value.atlasRoot !== 'boolean')) fail(path+'.atlasRoot 只供星图使用');
    ref(value.id, atlas ? 'graph' : 'area-map', `${path}.id`);
    if(value.initId!==undefined){if(atlas)fail(path+'.initId 星图不属于世界线');ref(value.initId,'init',path+'.initId');}
    if (maps.has(value.id as string)) fail(`${path}.id 重复`);
    maps.add(value.id as string);
    if (typeof value.name !== 'string' || !value.name.trim()) fail(`${path}.name 不能为空`);
    text(value.description, `${path}.description`);
    if(value.themeId!==undefined)ref(value.themeId,'theme',path+'.themeId');
    validateWorldReveal(value.reveal, `${path}.reveal`, fail);
    condition(value.openCondition, `${path}.openCondition`);
    if (value.collection !== undefined && value.collection !== 'onOpen' && value.collection !== 'explicit') fail(`${path}.collection 非法`);
    if (!Array.isArray(value.nodes) || !Array.isArray(value.edges)) fail(`${path}.nodes / edges 必须是数组`);
    const bg=value.background;
    if(bg!==undefined){
      if(!record(bg))fail(path+'.background 必须是对象');
      if(bg.picId!==undefined && (typeof bg.picId!=='string'||!parsePicId(bg.picId)))fail(path+'.background.picId 非法');
      if(bg.mode!==undefined && bg.mode!=='fixed' && bg.mode!=='world')fail(path+'.background.mode 非法');
      if(bg.grid!==undefined && bg.grid!=='none' && bg.grid!=='diamond' && bg.grid!=='orthogonal')fail(path+'.background.grid 非法');
      if(bg.spacing!==undefined && (typeof bg.spacing!=='number'||!Number.isFinite(bg.spacing)||bg.spacing<=0))fail(path+'.background.spacing 非法');
    }
    const nodes = new Set<string>();
    for (const [n, node] of value.nodes.entries()) {
      const at = `${path}.nodes[${n}]`;
      if (!record(node) || typeof node.id !== 'string' || !(atlas ? /^[a-zA-Z0-9_-]+(?::[a-zA-Z0-9_-]+)*$/ : /^[a-zA-Z0-9_-]+$/).test(node.id)) fail(`${at}.id 非法`);
      if (nodes.has(node.id)) fail(`${at}.id 重复`);
      nodes.add(node.id);
      if (!record(node.position) || typeof node.position.x !== 'number' || typeof node.position.y !== 'number' ||
        !Number.isFinite(node.position.x) || !Number.isFinite(node.position.y)) fail(`${at}.position 必须是有限坐标`);
      text(node.name, `${at}.name`); text(node.description, `${at}.description`);
      validateWorldReveal(node.reveal, `${at}.reveal`, fail);
      if('action' in node||'actionCondition' in node)fail(at+' 旧动作与功能无法无损转换，请保留原文件并确认条件或混写字段');
      if (node.appearance !== undefined) {
        if (!record(node.appearance)) fail(`${at}.appearance 非法`);
        validateArt(node.appearance,`${at}.appearance`,fail);
      }
      if(node.functionalities!==undefined&&!Array.isArray(node.functionalities))fail(at+'.functionalities 必须是数组');
      const keysSeen=new Set<string>();
      for(const [i,action] of ((node.functionalities??[]) as unknown[]).entries()){
        const at=path+'.nodes['+n+'].functionalities['+i+']';
        if(!record(action)||typeof action.id!=='string'||!/^[a-zA-Z0-9_-]+$/.test(action.id)||keysSeen.has(action.id))fail(at+'.id 非法或重复');
        keysSeen.add(action.id);
        condition(action.condition,at+'.condition');
        const types:readonly string[]=areaMapFunctionKinds[atlas?'atlas':'area'];
        if(!types.includes(String(action.kind))) fail(at+'.kind 不适用于当前地图类型');
        if (action.kind === 'selectInit') ref(action.initId,'init',at+'.initId');
        else if(action.kind === 'selectEnhancement') ref(action.enhancementId,'enhancement',at+'.enhancementId');
        else if(action.kind==='investigate'){if(action.label!==undefined&&(typeof action.label!=='string'||!action.label.trim()))fail(at+'.label 必须是非空文字');}
        else if (action.kind === 'openMap') ref(action.mapId, 'area-map', `${at}.mapId`);
        else if (action.kind === 'attemptAreaTravel') ref(action.areaId, 'area', `${at}.areaId`);
        else fail(`${at}.kind 非法`);
        if (action.kind === 'attemptAreaTravel' && action.travelMode !== undefined && action.travelMode !== 'route' && action.travelMode !== 'mapDirect') fail(`${at}.travelMode 非法`);
        const keys = action.kind === 'selectInit' ? ['kind','initId'] : action.kind === 'selectEnhancement' ? ['kind','enhancementId'] : action.kind === 'openMap' ? ['kind', 'mapId'] : action.kind === 'attemptAreaTravel' ? ['kind', 'areaId', 'travelMode'] : action.kind==='investigate'?['kind','label','discovery']:['kind'];
        if (Object.keys(action).some(key => !['id','condition',...keys].includes(key))) fail(`${at}.action 含未允许字段`);
      }
    }
    if(value.nodeGroups!==undefined){
      if(!Array.isArray(value.nodeGroups))fail(path+'.nodeGroups 必须是数组');
      const groups=new Set<string>();
      for(const [g,group] of value.nodeGroups.entries()){
        const at=path+'.nodeGroups['+g+']';
        if(!record(group)||typeof group.id!=='string'||!/^[A-Za-z0-9_-]+$/.test(group.id))fail(at+'.id 非法');
        if(groups.has(group.id))fail(at+'.id 重复');
        groups.add(group.id);
        text(group.name,at+'.name');
        if(!Array.isArray(group.nodeIds)||!group.nodeIds.length)fail(at+'.nodeIds 必须是非空名单');
        if(Object.keys(group).some(k=>!['id','name','nodeIds'].includes(k)))fail(at+' 含未允许字段');
        const members=new Set<string>();
        for(const [j,id] of group.nodeIds.entries()){
          const p=at+'.nodeIds['+j+']';
          if(typeof id!=='string'||!nodes.has(id))fail(p+' 引用不属于本图的节点');
          if(members.has(id))fail(p+' 重复成员');
          members.add(id);
        }
      }
    }
    const checkedMap=value as unknown as AreaMapDef;
    for(const node of checkedMap.nodes)for(const action of node.functionalities??[]){
      if(action.kind==='investigate'&&!expandMapDiscovery(checkedMap,action.discovery))fail(path+'.nodes['+node.id+'].functionalities['+action.id+'].discovery 必须指向有效的本图名单');
    }
    if(value.firstEntryDiscovery!==undefined&&!expandMapDiscovery(value as unknown as AreaMapDef,value.firstEntryDiscovery as import('../contracts/area-map').MapNodeDiscovery))fail(path+'.firstEntryDiscovery 引用无效的本图节点、分组或信息面');
    const edges = new Set<string>();
    for (const [e, edge] of value.edges.entries()) {
      const at = `${path}.edges[${e}]`;
      if (!record(edge) || !nodes.has(String(edge.fromNodeId)) || !nodes.has(String(edge.toNodeId))) fail(`${at} 端点必须属于当前图`);
      if(edge.ground!==undefined && typeof edge.ground!=='boolean')fail(at+'.ground 必须是布尔值');
      const key = JSON.stringify([edge.fromNodeId, edge.toNodeId]);
      if (edges.has(key)) fail(`${at} 重复连线`);
      edges.add(key);
    }
  }
}

/** Resolve the final enabled set after overrides; no recursion or hierarchy assumptions. */
export function validateAreaMapReferences(
  maps: ReadonlyMap<string, AreaMapDef>, areas: ReadonlyMap<string, AreaDef>,
  pics: ReadonlyMap<string, unknown>, inits: ReadonlyMap<string, unknown>, enhancements: ReadonlyMap<string,{attachment?:{kind:string}}>, fail: Fail,
): void {
  const roots=[...maps.values()].filter(map=>map.type==='atlas' && map.atlasRoot);
  if(roots.length>1)fail('areaMaps.atlasRoot 世界根图冲突：'+roots.map(map=>map.id).join(', '));
  for (const area of areas.values()) {
    if (area.navigationMapId !== undefined && !areaOnly(maps.get(area.navigationMapId))) fail(`Area "${area.id}" navigationMapId 引用不存在的区域地图`);
  }
  const owners=resolveAreaMapOwners(maps,areas);
  for(const [id,initIds] of owners){if(initIds.size>1)fail('areaMaps['+id+'] 跨世界线地图关系：'+[...initIds].join(', '));}
  for(const map of maps.values()){
    if(map.initId&&!inits.has(map.initId))fail('areaMaps['+map.id+'].initId 引用不存在的世界线');
    const id=map.background?.picId;
    if(id && !pics.has(id))fail('areaMaps['+map.id+'].background.picId 引用不存在的图片');
  }
  for (const map of maps.values()) for (const node of map.nodes) {
    for(const action of node.functionalities??[]){
    const path = `areaMaps[${map.id}].nodes[${node.id}].functionalities[${action.id}]`;
    if (action?.kind === 'openMap' && !areaOnly(maps.get(action.mapId))) fail(`${path}.mapId 引用不存在的区域地图`);
    if (action?.kind === 'attemptAreaTravel' && !areas.has(action.areaId)) fail(`${path}.areaId 引用不存在的区域`);
    if(action?.kind==='selectInit' && !inits.has(action.initId)) fail(path+'.initId 引用不存在的世界线 '+action.initId);
    if(action?.kind==='selectEnhancement' && enhancements.get(action.enhancementId)?.attachment?.kind!=='global') fail(path+'.enhancementId 必须引用全局强化 '+action.enhancementId);
    }
  }
}

/** A grant must name a real atlas and its local landing, not a display ID. */
export function checkAtlasGrant(maps:ReadonlyMap<string,AreaMapDef>,grant:{graphId:string;nodeId:string},path:string,fail:Fail){
 const map=maps.get(grant.graphId);
 if(map?.type!=='atlas')return fail(path+'.graphId 必须引用星图：'+grant.graphId);
 if(!map.nodes.some(n=>n.id===grant.nodeId))fail(path+'.nodeId 在星图 '+map.id+' 不存在：'+grant.nodeId);
}
