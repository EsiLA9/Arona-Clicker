import {presetFor,type BoundTarget,type ChallengeCatalog} from './challenge'
import {names} from './engine'
import type {Roam} from './roaming'
import {behaviorOf} from './round'
import {resolveCardContext,type Skin} from './skins'
import {actorCards,type TemporaryCards} from './training'
import {translateStats} from './translation'

// Derived once per encounter. Only the binding belongs in a save.
export function assembleChallenge(catalog:ChallengeCatalog,bound:BoundTarget,r:Roam,
  grants:Omit<TemporaryCards,'items'>={},skin:Skin='标准'){
  const context={activity:catalog.entries.get(bound.event)!.activity,target:bound.tags}
  const temp={...grants,items:r.items}
  function participant(actor:number|'teacher'){
    const {stats,holdings,cards}=actorCards(r.cohort,actor,temp,r.teacherStats)
    const base=translateStats(stats)
    const candidates=cards.flatMap(card=>{
      const expression=resolveCardContext(card,context,skin)
      if(!expression.applicable||!card.numbers)return []
      return [{card,expression,sources:holdings.get(card.id)!.sources,behavior:behaviorOf(card.numbers,card.pierce)}]
    })
    return {actor,stats,base,candidates}
  }
  const companions=[...new Set(r.session?.companions)].filter(id=>
    Number.isSafeInteger(id)&&names[id]&&id!==bound.student&&!r.absent.includes(id))
  const team=[participant('teacher'),...companions.map(participant)]
  const candidates=bound.cards.map(id=>{
    const card=presetFor(catalog,bound.event,id)!
    return {card,behavior:behaviorOf(card)}
  })
  return {team,target:{bound,candidates}}
}
