import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { loadAlgoStruct } from './helpers/loadRuntime.mjs';

const ROOT_DIR = path.resolve(import.meta.dirname, '..');

function collectFiles(dirRel, extFilter = null) {
  const out = [];
  const absDir = path.join(ROOT_DIR, dirRel);
  if (!fs.existsSync(absDir)) return out;
  for (const entry of fs.readdirSync(absDir, { withFileTypes: true })) {
    const rel = path.join(dirRel, entry.name);
    if (entry.isDirectory()) {
      out.push(...collectFiles(rel, extFilter));
    } else if (!extFilter || extFilter(entry.name)) {
      out.push(rel);
    }
  }
  return out;
}

test('no color literals exist outside shared/js/core/themes.js', () => {
  const htmlFiles = fs
    .readdirSync(ROOT_DIR)
    .filter(name => name.endsWith('.html'));
  const files = [
    ...collectFiles('apps', name => name.endsWith('.js') || name.endsWith('.css')),
    ...collectFiles('shared', name => name.endsWith('.js') || name.endsWith('.css')),
    ...htmlFiles
  ].filter(rel => rel !== path.join('shared', 'js', 'core', 'themes.js'));

  const colorLiteralRe = /#[0-9a-fA-F]{3,8}\b|\brgba?\s*\(|\bhsla?\s*\(/;
  const violations = [];

  for (const rel of files) {
    const content = fs.readFileSync(path.join(ROOT_DIR, rel), 'utf8');
    const lines = content.split('\n');
    lines.forEach((line, idx) => {
      if (colorLiteralRe.test(line)) {
        violations.push(`${rel}:${idx + 1}: ${line.trim()}`);
      }
    });
  }

  assert.deepEqual(violations, []);
});

test('CORE_THEMES and UI_THEMES expose symmetric light and dark tokens', () => {
  const AlgoStruct = loadAlgoStruct([]);
  const { CORE_THEMES, UI_THEMES } = AlgoStruct.core;

  const lightCoreKeys = Object.keys(CORE_THEMES.light).sort();
  const darkCoreKeys = Object.keys(CORE_THEMES.dark).sort();
  assert.deepEqual(darkCoreKeys, lightCoreKeys);

  for (const k of lightCoreKeys) {
    assert.notEqual(CORE_THEMES.light[k], undefined, `Missing light token ${k}`);
    assert.notEqual(CORE_THEMES.dark[k], undefined, `Missing dark token ${k}`);
  }

  assert.equal(CORE_THEMES.light.IS_DARK, false);
  assert.equal(CORE_THEMES.dark.IS_DARK, true);

  for (const k of Object.keys(UI_THEMES.dark)) {
    assert.ok(k in UI_THEMES.light, `Dark UI var ${k} should exist in light theme`);
  }
});

test('all app descriptors resolve legend colorKey tokens in both light and dark themes', () => {
  const catalogOnly = loadAlgoStruct([]);
  const catalog = catalogOnly.CATALOG;
  assert.equal(catalog.length, 33);

  for (const entry of catalog) {
    const html = fs.readFileSync(path.join(ROOT_DIR, entry.href), 'utf8');
    const scripts = [...html.matchAll(/<script[^>]*\ssrc="([^"]+)"/g)]
      .map(m => m[1])
      .filter(
        src =>
          src !== 'shared/js/core/themes.js' &&
          src !== 'shared/js/core/sceneInterpolation.js' &&
          src !== 'shared/js/appsCatalog.js' &&
          src !== 'shared/js/bootstrap.js'
      );

    const AlgoStruct = loadAlgoStruct(scripts);
    const { CORE_THEMES } = AlgoStruct.core;
    const app = AlgoStruct.getApp(entry.id);
    assert.ok(app && app.descriptor, `Missing registered app/descriptor for ${entry.id}`);

    for (const structView of [false, true]) {
      for (const mode of ['light', 'dark']) {
        const theme = CORE_THEMES[mode];
        const items = app.descriptor.getLegendItems({ structView }, theme);
        assert.ok(Array.isArray(items) && items.length > 0, `Empty legend for ${entry.id}`);
        for (const item of items) {
          assert.equal(item.color, undefined, `${entry.id} legend item ${item.id} must not hardcode color`);
          assert.equal(item.borderColor, undefined, `${entry.id} legend item ${item.id} must not hardcode borderColor`);
          if (item.colorKey) {
            assert.ok(
              Object.prototype.hasOwnProperty.call(theme, item.colorKey),
              `${entry.id} (${mode}) unknown legend colorKey: ${item.colorKey}`
            );
          }
          if (item.borderColorKey) {
            assert.ok(
              Object.prototype.hasOwnProperty.call(theme, item.borderColorKey),
              `${entry.id} (${mode}) unknown legend borderColorKey: ${item.borderColorKey}`
            );
          }
        }
      }
    }
  }
});

test('all theme token property accesses in apps/ and shared/ exist in CORE_THEMES', () => {
  const AlgoStruct = loadAlgoStruct([]);
  const { CORE_THEMES } = AlgoStruct.core;
  const files = [
    ...collectFiles('apps', name => name.endsWith('.js')),
    ...collectFiles('shared', name => name.endsWith('.js'))
  ].filter(rel => rel !== path.join('shared', 'js', 'core', 'themes.js'));

  const tokenRefRe = /\b(?:theme|activeTheme|COLORS|K)\.([A-Z][A-Z0-9_]*)\b/g;
  const missing = [];

  for (const rel of files) {
    const content = fs.readFileSync(path.join(ROOT_DIR, rel), 'utf8');
    let match;
    while ((match = tokenRefRe.exec(content)) !== null) {
      const key = match[1];
      if (!Object.prototype.hasOwnProperty.call(CORE_THEMES.light, key)) {
        missing.push(`${rel}: missing light token ${key}`);
      }
      if (!Object.prototype.hasOwnProperty.call(CORE_THEMES.dark, key)) {
        missing.push(`${rel}: missing dark token ${key}`);
      }
    }
  }

  assert.deepEqual(missing, []);
});

test('all 33 apps synchronize catalog descriptions, use homogeneous 3-section help dialogs, and enforce numeric inputMode on numeric entry presets', () => {
  const catalogOnly = loadAlgoStruct([]);
  const catalog = catalogOnly.CATALOG;
  assert.equal(catalog.length, 33);

  const chromeSource = fs.readFileSync(path.join(ROOT_DIR, 'shared', 'js', 'ui', 'chrome.js'), 'utf8');
  assert.ok(
    !chromeSource.includes('Navigation & Keyboard Shortcuts'),
    'chrome.js must not append Navigation & Keyboard Shortcuts to help dialogs'
  );

  // Verify chrome.js numeric presets all expose inputMode: 'numeric'
  const { loadAlgoStructWithChrome } = {
    loadAlgoStructWithChrome() {
      return loadAlgoStruct(['shared/js/ui/chrome.js']);
    }
  };
  const withChrome = loadAlgoStructWithChrome();
  const presets = withChrome.ui.ENTRY_PRESETS;
  for (const numericPreset of ['intValue', 'intList', 'otherSet', 'index', 'capacity', 'compactInt']) {
    assert.equal(presets[numericPreset]?.inputMode, 'numeric', `Preset ${numericPreset} must set inputMode: 'numeric'`);
  }

  for (const entry of catalog) {
    const html = fs.readFileSync(path.join(ROOT_DIR, entry.href), 'utf8');
    const scripts = [...html.matchAll(/<script[^>]*\ssrc="([^"]+)"/g)]
      .map(m => m[1])
      .filter(
        src =>
          src !== 'shared/js/core/themes.js' &&
          src !== 'shared/js/core/sceneInterpolation.js' &&
          src !== 'shared/js/appsCatalog.js' &&
          src !== 'shared/js/bootstrap.js'
      );

    const AlgoStruct = loadAlgoStruct(scripts);
    const app = AlgoStruct.getApp(entry.id);
    assert.ok(app && app.descriptor, `Missing app descriptor for ${entry.id}`);

    const d = app.descriptor;
    assert.equal(d.shortLabel, entry.shortLabel, `${entry.id} descriptor.shortLabel mismatch with catalog`);
    assert.equal(d.fullTitle, entry.fullTitle, `${entry.id} descriptor.fullTitle mismatch with catalog`);
    assert.equal(d.subtitle, entry.subtitle, `${entry.id} descriptor.subtitle mismatch with catalog`);
    assert.ok(typeof d.helpTitle === 'string' && d.helpTitle.length > 0, `${entry.id} missing helpTitle`);

    const titles = (d.helpSections || []).map(s => s.title);
    assert.deepEqual(
      titles,
      ['Data Structure', 'Operations & Complexity', 'Memory Concepts'],
      `${entry.id} helpSections titles mismatch: ${JSON.stringify(titles)}`
    );
  }
});

