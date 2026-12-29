import type {AreaMapDef,AreaMapNodeDef,AreaMapEdgeDef} from '../../../data-services/contracts/area-map';

const init=(name:string,x:number,y:number,elevation=0):AreaMapNodeDef=>({
  id:'init:base:init:'+name,position:{x,y},
  appearance:{art:{kind:'picture',picId:'base:map-node(pic):school'},size:32,elevation,elevationDecoration:{style:'both'},plate:{shape:'circle',expand:4},ring:{style:'solid',gap:7,width:1.5},compensateScale:true},
  functionalities:[{id:'main',kind:'selectInit',initId:'base:init:'+name}]
});
const enhancement=(name:string,x:number,y:number,elevation=0):AreaMapNodeDef=>({
  id:'global-enh:base:enhancement:'+name,position:{x,y},
  appearance:{art:{kind:'shape',shape:'star'},size:32,elevation,elevationDecoration:{style:'both'},plate:{shape:'circle',expand:4},ring:{style:'solid',gap:7,width:1.5},compensateScale:true},
  functionalities:[{id:'main',kind:'selectEnhancement',enhancementId:'base:enhancement:'+name}]
});
const link=(a:AreaMapNodeDef,b:AreaMapNodeDef):AreaMapEdgeDef=>({fromNodeId:a.id,toNodeId:b.id,ground:true});
const chain=(nodes:AreaMapNodeDef[])=>nodes.slice(1).map((node,i)=>link(nodes[i],node));

// Coordinates are authored landing points, not projected positions or game state.
const world=[init('theme_showcase',250,470),init('schale_office',200,300),init('millennium',320,170,38),
  init('trinity',450,230),init('abydos',340,405,-38),init('gehenna',470,385,38)];
const upgrades=[enhancement('user-theme-editor',650,145),enhancement('foundation',770,215,38),
  enhancement('eternal_contract',780,345),enhancement('unified_logistics',645,310,-38)];
const child=[init('millennium',368,195.6,38),init('abydos',351.6,327.6,-38),init('gehenna',581.2,345.2,38),
  enhancement('foundation',646.8,239.6,38),enhancement('unified_logistics',614,433.2,-38)];
Object.assign(upgrades[1].appearance!,{
  constellation:{enabled:true,offset:{x:35,y:100},scale:.32,renderLink:true,target:{graphId:'base:graph:foundation',nodeId:child[0].id}},
  sourceBackdrop:{offset:{x:-123,y:-250.8},scale:.48,renderLink:true}
});
export const baseAtlasMaps:AreaMapDef[]=[
  {id:'base:graph:world',type:'atlas',atlasRoot:true,name:'世界根图',background:{grid:'diamond',spacing:80},nodes:[...world,...upgrades],edges:[...chain(world),...chain(upgrades)]},
  {id:'base:graph:foundation',type:'atlas',name:'基建星图',background:{grid:'diamond',spacing:80},nodes:child,
    edges:[link(child[0],child[1]),link(child[1],child[2]),link(child[0],child[3]),link(child[3],child[4])]}
];
