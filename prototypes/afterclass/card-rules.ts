import type {Effect} from './translation'

export const groupRules:Record<string,{effect:Effect;themes:string[]}>={
  远距离射击:{effect:'伤害',themes:['战斗']},中距离射击:{effect:'伤害',themes:['战斗']},
  近距离射击:{effect:'伤害',themes:['战斗']},近身格斗:{effect:'伤害',themes:['战斗','近身操作']},
  观察:{effect:'观察力',themes:['探索','警戒']},调查:{effect:'调查力',themes:['调查']},
  掩护:{effect:'护盾',themes:['警戒','支援']},治疗:{effect:'治疗量',themes:['支援','休息']},
  对话:{effect:'说服力',themes:['交流']},
}

// A scene chooses any reusable set of semantic/eligibility keywords.
// Presentation variants use all-of matching; card availability uses any-of
// matching separately, and actual targets/effects still belong to the trip.
export const sceneKeywordGroups={
  探索:['探索','调查','近身操作'],
  作战:['战斗','警戒'],
  交流:['交流','探索'],
  协作:['支援'],
  休息:['休息'],
  运动:['运动','战斗','探索','调查','支援'],
} as const
export function sceneKeywords(groups:readonly (keyof typeof sceneKeywordGroups)[],extra:readonly string[]=[]){
  return [...new Set([...groups.flatMap(group=>sceneKeywordGroups[group]),...extra])]
}
export function matchesKeywords(available:readonly string[],required:readonly string[]){
  return required.every(key=>available.includes(key))
}
export function allowsCardGroup(group:string,keywords:readonly string[]){
  return groupRules[group]?.themes.some(key=>keywords.includes(key))??false
}
// Browse broad contexts first. Useful combinations are not scene-specific IDs.
export const keywordContexts=[
  ...Object.entries(sceneKeywordGroups).map(([id,keywords])=>({id,label:id,keywords:keywords as readonly string[]})),
  {id:'探索与作战',label:'探索与作战',keywords:sceneKeywords(['探索','作战','协作'])},
  {id:'交流与协作',label:'交流与协作',keywords:sceneKeywords(['交流','协作'])},
]
export const contextKeywords=(id:string):readonly string[]=>keywordContexts.find(c=>c.id===id)?.keywords??[]

// Only the event and its bound target participate. Background and visual skin stay outside.
export type CardContext={activity:readonly string[];target?:readonly string[]}
export type CardVariant={
  requires:readonly string[]
  target?:readonly string[]
  common?:true
  name?:string
  description?:string
  actions?:readonly string[]
}

export function matchVariant(context:CardContext,rules:readonly CardVariant[]){
  let best:CardVariant|undefined,score=-1
  for(const rule of rules){
    const target=rule.target??[]
    const specificity=new Set(rule.requires).size+new Set(target).size
    // Empty or malformed declarations must not accidentally grant universal use.
    if((specificity===0)!==(rule.common===true)||specificity<=score)continue
    if(!matchesKeywords(context.activity,rule.requires)||!matchesKeywords(context.target??[],target))continue
    best=rule
    score=specificity
  }
  return best
}
