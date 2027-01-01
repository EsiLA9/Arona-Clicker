import {choose} from './roaming-random'
import type {Episode} from './roaming-content'
import type {Effect} from './translation'

export type Exit = ({card:string;action?:never}|{card?:never;action:string}) & {prefer?:boolean} & ({result:string;bonus?:never}|{bonus:number;result?:never})
type Additions = {tags?:string[];cards?:string[];exits?:Exit[]}
export type Problem = Additions & {id:string;weight:number;prefix?:string;delta?:number}
export type Target = Additions & {id:string;name:string;progress:number;speed?:number;student?:number}
export type Preset = {id:string;effect:Effect;amount:number;sCost:number;label?:string;description?:string;interrupt?:boolean}
export type Challenge = {
  activity:string[];meter:string;budget:number;preference?:number
  targets:{ref:string;weight:number;background?:string[];problems?:Problem[]}[]
  results:{id:string;text:string}[]
  defaults:{success:string;failure:string;timeout?:string}
  exits?:Exit[]
}

function index<T extends {id:string}>(rows:T[],path:string){
  const map=new Map<string,T>()
  for(const row of rows){
    if(!row.id.trim()||map.has(row.id))throw Error(path+'/'+row.id+' 重复或为空')
    map.set(row.id,row)
  }
  return map
}
const positive=(n:number)=>Number.isSafeInteger(n)&&n>0
function weights(rows:{weight:number}[],path:string){
  let sum=0
  for(const [i,row] of rows.entries()){
    sum+=row.weight
    if(!(row.weight>=0&&Number.isFinite(sum)))throw Error(path+'/'+i+'/weight')
  }
}

// Resolve only references used by each event. A shared target never inherits another event's problems.
export function compileChallenges(episodes:Record<string,Episode>,targets:Target[],cards:Preset[]){
  const objects=index(targets,'targets'),presets=index(cards,'cards')
  for(const card of cards)if(!positive(card.amount)||!Number.isSafeInteger(card.sCost))throw Error('cards/'+card.id+'/amount or sCost')
  const entries=new Map<string,Challenge>()
  for(const [id,episode] of Object.entries(episodes)){
    const c=episode.challenge
    if(!c)continue
    const path=id+'/challenge/'
    if(!positive(c.budget))throw Error(path+'budget')
    if(!c.activity.length||!c.activity.every(t=>t.trim()))throw Error(path+'activity')
    if(!c.meter.trim())throw Error(path+'meter')
    if(c.preference!==undefined&&!(c.preference>=0&&c.preference<=1))throw Error(path+'preference')
    const results=index(c.results,path+'results')
    for(const row of c.results)if(!row.text.trim())throw Error(path+'results/'+row.id+'/text')
    const checkResult=(key:string,at:string)=>{if(!results.has(key))throw Error(path+at+'/'+key)}
    checkResult(c.defaults.success,'defaults/success')
    checkResult(c.defaults.failure,'defaults/failure')
    if(c.defaults.timeout!==undefined)checkResult(c.defaults.timeout,'defaults/timeout')
    function checkAdditions(part:Additions,at:string){
      for(const card of part.cards??[])if(!presets.has(card))throw Error(path+at+'/cards/'+card)
      for(const [i,exit] of (part.exits??[]).entries()){
        if(!((exit.card??exit.action)?.trim())||!!exit.card===!!exit.action)throw Error(path+at+'/exits/'+i)
        if(exit.bonus!==undefined){
          if(!positive(exit.bonus)||exit.result!==undefined)throw Error(path+at+'/exits/'+i+'/bonus')
        }else checkResult(exit.result,at+'/exits/'+i+'/result')
      }
    }
    checkAdditions(c,'event')
    weights(c.targets,path+'targets')
    const seen=new Set<string>()
    for(const option of c.targets){
      const at='targets/'+option.ref,obj=objects.get(option.ref)
      if(!obj||seen.has(option.ref))throw Error(path+at)
      seen.add(option.ref)
      if(obj.speed!==undefined&&!positive(obj.speed))throw Error(path+at+'/speed')
      if(!positive(obj.progress))throw Error(path+at+'/progress')
      if(obj.student!==undefined&&(!Number.isSafeInteger(obj.student)||obj.student<0))throw Error(path+at+'/student')
      checkAdditions(obj,at)
      const problems=option.problems??[]
      index(problems,path+at+'/problems')
      weights(problems,path+at+'/problems')
      for(const problem of problems){
        const here=at+'/problems/'+problem.id
        if(!positive(obj.progress+(problem.delta??0)))throw Error(path+here+'/delta')
        checkAdditions(problem,here)
      }
    }
    entries.set(id,c)
  }
  return {entries,objects,presets}
}
export type ChallengeCatalog=ReturnType<typeof compileChallenges>

// Pass the current story serial and its scoped RNG. No mutation of the scene or the catalog.
export function bindChallenge(catalog:ChallengeCatalog,event:string,serial:number,background:readonly string[],
  random:()=>number,canMeet:(id:number)=>boolean=()=>true){
  const c=catalog.entries.get(event)
  if(!c)throw Error(event+'/challenge 未声明')
  const targets=c.targets.filter(t=>{
    const student=catalog.objects.get(t.ref)!.student
    return (student===undefined||canMeet(student))&&t.background?.every(x=>background.includes(x))!==false
  })
  const option=choose(targets,random)
  if(!option)return {kind:'not-found' as const,event,serial}
  const obj=catalog.objects.get(option.ref)!
  const problem=choose(option.problems??[],random)
  return {
    kind:'bound' as const,event,serial,ref:obj.id,student:obj.student,problem:problem?.id,
    name:(problem?.prefix??'')+obj.name,
    tags:[...new Set([...(obj.tags??[]),...(problem?.tags??[])])],
    progress:obj.progress+(problem?.delta??0),
    cards:[...new Set([...(obj.cards??[]),...(problem?.cards??[])])]
  }
}
export type BoundTarget=Extract<ReturnType<typeof bindChallenge>,{kind:'bound'}>
