/** Ordinary Area declarations. Their roaming entry references an existing district;
 * there is no separate copy of a roaming pool or its progress. */
export const districts=[
 {id:3,name:'教学楼',profile:'教学楼巡游',icon:'book',entry:'走廊入口',desk:'值日联络台',students:[0,2],description:['下课后的走廊还亮着灯。值日生一边检查设备，一边收拾遗落的东西。','停课日的教学楼安静了不少，值日生在确认每间教室的照明。']},
 {id:4,name:'河畔',profile:'河畔漫游',icon:'plane',entry:'河堤入口',desk:'风景亭',students:[1],description:['河边的路没有固定终点。纸船、花圃和亭子里的闲聊，都是散步的理由。','河面映着阴天的颜色。有人在亭里整理雨伞，等放晴以后再沿堤岸走走。']},
 {id:5,name:'社团街',profile:'社团街巡游',icon:'star',entry:'社团街入口',desk:'招募公告栏',students:[0,2],description:['新海报贴在老活动室的门口。整理房间、修好灯、邀请同学，让这里慢慢热闹起来。','有些社团活动暂停了，但纸箱和招募公告还在等待下次重新开门。']}
] as const
export const districtFor=(area:number)=>districts.find(d=>d.id===area)
