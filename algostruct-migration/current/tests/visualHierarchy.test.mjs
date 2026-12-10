import assert from 'node:assert/strict';
import test from 'node:test';
import { loadAlgoStruct } from './helpers/loadRuntime.mjs';

test('visualPrimitives Layer 1 & Layer 2 compose cleanly with theme tokens', () => {
  const AlgoStruct = loadAlgoStruct([]);
  const theme = AlgoStruct.core.CORE_THEMES.light;
  const vp = AlgoStruct.core.visualPrimitives;

  assert.ok(vp, 'visualPrimitives exported');
  assert.equal(AlgoStruct.visual.primitives, vp);

  // Layer 1: rectCell + pointerArrow + flashOverlay
  const rawCell = vp.rectCell({ w: 58, h: 58, fill: theme.NODE_VAL_BG, text: '42' });
  assert.equal(rawCell.w, 58);
  assert.equal(rawCell.h, 58);
  assert.equal(rawCell.fill, theme.NODE_VAL_BG);

  const straightArrow = vp.pointerArrow({ x1: 10, y1: 10, x2: 100, y2: 10, color: theme.PTR_BLUE });
  assert.equal(straightArrow.route, 'straight');

  const detourArrow = vp.pointerArrow({ x1: 10, y1: 10, x2: 100, y2: 10, detourAmount: 1, color: theme.GREEN });
  assert.equal(detourArrow.route, 'detour');
  assert.equal(detourArrow.color, theme.GREEN);

  const polyDetourArrow = vp.pointerArrow({
    x1: 10,
    y1: 10,
    x2: 100,
    y2: 10,
    detourAmount: 1,
    detourMode: 'polyline',
    color: theme.RED
  });
  assert.equal(polyDetourArrow.route, 'polyline');
  assert.equal(polyDetourArrow.points.length, 4);

  // Layer 2: typed cells composed on Layer 1
  const vCell = vp.indexedCell(
    vp.valueCell(theme, { value: 1234, w: 60, h: 60, isWrite: true }),
    2,
    {},
    theme
  );
  assert.equal(vCell.fill, theme.NODE_VAL_BG);
  assert.equal(vCell.textColor, theme.RED);
  assert.equal(vCell.topLabel.text, '2');

  const uCell = vp.uninitializedCell(theme, { w: 60, h: 60 });
  assert.equal(uCell.text, '?');
  assert.equal(uCell.fill, theme.NODE_PTR_BG);

  const uninitPtr = vp.pointerCell(theme, { state: 'uninitialized', w: 60, h: 60 });
  assert.equal(uninitPtr.dotColor, undefined);

  const greenPtr = vp.pointerCell(theme, { isGreen: true, w: 60, h: 60 });
  assert.equal(greenPtr.dotColor, theme.GREEN);

  // Layer 2: pointerVariable handle & variable states
  const handleVar = vp.pointerVariable(theme, {
    id: 'ptr:list',
    variant: 'handle',
    label: 'list',
    labelPosition: 'left',
    x: 80,
    y: 100,
    w: 58,
    h: 58,
    target: { x: 180, y: 200 },
    flash: true
  });
  assert.equal(handleVar.pointer.fill, theme.HANDLE_BG);
  assert.equal(handleVar.pointer.dotColor, theme.HANDLE_ARROW);
  assert.equal(handleVar.connector.x1, 109);
  assert.equal(handleVar.connector.y1, 129);
  assert.equal(handleVar.overlays[0].kind, 'circleFlash');

  const uninitVar = vp.pointerVariable(theme, {
    id: 'ptr:cur',
    label: 'current',
    state: 'uninitialized',
    x: 300,
    y: 400
  });
  assert.equal(uninitVar.pointer.showDot, false);
  assert.equal(uninitVar.connector, null);
});

test('visualComponents Layer 3 composes StructPanel, ValueArray, ObjectArray, LinkedNode, IteratorBox, FinderBox & HashBox', () => {
  const AlgoStruct = loadAlgoStruct([]);
  const theme = AlgoStruct.core.CORE_THEMES.dark;
  const vc = AlgoStruct.core.visualComponents;
  const canvas = AlgoStruct.core.createSceneCanvas({ trackOrder: true });

  // 1. StructPanel with handle + ptr/val fields
  vc.createStructPanel(theme, canvas, {
    x: 200,
    y: 200,
    cellW: 58,
    cellH: 58,
    header: { label: 'list', offsetX: -100, offsetY: -90 },
    fields: [
      { key: 'first', label: 'first', kind: 'ptr', isGreen: true, target: { x: 340, y: 229 }, flash: true },
      { key: 'size', label: 'size', kind: 'val', value: 3 }
    ]
  });
  assert.equal(canvas.pointers.length, 1);
  assert.equal(canvas.records.length, 2);
  assert.equal(canvas.connectors.length, 2);
  assert.equal(canvas.overlays.length, 1);

  // 2. ObjectArray with inline value & garbage cross
  const arrCanvas = AlgoStruct.core.createSceneCanvas();
  vc.createObjectArray(theme, arrCanvas, {
    cell: 58,
    objGap: 30,
    cells: [
      { id: 'c0', i: 0, v: 10, x: 320, y: 160 },
      { id: 'c1', i: 1, v: '?', garbageV: 99, x: 382, y: 160 }
    ],
    resolveCell(cell) {
      const hasVal = cell.v !== '?';
      return {
        hasReferencedValue: hasVal,
        hasUnreachableValue: cell.garbageV !== undefined,
        displayedValue: hasVal ? cell.v : cell.garbageV,
        drawInlineArrow: hasVal,
        dotColor: theme.PTR_BLUE,
        arrowColor: theme.PTR_BLUE,
        canInteract: hasVal
      };
    },
    crossCells: [1],
    crossValueOnly: true
  });
  assert.equal(arrCanvas.records.length, 2);
  assert.equal(arrCanvas.records[0].cells.length, 2);
  assert.equal(arrCanvas.records[1].cells.length, 2);
  assert.equal(arrCanvas.connectors.length, 1);
  assert.equal(arrCanvas.overlays[0].kind, 'cross');

  // 3. ValueArray
  const valCanvas = AlgoStruct.core.createSceneCanvas();
  vc.createValueArray(theme, valCanvas, {
    cell: 60,
    cells: [
      { id: 'a0', i: 0, v: 5, x: 100, y: 100, active: true },
      { id: 'a1', i: 1, v: '?', x: 164, y: 100, active: false }
    ],
    moves: [{ from: 0, to: 1 }]
  });
  assert.equal(valCanvas.records.length, 2);
  assert.equal(valCanvas.records[1].cells[0].fill, theme.WARM_CELL_BG);
  assert.equal(valCanvas.connectors.length, 1);

  // 4. LinkedNode ('object', 'singly', 'doubly', 'hashEntry')
  const linkCanvas = AlgoStruct.core.createSceneCanvas();
  vc.createLinkedNode(theme, linkCanvas, {
    variant: 'object',
    node: { id: 1, e: 77, index: 0, x: 360, y: 250 },
    nextTarget: { x: 540, y: 280 },
    detourAmount: 0.5,
    flashNew: true
  });
  assert.equal(linkCanvas.records.length, 1);
  assert.equal(linkCanvas.records[0].cells.length, 3);
  assert.equal(linkCanvas.connectors.length, 2);
  assert.equal(linkCanvas.dots.length, 2);
  assert.equal(linkCanvas.overlays.some(o => o.kind === 'lFlash'), true);

  vc.createLinkedNode(theme, linkCanvas, {
    variant: 'doubly',
    node: { id: 2, x: 600, y: 250 },
    displayText: 'Song Title',
    prevArrow: { x2: 480, y2: 280, routed: true, below: true }
  });
  assert.equal(linkCanvas.records[1].cells.length, 3);

  vc.createLinkedNode(theme, linkCanvas, {
    variant: 'hashEntry',
    id: 'h1',
    x: 800,
    y: 200,
    key: 14
  });
  assert.equal(linkCanvas.records[2].cells.length, 2);

  // 5. IteratorBox + FinderBox + HashBox
  const widgetCanvas = AlgoStruct.core.createSceneCanvas();
  vc.createIteratorBox(theme, widgetCanvas, {
    mode: 'index',
    iterator: { id: 'it1', index: 2, x: 400, y: 380 }
  });
  vc.createFinderBox(theme, widgetCanvas, {
    x: 600,
    y: 380,
    fields: [
      { key: 'found', label: 'found', kind: 'val', value: 'true' },
      { key: 'index', label: 'index', kind: 'val', value: 1 }
    ]
  });
  vc.createHashBox(theme, widgetCanvas, { centerX: 500, y: 60, key: 42, hash: 3 });

  assert.ok(widgetCanvas.pointers.length >= 2);
  assert.ok(widgetCanvas.records.length >= 4);
  assert.ok(widgetCanvas.overlays.some(o => o.text === '42'));
});

test('visualComponents Layer 3 composes Tree components (RootPointer, CircleNode/Edge, NullIndicator, StructNode/Edge, FloatingProbe, RotationArrow, Transfer)', () => {
  const AlgoStruct = loadAlgoStruct([]);
  const theme = AlgoStruct.core.CORE_THEMES.light;
  const std = AlgoStruct.core.VISUAL_STANDARD;
  const T = std.tree;
  const vc = AlgoStruct.core.visualComponents;

  // Circle view composition
  const circleScene = AlgoStruct.core.createSceneCanvas();
  const nRoot = vc.createTreeCircleNode(theme, circleScene, {
    id: 'node:1',
    entityId: 1,
    x: 0,
    y: 70,
    value: 30,
    badges: [
      { x: 20, y: -20, text: '2' },
      { x: -20, y: -20, text: '+1', stroke: theme.DANGLING, textColor: theme.DANGLING }
    ]
  });
  const nChild = vc.createTreeCircleNode(theme, circleScene, {
    id: 'node:2',
    entityId: 2,
    x: -74,
    y: 146,
    value: 15,
    fill: theme.NEW,
    textColor: theme.TEXT_ON_SOLID
  });
  vc.createTreeCircleNode(theme, circleScene, {
    id: 'empty:3',
    x: 74,
    y: 146,
    emptySlot: true
  });
  vc.createTreeCircleEdge(theme, circleScene, {
    id: 'edge:1->2',
    from: { x: 0, y: 70, scale: 1 },
    to: { x: -74, y: 146, scale: 1 },
    variant: 'unbalanced'
  });
  vc.createTreeNullIndicator(theme, circleScene, {
    id: 'null:2:L',
    pillId: 'nullpill:2:L',
    x: -74,
    y: 146,
    side: 'L',
    isActive: true,
    color: theme.VISIT
  });
  vc.createTreeRotationArrow(theme, circleScene, {
    pivotPos: { x: 0, y: 70 },
    childPos: { x: -74, y: 146 },
    dir: 'CW',
    hw: T.nodeRadius,
    hh: T.nodeRadius
  });
  vc.createTreeFloatingProbe(theme, circleScene, {
    x: 0,
    y: 10,
    value: 20,
    targetX: 0,
    targetY: 70,
    targetVal: 30,
    showDecision: true
  });
  vc.createTreeTransfer(theme, circleScene, {
    arrows: [{ from: 2, to: 1, fromNode: nChild, toNode: nRoot }],
    transfer: { fromNode: nChild, toNode: nRoot, val: 15, t: 0.5 }
  });

  assert.equal(nRoot.shape, 'circle');
  assert.equal(nRoot.badges.length, 2);
  assert.equal(circleScene.records.some(r => r.shape === 'emptySlot'), true);
  assert.equal(circleScene.backConnectors.some(c => c.id === 'edge:1->2' && c.lineWidth === T.unbalancedEdgeWidth), true);
  assert.equal(circleScene.backConnectors.some(c => c.id === 'null:2:L' && c.route === 'nullTick'), true);
  assert.equal(circleScene.overlays.some(o => o.id === 'nullpill:2:L' && o.text === 'null'), true);
  assert.equal(circleScene.connectors.some(c => c.route === 'bezierArrow'), true);
  assert.equal(circleScene.overlays.some(o => o.id === 'floating:decision' && o.text.includes('20 < 30')), true);
  assert.equal(circleScene.overlays.some(o => o.id === 'transfer:pill' && o.text === '15'), true);

  // Struct view composition
  const structScene = AlgoStruct.core.createSceneCanvas();
  const metricsBst = vc.computeTreeStructMetrics({ metaW: 0 });
  const metricsAvl = vc.computeTreeStructMetrics({ metaW: T.structMetaW });
  assert.equal(metricsBst.w, T.structPtrW * 3 + T.structCellGap * 2);
  assert.equal(metricsAvl.w, T.structPtrW * 3 + T.structMetaW + T.structCellGap * 3);

  vc.createTreeRootPointer(theme, structScene, {
    cx: 0,
    cy: 40,
    target: { x: 0, y: 92 }
  });
  const sRoot = vc.createTreeStructNode(theme, structScene, {
    id: 'node:1',
    entityId: 1,
    x: 0,
    y: 112,
    value: 30,
    metaW: T.structMetaW,
    metaCell: { text: '2' },
    hasLeft: true,
    hasRight: false,
    showNulls: true,
    rightNull: { isActive: true, color: theme.DELETE, pillOffsetY: 32, pillText: 'null (w=0)' },
    badges: [{ text: '+1', stroke: theme.DANGLING, textColor: theme.DANGLING }]
  });
  vc.createTreeStructEdge(theme, structScene, {
    id: 'edge:1->2',
    parentX: 0,
    parentY: 112,
    childX: -120,
    childY: 216,
    side: 'L',
    metaW: T.structMetaW
  });

  vc.createTreeSwapArrow(theme, structScene, {
    id: 'swap:1',
    x: 0,
    y: 112,
    halfH: T.structH / 2,
    offsetY: 22,
    span: 38
  });
  vc.createTreeSwapArrow(theme, circleScene, {
    id: 'swap:circle:1',
    x: 0,
    y: 70,
    halfH: T.nodeRadius
  });

  assert.equal(structScene.pointers.length, 1);
  assert.equal(structScene.pointers[0].label, 'root');
  assert.equal(structScene.pointers[0].w, T.structPtrW);
  assert.equal(sRoot.record.cells.length, 5); // value + elemPtr + meta + leftPtr + rightPtr
  assert.equal(sRoot.record.cells[0].insetStroke, true);
  assert.equal(sRoot.record.cells[0].stroke, sRoot.record.cells[0].fill);
  assert.equal(structScene.connectors.some(c => c.id === 'edge:1->2' && c.route === 'verticalExitArrow'), true);
  assert.equal(structScene.connectors.some(c => c.id === 'swap:1' && c.route === 'doubleQuadArc'), true);
  assert.equal(circleScene.connectors.some(c => c.id === 'swap:circle:1' && c.route === 'doubleQuadArc'), true);
  const customPill = structScene.overlays.find(o => o.kind === 'pill' && o.text === 'null (w=0)');
  assert.ok(customPill);
  assert.equal(customPill.y, 112 + T.structH / 2 + 32);
});

