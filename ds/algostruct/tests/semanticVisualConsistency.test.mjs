import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { loadAlgoStruct } from './helpers/loadRuntime.mjs';

const ROOT_DIR = path.resolve(import.meta.dirname, '..');

const REFACTORED_APPS = [
  'carraylist',
  'arraylist',
  'arraystack',
  'arrayqueue',
  'sortedarrayset',
  'singly',
  'clinkedlist',
  'playlist',
  'linkedstack',
  'linkedqueue',
  'linkedlist',
  'sortedlinkedset',
  'separatechaining',
  'linearprobing'
];

const AlgoStruct = loadAlgoStruct([
  'shared/js/core/SceneEngine.js',
  'shared/js/families/linkedJavaCommon.js',
  'shared/js/families/linkedJavaPort.js',
  'shared/js/families/arrayCommon.js',
  'apps/carraylist/model.js',
  'apps/carraylist/layout.js',
  'apps/carraylist/adapter.js',
  'apps/arraylist/model.js',
  'apps/arraylist/layout.js',
  'apps/arraylist/adapter.js',
  'apps/arraystack/model.js',
  'apps/arraystack/layout.js',
  'apps/arraystack/adapter.js',
  'apps/arrayqueue/model.js',
  'apps/arrayqueue/layout.js',
  'apps/arrayqueue/adapter.js',
  'apps/sortedarrayset/model.js',
  'apps/sortedarrayset/layout.js',
  'apps/sortedarrayset/adapter.js',
  'apps/singly/model.js',
  'apps/singly/layout.js',
  'apps/singly/adapter.js',
  'apps/clinkedlist/model.js',
  'apps/clinkedlist/layout.js',
  'apps/clinkedlist/adapter.js',
  'apps/playlist/model.js',
  'apps/playlist/layout.js',
  'apps/playlist/adapter.js',
  'apps/linkedstack/model.js',
  'apps/linkedstack/layout.js',
  'apps/linkedstack/adapter.js',
  'apps/linkedqueue/model.js',
  'apps/linkedqueue/layout.js',
  'apps/linkedqueue/adapter.js',
  'apps/linkedlist/model.js',
  'apps/linkedlist/layout.js',
  'apps/linkedlist/adapter.js',
  'apps/sortedlinkedset/model.js',
  'apps/sortedlinkedset/layout.js',
  'apps/sortedlinkedset/adapter.js',
  'shared/js/families/hashCommon.js',
  'apps/separatechaining/model.js',
  'apps/separatechaining/layout.js',
  'apps/separatechaining/adapter.js',
  'apps/linearprobing/model.js',
  'apps/linearprobing/layout.js',
  'apps/linearprobing/adapter.js'
]);

const { core, domains } = AlgoStruct;
const S = core.VISUAL_STANDARD;

function getCompiler(appKey) {
  switch (appKey) {
    case 'arraylist':
      return domains.arraylist.ArrayListSceneCompiler;
    case 'arraystack':
      return domains.arraystack.ArrayStackSceneCompiler;
    case 'arrayqueue':
      return domains.arrayqueue.ArrayQueueSceneCompiler;
    case 'sortedarrayset':
      return domains.sortedarrayset.SortedArraySetSceneCompiler;
    case 'singly':
      return domains.singly.SinglySceneCompiler;
    case 'playlist':
      return domains.playlist.PlayListSceneCompiler;
    case 'separatechaining':
      return domains.separatechaining.SeparateChainingSceneCompiler;
    case 'linearprobing':
      return domains.linearprobing.LinearProbingSceneCompiler;
    default:
      return domains[appKey].sceneCompiler;
  }
}

function buildRepresentativeSnaps(appKey) {
  switch (appKey) {
    case 'carraylist': {
      const { ArrayListModel, ArrayListState, SnapshotRecorder, layout } = domains.carraylist;
      const model = new ArrayListModel(4);
      model.state = new ArrayListState([12, 34], 4);
      const rec = new SnapshotRecorder(model.state);
      rec.emit('demo', [12, 34], 4, {
        ptrs: [{ id: 'p', label: 'p', i: 0 }]
      });
      const meta = rec.snapshots[0];
      return {
        snapA: { meta, resolved: layout.resolve({ meta }) },
        expectsUnusedCell: true
      };
    }
    case 'arraylist': {
      const { ArrayListModel, ArrayListLayout } = domains.arraylist;
      const m = new ArrayListModel({ values: [10, 20], capacity: 3, storage: [10, 20] });
      const res = m.set(1, 25);
      const snap = res.snapshots.find(s => (s.meta.cells || []).some(c => c.v === 25)) || res.snapshots[0];
      return { snapA: { ...snap, resolved: ArrayListLayout.resolve(snap) } };
    }
    case 'arraystack': {
      const { ArrayStackModel, ArrayStackLayout } = domains.arraystack;
      const m = new ArrayStackModel({ values: [7, 14], capacity: 3, storage: [7, 14] });
      const res = m.push(21);
      const snap = res.snapshots[res.snapshots.length - 1];
      return { snapA: { ...snap, resolved: ArrayStackLayout.resolve(snap) } };
    }
    case 'arrayqueue': {
      const { ArrayQueueModel, ArrayQueueLayout } = domains.arrayqueue;
      const m = new ArrayQueueModel({ storage: [5, 9, null, null], first: 0, last: 1, size: 2, capacity: 4 });
      const res = m.enqueue(15);
      const snap = res.snapshots[res.snapshots.length - 1];
      return { snapA: { ...snap, resolved: ArrayQueueLayout.resolve(snap) } };
    }
    case 'sortedarrayset': {
      const { SortedArraySetModel, SortedArraySetLayout } = domains.sortedarrayset;
      const m = new SortedArraySetModel({ values: [2, 6, 11], capacity: 4, storage: [2, 6, 11] });
      const res = m.contains(6);
      const snap = res.snapshots.find(s => s.meta.finder) || res.snapshots[0];
      return { snapA: { ...snap, resolved: SortedArraySetLayout.resolve(snap) } };
    }
    case 'singly': {
      const { SinglyLinkedListModel, SinglyListNode, SinglySnapshotRecorder, SinglyLayout } = domains.singly;
      SinglyListNode.nextId = 0;
      const m = new SinglyLinkedListModel(Object.freeze([new SinglyListNode(10), new SinglyListNode(20)]));
      const rec = new SinglySnapshotRecorder(m.items);
      m.prepend(5, rec);
      const snap = rec.snapshots.find(s => (s.meta.nodes || []).some(n => n.nextState === 'uninitialized')) || rec.snapshots[0];
      return { snapA: { ...snap, resolved: SinglyLayout.resolve(snap) } };
    }
    case 'clinkedlist': {
      const { clinkedlist } = domains;
      clinkedlist.ListNode.nextId = 0;
      const m = new clinkedlist.LinkedList();
      m.items = Object.freeze([new clinkedlist.ListNode(10), new clinkedlist.ListNode(20)]);
      const rec = new clinkedlist.SnapshotRecorder(m.items);
      m.prepend(5, rec);
      const meta = rec.snapshots.find(s => (s.nodes || []).some(n => n.nextState === 'uninitialized')) || rec.snapshots[0];
      return { snapA: { meta, resolved: clinkedlist.layout.resolve({ meta }) } };
    }
    case 'playlist': {
      const { EMPTY_PLAYLIST, PlayListModel, DoublyLinkedListLayout, createPlayListTrace } = domains.playlist;
      const model = new PlayListModel(EMPTY_PLAYLIST);
      const tr = createPlayListTrace(model.state);
      model.insertEnd('Track Alpha', tr);
      model.insertEnd('Track Beta', tr);
      let prevResolved = null;
      const resolvedSnaps = tr.snapshots.map(s => {
        prevResolved = DoublyLinkedListLayout.resolve(s, null, prevResolved);
        return { ...s, resolved: prevResolved };
      });
      return { snapA: resolvedSnaps[resolvedSnaps.length - 1], expectsStringCell: true };
    }
    case 'linkedstack': {
      const domain = domains.linkedstack;
      domain.StackItem.nextId = 1;
      const state = new domain.LinkedStackState([new domain.StackItem(11), new domain.StackItem(22)]);
      const model = new domain.LinkedStackModel();
      model.state = state;
      const rec = new domain.SnapshotRecorder(state);
      model.push(33, rec);
      const meta = rec.snapshots[rec.snapshots.length - 1];
      return { snapA: { meta, resolved: domain.layout.resolve({ meta }) } };
    }
    case 'linkedqueue': {
      const domain = domains.linkedqueue;
      domain.QueueItem.nextId = 1;
      const state = new domain.LinkedQueueState([new domain.QueueItem(7), new domain.QueueItem(14)]);
      const model = new domain.LinkedQueueModel();
      model.state = state;
      const rec = new domain.SnapshotRecorder(state);
      model.enqueue(21, rec);
      const meta = rec.snapshots[rec.snapshots.length - 1];
      return { snapA: { meta, resolved: domain.layout.resolve({ meta }) } };
    }
    case 'linkedlist': {
      const domain = domains.linkedlist;
      domain.ListItem.nextId = 1;
      const state = new domain.LinkedListState([new domain.ListItem(5), new domain.ListItem(10)]);
      const model = new domain.LinkedListModel();
      model.state = state;
      const rec = new domain.SnapshotRecorder(state);
      model.insert(1, 7, rec);
      const snaps = rec.snapshots.map(meta => ({ meta, resolved: domain.layout.resolve({ meta }) }));
      const uninitSnap =
        snaps.find(s => (s.resolved.ptrs || []).some(p => p.target === core.UNINITIALIZED)) || snaps[snaps.length - 1];
      return { snapA: uninitSnap };
    }
    case 'sortedlinkedset': {
      const domain = domains.sortedlinkedset;
      const m = domain.createModel({ values: [4, 9], ids: [0, 1], nextId: 2 });
      m.input = '9';
      m.contains();
      const snaps = m.scenes.map(meta => ({ meta, resolved: domain.layout.resolve({ meta }) }));
      const snap = snaps.find(s => s.resolved.scene.finder) || snaps[snaps.length - 1];
      return { snapA: snap };
    }
    case 'separatechaining': {
      const domain = domains.separatechaining;
      domain.Node.nextId = 0;
      const ht = new domain.SeparateChainingHashTable(5, 0.75);
      const snaps = [];
      const rec = (data, meta) => snaps.push({ state: data, meta });
      ht.insert('1', rec);
      ht.insert('6', rec);
      const snap = snaps.find(s => s.meta.hashCalc && s.state.size >= 2) || snaps[snaps.length - 1];
      return {
        snapA: { ...snap, resolved: domain.SeparateChainingLayout.resolve(snap) },
        expectsCompactChainNode: true
      };
    }
    case 'linearprobing': {
      const domain = domains.linearprobing;
      const ht = new domain.LinearProbingHashTable(11, 0.5);
      const snaps = [];
      const rec = {
        emit(state, opts) {
          snaps.push({ state, meta: opts.meta });
        }
      };
      ht.insert('12', rec);
      ht.insert('23', rec);
      const snap = snaps.find(s => s.meta.hashCalc && s.state.size >= 2) || snaps[snaps.length - 1];
      return {
        snapA: { ...snap, resolved: domain.LinearProbingLayout.resolve(snap) },
        expectsDisplacementBadge: true
      };
    }
    default:
      throw new Error(`Unknown appKey ${appKey}`);
  }
}

test('zero legacy createLinkedJavaCompiler references or per-app font family literals remain in refactored apps', () => {
  const sharedLinkedJava = fs.readFileSync(path.join(ROOT_DIR, 'shared/js/families/linkedJavaCommon.js'), 'utf8');
  assert.equal(sharedLinkedJava.includes('createLinkedJavaCompiler'), false);
  assert.equal(core.linkedJava.createLinkedJavaCompiler, undefined);

  for (const appKey of REFACTORED_APPS) {
    for (const file of ['model.js', 'layout.js', 'adapter.js']) {
      const fullPath = path.join(ROOT_DIR, 'apps', appKey, file);
      if (!fs.existsSync(fullPath)) continue;
      const src = fs.readFileSync(fullPath, 'utf8');
      assert.equal(
        src.includes('createLinkedJavaCompiler'),
        false,
        `${appKey}/${file} must not reference createLinkedJavaCompiler`
      );
      assert.equal(
        /Segoe UI|Consolas/.test(src),
        false,
        `${appKey}/${file} must use VISUAL_STANDARD.fonts instead of hardcoded font families`
      );
    }
  }
});

test('all 14 refactored array, linked, and hash compilers satisfy homogeneous VISUAL_STANDARD metrics, typography, and semantic colors in light and dark themes', () => {
  assert.equal(S.cell, 58);
  assert.equal(S.cellCenter, 29);
  assert.equal(S.arrayGap, 4);
  assert.equal(S.nodeGap, 4);
  assert.equal(S.struct.rowGap, 4);
  assert.equal(S.arrayPitch, S.cell + S.arrayGap);
  assert.equal(S.nodeW, S.cell * 2 + S.nodeGap);
  assert.equal(S.doublyValueW, 116);
  assert.equal(S.doublyNodeW, S.cell * 2 + S.doublyValueW + S.nodeGap * 2);
  assert.equal(S.struct.rowStep, S.struct.cellH + S.struct.rowGap);
  assert.equal(S.radius, 7);
  assert.equal(S.dotR, 7.5);

  const validSquareCellSizes = new Set([S.cell]);
  const validLineWidths = new Set([0, 2.5, S.stroke.normalWidth, S.stroke.highlightWidth]);
  const validCellLineWidths = new Set([S.stroke.cellBorderWidth, S.stroke.normalWidth, S.stroke.highlightWidth]);

  for (const appKey of REFACTORED_APPS) {
    const compiler = getCompiler(appKey);
    assert.ok(compiler, `${appKey} must export a sceneCompiler`);
    assert.equal(typeof compiler.handlesInterpolation, 'boolean', `${appKey} must declare handlesInterpolation`);
    assert.equal(typeof compiler.compile, 'function', `${appKey} must expose compile()`);

    const htmlPath = path.join(ROOT_DIR, `${appKey}.html`);
    const html = fs.readFileSync(htmlPath, 'utf8');
    assert.ok(
      html.includes('shared/js/core/semanticScene.js'),
      `${appKey}.html must load shared/js/core/semanticScene.js`
    );

    const { snapA, expectsUnusedCell, expectsStringCell, expectsCompactChainNode, expectsDisplacementBadge } =
      buildRepresentativeSnaps(appKey);

    for (const themeName of ['light', 'dark']) {
      const theme = core.CORE_THEMES[themeName];
      const scene = compiler.compile({
        snapA,
        snapB: null,
        t: 0,
        rawMorphProgress: 0,
        playbackState: 'IDLE',
        theme,
        hoveredRecordId: null
      });

      assert.ok(scene.records.length > 0, `${appKey} (${themeName}) should emit records`);

      let sawValueCell = false;
      let sawPointerCell = false;
      let sawUnusedCell = false;
      let sawStringCell = false;
      let sawCompactChainNode = false;
      let sawDisplacementBadge = false;

      for (const ptr of scene.pointers) {
        assert.equal(ptr.w, S.cell, `${appKey} pointer ${ptr.id} width must match VISUAL_STANDARD.cell`);
        assert.equal(ptr.h, S.cell, `${appKey} pointer ${ptr.id} height must match VISUAL_STANDARD.cell`);
        assert.equal(ptr.radius, S.radius, `${appKey} pointer ${ptr.id} radius must match VISUAL_STANDARD.radius`);
        assert.equal(ptr.insetStroke, true, `${appKey} pointer ${ptr.id} must use insetStroke`);
        assert.ok(
          validCellLineWidths.has(ptr.lineWidth),
          `${appKey} pointer ${ptr.id} lineWidth (${ptr.lineWidth}) must use VISUAL_STANDARD cell border width`
        );
        assert.ok(
          ptr.stroke === ptr.fill || ptr.stroke === theme.RED || ptr.stroke === theme.RING_FOCUS,
          `${appKey} pointer ${ptr.id} stroke must match fill unless highlighted`
        );
        if (ptr.showDot !== false) {
          assert.equal(ptr.dotR, S.dotR, `${appKey} pointer ${ptr.id} dotR must match VISUAL_STANDARD.dotR`);
        }
        if (ptr.label) {
          assert.ok(
            ptr.labelFont === S.fonts.handleLabel || ptr.labelFont === S.fonts.pointerLabel,
            `${appKey} pointer ${ptr.id} labelFont (${ptr.labelFont}) must come from VISUAL_STANDARD.fonts`
          );
        }
        const isHandle = ptr.fill === theme.HANDLE_BG;
        assert.ok(
          isHandle || ptr.fill === theme.NODE_PTR_BG,
          `${appKey} pointer ${ptr.id} fill must be HANDLE_BG or NODE_PTR_BG`
        );
      }

      const recById = new Map((scene.records || []).filter(r => r.id).map(r => [r.id, r]));
      const conById = new Map((scene.connectors || []).filter(c => c.id).map(c => [c.id, c]));

      for (const rec of scene.records) {
        if (rec.id && rec.id.startsWith('sb:')) {
          assert.equal(rec.h, 24, `${appKey} search pill ${rec.id} height must be 24`);
          const pillCell = rec.cells?.[0];
          assert.ok(pillCell, `${appKey} search pill ${rec.id} must have a cell`);
          assert.equal(pillCell.radius, 6, `${appKey} search pill ${rec.id} radius must be 6`);
          assert.equal(pillCell.font, S.fonts.searchPill, `${appKey} search pill ${rec.id} must use VISUAL_STANDARD.fonts.searchPill`);
          continue;
        }

        if (rec.id === 'hash:box' || rec.id === 'lp:hash:box') {
          assert.equal(rec.h, 38, `${appKey} hash box ${rec.id} height must be 38`);
          const hashCell = rec.cells?.[0];
          assert.ok(hashCell, `${appKey} hash box ${rec.id} must have a cell`);
          assert.equal(hashCell.radius, S.radius, `${appKey} hash box ${rec.id} radius must match VISUAL_STANDARD.radius`);
          assert.equal(hashCell.insetStroke, true, `${appKey} hash box ${rec.id} must use insetStroke`);
          assert.equal(hashCell.fill, theme.CHECK, `${appKey} hash box ${rec.id} fill must be theme.CHECK`);
          assert.equal(hashCell.textColor, theme.CHECK_TEXT, `${appKey} hash box ${rec.id} text must use theme.CHECK_TEXT`);
          continue;
        }

        if (appKey === 'separatechaining' && rec.cells?.length === 2 && rec.w === 46 && rec.h === 52) {
          sawCompactChainNode = true;
          assert.ok(rec.w < S.cell && rec.h < S.cell, 'Separate chaining linked nodes must remain smaller than standard 58px nodes');
          for (const cell of rec.cells) {
            assert.equal(cell.insetStroke, true, `separatechaining compact cell in ${rec.id} must use insetStroke`);
            assert.ok(validCellLineWidths.has(cell.lineWidth), `separatechaining compact cell lineWidth must match VISUAL_STANDARD`);
            assert.ok(cell.stroke === cell.fill, `separatechaining idle compact cell stroke must match fill`);
          }
          continue;
        }

        if (rec.leftLabel) {
          assert.ok(
            rec.leftLabel.font === S.fonts.structLabel ||
              rec.leftLabel.font === S.fonts.handleLabel ||
              rec.leftLabel.font === S.fonts.pointerLabel,
            `${appKey} record ${rec.id} leftLabel.font (${rec.leftLabel.font}) must come from VISUAL_STANDARD.fonts`
          );
        }

        if (rec.id && rec.id.startsWith('node:') && (rec.cells || []).length > 1) {
          const rowCells = [...rec.cells]
            .filter(c => (c.offsetY ?? 0) === 0)
            .sort((a, b) => a.offsetX - b.offsetX);
          for (let i = 0; i < rowCells.length - 1; i++) {
            const gap = rowCells[i + 1].offsetX - (rowCells[i].offsetX + rowCells[i].w);
            assert.equal(gap, S.nodeGap, `${appKey} linked node ${rec.id} sub-cell gap must match VISUAL_STANDARD.nodeGap`);
          }
        }

        for (const cell of rec.cells || []) {
          if (appKey === 'linearprobing' && cell.fill === theme.DIST_BADGE_BG && cell.w === 48 && cell.h === 16) {
            sawDisplacementBadge = true;
            assert.equal(cell.textColor, theme.DIST_BADGE_TEXT, 'linearprobing displacement badge must use DIST_BADGE_TEXT');
            assert.equal(cell.insetStroke, true, 'linearprobing displacement badge must use insetStroke');
            continue;
          }
          const isStringCell = appKey === 'playlist' && cell.w === S.doublyValueW;
          if (isStringCell) {
            sawStringCell = true;
            assert.equal(cell.h, S.cell, `${appKey} string cell height must match VISUAL_STANDARD.cell`);
            assert.equal(cell.fill, theme.WARM_CELL_BG, `${appKey} string cell fill must be WARM_CELL_BG`);
            assert.ok(
              cell.textColor === theme.WARM_CELL_TEXT || cell.textColor === theme.RED,
              `${appKey} string cell text must be WARM_CELL_TEXT or RED`
            );
          } else {
            assert.ok(
              validSquareCellSizes.has(cell.w),
              `${appKey} record ${rec.id} cell.w (${cell.w}) must match standard cell size`
            );
            assert.ok(
              validSquareCellSizes.has(cell.h ?? rec.h),
              `${appKey} record ${rec.id} cell.h (${cell.h ?? rec.h}) must match standard cell size`
            );
          }

          if (cell.fill && cell.fill !== 'transparent') {
            assert.equal(cell.insetStroke, true, `${appKey} cell in ${rec.id} must use insetStroke`);
            assert.ok(
              validCellLineWidths.has(cell.lineWidth),
              `${appKey} cell in ${rec.id} lineWidth (${cell.lineWidth}) must use VISUAL_STANDARD cell border width`
            );
            assert.ok(
              cell.stroke === cell.fill || cell.stroke === theme.RED || cell.stroke === theme.RING_FOCUS,
              `${appKey} cell in ${rec.id} stroke must match fill unless highlighted`
            );
          }

          assert.equal(cell.radius, S.radius, `${appKey} cell in ${rec.id} must use VISUAL_STANDARD.radius`);

          if (cell.dotColor !== undefined) {
            sawPointerCell = true;
            assert.equal(cell.dotR, S.dotR, `${appKey} cell dotR must match VISUAL_STANDARD.dotR`);
            assert.ok(
              cell.fill === theme.NODE_PTR_BG ||
                cell.fill === theme.WARM_CELL_BG ||
                cell.fill === theme.HANDLE_BG ||
                cell.fill === theme.FOUND ||
                cell.fill === theme.CHECK ||
                cell.fill === theme.MISS_CELL_BG,
              `${appKey} pointer cell fill must be semantic pointer fill`
            );
          } else if (cell.fill === theme.NODE_VAL_BG || cell.fill === theme.FOUND || cell.fill === theme.CHECK) {
            sawValueCell = true;
            if (cell.text != null && cell.text !== '') {
              if (cell.fill === theme.FOUND) {
                assert.equal(cell.textColor, theme.FOUND_TEXT, `${appKey} FOUND cell textColor must be FOUND_TEXT`);
              } else if (cell.fill === theme.CHECK) {
                assert.equal(cell.textColor, theme.CHECK_TEXT, `${appKey} CHECK cell textColor must be CHECK_TEXT`);
              } else {
                assert.ok(
                  cell.textColor === theme.VAL_TEXT || cell.textColor === theme.RED || cell.textColor === theme.TEXT_MUTED,
                  `${appKey} numeric/boolean cell textColor must be VAL_TEXT, RED, or TEXT_MUTED`
                );
              }
              assert.ok(
                cell.font && cell.font.includes(S.fonts.valueFamily),
                `${appKey} value cell font (${cell.font}) must use VISUAL_STANDARD.fonts.valueFamily`
              );
            }
          } else if (cell.fill === theme.WARM_CELL_BG && !isStringCell) {
            sawUnusedCell = true;
            assert.equal(cell.textColor, theme.TEXT_MUTED, `${appKey} unused array cell must use TEXT_MUTED`);
          }

          if (cell.topLabel) {
            assert.equal(
              cell.topLabel.font,
              S.fonts.indexLabel,
              `${appKey} index label font must match VISUAL_STANDARD.fonts.indexLabel`
            );
          }
        }
      }

      for (const dot of scene.dots) {
        assert.equal(dot.r, S.dotR, `${appKey} external dot ${dot.id} must use VISUAL_STANDARD.dotR`);
        assert.ok(
          [theme.PTR_BLUE, theme.GREEN, theme.RED, theme.DANGLING, theme.HANDLE_ARROW].includes(dot.color),
          `${appKey} dot ${dot.id} color must come from theme pointer tokens`
        );
        if (dot.id && dot.id.startsWith('dot:struct:')) {
          const fieldId = dot.id.slice('dot:'.length);
          const rec = recById.get(fieldId);
          if (rec && rec.cells?.length === 1) {
            assert.equal(dot.x, rec.x + rec.w / 2, `${appKey} ${dot.id} x must be centered in ${fieldId}`);
            assert.equal(dot.y, rec.y + rec.h / 2, `${appKey} ${dot.id} y must be centered in ${fieldId}`);
          }
          const con = conById.get(`${fieldId}:arrow`);
          if (con && rec && rec.cells?.length === 1) {
            const ox = con.points ? con.points[0].x : con.x1;
            const oy = con.points ? con.points[0].y : con.y1;
            assert.equal(ox, rec.x + rec.w / 2, `${appKey} ${con.id} origin x must be centered in ${fieldId}`);
            assert.equal(oy, rec.y + rec.h / 2, `${appKey} ${con.id} origin y must be centered in ${fieldId}`);
          }
        }
      }

      const singleCellStructRows = (scene.records || []).filter(
        r =>
          r.id &&
          (r.id.startsWith('struct:') ||
            r.id.startsWith('lp:struct:') ||
            r.id.startsWith('set:') ||
            r.id.startsWith('finder:') ||
            r.id.startsWith('builder:')) &&
          !r.id.endsWith(':header') &&
          !r.id.endsWith(':ref') &&
          (r.cells || []).length === 1 &&
          r.h === S.cell
      );
      const rowsByPanel = new Map();
      for (const r of singleCellStructRows) {
        const panelKey = `${r.id.split(':').slice(0, -1).join(':')}@${r.x}`;
        if (!rowsByPanel.has(panelKey)) rowsByPanel.set(panelKey, []);
        rowsByPanel.get(panelKey).push(r);
      }
      for (const rows of rowsByPanel.values()) {
        rows.sort((a, b) => a.y - b.y);
        for (let i = 0; i < rows.length - 1; i++) {
          const vGap = rows[i + 1].y - (rows[i].y + rows[i].h);
          assert.equal(vGap, S.struct.rowGap, `${appKey} struct rows ${rows[i].id} -> ${rows[i + 1].id} must have vertical gap S.struct.rowGap`);
        }
      }

      for (const con of scene.connectors) {
        if (con.id && con.id.startsWith('sb:')) {
          assert.equal(con.lineWidth, 2.5, `${appKey} search pill arrow ${con.id} lineWidth must be 2.5`);
          assert.equal(con.head, 9, `${appKey} search pill arrow ${con.id} head must be 9`);
          continue;
        }
        assert.ok(
          validLineWidths.has(con.lineWidth),
          `${appKey} connector ${con.id} lineWidth (${con.lineWidth}) must use VISUAL_STANDARD stroke width`
        );
        const expectedHead =
          appKey === 'separatechaining' && con.id && (con.id.includes(':link:') || con.id === 'rehash:flying:next')
            ? Math.round(S.stroke.arrowHeadLength * 0.8)
            : S.stroke.arrowHeadLength;
        assert.equal(
          con.head,
          expectedHead,
          `${appKey} connector ${con.id} head must match expected arrowhead size`
        );
      }

      if (scene.drawOrder) {
        const orderIndex = new Map();
        scene.drawOrder.forEach((item, idx) => {
          if (item?.value?.id) orderIndex.set(`${item.kind}:${item.value.id}`, idx);
        });
        if (appKey === 'separatechaining') {
          for (const con of scene.connectors) {
            const m = con.id && con.id.match(/^([^:]+):bucket:(\d+):head$/);
            if (!m) continue;
            const recIdx = orderIndex.get(`record:${m[1]}:bucket:${m[2]}`);
            const conIdx = orderIndex.get(`connector:${con.id}`);
            assert.ok(recIdx != null && conIdx != null && conIdx > recIdx, `${con.id} must draw after source bucket record`);
          }
        }
        if (appKey === 'linearprobing') {
          for (const con of scene.connectors) {
            const m = con.id && con.id.match(/^([^:]+):ref:(\d+)$/);
            if (!m) continue;
            const recIdx = orderIndex.get(`record:${m[1]}:cell:${m[2]}`);
            const conIdx = orderIndex.get(`connector:${con.id}`);
            assert.ok(recIdx != null && conIdx != null && conIdx > recIdx, `${con.id} must draw after source array slot record`);
          }
        }
      }

      assert.ok(sawValueCell || sawStringCell || sawCompactChainNode, `${appKey} (${themeName}) should render typed value cells`);
      if (appKey !== 'carraylist') {
        assert.ok(sawPointerCell || scene.pointers.length > 0 || scene.dots.length > 0, `${appKey} should render pointers`);
      }
      if (expectsUnusedCell) {
        assert.ok(sawUnusedCell, `${appKey} (${themeName}) should style unused array cells with WARM_CELL_BG + TEXT_MUTED`);
      }
      if (expectsStringCell) {
        assert.ok(sawStringCell, `${appKey} (${themeName}) should style string cells with WARM_CELL_BG + WARM_CELL_TEXT`);
      }
      if (expectsCompactChainNode) {
        assert.ok(sawCompactChainNode, `${appKey} (${themeName}) should render compact (< 58px) hashEntry linked nodes`);
      }
      if (expectsDisplacementBadge) {
        assert.ok(sawDisplacementBadge, `${appKey} (${themeName}) should render displacement badge on collided entries`);
      }
    }
  }
});

test('SceneEngine scales down or omits arrowheads when arrow length is shorter than the arrowhead', () => {
  const eff = core.SceneEngine.prototype.effectiveArrowHead;
  assert.equal(typeof eff, 'function');
  assert.equal(eff(0, 13), 0);
  assert.equal(eff(5.5, 13), 0);
  assert.ok(Math.abs(eff(10, 13) - 10 / 1.4) < 1e-9);
  assert.equal(eff(10 * 1.4 + 0.01, 10), 10);
  assert.equal(eff(30, 13), 13);
});

test('refactored AVL tree app uses VISUAL_STANDARD.tree, visualComponents, and semantic themes cleanly', () => {
  const avlRuntime = loadAlgoStruct([
    'apps/avl/model.js',
    'apps/avl/layout.js',
    'apps/avl/adapter.js'
  ]);
  const avlDomain = avlRuntime.domains.avl;
  const avlHtml = fs.readFileSync(path.join(ROOT_DIR, 'avl.html'), 'utf8');
  assert.ok(avlHtml.includes('shared/js/core/visualPrimitives.js'), 'avl.html must load visualPrimitives.js');
  assert.ok(avlHtml.includes('shared/js/core/visualComponents.js'), 'avl.html must load visualComponents.js');
  assert.ok(avlHtml.includes('shared/js/core/semanticScene.js'), 'avl.html must load semanticScene.js');

  for (const file of ['model.js', 'layout.js', 'adapter.js']) {
    const src = fs.readFileSync(path.join(ROOT_DIR, 'apps/avl', file), 'utf8');
    assert.equal(
      /Segoe UI|Consolas/.test(src),
      false,
      `apps/avl/${file} must use VISUAL_STANDARD.fonts instead of hardcoded font families`
    );
  }

  const tree = new avlDomain.AVLTree();
  const silent = { emit() {} };
  for (const v of [30, 15, 45, 10, 25]) tree.insert(v, silent);
  const snapRaw = { state: tree.root, meta: avlDomain.emptyAVLMeta() };

  for (const structView of [false, true]) {
    const viewOpts = { structView, showBalanceFactor: true, showNulls: true };
    const snap = { ...snapRaw, resolved: avlDomain.AVLLayout.resolve(snapRaw, viewOpts) };
    for (const themeName of ['light', 'dark']) {
      const theme = avlRuntime.core.CORE_THEMES[themeName];
      const scene = avlDomain.AVLSceneCompiler.compile({
        snapA: snap,
        snapB: null,
        t: 0,
        rawMorphProgress: 0,
        playbackState: 'IDLE',
        theme,
        viewOpts,
        hoveredRecordId: null
      });
      assert.equal(scene.records.length, 5);
      if (structView) {
        assert.equal(scene.pointers.length, 1);
        assert.equal(scene.pointers[0].label, 'root');
        assert.equal(scene.pointers[0].w, S.tree.structPtrW);
        assert.equal(scene.pointers[0].h, S.tree.structH);
        assert.equal(scene.pointers[0].insetStroke, true);
        assert.equal(scene.pointers[0].stroke, scene.pointers[0].fill);
        for (const rec of scene.records) {
          assert.equal(rec.cells.length, 5);
          for (const cell of rec.cells) {
            assert.equal(cell.insetStroke, true);
            assert.equal(cell.stroke, cell.fill);
          }
          assert.equal(rec.badges.length, 1);
        }
      } else {
        for (const rec of scene.records) {
          assert.equal(rec.shape, 'circle');
          assert.equal(rec.r, S.tree.nodeRadius);
          assert.equal(rec.fill, theme.NODE_VAL_BG);
          assert.equal(rec.stroke, rec.fill);
          assert.equal(rec.badges.length, 2);
        }
      }
    }
  }
});

test('refactored Leftist Min-Heap app uses VISUAL_STANDARD.tree, visualComponents, and semantic themes cleanly', () => {
  const leftistRuntime = loadAlgoStruct([
    'apps/leftist/model.js',
    'apps/leftist/layout.js',
    'apps/leftist/adapter.js'
  ]);
  const leftistDomain = leftistRuntime.domains.leftist;
  const leftistHtml = fs.readFileSync(path.join(ROOT_DIR, 'leftist.html'), 'utf8');
  assert.ok(leftistHtml.includes('shared/js/core/visualPrimitives.js'), 'leftist.html must load visualPrimitives.js');
  assert.ok(leftistHtml.includes('shared/js/core/visualComponents.js'), 'leftist.html must load visualComponents.js');
  assert.ok(leftistHtml.includes('shared/js/core/semanticScene.js'), 'leftist.html must load semanticScene.js');

  for (const file of ['model.js', 'layout.js', 'adapter.js']) {
    const src = fs.readFileSync(path.join(ROOT_DIR, 'apps/leftist', file), 'utf8');
    assert.equal(
      /Segoe UI|Consolas/.test(src),
      false,
      `apps/leftist/${file} must use VISUAL_STANDARD.fonts instead of hardcoded font families`
    );
  }

  const model = new leftistDomain.WBLTHeapModel(null);
  const silent = { emit() {} };
  for (const v of [4, 15, 10, 28, 22, 35]) model.insert(v, silent);
  const snapRaw = {
    state: leftistDomain.makeLeftistState([model.root], [0], model.root),
    meta: leftistDomain.emptyLeftistMeta()
  };

  for (const structView of [false, true]) {
    const viewOpts = { structView, showNulls: true };
    const snap = { ...snapRaw, resolved: leftistDomain.LeftistLayout.resolve(snapRaw, viewOpts) };
    for (const themeName of ['light', 'dark']) {
      const theme = leftistRuntime.core.CORE_THEMES[themeName];
      const scene = leftistDomain.LeftistSceneCompiler.compile({
        snapA: snap,
        snapB: null,
        t: 0,
        rawMorphProgress: 0,
        playbackState: 'IDLE',
        theme,
        viewOpts,
        hoveredRecordId: null
      });
      assert.equal(scene.records.length, 6);
      if (structView) {
        assert.equal(scene.pointers.length, 1);
        assert.equal(scene.pointers[0].label, 'root');
        assert.equal(scene.pointers[0].w, S.tree.structPtrW);
        assert.equal(scene.pointers[0].h, S.tree.structH);
        assert.equal(scene.pointers[0].insetStroke, true);
        assert.equal(scene.pointers[0].stroke, scene.pointers[0].fill);
        for (const rec of scene.records) {
          assert.equal(rec.cells.length, 5);
          for (const cell of rec.cells) {
            assert.equal(cell.insetStroke, true);
            assert.equal(cell.stroke, cell.fill);
          }
        }
      } else {
        for (const rec of scene.records) {
          assert.equal(rec.shape, 'circle');
          assert.equal(rec.r, S.tree.nodeRadius);
          assert.equal(rec.fill, theme.NODE_VAL_BG);
          assert.equal(rec.stroke, rec.fill);
          assert.equal(rec.badges.length, 1);
        }
      }
    }
  }

  // Empty heap in struct view shows dangling null root pointer
  const emptyRaw = { state: leftistDomain.makeLeftistState([], [], null), meta: leftistDomain.emptyLeftistMeta() };
  const emptyView = { structView: true, showNulls: true };
  const emptySnap = { ...emptyRaw, resolved: leftistDomain.LeftistLayout.resolve(emptyRaw, emptyView) };
  const emptyScene = leftistDomain.LeftistSceneCompiler.compile({
    snapA: emptySnap,
    snapB: null,
    t: 0,
    rawMorphProgress: 0,
    playbackState: 'IDLE',
    theme: leftistRuntime.core.CORE_THEMES.light,
    viewOpts: emptyView,
    hoveredRecordId: null
  });
  assert.equal(emptyScene.records.length, 0);
  assert.equal(emptyScene.pointers.length, 1);
  assert.equal(emptyScene.pointers[0].showDot, true);
  assert.equal(emptyScene.pointers[0].label, 'root');
  assert.equal(emptyScene.pointers[0].insetStroke, true);
  assert.equal(emptyScene.pointers[0].stroke, emptyScene.pointers[0].fill);
  assert.equal(emptyScene.connectors.length, 0);
});

test('refactored Maxiphobic Min-Heap app uses VISUAL_STANDARD.tree, visualComponents, and semantic themes cleanly', () => {
  const maxiRuntime = loadAlgoStruct([
    'apps/maxiphobic/model.js',
    'apps/maxiphobic/layout.js',
    'apps/maxiphobic/adapter.js'
  ]);
  const maxiDomain = maxiRuntime.domains.maxiphobic;
  const maxiHtml = fs.readFileSync(path.join(ROOT_DIR, 'maxiphobic.html'), 'utf8');
  assert.ok(maxiHtml.includes('shared/js/core/visualPrimitives.js'), 'maxiphobic.html must load visualPrimitives.js');
  assert.ok(maxiHtml.includes('shared/js/core/visualComponents.js'), 'maxiphobic.html must load visualComponents.js');
  assert.ok(maxiHtml.includes('shared/js/core/semanticScene.js'), 'maxiphobic.html must load semanticScene.js');

  for (const file of ['model.js', 'layout.js', 'adapter.js']) {
    const src = fs.readFileSync(path.join(ROOT_DIR, 'apps/maxiphobic', file), 'utf8');
    assert.equal(
      /Segoe UI|Consolas/.test(src),
      false,
      `apps/maxiphobic/${file} must use VISUAL_STANDARD.fonts instead of hardcoded font families`
    );
  }

  const model = new maxiDomain.MaxiphobicHeapModel(null);
  const silent = { emit() {} };
  for (const v of [5, 12, 18, 9, 25, 31]) model.insert(v, silent);
  const snapRaw = {
    state: maxiDomain.makeMaxiState([model.root], [0], model.root),
    meta: maxiDomain.emptyMaxiMeta()
  };

  for (const structView of [false, true]) {
    const viewOpts = { structView, showNulls: true };
    const snap = { ...snapRaw, resolved: maxiDomain.MaxiphobicLayout.resolve(snapRaw, viewOpts) };
    for (const themeName of ['light', 'dark']) {
      const theme = maxiRuntime.core.CORE_THEMES[themeName];
      const scene = maxiDomain.MaxiphobicSceneCompiler.compile({
        snapA: snap,
        snapB: null,
        t: 0,
        rawMorphProgress: 0,
        playbackState: 'IDLE',
        theme,
        viewOpts,
        hoveredRecordId: null
      });
      assert.equal(scene.records.length, 6);
      if (structView) {
        assert.equal(scene.pointers.length, 1);
        assert.equal(scene.pointers[0].label, 'root');
        assert.equal(scene.pointers[0].w, S.tree.structPtrW);
        assert.equal(scene.pointers[0].h, S.tree.structH);
        assert.equal(scene.pointers[0].insetStroke, true);
        assert.equal(scene.pointers[0].stroke, scene.pointers[0].fill);
        for (const rec of scene.records) {
          assert.equal(rec.cells.length, 5);
          for (const cell of rec.cells) {
            assert.equal(cell.insetStroke, true);
            assert.equal(cell.stroke, cell.fill);
          }
        }
      } else {
        for (const rec of scene.records) {
          assert.equal(rec.shape, 'circle');
          assert.equal(rec.r, S.tree.nodeRadius);
          assert.equal(rec.fill, theme.NODE_VAL_BG);
          assert.equal(rec.stroke, rec.fill);
          assert.equal(rec.badges.length, 1);
        }
      }
    }
  }
});

test('refactored BST app uses VISUAL_STANDARD.tree, visualComponents, and semantic themes cleanly', () => {
  const bstRuntime = loadAlgoStruct([
    'apps/bst/model.js',
    'apps/bst/layout.js',
    'apps/bst/adapter.js'
  ]);
  const bstDomain = bstRuntime.domains.bst;
  const bstHtml = fs.readFileSync(path.join(ROOT_DIR, 'bst.html'), 'utf8');
  assert.ok(bstHtml.includes('shared/js/core/visualPrimitives.js'), 'bst.html must load visualPrimitives.js');
  assert.ok(bstHtml.includes('shared/js/core/visualComponents.js'), 'bst.html must load visualComponents.js');
  assert.ok(bstHtml.includes('shared/js/core/semanticScene.js'), 'bst.html must load semanticScene.js');

  for (const file of ['model.js', 'layout.js', 'adapter.js']) {
    const src = fs.readFileSync(path.join(ROOT_DIR, 'apps/bst', file), 'utf8');
    assert.equal(
      /Segoe UI|Consolas/.test(src),
      false,
      `apps/bst/${file} must use VISUAL_STANDARD.fonts instead of hardcoded font families`
    );
  }

  const tree = new bstDomain.BST();
  const silent = { emit() {} };
  for (const v of [50, 25, 75, 10, 35]) tree.insert(v, silent);
  const snapRaw = { state: tree.root, meta: bstDomain.emptyBSTMeta() };

  for (const structView of [false, true]) {
    const viewOpts = { structView, showDepthHeight: true, showNulls: true };
    const snap = { ...snapRaw, resolved: bstDomain.BSTLayout.resolve(snapRaw, viewOpts) };
    for (const themeName of ['light', 'dark']) {
      const theme = bstRuntime.core.CORE_THEMES[themeName];
      const scene = bstDomain.BSTSceneCompiler.compile({
        snapA: snap,
        snapB: null,
        t: 0,
        rawMorphProgress: 0,
        playbackState: 'IDLE',
        theme,
        viewOpts,
        hoveredRecordId: null
      });
      assert.equal(scene.records.length, 5);
      if (structView) {
        assert.equal(scene.pointers.length, 1);
        assert.equal(scene.pointers[0].label, 'root');
        assert.equal(scene.pointers[0].w, S.tree.structPtrW);
        assert.equal(scene.pointers[0].h, S.tree.structH);
        assert.equal(scene.pointers[0].insetStroke, true);
        assert.equal(scene.pointers[0].stroke, scene.pointers[0].fill);
        for (const rec of scene.records) {
          assert.equal(rec.cells.length, 4);
          for (const cell of rec.cells) {
            assert.equal(cell.insetStroke, true);
            assert.equal(cell.stroke, cell.fill);
          }
        }
      } else {
        for (const rec of scene.records) {
          assert.equal(rec.shape, 'circle');
          assert.equal(rec.r, S.tree.nodeRadius);
          assert.equal(rec.fill, theme.NODE_VAL_BG);
          assert.equal(rec.stroke, rec.fill);
          assert.equal(rec.badges.length, 2);
        }
      }
    }
  }
});

test('refactored Binary Min-Heap app uses VISUAL_STANDARD, visualComponents, and semantic themes cleanly', () => {
  const heapRuntime = loadAlgoStruct([
    'apps/heap/model.js',
    'apps/heap/layout.js',
    'apps/heap/adapter.js'
  ]);
  const heapDomain = heapRuntime.domains.heap;
  const heapHtml = fs.readFileSync(path.join(ROOT_DIR, 'heap.html'), 'utf8');
  assert.ok(heapHtml.includes('shared/js/core/visualPrimitives.js'), 'heap.html must load visualPrimitives.js');
  assert.ok(heapHtml.includes('shared/js/core/visualComponents.js'), 'heap.html must load visualComponents.js');
  assert.ok(heapHtml.includes('shared/js/core/semanticScene.js'), 'heap.html must load semanticScene.js');

  for (const file of ['model.js', 'layout.js', 'adapter.js']) {
    const src = fs.readFileSync(path.join(ROOT_DIR, 'apps/heap', file), 'utf8');
    assert.equal(
      /Segoe UI|Consolas/.test(src),
      false,
      `apps/heap/${file} must use VISUAL_STANDARD.fonts instead of hardcoded font families`
    );
  }

  const model = new heapDomain.MinHeapModel([]);
  const silent = { emit() {} };
  for (const v of [8, 15, 22, 30, 40]) model.insert(v, silent);
  const snap = {
    state: model.items,
    meta: heapDomain.emptyHeapMeta(),
    resolved: heapDomain.HeapLayout.resolve({ state: model.items })
  };

  for (const themeName of ['light', 'dark']) {
    const theme = heapRuntime.core.CORE_THEMES[themeName];
    const scene = heapDomain.HeapSceneCompiler.compile({
      snapA: snap,
      snapB: null,
      t: 0,
      rawMorphProgress: 0,
      playbackState: 'IDLE',
      theme,
      viewOpts: { showIndices: true, showNulls: true },
      hoveredRecordId: null
    });

    const treeNodes = scene.records.filter(r => r.id.startsWith('heap-tree:'));
    const arrayCells = scene.records.filter(r => r.id.startsWith('heap-arr:') && r.id !== 'heap-arr-labels');
    assert.equal(treeNodes.length, 5);
    assert.equal(arrayCells.length, 5);

    for (const rec of treeNodes) {
      assert.equal(rec.shape, 'circle');
      assert.equal(rec.r, S.tree.nodeRadius);
      assert.equal(rec.fill, theme.NODE_VAL_BG);
      assert.equal(rec.stroke, rec.fill);
      assert.equal(rec.badges.length, 1);
    }

    arrayCells.sort((a, b) => a.x - b.x);
    for (let i = 0; i < arrayCells.length; i++) {
      const rec = arrayCells[i];
      assert.equal(rec.w, S.cell);
      assert.equal(rec.h, S.cell);
      const cell = rec.cells[0];
      assert.equal(cell.insetStroke, true);
      assert.equal(cell.stroke, cell.fill);
      assert.equal(cell.radius, S.radius);
      if (i > 0) {
        const gap = rec.x - (arrayCells[i - 1].x + arrayCells[i - 1].w);
        assert.equal(gap, S.arrayGap, 'Heap array cells must be separated by VISUAL_STANDARD.arrayGap');
      }
    }
  }
});


