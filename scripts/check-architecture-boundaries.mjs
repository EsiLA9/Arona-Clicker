import fs from 'node:fs';
import path from 'node:path';
import ts from 'typescript';
import { fileURLToPath } from 'node:url';
import { buildAtlas } from './architecture/atlas.mjs';
import { evaluateRatchet, describe } from './architecture/ratchet.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const engineRoot = path.join(root, 'src', 'engine');
const dataServicesRoot = path.join(root, 'src', 'data-services');
const forbiddenRoots = [
  path.join(root, 'src', 'ui'),
  path.join(root, 'src', 'data'),
  path.join(root, 'src', 'save'),
  path.join(root, 'src', 'arona-clicker'),
  path.join(root, 'src', 'data-services'),
];
function listTypeScriptFiles(directory) {
  const files = [];
  for (const entry of fs.readdirSync(directory, { withFileTypes: true })) {
    const fullPath = path.join(directory, entry.name);
    if (entry.isDirectory()) files.push(...listTypeScriptFiles(fullPath));
    else if (entry.isFile() && fullPath.endsWith('.ts')) files.push(fullPath);
  }
  return files;
}

function isWithin(filePath, directory) {
  const relative = path.relative(directory, filePath);
  return relative === '' || (!relative.startsWith('..') && !path.isAbsolute(relative));
}

const violations = [];
const importPattern = /(?:from\s+|import\s*(?:\(\s*)?)['"]([^'"]+)['"]/g;

function checkBoundary(sources, forbidden, label) {
for (const filePath of sources) {
  const source = fs.readFileSync(filePath, 'utf8');
  for (const match of source.matchAll(importPattern)) {
    const specifier = match[1];
    if (!specifier.startsWith('.')) continue;
    const resolved = path.resolve(path.dirname(filePath), specifier.replace(/\.tsx?$/, ''));
    const target = forbidden.find(directory => isWithin(resolved, directory));
    if (target) {
      violations.push({
        file: path.relative(root, filePath),
        import: specifier,
        target: path.relative(root, target),
        label,
      });
    }
  }
}
}

checkBoundary(listTypeScriptFiles(engineRoot), forbiddenRoots, 'src/engine');
checkBoundary(listTypeScriptFiles(dataServicesRoot), [
  path.join(root, 'src', 'arona-clicker'),
  path.join(root, 'src', 'ui'),
  path.join(root, 'src', 'data'),
  path.join(root, 'src', 'save'),
], 'src/data-services');
const workbenchRoot = path.join(root, 'src', 'ui', 'workspace');
checkBoundary(['browse-instance-manager', 'editor-workbench', 'editor-datapack-management', 'datapack-actions']
  .map(file => path.join(workbenchRoot, file + '.ts')),
  [path.join(root, 'src', 'ui', 'controller')], 'Workbench tools');
// Independently reusable controls receive actions and display data, not an
// owning UI Controller. Keep domain pages free to compose those controls.
checkBoundary(listTypeScriptFiles(path.join(root, 'src', 'ui', 'components', 'shared')),
  ['controller/controller.ts','story-editor/controller.ts','workspace/area-map-controller.ts'].map(file => path.join(root, 'src', 'ui', file.replace(/\.ts$/, ''))),
  'Shared UI controls do not import controllers');
// The old projection subdirectory was retired with the unified Field Trip
// run. Guard its successor, including future services, rather than an empty
// historical path. Only the existing Registry port adapter may see Registry.
const mapRoot = path.join(root, 'src', 'arona-clicker', 'services', 'map');
const mapFiles = listTypeScriptFiles(mapRoot);
checkBoundary(mapFiles, [
  path.join(root, 'src', 'arona-clicker', 'runtime'),
  path.join(root, 'src', 'ui'),
  path.join(root, 'src', 'app'),
], 'Map services');
checkBoundary(mapFiles.filter(file => file !== path.join(mapRoot, 'registry-map-content-resolver.ts')), [
  path.join(root, 'src', 'data-services', 'registry'),
], 'Map services use content resolver');

const uiRoot = path.join(root, 'src', 'ui');
const boot = path.join(uiRoot, 'main.ts');
const demo = path.join(uiRoot, 'development', 'area-map-demo.ts');
const controller = path.join(uiRoot, 'controller', 'controller.ts');
const forbiddenUiRoots = [
  path.join(root, 'src', 'arona-clicker', 'state', 'state-mutation-service'),
  ...['runtime', 'runtime-game-instance', 'runtime-game-surface', 'runtime-wiring', 'runtime-development-commands']
    .map(file => path.join(root, 'src', 'arona-clicker', 'runtime', file)),
];
checkBoundary(listTypeScriptFiles(uiRoot).filter(file => ![boot, demo, controller].includes(file)),
  forbiddenUiRoots, 'UI uses read models and commands');
checkBoundary([controller], forbiddenUiRoots.filter(file => file !== path.join(root, 'src', 'arona-clicker', 'runtime', 'runtime')),
  'UI Controller uses read models and commands');

const gameRoot = path.join(root, 'src', 'arona-clicker');
const publicApp = path.join(root, 'src', 'app', 'index.ts');
checkBoundary([path.join(gameRoot, 'index.ts'), publicApp], [
  ...['runtime', 'services', 'state'].map(name => path.join(gameRoot, name)),
  path.join(root, 'src', 'app', 'runtime-bootstrap'),
], 'Public barrels do not export runtime internals');

// Actual object boundary as well as import direction. Prevent resurrecting raw global handles
// or accessing static service members through an accidental cast at a UI action call-site.
const rawGameMembers = new Set(['mutations', 'effectEngine', 'tickSystem', 'funcletExecutor', 'triggerSystem',
  'storyService', 'storyPresentation', 'itemService', 'enhancementService', 'initService', 'spotService',
  'sessionService', 'chatFlowService', 'imageStore', 'eventBus', 'devLog', 'inits']);
function checkUiGameSurface(file) {
  const source = ts.createSourceFile(file, fs.readFileSync(file, 'utf8'), ts.ScriptTarget.ESNext, true);
  ts.forEachChild(source, visit);
  function visit(node) {
    if (ts.isPropertyAccessExpression(node) || ts.isElementAccessExpression(node)) {
      let receiver = node.expression;
      while (ts.isAsExpression(receiver) || ts.isParenthesizedExpression(receiver) || ts.isNonNullExpression(receiver)) receiver = receiver.expression;
      const rawGame = ts.isIdentifier(receiver) ? receiver.text === 'game'
        : ts.isPropertyAccessExpression(receiver) && receiver.name.text === 'game';
      const key = ts.isPropertyAccessExpression(node) ? node.name.text
        : ts.isStringLiteral(node.argumentExpression) ? node.argumentExpression.text : '';
      if (key === '__game' || (rawGame && file !== boot && file !== demo && rawGameMembers.has(key))) {
        violations.push({ file: path.relative(root, file), import: node.getText(source),
          target: key, label: 'UI must not receive raw instance services' });
      }
    }
    ts.forEachChild(node, visit);
  }
}
for (const file of listTypeScriptFiles(uiRoot)) checkUiGameSurface(file);

// Keep existing checks; augment regex-era checks with compiler resolution + static SCC guard.
const atlas = buildAtlas(root);
const baseline = JSON.parse(fs.readFileSync(path.join(root, 'scripts', 'architecture', 'ratchet-baseline.json'), 'utf8'));
const ratchet = evaluateRatchet(atlas, baseline);
for (const item of ratchet.warnings) console.warn('Architecture review: ' + describe(item));
for (const item of ratchet.violations) console.error('Architecture ratchet: ' + describe(item));
if (ratchet.violations.length) process.exitCode = 1;

if (violations.length > 0) {
  console.error('Architecture boundary violations:');
  for (const violation of violations) {
    console.error('- ' + violation.label + ': ' + violation.file + ' imports ' + violation.import + ' (' + violation.target + ')');
  }
  process.exit(1);
}

if (process.exitCode) process.exit(process.exitCode);
console.log('Architecture boundary check passed: Engine, Data Services, Workbench tools, Shared UI controls, Map services and UI game ports.');
