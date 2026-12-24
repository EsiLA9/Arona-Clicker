// Static authored import/export closure for the actual files touched by change_cost.py.
// Not a substitute for the full atlas: graph is src TS only and excludes dynamic import edges.
import fs from 'node:fs';
import path from 'node:path';
import ts from 'typescript';
const [before,after]=process.argv.slice(2).map(p=>path.resolve(p));
function graph(root){
 const src=path.join(root,'src'),files=[];
 function walk(dir){for(const x of fs.readdirSync(dir,{withFileTypes:true})){const p=path.join(dir,x.name);if(x.isDirectory())walk(p);else if(x.isFile()&&/\.(ts|tsx)$/.test(p))files.push(p);}}
 walk(src);
 const values=new Map(),mixed=new Map(),set=new Set(files.map(f=>path.normalize(f)));
 const options={moduleResolution:ts.ModuleResolutionKind.Bundler,target:ts.ScriptTarget.ES2020,module:ts.ModuleKind.ESNext};
 const isOnlyType=decl=>{
  const clause=decl.importClause;
  if(decl.isTypeOnly||clause?.isTypeOnly)return true;
  if(clause?.name)return false;
  const elements=clause?.namedBindings?.elements??decl.exportClause?.elements;
  return !!elements?.length&&elements.every(el=>el.isTypeOnly);
 };
 for(const f of files){
  const ast=ts.createSourceFile(f,fs.readFileSync(f,'utf8'),ts.ScriptTarget.Latest,true);
  const all=new Set(),val=new Set();
  for(const node of ast.statements){
   if(!(ts.isImportDeclaration(node)||ts.isExportDeclaration(node))||!node.moduleSpecifier||!ts.isStringLiteral(node.moduleSpecifier))continue;
   const result=ts.resolveModuleName(node.moduleSpecifier.text,f,options,ts.sys).resolvedModule?.resolvedFileName;
   if(!result)continue;
   const target=path.normalize(result);if(!set.has(target))continue;
   all.add(target);if(!isOnlyType(node))val.add(target);
  }mixed.set(f,all);values.set(f,val);
 }
 function closure(edges,roots){const visited=new Set(roots),todo=[...roots];while(todo.length){for(const x of edges.get(todo.pop())??[]){if(!visited.has(x)){visited.add(x);todo.push(x);}}}return visited.size-roots.length;}
 return paths=>{const roots=paths.map(p=>path.join(root,p));return{roots:paths.length,lines:paths.reduce((n,p)=>n+fs.readFileSync(path.join(root,p),'utf8').split(/\r?\n/).length-1,0),
  directMixed:roots.reduce((n,f)=>n+(mixed.get(f)?.size??0),0),
  transitiveMixed:closure(mixed,roots),transitiveValues:closure(values,roots)};};
}
const a=graph(before),b=graph(after);
const action='src/ui/controller/controller-actions-inventory.ts',view='src/ui/components/inventory/next-inventory-page.ts',fields='src/ui/story-editor/property-fields.ts',contract='src/data-services/contracts/gameplay-map.ts',rule='src/arona-clicker/services/map/gameplay-b-target-selection.ts';
const samples={
 inventory:{before:[view,action],after:[view,action]},
 editor:{before:[fields,'src/ui/story-editor/controller.ts'],after:[fields,'src/ui/story-editor/property-inspector.ts']},
 map:{before:[contract,'src/data-services/registry/registry-validate.ts',rule,'src/arona-clicker/services/map/gameplay-b-action-preview-resolver.ts'],after:[contract,'src/data-services/validation/gameplay-map-action-catalog.ts',rule]},
};
for(const [name,paths]of Object.entries(samples))console.log(JSON.stringify({sample:name,before:a(paths.before),after:b(paths.after)}));
