import {compileChallenges,type Challenge,type Target,type Preset} from './challenge'
import type {Episode} from './roaming-content'

// Standalone authoring sample. Not registered in the live roam pools until Story playback supports it.
export const devices:Target[]=[
  {id:'printer',name:'打印机',tags:['机械'],progress:35,cards:['jam']}
]
export const deviceCards:Preset[]=[
  {id:'jam',effect:'伤害',amount:2,sCost:0},
  {id:'dust',effect:'伤害',amount:1,sCost:0}
]
export const fix:Challenge={
  activity:['工作','维修'],meter:'故障程度',budget:12,
  targets:[{ref:'printer',weight:1,problems:[
    {id:'plain',weight:1},
    {id:'dusty',weight:1,prefix:'积灰的',delta:5,tags:['积灰'],cards:['dust'],
      exits:[{action:'清洁',result:'clean',prefer:true}]}
  ]}],
  defaults:{success:'fixed',failure:'stop',timeout:'stop'},
  results:[{id:'fixed',text:'打印机恢复运转。'},{id:'stop',text:'暂时搁置。'},{id:'clean',text:'清掉灰尘就能正常打印了。'}]
}
export const workshop:Record<string,Episode>={
  service:{lines:[[-1,'纸箱后面露出了一角电源线。']],challenge:fix},
  move:{lines:[[-1,'先挪出通道。']],challenge:{
    activity:['搬运'],meter:'剩余距离',budget:8,targets:[{ref:'printer',weight:1}],
    defaults:{success:'done',failure:'stop'},results:[{id:'done',text:'通道空出来了。'},{id:'stop',text:'先歇一会儿。'}]
  }}
}
export const workshopCatalog=compileChallenges(workshop,devices,deviceCards)
