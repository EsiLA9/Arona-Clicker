import ts from 'typescript';
import { relative } from 'node:path';
import { readFileSync } from 'node:fs';

const presentation = 'src/ui/presentation/';
export const blocked: Record<string, string[]> = {
  'src/engine/core/theme-runtime.ts': ['RuntimeThemeManager.resolve','RuntimeThemeManager.resolveScope','composeThemeBackground'],
  'src/arona-clicker/services/progression/color-system.ts': [
    'ColorSystem.runtimeTheme','ColorSystem.selectorBaseTheme','ColorSystem.resolveLayerTokens',
  ],
  'src/arona-clicker/services/presentation/legacy-theme-rules.ts': ['deriveThemeTokens','resolveTheme'],
  [presentation+'theme-tree.ts']: ['buildThemeTree','buildThemeVars'],
  [presentation+'theme-palette.ts']: ['resolveThemeNode','resolveThemeNodes','resolveScopedThemeNodes',
    'buildThemeNodeVars','buildScopedThemeNodeVars','buildThemeCompatibilityVars','buildScopedThemeCompatibilityVars'],
  [presentation+'theme-cascade-service.ts']: ['createThemeScopeCascade','resolveThemeBackgroundCascade',
    'themeBaseColorForState','themeBaseLayerForState'],
  [presentation+'background-color.ts']: ['BackgroundInkService.ink','compositeBackgroundInk'],
  [presentation+'background-service.ts']: ['buildBackgroundView','renderBackground'],
  [presentation+'presentation-service.ts']: ['buildPresentationView','renderPresentationHostBackground','renderPresentationRegion'],
  'src/ui/workspace/editor-workspace-appearance.ts': ['EditorWorkspaceTheme.resolve','EditorWorkspaceTheme.projectViews',
    'EditorWorkspaceTheme.project','EditorWorkspaceTheme.buildViews','EditorWorkspaceTheme.resolveLayer','EditorWorkspaceTheme.themeTree'],
};
const controller = 'src/ui/controller/controller.ts';
const appearance = 'src/ui/workspace/appearance-runtime.ts';
const pathOf = (file:string) => relative(process.cwd(),file).replace(/\\/g,'/');

function symbolName(node:ts.Node) {
  if (ts.isFunctionDeclaration(node)) return node.name?.text;
  if (ts.isMethodDeclaration(node) && ts.isClassDeclaration(node.parent))
    return node.parent.name?.text+'.'+node.name.getText();
}

// Instrument definitions before Vite compiles any imports. References cached during boot stay guarded.
export function instrument(path:string, code:string, cold:boolean) {
  const expected = new Set(blocked[path]);
  const file = ts.createSourceFile(path,code,ts.ScriptTarget.Latest,true);
  const edits: {start:number;end:number;text:string}[] = [];
  let injected = false;
  function visit(node:ts.Node) {
    const name = symbolName(node);
    if (ts.isClassDeclaration(node) && node.name?.text==='NextPipeline') {
      edits.push({start:node.end,end:node.end,text:';globalThis.__themeGuard.observe(NextPipeline.prototype);'});
    }
    if (name && expected.has(name) && (ts.isMethodDeclaration(node) || ts.isFunctionDeclaration(node)) && node.body) {
      const start = node.body.getStart()+1;
      edits.push({start,end:start,text:'globalThis.__themeGuard.hit('+JSON.stringify(name)+',this);'});
      expected.delete(name);
    }
    if (path===appearance && ts.isPropertyDeclaration(node) && ts.isClassDeclaration(node.parent)
      && node.parent.name?.text==='AppearanceRuntime' && node.name.getText()==='nextTheme' && node.initializer) {
      if (node.initializer.kind!==ts.SyntaxKind.FalseKeyword) throw Error('Legacy default changed');
      injected = true;
      edits.push({start:node.initializer.getStart(),end:node.initializer.end,
        text:'globalThis.__themeGuard.start('+cold+')'});
    }
    ts.forEachChild(node,visit);
  }
  visit(file);
  if (expected.size || (path===appearance && !injected)) throw Error('Missing guard: '+path+' '+[...expected]);
  for (const edit of edits.reverse()) code=code.slice(0,edit.start)+edit.text+code.slice(edit.end);
  return code;
}

export function validateManifest() {
  for (const path of [...Object.keys(blocked),appearance]) instrument(path,readFileSync(path,'utf8'),true);
}

// Follow actual symbol references across aliases and barrels. A shared module does not grant
// permission to use every export, nor does a type-only reference execute a visual service.
export function traceNext() {
  const roots = ['src/engine/theme-next/scheme.ts','src/engine/theme-next/foreground.ts',
    presentation+'next-consumer-bindings.ts',presentation+'next-surfaces.ts',presentation+'next-render-plan.ts',
    'src/arona-clicker/services/presentation/next-theme-input.ts','src/ui/controller/next-theme-session.ts',
    'src/ui/controller/next-pipeline.ts','src/ui/controller/theme-lab-draft.ts','src/ui/controller/theme-lab.ts'];
  const program=ts.createProgram(roots,{target:ts.ScriptTarget.ESNext,module:ts.ModuleKind.ESNext,
    moduleResolution:ts.ModuleResolutionKind.Bundler,types:[],skipLibCheck:true});
  const checker=program.getTypeChecker();
  const paths:string[][]=[];
  for (const root of roots) {
    const file=program.getSourceFile(root);
    if (!file) throw Error('Missing Next entry '+root);
    const seen=new Set<ts.Node>();
    function follow(node:ts.Node, chain:string[]) {
      if (seen.has(node)) return;
      seen.add(node);
      const path=pathOf(node.getSourceFile().fileName);
      if (!path.startsWith('src/') || node.getSourceFile().isDeclarationFile) return;
      const name=symbolName(node);
      // Both UI modes send this request. Its Legacy branch is deliberately reachable.
      if (path===controller && name==='UIController.requestThemePipeline'||path===appearance && name==='AppearanceRuntime.requestThemePipeline') return;
      if (name && blocked[path]?.includes(name)) { paths.push([...chain,path+'#'+name]); return; }
      function scan(child:ts.Node) {
        if (ts.isImportDeclaration(child) || ts.isTypeNode(child) || ts.isInterfaceDeclaration(child)) return;
        // Class fields such as controller.workbench are live data. Merely reading a constructed
        // object does not execute the callbacks captured by its initializer. A callable
        // field/getter, function alias or module value is still followed.
        if (ts.isIdentifier(child)) {
          let symbol=checker.getSymbolAtLocation(child);
          if (symbol && symbol.flags & ts.SymbolFlags.Alias) symbol=checker.getAliasedSymbol(symbol);
          for (const decl of symbol?.declarations ?? []) {
            if (ts.isFunctionDeclaration(decl) || ts.isMethodDeclaration(decl) || ts.isVariableDeclaration(decl) || ts.isGetAccessorDeclaration(decl) || (ts.isPropertyDeclaration(decl) && decl.initializer && (ts.isArrowFunction(decl.initializer) || ts.isFunctionExpression(decl.initializer)))) {
              const at=child.getSourceFile().getLineAndCharacterOfPosition(child.getStart()).line+1;
              follow(decl,[...chain,path+':'+at+' '+child.text]);
            }
          }
        }
        ts.forEachChild(child,scan);
      }
      scan(node);
    }
    follow(file,[]);
  }
  return paths;
}

export function guardTransform(id:string, code:string, cold:boolean) {
  const path=pathOf(id.split('?')[0]);
  if ((path.startsWith('src/') && path.endsWith('.ts') && code.includes('class NextPipeline')) || path===appearance || Object.prototype.hasOwnProperty.call(blocked,path)) return instrument(path,code,cold);
}
