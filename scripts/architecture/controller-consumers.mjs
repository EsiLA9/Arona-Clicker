// 0901/0958: read-only checker-based inventory. No product execution.
import ts from 'typescript';
import path from 'node:path';
import fs from 'node:fs';

const args = process.argv.slice(2);
const root = path.resolve(args.find(a => !a.startsWith('--')) ?? process.cwd());
const config = ts.getParsedCommandLineOfConfigFile(path.join(root, 'tsconfig.json'), {}, {
  ...ts.sys, onUnRecoverableConfigFileDiagnostic: diagnostic => { throw new Error(ts.flattenDiagnosticMessageText(diagnostic.messageText, '\n')); },
});
if (!config) throw new Error('Cannot parse tsconfig');
const program = ts.createProgram(config.fileNames, config.options);
const checker = program.getTypeChecker();
const rel = f => path.relative(root, f).split(path.sep).join('/');
// Optional fifth-group audit: same symbol walker, broader production scope.
const gameInstance = args.includes('--game-instance');
const controllerPath = gameInstance ? 'src/arona-clicker/runtime/runtime-game-instance.ts' : 'src/ui/controller/controller.ts';
const className = gameInstance ? 'GameInstance' : 'UIController';
const controllerFile = program.getSourceFile(path.join(root, controllerPath));
const cls = controllerFile?.statements.find(node => ts.isClassDeclaration(node) && node.name?.text === className);
if (!cls) throw new Error(className + ' class not found');
const classSymbol = checker.getSymbolAtLocation(cls.name);
const actualSymbol = symbol => symbol && symbol.flags & ts.SymbolFlags.Alias ? checker.getAliasedSymbol(symbol) : symbol;
const classType = type => type?.getSymbol() === classSymbol || type?.isUnionOrIntersection() && type.types.some(classType);
const isWhole = node => !!node && classType(checker.getTypeAtLocation(node));
const line = node => node.getSourceFile().getLineAndCharacterOfPosition(node.getStart()).line + 1;
const compact = node => node.getText().replace(/\s+/g, ' ').slice(0, 180);
function insideCallback(node) {
  for (let n = node.parent; n; n = n.parent) {
    if (ts.isArrowFunction(n) || ts.isFunctionExpression(n)) return true;
    if (ts.isFunctionDeclaration(n) || ts.isMethodDeclaration(n)) return false;
  }
  return false;
}
function visitTree(node, visit) { visit(node); ts.forEachChild(node, n => visitTree(n, visit)); }
function accessPath(node) {
  if (ts.isPropertyAccessExpression(node)) return node.name.text;
  if (ts.isElementAccessExpression(node)) return ts.isStringLiteralLike(node.argumentExpression) ? node.argumentExpression.text : '[' + compact(node.argumentExpression) + ']';
}
function isAccess(node) { return ts.isPropertyAccessExpression(node) || ts.isElementAccessExpression(node); }
function destination(node) {
  if (ts.isCallExpression(node) || ts.isNewExpression(node)) {
    const signature = checker.getResolvedSignature(node);
    const declaration = signature?.declaration;
    return compact(node.expression) + (declaration ? ' @ ' + rel(declaration.getSourceFile().fileName) + ':' + line(declaration) : '');
  }
  return ts.SyntaxKind[node.kind] + ' ' + compact(node);
}
const consumers = [], composition = [];
for (const source of program.getSourceFiles().slice().sort((a,b) => a.fileName.localeCompare(b.fileName))) {
  const file = rel(source.fileName);
  if (!file.startsWith(gameInstance ? 'src/' : 'src/ui/') || source.isDeclarationFile) continue;
  const imports = [], declarations = [], accesses = [], forwards = [], aliases = [], borrowed = [], symbolReferences = [];
  function referencesClass(node) {
    let found = false;
    if (node) visitTree(node, n => { if (ts.isIdentifier(n) && actualSymbol(checker.getSymbolAtLocation(n)) === classSymbol) found = true; });
    return found;
  }
  // Include imported aliases, import type expressions and type references (Pick/WeakMap etc).
  visitTree(source, node => {
    if (ts.isImportSpecifier(node) && actualSymbol(checker.getSymbolAtLocation(node.name)) === classSymbol) {
      const statement = node.parent.parent.parent;
      imports.push({ line: line(node), kind: statement.importClause?.isTypeOnly || node.isTypeOnly ? 'type' : 'value',
        local: node.name.text });
    }
    if (ts.isIdentifier(node) && actualSymbol(checker.getSymbolAtLocation(node)) === classSymbol) {
      symbolReferences.push({ line: line(node), text: compact(node.parent) });
    }
    if ((ts.isParameter(node) || ts.isPropertySignature(node) || ts.isVariableDeclaration(node)
      || ts.isTypeAliasDeclaration(node)) && referencesClass(node.type)) {
      declarations.push({ line: line(node), text: compact(node) });
    }
  });
  // Resolve typed whole-controller member paths, including binding.ctrl and aliases inferred by TS.
  visitTree(source, node => {
    if (isAccess(node) && isWhole(node.expression)) {
      let outer = node, keys = [accessPath(node)];
      while (isAccess(outer.parent) && outer.parent.expression === outer) { outer = outer.parent; keys.push(accessPath(outer)); }
      const parent = outer.parent;
      const write = ts.isBinaryExpression(parent) && parent.left === outer &&
        parent.operatorToken.kind >= ts.SyntaxKind.FirstAssignment && parent.operatorToken.kind <= ts.SyntaxKind.LastAssignment;
      const call = ts.isCallExpression(parent) && parent.expression === outer;
      accesses.push({ line: line(node), path: keys.join('.'), receiver: compact(node.expression), use: write ? 'write' : call ? 'call' : 'read', callback: insideCallback(node) });
      if (keys.length === 1 && ['game', 'host', 'commands', 'panelState', 'workbench', 'root'].includes(keys[0]) &&
          ((ts.isCallExpression(parent) && parent.arguments.includes(outer)) || ts.isVariableDeclaration(parent) || ts.isPropertyAssignment(parent)
            || ts.isReturnStatement(parent) || ts.isSpreadAssignment(parent))) {
        borrowed.push({ line: line(node), field: keys[0], target: destination(parent), callback: insideCallback(node) });
      }
    }
    if (ts.isVariableDeclaration(node) && node.initializer && isWhole(node.initializer)) {
      aliases.push({ line: line(node), kind: ts.isObjectBindingPattern(node.name) ? 'destructure' : 'alias', text: compact(node) });
    }
    if (ts.isParameter(node) && ts.isObjectBindingPattern(node.name) && isWhole(node)) aliases.push({ line: line(node), kind: 'destructure-parameter', text: compact(node) });
    if (ts.isCallExpression(node) || ts.isNewExpression(node)) {
      for (const argument of node.arguments ?? []) if (isWhole(argument)) {
        forwards.push({ line: line(argument), kind: 'argument', receiver: compact(argument), target: destination(node), callback: insideCallback(node) });
      }
    } else if (ts.isPropertyAssignment(node) && isWhole(node.initializer)) {
      forwards.push({ line: line(node), kind: 'object-property', receiver: compact(node.initializer), target: compact(node), callback: insideCallback(node) });
    } else if (ts.isShorthandPropertyAssignment(node)) {
      const symbol = checker.getShorthandAssignmentValueSymbol(node);
      if (symbol && classType(checker.getTypeOfSymbolAtLocation(symbol, node))) forwards.push({ line: line(node), kind: 'shorthand-property', receiver: node.name.text, target: compact(node.parent), callback: insideCallback(node) });
    } else if (ts.isSpreadAssignment(node) && isWhole(node.expression)) {
      forwards.push({ line: line(node), kind: 'spread', receiver: compact(node.expression), target: compact(node.parent), callback: insideCallback(node) });
    } else if (ts.isReturnStatement(node) && isWhole(node.expression)) {
      forwards.push({ line: line(node), kind: 'return', receiver: compact(node.expression), target: compact(node.parent), callback: insideCallback(node) });
    } else if (ts.isBinaryExpression(node) && node.operatorToken.kind === ts.SyntaxKind.EqualsToken && isWhole(node.right)) {
      forwards.push({ line: line(node), kind: 'assignment', receiver: compact(node.right), target: compact(node.left), callback: insideCallback(node) });
    }
  });
  const row = { file, imports, declarations, symbolReferences, accesses, aliases, forwards, borrowed };
  if (file === controllerPath) composition.push(row);
  else if (imports.length || symbolReferences.length || accesses.length || forwards.length || aliases.length) consumers.push(row);
}
const typed = consumers.filter(f => f.imports.some(i => i.kind === 'type'));
const summary = { importTypeFiles: typed.length, symbolReferenceFiles: consumers.filter(f => f.symbolReferences.length).length,
  consumersWithWholeTransfer: typed.filter(f => f.forwards.length > 0).length,
  imports: typed.map(f => f.file), extraConsumers: consumers.filter(f => !typed.includes(f)).map(f => f.file),
  compositionHandoffs: composition.reduce((n, f) => n + f.forwards.length, 0) };
console.log(JSON.stringify({ summary, consumers, composition }, null, 2));
