/** A small collection of journey supplies. Definitions never hold quantities. */
export const tripItems={
  'medical-kit':{name:'应急医疗包',description:'简单的外出医疗补给。',art:1},
  'spare-battery':{name:'备用电池',description:'为便携设备准备的备用电源。',art:4},
  'warehouse-plan':{name:'仓库平面图',description:'在临时休息点找到的手绘地图。',art:3},
  'maintenance-part':{name:'旧维修零件',description:'从货箱里找到的维修备件。',art:2},
} as const
export type TripItemId=keyof typeof tripItems
export type TripItemStack={id:TripItemId;count:number}

// The departure dialog allows taking these supplies or starting empty.
export const demoCarry:readonly TripItemStack[]=[
  {id:'medical-kit',count:1},{id:'spare-battery',count:1},
]
