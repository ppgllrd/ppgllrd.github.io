(function (root) {
  const AlgoStruct = (root.AlgoStruct = root.AlgoStruct || {});
  const domains = (AlgoStruct.domains = AlgoStruct.domains || {});
  const pairingheap = (domains.pairingheap = domains.pairingheap || {});

  class PairingNode {
    constructor(val, children = [], id = PairingNode.nextId++) {
      this.val = val;
      this.children = Object.freeze((children || []).filter(Boolean));
      this.id = id;
      this.isEmptySlot = false;
      Object.freeze(this);
    }
  }
  PairingNode.nextId = 0;

  const TreeUtils = {
    getSize(node) {
      if (!node || node.isEmptySlot) return 0;
      let total = 1;
      for (const ch of node.children) total += this.getSize(ch);
      return total;
    },

    getHeight(node) {
      if (!node || node.isEmptySlot) return 0;
      let maxChild = 0;
      for (const ch of node.children) {
        const h = this.getHeight(ch);
        if (h > maxChild) maxChild = h;
      }
      return 1 + maxChild;
    },

    collectIds(node, set = new Set()) {
      if (!node) return set;
      set.add(node.id);
      if (node.children) {
        for (const ch of node.children) this.collectIds(ch, set);
      }
      return set;
    },

    createEmptySlot(id) {
      return Object.freeze({
        id,
        val: '∅',
        children: Object.freeze([]),
        isEmptySlot: true
      });
    },

    getTraversals(rootNode) {
      const preorder = [];
      const postorder = [];
      const level = [];

      const preFn = n => {
        if (!n || n.isEmptySlot) return;
        preorder.push(n.val);
        for (const ch of n.children) preFn(ch);
      };
      const postFn = n => {
        if (!n || n.isEmptySlot) return;
        for (const ch of n.children) postFn(ch);
        postorder.push(n.val);
      };

      preFn(rootNode);
      postFn(rootNode);

      if (rootNode && !rootNode.isEmptySlot) {
        const q = [rootNode];
        for (let i = 0; i < q.length; i++) {
          const cur = q[i];
          level.push(cur.val);
          for (const ch of cur.children) {
            if (ch && !ch.isEmptySlot) q.push(ch);
          }
        }
      }

      return { preorder, postorder, level };
    },

    formatSummary(rootNode) {
      const count = this.getSize(rootNode);
      const height = this.getHeight(rootNode);
      const deg = rootNode && !rootNode.isEmptySlot ? rootNode.children.length : 0;
      const minVal = rootNode && !rootNode.isEmptySlot ? rootNode.val : '-';
      const { preorder, postorder, level } = this.getTraversals(rootNode);
      const childrenText =
        rootNode && !rootNode.isEmptySlot && rootNode.children.length
          ? rootNode.children.map(c => c.val).join(', ')
          : '-';
      return {
        summary: `Nodes: ${count} | Height: ${height} | Root Deg: ${deg} | Min: ${minVal}`,
        level: level.length ? level.join(', ') : '-',
        preorder: preorder.length ? preorder.join(', ') : '-',
        postorder: postorder.length ? postorder.join(', ') : '-',
        children: childrenText
      };
    },

    isValidMinHeap(node) {
      if (!node || node.isEmptySlot) return true;
      for (const ch of node.children) {
        if (ch.val < node.val) return false;
        if (!this.isValidMinHeap(ch)) return false;
      }
      return true;
    }
  };

  function makePairingState(roots = [], rootDepths = [], statsRoot = null) {
    const filteredRoots = [];
    const filteredDepths = [];
    const rawRoots = roots || [];
    const rawDepths = rootDepths || [];
    for (let i = 0; i < rawRoots.length; i++) {
      if (rawRoots[i]) {
        filteredRoots.push(rawRoots[i]);
        filteredDepths.push(rawDepths[i] !== undefined ? rawDepths[i] : 0);
      }
    }
    return {
      roots: filteredRoots,
      rootDepths: filteredDepths,
      statsRoot: statsRoot !== undefined ? statsRoot : null
    };
  }

  function emptyPairingMeta(overrides = {}) {
    return {
      highlights: new Map(),
      tree2Ids: new Set(),
      slotLabels: new Map(),
      pathIds: [],
      focusIndices: null,
      activeIds: null,
      shouldFit: false,
      phaseLabel: null,
      ...overrides
    };
  }

  function emitPairingSnapshot(recorder, roots, options = {}) {
    if (!recorder || typeof recorder.emit !== 'function') return;
    const rawH = options.highlights;
    const highlights =
      rawH instanceof Map ? new Map(rawH) : new Map(Array.isArray(rawH) ? rawH : []);

    const rawSL = options.slotLabels;
    const slotLabels =
      rawSL instanceof Map ? new Map(rawSL) : new Map(Array.isArray(rawSL) ? rawSL : []);

    const pause =
      typeof options.pause === 'number' ? options.pause : options.pause ? 0.68 : 0;

    const state = makePairingState(
      roots,
      options.rootDepths || [],
      options.statsRoot !== undefined ? options.statsRoot : null
    );

    const meta = emptyPairingMeta({
      highlights,
      tree2Ids: options.tree2Ids ? new Set(options.tree2Ids) : new Set(),
      slotLabels,
      pathIds: options.pathIds ? [...options.pathIds] : [],
      focusIndices: options.focusIndices ? [...options.focusIndices] : null,
      activeIds: options.activeIds ? new Set(options.activeIds) : null,
      shouldFit: Boolean(options.shouldFit),
      phaseLabel: options.phaseLabel || null
    });

    recorder.emit(state, {
      meta,
      text: options.text ?? '',
      pause,
      speed: options.speed ?? options.speedScale ?? 1,
      shouldFit: Boolean(options.shouldFit)
    });
  }

  function extractHeapRoot(domainState) {
    if (!domainState) return null;
    if (domainState.statsRoot !== undefined && domainState.statsRoot !== null) {
      return domainState.statsRoot;
    }
    if (
      Array.isArray(domainState.roots) &&
      domainState.roots.length === 1 &&
      !domainState.roots[0].isEmptySlot
    ) {
      return domainState.roots[0];
    }
    return null;
  }

  // Raw instant meld helper (O(1)): smaller root becomes parent, larger root is prepended as children[0]
  function meldRaw(a, b) {
    if (!a) return b || null;
    if (!b) return a;
    if (a.val <= b.val) {
      return new PairingNode(a.val, [b, ...a.children], a.id);
    }
    return new PairingNode(b.val, [a, ...b.children], b.id);
  }

  class PairingHeapModel {
    constructor(initialRoot = null) {
      this.root = initialRoot;
    }

    meldWithSteps(h1, h2, recorder, options = {}) {
      const restRoots = options.restRoots || [];
      const prefixRoots = options.prefixRoots || [];
      const tree2Ids = options.tree2Ids || new Set();
      const shouldFit = Boolean(options.shouldFit);
      const speed = options.speed ?? options.speedScale ?? 1;
      const msgPrefix = options.msgPrefix || '';
      const statsRoot = options.statsRoot !== undefined ? options.statsRoot : null;
      const labelA = options.labelA || 'H1';
      const labelB = options.labelB || 'H2';
      const phaseLabel = options.phaseLabel || null;

      if (!h1 && !h2) return null;
      if (!h1 || !h2) {
        const survivor = h1 || h2;
        const emptySlot = TreeUtils.createEmptySlot(`empty_${survivor.id}`);
        const baseRoots = h1 ? [h1, emptySlot] : [emptySlot, h2];
        const allBefore = [...prefixRoots, ...baseRoots, ...restRoots];
        const focusBefore = [prefixRoots.length, prefixRoots.length + 1];
        emitPairingSnapshot(recorder, allBefore, {
          statsRoot,
          tree2Ids,
          highlights: [[survivor.id, 'COMPARE']],
          slotLabels: new Map([
            [emptySlot.id, h1 ? `${labelB} (∅)` : `${labelA} (∅)`],
            [survivor.id, h1 ? labelA : labelB]
          ]),
          focusIndices: prefixRoots.length || restRoots.length ? focusBefore : null,
          shouldFit,
          speed,
          phaseLabel,
          pause: true,
          text: `${msgPrefix}Other heap is empty (∅) -> returns ${survivor.val}.`
        });
        return survivor;
      }

      const pairRoots = [...prefixRoots, h1, h2, ...restRoots];
      const focusIdx = [prefixRoots.length, prefixRoots.length + 1];
      const activeSet = new Set();
      TreeUtils.collectIds(h1, activeSet);
      TreeUtils.collectIds(h2, activeSet);

      emitPairingSnapshot(recorder, pairRoots, {
        statsRoot,
        tree2Ids,
        highlights: [
          [h1.id, 'COMPARE'],
          [h2.id, 'COMPARE']
        ],
        slotLabels: new Map([
          [h1.id, labelA],
          [h2.id, labelB]
        ]),
        focusIndices: prefixRoots.length || restRoots.length ? focusIdx : null,
        activeIds: prefixRoots.length || restRoots.length ? activeSet : null,
        shouldFit,
        speed,
        phaseLabel,
        pause: true,
        text: `${msgPrefix}Compare roots: ${h1.val} vs ${h2.val}`
      });

      const winner = h1.val <= h2.val ? h1 : h2;
      const loser = h1.val <= h2.val ? h2 : h1;
      const result = new PairingNode(winner.val, [loser, ...winner.children], winner.id);

      const afterRoots = [...prefixRoots, result, ...restRoots];
      const focusAfter = [prefixRoots.length];
      emitPairingSnapshot(recorder, afterRoots, {
        statsRoot,
        tree2Ids,
        highlights: [
          [winner.id, 'COMPARE'],
          [loser.id, 'NEW']
        ],
        pathIds: [winner.id, loser.id],
        slotLabels: new Map([[winner.id, 'Winner']]),
        focusIndices: prefixRoots.length || restRoots.length ? focusAfter : null,
        activeIds: prefixRoots.length || restRoots.length ? activeSet : null,
        shouldFit,
        speed,
        phaseLabel,
        pause: true,
        text: `${msgPrefix}${winner.val} ≤ ${loser.val}: attach ${loser.val} as first child of ${winner.val}.`
      });

      return result;
    }

    insert(val, recorder, msgPrefix = '') {
      const single = new PairingNode(val);
      const tree2Ids = TreeUtils.collectIds(single);
      const merged = this.meldWithSteps(this.root, single, recorder, {
        tree2Ids,
        msgPrefix,
        statsRoot: this.root,
        labelA: 'H1',
        labelB: 'New'
      });
      this.root = merged;
      return merged;
    }

    deleteMin(recorder) {
      if (!this.root) {
        emitPairingSnapshot(recorder, [], {
          statsRoot: null,
          pause: true,
          text: 'Heap is empty.'
        });
        return null;
      }

      const deletedRoot = this.root;
      const minVal = deletedRoot.val;

      emitPairingSnapshot(recorder, [deletedRoot], {
        statsRoot: deletedRoot,
        highlights: [[deletedRoot.id, 'DELETE']],
        pause: true,
        text: `Selected Minimum (${minVal}) for deletion`
      });

      const kids = [...deletedRoot.children];
      if (kids.length === 0) {
        this.root = null;
        emitPairingSnapshot(recorder, [], {
          statsRoot: null,
          text: 'Root removed. Heap is now empty.'
        });
        return minVal;
      }

      if (kids.length === 1) {
        this.root = kids[0];
        emitPairingSnapshot(recorder, [this.root], {
          statsRoot: this.root,
          pause: true,
          text: `Root removed. Single child ${this.root.val} becomes root.`
        });
        emitPairingSnapshot(recorder, [this.root], {
          statsRoot: this.root,
          text: `Deleted Min (${minVal}). Ready.`
        });
        return minVal;
      }

      // Expose all root children side-by-side before two-pass pairing
      const initTree2Ids = new Set();
      kids.forEach((c, idx) => {
        if (idx % 2 === 1) TreeUtils.collectIds(c, initTree2Ids);
      });
      emitPairingSnapshot(recorder, kids, {
        statsRoot: deletedRoot,
        tree2Ids: initTree2Ids,
        shouldFit: true,
        phaseLabel: 'Pass 1 · Pair Left → Right',
        pause: true,
        text: `Removed ${minVal}. Exposing ${kids.length} child subheaps for two-pass pairing.`
      });

      // Pass 1: Pair adjacent children left-to-right
      const paired = [];
      let i = 0;
      let pairNum = 1;
      while (i < kids.length) {
        if (i + 1 < kids.length) {
          const a = kids[i];
          const b = kids[i + 1];
          const rest = kids.slice(i + 2);
          const mergedPair = this.meldWithSteps(a, b, recorder, {
            prefixRoots: paired,
            restRoots: rest,
            tree2Ids: TreeUtils.collectIds(b),
            shouldFit: true,
            speed: 1.5,
            msgPrefix: `Pass 1 · Pair ${pairNum}: `,
            statsRoot: deletedRoot,
            labelA: 'Pair A',
            labelB: 'Pair B',
            phaseLabel: 'Pass 1 · Pair Left → Right'
          });
          paired.push(mergedPair);
          i += 2;
          pairNum++;
        } else {
          const lone = kids[i];
          emitPairingSnapshot(recorder, [...paired, lone], {
            statsRoot: deletedRoot,
            highlights: [[lone.id, 'COMPARE']],
            slotLabels: new Map([[lone.id, 'Carry']]),
            focusIndices: [paired.length],
            shouldFit: true,
            phaseLabel: 'Pass 1 · Pair Left → Right',
            pause: true,
            text: `Pass 1: Odd child ${lone.val} carried over to Pass 2.`
          });
          paired.push(lone);
          i += 1;
        }
      }

      if (paired.length === 1) {
        this.root = paired[0];
        emitPairingSnapshot(recorder, [this.root], {
          statsRoot: this.root,
          shouldFit: true,
          text: `Deleted Min (${minVal}). Ready.`
        });
        return minVal;
      }

      // Pass 2: Merge paired heaps right-to-left into accumulator
      const p2Tree2 = TreeUtils.collectIds(paired[paired.length - 1]);
      emitPairingSnapshot(recorder, paired, {
        statsRoot: deletedRoot,
        tree2Ids: p2Tree2,
        slotLabels: new Map([[paired[paired.length - 1].id, 'Acc']]),
        shouldFit: true,
        phaseLabel: 'Pass 2 · Merge Right → Left',
        pause: true,
        text: `Pass 2: Merging ${paired.length} paired heaps from right to left.`
      });

      let acc = paired[paired.length - 1];
      for (let j = paired.length - 2; j >= 0; j--) {
        const nextHeap = paired[j];
        const prefix = paired.slice(0, j);
        acc = this.meldWithSteps(nextHeap, acc, recorder, {
          prefixRoots: prefix,
          restRoots: [],
          tree2Ids: TreeUtils.collectIds(acc),
          shouldFit: true,
          speed: 1.5,
          msgPrefix: `Pass 2 (${paired.length - 1 - j}/${paired.length - 1}): `,
          statsRoot: deletedRoot,
          labelA: 'Next',
          labelB: 'Acc',
          phaseLabel: 'Pass 2 · Merge Right → Left'
        });
      }

      this.root = acc;
      emitPairingSnapshot(recorder, [this.root], {
        statsRoot: this.root,
        shouldFit: false,
        text: `Deleted Min (${minVal}). Ready.`
      });
      return minVal;
    }

    minimum(recorder) {
      if (!this.root) {
        emitPairingSnapshot(recorder, [], {
          statsRoot: null,
          pause: true,
          text: 'Heap is empty.'
        });
        return null;
      }
      const minVal = this.root.val;
      emitPairingSnapshot(recorder, [this.root], {
        statsRoot: this.root,
        highlights: [[this.root.id, 'MINIMUM']],
        pause: true,
        text: `Minimum element is ${minVal} (Root, O(1))`
      });
      emitPairingSnapshot(recorder, [this.root], {
        statsRoot: this.root,
        text: `Minimum: ${minVal}. Ready.`
      });
      return minVal;
    }
  }

  pairingheap.PairingNode = PairingNode;
  pairingheap.TreeUtils = TreeUtils;
  pairingheap.meldRaw = meldRaw;
  pairingheap.makePairingState = makePairingState;
  pairingheap.emptyPairingMeta = emptyPairingMeta;
  pairingheap.emitPairingSnapshot = emitPairingSnapshot;
  pairingheap.extractHeapRoot = extractHeapRoot;
  pairingheap.PairingHeapModel = PairingHeapModel;
})(globalThis);
