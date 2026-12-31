import type {Effect} from './translation'

export const groupRules:Record<string,{effect:Effect;themes:string[]}>={
  远距离射击:{effect:'伤害',themes:['战斗']},中距离射击:{effect:'伤害',themes:['战斗']},
  近距离射击:{effect:'伤害',themes:['战斗']},近身格斗:{effect:'伤害',themes:['战斗','近身操作']},
  观察:{effect:'观察力',themes:['探索','警戒']},调查:{effect:'调查力',themes:['调查']},
  掩护:{effect:'护盾',themes:['警戒','支援']},治疗:{effect:'治疗量',themes:['支援','休息']},
  对话:{effect:'说服力',themes:['交流']},
}
