import type {DialogueLine} from './engine'
import type {CheckPlan} from './roaming-check'
import type {Pace} from './roaming-pace'
import {choose} from './roaming-random'
export type StoryNode=
 | {kind:'line';row:DialogueLine;pace?:Pace}
 | {kind:'choice';options:{id:string;label:string;say:string;then:StoryNode[]}[];explicit?:boolean}
 | {kind:'random';branches:{weight:number;then:StoryNode[]}[]}
 | {kind:'write';key:string;value:string}
 | {kind:'when';key:string;cases:Record<string,StoryNode[]>;otherwise?:StoryNode[]}
 | {kind:'check';plan:CheckPlan&{stat:number;difficulty:number};key:string}
 | {kind:'reply';spec:import('./roaming-replies').Reply;who:number}
 | {kind:'acquire';items:readonly import('./roaming-belongings').Kind[]}
 | {kind:'challenge'}
 | {kind:'call';fragment:string}
 | {kind:'end'}
export type StoryTemplate={body:StoryNode[];fragments?:Record<string,StoryNode[]>}
export type BranchState={signature?:string;frames:{seq:string;cursor:number}[];current?:string;values:Record<string,string>;done?:boolean;choices:Record<string,string>;last?:string;confrontation?:boolean;challengeRngSettled?:boolean}
export function compileStory(story:StoryTemplate){
 const sequences=new Map<string,StoryNode[]>(),nodes=new Map<string,StoryNode>(),calls=new Map<string,Set<string>>()
 const walk=(seq:StoryNode[],key:string,owner:string,depth=0)=>{
  if(depth>16||nodes.size+seq.length>10000)throw Error('故事结构超过预算')
  sequences.set(key,seq)
  for(const [i,n] of seq.entries()){
   const path=key+'/'+i;nodes.set(path,n)
   if(n.kind==='choice'){
    if(!n.options.length||new Set(n.options.map(o=>o.id)).size!==n.options.length)throw Error(path+' 选择无效')
    n.options.forEach((o,j)=>walk(o.then,path+'/choice'+j,owner,depth+1))
   }else if(n.kind==='random'){
    if(!n.branches.some(b=>b.weight>0)||n.branches.some(b=>!Number.isFinite(b.weight)||b.weight<0))throw Error(path+' 随机分支权重无效')
    n.branches.forEach((b,j)=>walk(b.then,path+'/random'+j,owner,depth+1))
   }else if(n.kind==='when'){
    for(const [j,arr] of Object.values(n.cases).entries())walk(arr,path+'/case'+j,owner,depth+1)
    if(n.otherwise)walk(n.otherwise,path+'/else',owner,depth+1)
   }else if(n.kind==='call'){
    if(!Object.hasOwn(story.fragments??{},n.fragment))throw Error(path+' 共享片段无效')
    const names=calls.get(owner)??new Set();names.add(n.fragment);calls.set(owner,names)
   }
  }
 }
 walk(story.body,'body','body')
 for(const [id,seq] of Object.entries(story.fragments??{}))walk(seq,'fragment/'+id,id)
 const visiting=new Set<string>(),done=new Set<string>()
 const visit=(id:string)=>{if(visiting.has(id))throw Error('共享片段循环：'+id);if(done.has(id))return;visiting.add(id);for(const child of calls.get(id)??[])visit(child);visiting.delete(id);done.add(id)}
 for(const id of calls.keys())visit(id)
 // The first revision deliberately supports just one potential real confrontation.
 const counts=new Map<StoryNode[],number>()
 const count=(seq:StoryNode[]):number=>{if(counts.has(seq))return counts.get(seq)!;const result=seq.reduce((sum,n)=>sum+(n.kind==='challenge'?1:n.kind==='call'?count(story.fragments![n.fragment]):n.kind==='choice'?Math.max(0,...n.options.map(o=>count(o.then))):n.kind==='random'?Math.max(0,...n.branches.map(o=>count(o.then))):n.kind==='when'?Math.max(0,...Object.values(n.cases).map(count),count(n.otherwise??[])):0),0);counts.set(seq,result);return result}
 if(count(story.body)>1)throw Error('一个局部故事至多一次对峙')
 // Structural revision protects saved local cursors against later author reordering.
 const shape=JSON.stringify([...nodes].map(([key,node])=>[key,node.kind,node.kind==='choice'?node.options.map(x=>x.id):node.kind==='call'?node.fragment:node.kind==='check'?node.key:null]))
 let hash=2166136261;for(const ch of shape)hash=Math.imul(hash^ch.charCodeAt(0),16777619)
 return {sequences,nodes,signature:(hash>>>0).toString(16)}
}
export type StoryProgram=ReturnType<typeof compileStory>
export const startBranch=(values:Record<string,string>={},signature?:string):BranchState=>({...(signature?{signature}:{}),frames:[{seq:'body',cursor:0}],values:{...values},choices:{}})
export function currentBranch(program:StoryProgram,state:BranchState){return state.current?program.nodes.get(state.current):undefined}
export function branchNext(program:StoryProgram,state:BranchState,random:()=>number){
 delete state.current
 for(let i=0;i<64;i++){
  const frame=state.frames.at(-1)
  if(!frame){state.done=true;return}
  const sequence=program.sequences.get(frame.seq)
  if(!sequence||frame.cursor<0||frame.cursor>sequence.length)throw Error('故事局部路径已失效')
  if(frame.cursor===sequence.length){state.frames.pop();continue}
  const path=frame.seq+'/'+frame.cursor++,n=program.nodes.get(path)!
  let seq:string|undefined
  if(n.kind==='end'){state.frames=[];state.done=true;return}
  if(n.kind==='write'){state.values[n.key]=n.value;continue}
  if(n.kind==='call')seq='fragment/'+n.fragment
  else if(n.kind==='random'){const row=choose(n.branches,random)!;seq=path+'/random'+n.branches.indexOf(row)}
  else if(n.kind==='when'){const j=Object.keys(n.cases).indexOf(state.values[n.key]);seq=j>=0?path+'/case'+j:n.otherwise?path+'/else':undefined}
  else {state.current=path;return n}
  if(seq)state.frames.push({seq,cursor:0})
  if(state.frames.length>32)throw Error('故事返回栈过深')
 }
 throw Error('连续无交互的故事节点超过预算')
}
export function selectBranch(program:StoryProgram,state:BranchState,option:number){
 const n=currentBranch(program,state)
 if(n?.kind!=='choice'||!n.options[option])throw Error('故事选择已经失效')
 const path=state.current!,picked=n.options[option]
 state.choices[path]=picked.id;state.frames.push({seq:path+'/choice'+option,cursor:0})
 delete state.current;return picked
}

const programs=new WeakMap<StoryTemplate,StoryProgram>()
export function storyProgram(template:StoryTemplate){let p=programs.get(template);if(!p){p=compileStory(template);programs.set(template,p)}return p}
export function validBranch(program:StoryProgram,s:BranchState){
 return !!s&&(!s.signature||s.signature===program.signature)&&Array.isArray(s.frames)&&s.frames.length<=32&&s.frames.every(f=>program.sequences.has(f.seq)&&Number.isSafeInteger(f.cursor)&&f.cursor>=0&&f.cursor<=program.sequences.get(f.seq)!.length)&&!!s.values&&!!s.choices&&(!s.current||program.nodes.has(s.current))
}
