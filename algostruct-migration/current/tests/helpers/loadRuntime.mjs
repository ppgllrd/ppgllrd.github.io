import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';

const ROOT_DIR = path.resolve(import.meta.dirname, '..', '..');

const BASE_SCRIPTS = [
  'shared/js/core/themes.js',
  'shared/js/core/visualPrimitives.js',
  'shared/js/core/visualComponents.js',
  'shared/js/core/sceneInterpolation.js',
  'shared/js/core/semanticScene.js',
  'shared/js/core/trace.js',
  'shared/js/appsCatalog.js'
];

export function loadAlgoStruct(extraScripts = []) {
  globalThis.AlgoStruct = {};
  if (typeof globalThis.window === 'undefined') {
    globalThis.window = globalThis;
  }

  for (const relPath of [...BASE_SCRIPTS, ...extraScripts]) {
    const absPath = path.join(ROOT_DIR, relPath);
    const code = fs.readFileSync(absPath, 'utf8');
    vm.runInThisContext(code, { filename: relPath });
  }

  return globalThis.AlgoStruct;
}
