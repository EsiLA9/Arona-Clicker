import type { StoryDraftNode } from './model';

type Obj = Record<string, unknown>;
const record = (value: unknown): Obj | null => value !== null && typeof value === 'object' && !Array.isArray(value) ? value as Obj : null;
function nodeOverlayActions(node:StoryDraftNode):{path:(string|number)[];action:Obj}[] {
  const found:{path:(string|number)[];action:Obj}[]=[];
  const visit=(value:unknown,path:(string|number)[])=>{if(!value||typeof value!=='object')return;if(Array.isArray(value)){value.forEach((child,index)=>visit(child,[...path,index]));return;}const row=value as Obj;if(row.kind==='overlay'&&record(row.command)?.command==='show')found.push({path,action:row});for(const [key,child] of Object.entries(row))visit(child,[...path,key]);};visit(node,[]);
  return found;
}
export function hasStoryNodeOverlay(node:StoryDraftNode):boolean {
  return ((node.type==='talklet'||node.type==='click')&&node.performance?.layout?.mode==='positioned') || nodeOverlayActions(node).length>0;
}
