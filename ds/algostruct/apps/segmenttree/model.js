(function (root) {
  const AlgoStruct = (root.AlgoStruct = root.AlgoStruct || {});
  const domains = (AlgoStruct.domains = AlgoStruct.domains || {});
  const st = (domains.segmenttree = domains.segmenttree || {});

  const OPS = Object.freeze({
    sum: Object.freeze({
      id: 'sum',
      label: 'Sum',
      symbol: '+',
      identity: 0,
      identityLabel: '0',
      combine: (a, b) => a + b,
      formatCombine: (a, b, res) => `${a} + ${b} = ${res}`
    }),
    min: Object.freeze({
      id: 'min',
      label: 'Min',
      symbol: 'min',
      identity: Infinity,
      identityLabel: '+∞',
      combine: (a, b) => Math.min(a, b),
      formatCombine: (a, b, res) => `min(${a}, ${b}) = ${res}`
    }),
    max: Object.freeze({
      id: 'max',
      label: 'Max',
      symbol: 'max',
      identity: -Infinity,
      identityLabel: '−∞',
      combine: (a, b) => Math.max(a, b),
      formatCombine: (a, b, res) => `max(${a}, ${b}) = ${res}`
    })
  });

  function getOp(opId) {
    return OPS[opId] || OPS.sum;
  }

  function formatValue(val) {
    if (val === Infinity) return '+∞';
    if (val === -Infinity) return '−∞';
    if (val === null || val === undefined) return '·';
    return String(val);
  }

  function computeTreeSize(n) {
    if (!n || n <= 0) return 0;
    let p = 1;
    while (p < n) p *= 2;
    return 2 * p;
  }

  function cloneState(state) {
    const arr = Array.isArray(state?.arr) ? [...state.arr] : [];
    const op = getOp(state?.op).id;
    const tree = Array.isArray(state?.tree) ? [...state.tree] : [];
    const nodes = Array.isArray(state?.nodes) ? state.nodes.map(nd => ({ ...nd })) : [];
    return { arr, op, tree, nodes };
  }

  function buildNodesArray(arr, opId) {
    const op = getOp(opId);
    const n = arr.length;
    if (n === 0) return { tree: [], nodes: [] };
    const size = computeTreeSize(n);
    const tree = new Array(size).fill(null);
    const nodes = [];

    const build = (idx, l, r, depth) => {
      if (l === r) {
        tree[idx] = arr[l];
        nodes.push({ idx, l, r, depth, value: arr[l], isLeaf: true });
        return arr[l];
      }
      const mid = (l + r) >> 1;
      const lv = build(idx * 2, l, mid, depth + 1);
      const rv = build(idx * 2 + 1, mid + 1, r, depth + 1);
      const val = op.combine(lv, rv);
      tree[idx] = val;
      nodes.push({ idx, l, r, depth, value: val, isLeaf: false });
      return val;
    };

    build(1, 0, n - 1, 0);
    nodes.sort((a, b) => a.idx - b.idx);
    return { tree, nodes };
  }

  function emptySTMeta(overrides = {}) {
    return {
      nodeStates: {},
      arrayStates: {},
      activeEdges: [],
      queryRange: null,
      resultPill: null,
      isCleanup: false,
      ...overrides
    };
  }

  function emitSTSnapshot(recorder, state, options = {}) {
    const { text = '', pause = 0, speed = 1, ...metaOverrides } = options;
    const meta = emptySTMeta({
      ...metaOverrides,
      nodeStates: metaOverrides.nodeStates ? { ...metaOverrides.nodeStates } : {},
      arrayStates: metaOverrides.arrayStates ? { ...metaOverrides.arrayStates } : {},
      activeEdges: metaOverrides.activeEdges ? metaOverrides.activeEdges.map(e => ({ ...e })) : [],
      queryRange: metaOverrides.queryRange ? { ...metaOverrides.queryRange } : null,
      resultPill: metaOverrides.resultPill ? { ...metaOverrides.resultPill } : null
    });
    recorder.emit(cloneState(state), { meta, text, pause, speed });
  }

  class SegmentTreeModel {
    constructor(arr = [], opId = 'sum', prebuilt = null) {
      this.arr = [...arr];
      this.op = getOp(opId).id;
      if (prebuilt && Array.isArray(prebuilt.tree) && Array.isArray(prebuilt.nodes)) {
        this.tree = [...prebuilt.tree];
        this.nodes = prebuilt.nodes.map(nd => ({ ...nd }));
      } else {
        const built = buildNodesArray(this.arr, this.op);
        this.tree = built.tree;
        this.nodes = built.nodes;
      }
    }

    getOp() {
      return getOp(this.op);
    }

    getState() {
      return cloneState({
        arr: this.arr,
        op: this.op,
        tree: this.tree,
        nodes: this.nodes
      });
    }

    clear() {
      this.arr = [];
      this.tree = [];
      this.nodes = [];
    }

    setSilent(arr, opId = this.op) {
      this.arr = [...arr];
      this.op = getOp(opId).id;
      const built = buildNodesArray(this.arr, this.op);
      this.tree = built.tree;
      this.nodes = built.nodes;
    }

    buildAnimated(arr, opId, recorder) {
      const op = getOp(opId);
      this.op = op.id;
      this.arr = [...arr];
      const n = this.arr.length;

      if (n === 0) {
        this.tree = [];
        this.nodes = [];
        emitSTSnapshot(recorder, this.getState(), { text: 'Array is empty.', isCleanup: true });
        return;
      }

      const size = computeTreeSize(n);
      this.tree = new Array(size).fill(null);
      this.nodes = [];

      // Pre-populate skeleton nodes with null value so the tree structure stays fixed while values fill bottom-up.
      const initSkeleton = (idx, l, r, depth) => {
        this.nodes.push({ idx, l, r, depth, value: null, isLeaf: l === r });
        if (l === r) return;
        const mid = (l + r) >> 1;
        initSkeleton(idx * 2, l, mid, depth + 1);
        initSkeleton(idx * 2 + 1, mid + 1, r, depth + 1);
      };
      initSkeleton(1, 0, n - 1, 0);
      this.nodes.sort((a, b) => a.idx - b.idx);
      const byIdx = new Map(this.nodes.map(nd => [nd.idx, nd]));

      const nodeStates = {};
      const arrayStates = {};

      emitSTSnapshot(recorder, this.getState(), {
        text: `Building ${op.label} Segment Tree for A[0..${n - 1}] (${n} elements)...`,
        nodeStates,
        arrayStates,
        pause: 0.22
      });

      const fill = (idx, l, r) => {
        const nd = byIdx.get(idx);
        if (l === r) {
          this.tree[idx] = this.arr[l];
          nd.value = this.arr[l];
          nodeStates[idx] = 'covered';
          arrayStates[l] = 'covered';
          emitSTSnapshot(recorder, this.getState(), {
            text: `Leaf [${l}, ${l}] ← A[${l}] = ${this.arr[l]}.`,
            nodeStates,
            arrayStates,
            pause: 0.16,
            speed: 1.2
          });
          return this.arr[l];
        }

        const mid = (l + r) >> 1;
        const lv = fill(idx * 2, l, mid);
        const rv = fill(idx * 2 + 1, mid + 1, r);
        const val = op.combine(lv, rv);
        this.tree[idx] = val;
        nd.value = val;
        nodeStates[idx * 2] = 'combining';
        nodeStates[idx * 2 + 1] = 'combining';
        nodeStates[idx] = 'updated';
        emitSTSnapshot(recorder, this.getState(), {
          text: `Node [${l}, ${r}] ← ${op.formatCombine(lv, rv, val)}.`,
          nodeStates,
          arrayStates,
          activeEdges: [
            { from: idx, to: idx * 2 },
            { from: idx, to: idx * 2 + 1 }
          ],
          resultPill: { text: `${op.formatCombine(lv, rv, val)}`, tone: 'update' },
          pause: 0.24,
          speed: 1.05
        });
        nodeStates[idx * 2] = 'covered';
        nodeStates[idx * 2 + 1] = 'covered';
        return val;
      };

      fill(1, 0, n - 1);
      emitSTSnapshot(recorder, this.getState(), {
        text: `${op.label} Segment Tree ready. Root [0, ${n - 1}] = ${this.tree[1]}.`,
        isCleanup: true,
        pause: 0.12
      });
    }

    query(ql, qr, recorder) {
      const op = this.getOp();
      const n = this.arr.length;
      if (n === 0 || ql < 0 || qr >= n || ql > qr) return null;

      const nodeStates = {};
      const arrayStates = {};
      for (let i = ql; i <= qr; i++) {
        arrayStates[i] = 'inRange';
      }
      const activeEdges = [];
      const coveredTerms = [];
      const coveredIndices = [];

      emitSTSnapshot(recorder, this.getState(), {
        text: `Query ${op.label}[${ql}..${qr}] starting at root [0, ${n - 1}].`,
        queryRange: { l: ql, r: qr },
        nodeStates,
        arrayStates,
        activeEdges,
        resultPill: { text: `${op.label}[${ql}..${qr}] = ?`, tone: 'info' },
        pause: 0.3
      });

      const recurse = (idx, l, r, parentIdx) => {
        if (parentIdx !== null) {
          activeEdges.push({ from: parentIdx, to: idx });
        }

        // Disjoint interval: prune immediately
        if (qr < l || r < ql) {
          nodeStates[idx] = 'disjoint';
          emitSTSnapshot(recorder, this.getState(), {
            text: `Node [${l}, ${r}] disjoint from [${ql}, ${qr}] → prune (identity ${op.identityLabel}).`,
            queryRange: { l: ql, r: qr },
            nodeStates,
            arrayStates,
            activeEdges,
            resultPill: {
              text: `[${l}, ${r}] disjoint → ${op.identityLabel}`,
              tone: 'muted'
            },
            pause: 0.28
          });
          return op.identity;
        }

        // Completely covered interval: return stored value directly
        if (ql <= l && r <= qr) {
          const val = this.tree[idx];
          nodeStates[idx] = 'covered';
          coveredTerms.push(val);
          coveredIndices.push(idx);
          const partialAns = coveredTerms.reduce((acc, v) => op.combine(acc, v), op.identity);
          for (let i = l; i <= r; i++) {
            arrayStates[i] = 'covered';
          }
          emitSTSnapshot(recorder, this.getState(), {
            text: `Node [${l}, ${r}] completely inside [${ql}, ${qr}] → take ${val}!`,
            queryRange: { l: ql, r: qr },
            nodeStates,
            arrayStates,
            activeEdges,
            resultPill: {
              text: `${op.label}[${ql}..${qr}]: ${coveredTerms.join(op.id === 'sum' ? ' + ' : ', ')} → ${partialAns}`,
              tone: 'found'
            },
            pause: 0.42
          });
          return val;
        }

        // Partial overlap: split and descend into children
        nodeStates[idx] = 'visiting';
        emitSTSnapshot(recorder, this.getState(), {
          text: `Node [${l}, ${r}] partially overlaps [${ql}, ${qr}] → split into children.`,
          queryRange: { l: ql, r: qr },
          nodeStates,
          arrayStates,
          activeEdges,
          resultPill: {
            text: `${op.label}[${ql}..${qr}] splitting [${l}, ${r}]`,
            tone: 'info'
          },
          pause: 0.28
        });

        const mid = (l + r) >> 1;
        const lv = recurse(idx * 2, l, mid, idx);
        const rv = recurse(idx * 2 + 1, mid + 1, r, idx);
        const combined = op.combine(lv, rv);

        nodeStates[idx] = 'combining';
        emitSTSnapshot(recorder, this.getState(), {
          text: `Combine [${l}, ${r}]: ${op.formatCombine(formatValue(lv), formatValue(rv), formatValue(combined))}.`,
          queryRange: { l: ql, r: qr },
          nodeStates,
          arrayStates,
          activeEdges,
          resultPill: {
            text: `[${l}, ${r}]: ${op.formatCombine(formatValue(lv), formatValue(rv), formatValue(combined))}`,
            tone: 'combine'
          },
          pause: 0.34
        });
        return combined;
      };

      const answer = recurse(1, 0, n - 1, null);
      const finalNodeStates = {};
      for (const idx of coveredIndices) finalNodeStates[idx] = 'covered';

      emitSTSnapshot(recorder, this.getState(), {
        text: `${op.label}[${ql}..${qr}] = ${answer} (combined ${coveredIndices.length} segment${coveredIndices.length === 1 ? '' : 's'}).`,
        queryRange: { l: ql, r: qr },
        nodeStates: finalNodeStates,
        arrayStates,
        activeEdges: [],
        resultPill: {
          text: `${op.label}[${ql}..${qr}] = ${answer}`,
          tone: 'found'
        },
        pause: 0.85
      });

      return { answer, coveredIndices };
    }

    update(pos, newVal, recorder) {
      const op = this.getOp();
      const n = this.arr.length;
      if (n === 0 || pos < 0 || pos >= n) return null;

      const oldVal = this.arr[pos];
      const byIdx = new Map(this.nodes.map(nd => [nd.idx, nd]));
      const nodeStates = {};
      const arrayStates = { [pos]: 'visiting' };
      const activeEdges = [];

      emitSTSnapshot(recorder, this.getState(), {
        text: `Update A[${pos}]: ${oldVal} → ${newVal}. Descending to leaf [${pos}, ${pos}]...`,
        nodeStates,
        arrayStates,
        activeEdges,
        resultPill: { text: `A[${pos}]: ${oldVal} → ${newVal}`, tone: 'info' },
        pause: 0.28
      });

      const recurse = (idx, l, r, parentIdx) => {
        if (parentIdx !== null) {
          activeEdges.push({ from: parentIdx, to: idx });
        }

        if (l === r) {
          this.arr[pos] = newVal;
          this.tree[idx] = newVal;
          const leaf = byIdx.get(idx);
          if (leaf) leaf.value = newVal;
          nodeStates[idx] = 'updated';
          arrayStates[pos] = 'updated';
          emitSTSnapshot(recorder, this.getState(), {
            text: `Leaf [${pos}, ${pos}] updated: ${oldVal} → ${newVal}.`,
            nodeStates,
            arrayStates,
            activeEdges,
            resultPill: { text: `Leaf [${pos}, ${pos}] = ${newVal}`, tone: 'update' },
            pause: 0.42
          });
          return newVal;
        }

        nodeStates[idx] = 'visiting';
        const mid = (l + r) >> 1;
        const goLeft = pos <= mid;
        emitSTSnapshot(recorder, this.getState(), {
          text: `Node [${l}, ${r}]: index ${pos} is in ${goLeft ? `left [${l}, ${mid}]` : `right [${mid + 1}, ${r}]`}.`,
          nodeStates,
          arrayStates,
          activeEdges,
          resultPill: {
            text: `${pos} ${goLeft ? '≤' : '>'} ${mid} → go ${goLeft ? 'left' : 'right'}`,
            tone: 'info'
          },
          pause: 0.26
        });

        if (goLeft) {
          recurse(idx * 2, l, mid, idx);
        } else {
          recurse(idx * 2 + 1, mid + 1, r, idx);
        }

        const lv = this.tree[idx * 2];
        const rv = this.tree[idx * 2 + 1];
        const prevNodeVal = this.tree[idx];
        const nextNodeVal = op.combine(lv, rv);
        this.tree[idx] = nextNodeVal;
        const nd = byIdx.get(idx);
        if (nd) nd.value = nextNodeVal;
        nodeStates[idx * 2] = nodeStates[idx * 2] === 'updated' ? 'updated' : 'combining';
        nodeStates[idx * 2 + 1] = nodeStates[idx * 2 + 1] === 'updated' ? 'updated' : 'combining';
        nodeStates[idx] = 'updated';

        emitSTSnapshot(recorder, this.getState(), {
          text: `Recompute [${l}, ${r}]: ${op.formatCombine(lv, rv, nextNodeVal)} (was ${prevNodeVal}).`,
          nodeStates,
          arrayStates,
          activeEdges: [
            { from: idx, to: idx * 2 },
            { from: idx, to: idx * 2 + 1 }
          ],
          resultPill: {
            text: `[${l}, ${r}]: ${op.formatCombine(lv, rv, nextNodeVal)}`,
            tone: 'update'
          },
          pause: 0.38
        });
        return nextNodeVal;
      };

      recurse(1, 0, n - 1, null);
      emitSTSnapshot(recorder, this.getState(), {
        text: `Updated A[${pos}] = ${newVal}. Root [0, ${n - 1}] = ${this.tree[1]}.`,
        isCleanup: true,
        pause: 0.14
      });
      return { oldVal, newVal, rootVal: this.tree[1] };
    }
  }

  function formatSummary(state) {
    const arr = state?.arr || [];
    const op = getOp(state?.op);
    if (arr.length === 0) {
      return {
        summary: `0 elements · ${op.label}`,
        arrayText: '[]',
        rootText: 'empty',
        heightText: '0 levels'
      };
    }
    const maxDepth = Math.max(...(state.nodes || []).map(nd => nd.depth));
    const treeSlots = (state.tree || []).filter((v, i) => i >= 1 && v !== null).length;
    return {
      summary: `${arr.length} elements · ${op.label} · root = ${state.tree[1]}`,
      arrayText: `[${arr.join(', ')}]`,
      rootText: `${op.label}[0..${arr.length - 1}] = ${state.tree[1]}`,
      heightText: `${maxDepth + 1} levels · ${treeSlots} active nodes`
    };
  }

  st.OPS = OPS;
  st.getOp = getOp;
  st.formatValue = formatValue;
  st.computeTreeSize = computeTreeSize;
  st.cloneState = cloneState;
  st.emptySTMeta = emptySTMeta;
  st.emitSTSnapshot = emitSTSnapshot;
  st.SegmentTreeModel = SegmentTreeModel;
  st.formatSummary = formatSummary;
})(globalThis);
