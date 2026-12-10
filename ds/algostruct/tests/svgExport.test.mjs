import assert from 'node:assert/strict';
import test from 'node:test';
import { loadAlgoStruct } from './helpers/loadRuntime.mjs';

function makeMockCanvas() {
  const noop = () => {};
  const ctx = {
    font: '14px sans-serif',
    fillStyle: '',
    strokeStyle: '',
    lineWidth: 1,
    lineCap: 'butt',
    lineJoin: 'miter',
    globalAlpha: 1,
    textAlign: 'start',
    textBaseline: 'alphabetic',
    save: noop,
    restore: noop,
    setTransform: noop,
    translate: noop,
    scale: noop,
    rotate: noop,
    setLineDash: noop,
    clearRect: noop,
    beginPath: noop,
    closePath: noop,
    moveTo: noop,
    lineTo: noop,
    quadraticCurveTo: noop,
    bezierCurveTo: noop,
    arc: noop,
    arcTo: noop,
    roundRect: noop,
    fill: noop,
    stroke: noop,
    fillRect: noop,
    strokeRect: noop,
    fillText: noop,
    measureText: text => ({ width: String(text ?? '').length * 8 })
  };
  const rect = () => ({ width: 800, height: 600, left: 0, top: 0 });
  return {
    width: 800,
    height: 600,
    style: {},
    parentElement: { clientWidth: 800, clientHeight: 600, getBoundingClientRect: rect },
    getBoundingClientRect: rect,
    getContext: () => ctx,
    addEventListener: noop,
    removeEventListener: noop
  };
}

test('createSvgRecordingContext translates Canvas 2D paths, curves, arcs, transforms, and text into valid SVG', () => {
  const runtime = loadAlgoStruct([
    'shared/js/core/themes.js',
    'shared/js/core/visualPrimitives.js',
    'shared/js/core/sceneInterpolation.js',
    'shared/js/core/SceneEngine.js'
  ]);
  const theme = runtime.core.CORE_THEMES.light;
  const ctx = runtime.core.createSvgRecordingContext(300, 200, null, { background: theme.PILL_BG });

  ctx.save();
  ctx.translate(10, 20);
  ctx.fillStyle = theme.NODE_VAL_BG;
  ctx.strokeStyle = theme.NODE_VAL_STROKE;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(0, 0, 80, 40, 6);
  ctx.fill();
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(140, 20, 12, 0, Math.PI * 2);
  ctx.fill();

  ctx.beginPath();
  ctx.moveTo(80, 20);
  ctx.arcTo(110, 20, 110, 50, 8);
  ctx.lineTo(110, 60);
  ctx.setLineDash([4, 2]);
  ctx.stroke();

  ctx.fillStyle = theme.TEXT_DARK;
  ctx.font = '700 16px "Segoe UI", Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('A < B & "C"', 40, 20);
  ctx.restore();

  const svg = ctx.toSvg();
  assert.ok(svg.startsWith('<?xml version="1.0" encoding="UTF-8"?>'));
  assert.ok(svg.includes('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 300 200" width="300" height="200">'));
  assert.ok(svg.includes('transform="translate(10 20)"'));
  assert.ok(svg.includes('stroke-dasharray="4 2"'));
  assert.ok(svg.includes('A &lt; B &amp; &quot;C&quot;'));
  assert.ok(svg.includes('</svg>'));
});

test('SceneEngine.exportSvg exports representative apps in light & dark themes and restores engine state', () => {
  const noop = () => {};
  globalThis.addEventListener = globalThis.addEventListener || noop;
  globalThis.removeEventListener = globalThis.removeEventListener || noop;
  globalThis.requestAnimationFrame = globalThis.requestAnimationFrame || (() => 1);
  globalThis.cancelAnimationFrame = globalThis.cancelAnimationFrame || noop;
  globalThis.devicePixelRatio = 1;

  const cases = [
    {
      name: 'sortedlinkeddictionary',
      files: [
        'apps/sortedlinkeddictionary/model.js',
        'apps/sortedlinkeddictionary/layout.js',
        'apps/sortedlinkeddictionary/adapter.js',
        'apps/sortedlinkeddictionary/descriptor.js',
        'apps/sortedlinkeddictionary/app.js'
      ],
      expectText: 'ant'
    },
    {
      name: 'avl',
      files: [
        'apps/avl/model.js',
        'apps/avl/layout.js',
        'apps/avl/adapter.js',
        'apps/avl/descriptor.js',
        'apps/avl/app.js'
      ],
      expectText: null
    },
    {
      name: 'sortedarrayset',
      files: [
        'shared/js/families/arrayCommon.js',
        'apps/sortedarrayset/model.js',
        'apps/sortedarrayset/layout.js',
        'apps/sortedarrayset/adapter.js',
        'apps/sortedarrayset/descriptor.js',
        'apps/sortedarrayset/app.js'
      ],
      expectText: 'size'
    }
  ];

  for (const c of cases) {
    const runtime = loadAlgoStruct([
      'shared/js/core/themes.js',
      'shared/js/core/visualPrimitives.js',
      'shared/js/core/visualComponents.js',
      'shared/js/core/sceneInterpolation.js',
      'shared/js/core/semanticScene.js',
      'shared/js/core/trace.js',
      'shared/js/core/SceneEngine.js',
      'shared/js/ui/icons.js',
      'shared/js/ui/session.js',
      'shared/js/ui/chrome.js',
      'shared/js/appsCatalog.js',
      ...c.files
    ]);
    const plugin = runtime.getApp(c.name);
    const initial = plugin.buildInitial();
    const canvas = makeMockCanvas();
    const engine = new runtime.core.SceneEngine(canvas, {
      theme: runtime.core.CORE_THEMES.light,
      layoutEngine: plugin.layoutEngine,
      sceneCompiler: plugin.sceneCompiler,
      viewOpts: plugin.initialViewOpts || {}
    });
    engine.snapshots = engine.resolveAllSnapshots(initial.snapshots, engine.viewOpts);
    engine.currentSnapshotIndex = 0;
    engine.camera = { scale: 0.75, targetScale: 0.75, x: 42, targetX: 42, y: 17, targetY: 17 };
    const origCtx = engine.ctx;
    const origDpr = engine.dpr;

    const svgLight = engine.exportSvg();
    assert.ok(svgLight.includes('<svg xmlns="http://www.w3.org/2000/svg"'), `${c.name} light SVG header missing`);
    assert.ok(svgLight.includes('<path '), `${c.name} light SVG should contain vector paths`);
    assert.ok(svgLight.includes('<text '), `${c.name} light SVG should contain vector text`);
    if (c.expectText) {
      assert.ok(svgLight.includes(c.expectText), `${c.name} light SVG missing expected text "${c.expectText}"`);
    }

    // Engine state must be restored intact
    assert.equal(engine.ctx, origCtx);
    assert.equal(engine.dpr, origDpr);
    assert.equal(engine.camera.scale, 0.75);
    assert.equal(engine.camera.x, 42);

    // Dark theme + viewport mode
    engine.setTheme(runtime.core.CORE_THEMES.dark);
    const svgDark = engine.exportSvg({ mode: 'viewport', includeBackground: true });
    assert.ok(
      svgDark.includes(runtime.core.UI_THEMES.dark['--canvas-stage-bg']),
      `${c.name} dark SVG should use dark stage background`
    );
    assert.ok(!svgLight.includes('NaN'), `${c.name} SVG must not contain NaN coordinates`);
    assert.ok(!svgDark.includes('NaN'), `${c.name} dark SVG must not contain NaN coordinates`);
    engine.destroy();
  }
});
