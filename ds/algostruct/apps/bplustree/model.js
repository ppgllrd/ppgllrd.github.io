(function (root) {
  const AlgoStruct = (root.AlgoStruct = root.AlgoStruct || {});
  const domains = (AlgoStruct.domains = AlgoStruct.domains || {});
  const domain = (domains.bplustree = domains.bplustree || {});

  const DEFAULT_ORDER = 4;
  const VALID_ORDERS = Object.freeze([3, 4, 5]);

  // Natural order Comparator<Integer> used for concrete visualization
  const NATURAL_INT_COMPARATOR = (a, b) => (a < b ? -1 : a > b ? 1 : 0);

  let _nextId = 1;
  const nextId = () => _nextId++;
  const maxKeysFor = order => order - 1;
  const minKeysFor = order => Math.ceil(order / 2) - 1;

  function normalizeOrder(order) {
    const n = Number(order);
    return VALID_ORDERS.includes(n) ? n : DEFAULT_ORDER;
  }

  function makeNode(keys, children = [], id = nextId(), isLeaf = children.length === 0, leafNextId = null) {
    return Object.freeze({
      id,
      keys: Object.freeze([...keys]),
      children: Object.freeze([...children]),
      isLeaf: Boolean(isLeaf),
      nextId: isLeaf ? leafNextId : null
    });
  }

  function makeState(rootNode, order = DEFAULT_ORDER) {
    const normalized = normalizeOrder(order);
    return Object.freeze({
      root: rootNode ? syncLeafLinks(rootNode) : null,
      order: normalized
    });
  }

  function collectLeaves(rootNode, out = []) {
    if (!rootNode) return out;
    if (rootNode.isLeaf || rootNode.children.length === 0) {
      out.push(rootNode);
      return out;
    }
    for (const c of rootNode.children) collectLeaves(c, out);
    return out;
  }

  function syncLeafLinks(rootNode) {
    if (!rootNode) return null;
    const leaves = collectLeaves(rootNode);
    const expectedNext = new Map();
    for (let i = 0; i < leaves.length; i++) {
      expectedNext.set(leaves[i].id, i + 1 < leaves.length ? leaves[i + 1].id : null);
    }
    const patch = node => {
      if (node.isLeaf || node.children.length === 0) {
        const want = expectedNext.get(node.id) ?? null;
        if (node.isLeaf && node.nextId === want) return node;
        return makeNode(node.keys, [], node.id, true, want);
      }
      let changed = false;
      const nextChildren = node.children.map(c => {
        const nc = patch(c);
        if (nc !== c) changed = true;
        return nc;
      });
      if (!changed && !node.isLeaf && node.nextId === null) return node;
      return makeNode(node.keys, nextChildren, node.id, false, null);
    };
    return patch(rootNode);
  }

  function findMinKey(node) {
    let curr = node;
    while (curr && !curr.isLeaf && curr.children.length > 0) curr = curr.children[0];
    return curr && curr.keys.length > 0 ? curr.keys[0] : null;
  }

  function emptyMeta(overrides = {}) {
    return {
      highlights: new Map(),
      keyHighlights: new Map(),
      badgeOverrides: new Map(),
      pathIds: [],
      leafPathIds: [],
      floating: null,
      splitInfo: null,
      mergeInfo: null,
      borrowInfo: null,
      activeNull: null,
      collapseRootId: null,
      sequence: [],
      sequenceLabel: 'Iterator:',
      sequenceHighlightLast: true,
      ...overrides
    };
  }

  function cloneTree(node, transform) {
    if (!node) return null;
    const nextChildren = node.children.map(c => cloneTree(c, transform));
    const base = makeNode(node.keys, nextChildren, node.id, node.isLeaf, node.nextId);
    return transform ? transform(base) : base;
  }

  function maxNodeId(node) {
    if (!node) return 0;
    let m = node.id;
    for (const c of node.children) m = Math.max(m, maxNodeId(c));
    return m;
  }

  function ensureFreshIds(rootNode) {
    const m = maxNodeId(rootNode);
    if (m >= _nextId) _nextId = m + 1;
  }

  function keyId(nodeId, val) {
    return `${nodeId}:${val}`;
  }

  // First child index where compare(val, key) < 0 decides left branch; >= 0 goes right
  function findChildIndex(node, val, compare) {
    let i = 0;
    while (i < node.keys.length && compare(val, node.keys[i]) >= 0) i++;
    return i;
  }

  function indexOfKey(keys, val, compare) {
    for (let i = 0; i < keys.length; i++) {
      if (compare(keys[i], val) === 0) return i;
    }
    return -1;
  }

  function insertIndexFor(keys, val, compare) {
    let i = 0;
    while (i < keys.length && compare(keys[i], val) < 0) i++;
    return i;
  }

  function replaceNode(rootNode, targetId, replacement) {
    if (!rootNode) return null;
    if (rootNode.id === targetId) return replacement;
    if (rootNode.isLeaf || rootNode.children.length === 0) return rootNode;
    let changed = false;
    const nextChildren = rootNode.children.map(c => {
      const nc = replaceNode(c, targetId, replacement);
      if (nc !== c) changed = true;
      return nc;
    });
    return changed ? makeNode(rootNode.keys, nextChildren, rootNode.id, false, null) : rootNode;
  }

  function findPathNodes(rootNode, targetId) {
    if (!rootNode) return null;
    if (rootNode.id === targetId) return [rootNode];
    for (const c of rootNode.children) {
      const sub = findPathNodes(c, targetId);
      if (sub) return [rootNode, ...sub];
    }
    return null;
  }

  function findNode(rootNode, targetId) {
    if (!rootNode) return null;
    if (rootNode.id === targetId) return rootNode;
    for (const c of rootNode.children) {
      const f = findNode(c, targetId);
      if (f) return f;
    }
    return null;
  }

  function childIndexOf(parent, childId) {
    return parent.children.findIndex(c => c.id === childId);
  }

  function refreshSeparators(node) {
    if (!node || node.isLeaf || node.children.length === 0) return { node, updatedIds: [] };
    const updatedIds = [];
    const nextChildren = node.children.map(c => {
      const res = refreshSeparators(c);
      updatedIds.push(...res.updatedIds);
      return res.node;
    });
    let changed = nextChildren.some((c, i) => c !== node.children[i]);
    const nextKeys = [...node.keys];
    for (let i = 0; i < nextKeys.length; i++) {
      const rightMin = findMinKey(nextChildren[i + 1]);
      if (rightMin !== null && nextKeys[i] !== rightMin) {
        nextKeys[i] = rightMin;
        changed = true;
        updatedIds.push({ nodeId: node.id, val: rightMin });
      }
    }
    const nextNode = changed ? makeNode(nextKeys, nextChildren, node.id, false, null) : node;
    return { node: nextNode, updatedIds };
  }

  function describeDecision(node, val, compare) {
    const idx = findChildIndex(node, val, compare);
    if (node.isLeaf) {
      const found = indexOfKey(node.keys, val, compare);
      if (found >= 0) return `${val} = ${node.keys[found]}`;
      return `${val} ∉ leaf`;
    }
    if (idx === 0) return `${val} < ${node.keys[0]} → c0`;
    if (idx === node.keys.length) return `${val} ≥ ${node.keys[idx - 1]} → c${idx}`;
    return `${node.keys[idx - 1]} ≤ ${val} < ${node.keys[idx]} → c${idx}`;
  }

  function keySet(keys) {
    return keys.join(' | ');
  }

  class BPlusTree {
    constructor(initialState = null, order = DEFAULT_ORDER, compare = NATURAL_INT_COMPARATOR) {
      if (initialState && typeof initialState === 'object' && 'root' in initialState) {
        this.order = normalizeOrder(initialState.order ?? order);
        this.root = initialState.root ? cloneTree(initialState.root) : null;
      } else {
        this.order = normalizeOrder(order);
        this.root = initialState ? cloneTree(initialState) : null;
      }
      this.compare = typeof compare === 'function' ? compare : NATURAL_INT_COMPARATOR;
      this.maxKeys = maxKeysFor(this.order);
      this.minKeys = minKeysFor(this.order);
      if (this.root) {
        ensureFreshIds(this.root);
        this.root = syncLeafLinks(this.root);
      }
    }

    _snap() {
      return makeState(this.root, this.order);
    }

    _emit(rec, text, metaOverrides = {}, duration = 560) {
      if (!rec) return;
      rec.emit(this._snap(), { meta: emptyMeta(metaOverrides), text, duration });
    }

    _sync() {
      this.root = this.root ? syncLeafLinks(this.root) : null;
    }

    _findLeafPath(val, rec, floatingVal = val, stopOnMissing = false) {
      const pathNodes = [];
      let curr = this.root;
      while (curr) {
        pathNodes.push(curr);
        const pathIds = pathNodes.map(n => n.id);
        if (curr.isLeaf || curr.children.length === 0) {
          const hitIdx = indexOfKey(curr.keys, val, this.compare);
          const kh = new Map();
          if (hitIdx >= 0) kh.set(keyId(curr.id, curr.keys[hitIdx]), 'FOUND');
          const hi = new Map([[curr.id, hitIdx >= 0 ? 'FOUND' : 'VISIT']]);
          if (rec) {
            this._emit(
              rec,
              hitIdx >= 0
                ? `Leaf [${keySet(curr.keys)}]: Found ${val}.`
                : `Reached leaf [${keySet(curr.keys)}] for ${val}.`,
              {
                highlights: hi,
                keyHighlights: kh,
                pathIds,
                floating: {
                  val: floatingVal,
                  targetId: curr.id,
                  targetVal: hitIdx >= 0 ? curr.keys[hitIdx] : undefined,
                  decision: describeDecision(curr, val, this.compare),
                  pillOnly: stopOnMissing && hitIdx >= 0
                }
              },
              520
            );
          }
          return { pathNodes, leaf: curr, hitIdx };
        }

        const cIdx = findChildIndex(curr, val, this.compare);
        const kh = new Map();
        if (cIdx > 0) kh.set(keyId(curr.id, curr.keys[cIdx - 1]), 'VISIT');
        if (cIdx < curr.keys.length) kh.set(keyId(curr.id, curr.keys[cIdx]), 'VISIT');
        if (rec) {
          this._emit(
            rec,
            `Index [${keySet(curr.keys)}]: ${describeDecision(curr, val, this.compare)}.`,
            {
              highlights: new Map([[curr.id, 'VISIT']]),
              keyHighlights: kh,
              pathIds,
              floating: {
                val: floatingVal,
                targetId: curr.id,
                targetVal: curr.keys[Math.min(cIdx, curr.keys.length - 1)],
                decision: describeDecision(curr, val, this.compare)
              }
            },
            500
          );
        }
        curr = curr.children[cIdx];
      }
      return { pathNodes: [], leaf: null, hitIdx: -1 };
    }

    search(val, rec = null) {
      if (!this.root) {
        this._emit(rec, `Tree is empty — ${val} not found.`, {}, 450);
        return false;
      }
      const { pathNodes, leaf, hitIdx } = this._findLeafPath(val, rec, val, true);
      if (hitIdx >= 0) {
        const pathIds = pathNodes.map(n => n.id);
        this._emit(
          rec,
          `Found ${val} in leaf [${keySet(leaf.keys)}].`,
          {
            highlights: new Map([[leaf.id, 'FOUND']]),
            keyHighlights: new Map([[keyId(leaf.id, leaf.keys[hitIdx]), 'FOUND']]),
            pathIds
          },
          620
        );
        this._emit(rec, `Search complete: found ${val}.`, {}, 420);
        return true;
      }
      const pathIds = pathNodes.map(n => n.id);
      this._emit(
        rec,
        `${val} not found in leaf [${keySet(leaf.keys)}].`,
        {
          highlights: new Map([[leaf.id, 'DELETE']]),
          pathIds,
          floating: {
            val,
            targetId: leaf.id,
            decision: `${val} not found`,
            pillOnly: true
          }
        },
        620
      );
      this._emit(rec, `Search complete: ${val} not found.`, {}, 420);
      return false;
    }

    insert(val, rec = null) {
      if (!this.root) {
        this.root = makeNode([val], [], nextId(), true, null);
        this._emit(
          rec,
          `Inserted ${val} as the root leaf (order m = ${this.order}).`,
          {
            highlights: new Map([[this.root.id, 'NEW']]),
            keyHighlights: new Map([[keyId(this.root.id, val), 'NEW']])
          },
          620
        );
        this._emit(rec, `Inserted ${val}.`, {}, 380);
        return true;
      }

      const { pathNodes, leaf, hitIdx } = this._findLeafPath(val, rec, val, true);
      if (hitIdx >= 0) {
        this._emit(
          rec,
          `Key ${val} already exists in leaf [${keySet(leaf.keys)}].`,
          {
            highlights: new Map([[leaf.id, 'FOUND']]),
            keyHighlights: new Map([[keyId(leaf.id, val), 'FOUND']]),
            pathIds: pathNodes.map(n => n.id)
          },
          640
        );
        this._emit(rec, `Key ${val} already exists — tree unchanged.`, {}, 380);
        return false;
      }

      // Insert sorted into leaf
      const insIdx = insertIndexFor(leaf.keys, val, this.compare);
      const nextLeafKeys = [...leaf.keys.slice(0, insIdx), val, ...leaf.keys.slice(insIdx)];
      const updatedLeaf = makeNode(nextLeafKeys, [], leaf.id, true, leaf.nextId);
      this.root = replaceNode(this.root, leaf.id, updatedLeaf);
      this._sync();

      const pathIds = pathNodes.map(n => n.id);
      const overflows = nextLeafKeys.length > this.maxKeys;
      this._emit(
        rec,
        overflows
          ? `Inserted ${val} into leaf [${keySet(nextLeafKeys)}] — overflow (${nextLeafKeys.length} > ${this.maxKeys})!`
          : `Inserted ${val} into leaf [${keySet(nextLeafKeys)}].`,
        {
          highlights: new Map([[leaf.id, overflows ? 'PIVOT' : 'NEW']]),
          keyHighlights: new Map([[keyId(leaf.id, val), overflows ? 'PIVOT' : 'NEW']]),
          pathIds,
          badgeOverrides: overflows ? new Map([[leaf.id, { text: 'Overflow', colorKey: 'PIVOT' }]]) : new Map()
        },
        overflows ? 680 : 580
      );

      if (!overflows) {
        this._emit(rec, `Inserted ${val}.`, {}, 380);
        return true;
      }

      // Split leaf & propagate internal splits bottom-up
      this._splitOverflow(leaf.id, rec);
      this._emit(rec, `Inserted ${val}. Tree balanced.`, {}, 420);
      return true;
    }

    _splitOverflow(nodeId, rec) {
      let currId = nodeId;
      while (currId !== null) {
        const path = findPathNodes(this.root, currId);
        if (!path || path.length === 0) break;
        const curr = path[path.length - 1];
        if (curr.keys.length <= this.maxKeys) break;

        const parent = path.length >= 2 ? path[path.length - 2] : null;
        const mid = Math.floor(this.order / 2);
        const isLeaf = curr.isLeaf || curr.children.length === 0;

        let leftNode;
        let rightNode;
        let promotedVal;

        if (isLeaf) {
          // Copy-up: rightNode keeps promotedVal as its first key
          const leftKeys = curr.keys.slice(0, mid);
          const rightKeys = curr.keys.slice(mid);
          promotedVal = rightKeys[0];
          const rightId = nextId();
          leftNode = makeNode(leftKeys, [], nextId(), true, rightId);
          rightNode = makeNode(rightKeys, [], rightId, true, curr.nextId);
        } else {
          // Push-up: promotedVal leaves children and moves exclusively to parent
          const leftKeys = curr.keys.slice(0, mid);
          const rightKeys = curr.keys.slice(mid + 1);
          promotedVal = curr.keys[mid];
          const leftChildren = curr.children.slice(0, mid + 1);
          const rightChildren = curr.children.slice(mid + 1);
          leftNode = makeNode(leftKeys, leftChildren, nextId(), false, null);
          rightNode = makeNode(rightKeys, rightChildren, nextId(), false, null);
        }

        if (!parent) {
          const newRoot = makeNode([promotedVal], [leftNode, rightNode], nextId(), false, null);
          this.root = syncLeafLinks(newRoot);
          const hi = new Map([
            [newRoot.id, 'CHECK'],
            [leftNode.id, 'CHILD'],
            [rightNode.id, 'CHILD']
          ]);
          const kh = new Map([[keyId(newRoot.id, promotedVal), 'CHECK']]);
          if (isLeaf) kh.set(keyId(rightNode.id, promotedVal), 'NEW');
          this._emit(
            rec,
            isLeaf
              ? `Split leaf [${keySet(curr.keys)}] → copied separator ${promotedVal} up to new root (height +1).`
              : `Split index [${keySet(curr.keys)}] → pushed ${promotedVal} up to new root (height +1).`,
            {
              highlights: hi,
              keyHighlights: kh,
              splitInfo: {
                originId: curr.id,
                leftId: leftNode.id,
                rightId: rightNode.id,
                promotedVal,
                copyUp: isLeaf,
                isNewRoot: true,
                promotedToId: newRoot.id
              },
              badgeOverrides: new Map([[newRoot.id, { text: isLeaf ? 'Copy-up' : 'Push-up', colorKey: 'CHECK' }]])
            },
            760
          );
          break;
        }

        const cIdx = childIndexOf(parent, curr.id);
        const nextParentKeys = [
          ...parent.keys.slice(0, cIdx),
          promotedVal,
          ...parent.keys.slice(cIdx)
        ];
        const nextParentChildren = [
          ...parent.children.slice(0, cIdx),
          leftNode,
          rightNode,
          ...parent.children.slice(cIdx + 1)
        ];
        const parentOverflow = nextParentKeys.length > this.maxKeys;
        const updatedParent = makeNode(nextParentKeys, nextParentChildren, parent.id, false, null);
        this.root = syncLeafLinks(replaceNode(this.root, parent.id, updatedParent));

        const hi = new Map([
          [parent.id, parentOverflow ? 'PIVOT' : 'CHECK'],
          [leftNode.id, 'CHILD'],
          [rightNode.id, 'CHILD']
        ]);
        const kh = new Map([[keyId(parent.id, promotedVal), parentOverflow ? 'PIVOT' : 'CHECK']]);
        if (isLeaf) kh.set(keyId(rightNode.id, promotedVal), 'NEW');
        const badges = new Map();
        if (parentOverflow) badges.set(parent.id, { text: 'Overflow', colorKey: 'PIVOT' });
        else badges.set(parent.id, { text: isLeaf ? 'Copy-up' : 'Push-up', colorKey: 'CHECK' });

        this._emit(
          rec,
          isLeaf
            ? `Split leaf [${keySet(curr.keys)}] → [${keySet(leftNode.keys)}] | [${keySet(rightNode.keys)}] and copied ${promotedVal} up.`
            : `Split index [${keySet(curr.keys)}] → [${keySet(leftNode.keys)}] | [${keySet(rightNode.keys)}] and pushed ${promotedVal} up.`,
          {
            highlights: hi,
            keyHighlights: kh,
            splitInfo: {
              originId: curr.id,
              leftId: leftNode.id,
              rightId: rightNode.id,
              promotedVal,
              copyUp: isLeaf,
              isNewRoot: false,
              promotedToId: parent.id
            },
            badgeOverrides: badges
          },
          760
        );

        currId = parentOverflow ? parent.id : null;
      }
    }

    delete(val, rec = null) {
      if (!this.root) {
        this._emit(rec, `Tree is empty — cannot delete ${val}.`, {}, 450);
        return false;
      }

      const { pathNodes, leaf, hitIdx } = this._findLeafPath(val, rec, val, true);
      if (hitIdx < 0) {
        this._emit(
          rec,
          `${val} not found — nothing deleted.`,
          {
            highlights: new Map([[leaf.id, 'DELETE']]),
            pathIds: pathNodes.map(n => n.id),
            floating: { val, targetId: leaf.id, decision: 'Not found', pillOnly: true }
          },
          580
        );
        this._emit(rec, `${val} not found — tree unchanged.`, {}, 380);
        return false;
      }

      const pathIds = pathNodes.map(n => n.id);
      this._emit(
        rec,
        `Deleting ${val} from leaf [${keySet(leaf.keys)}].`,
        {
          highlights: new Map([[leaf.id, 'DELETE']]),
          keyHighlights: new Map([[keyId(leaf.id, val), 'DELETE']]),
          pathIds
        },
        560
      );

      const nextLeafKeys = leaf.keys.filter((_, i) => i !== hitIdx);
      if (leaf.id === this.root.id && nextLeafKeys.length === 0) {
        this.root = null;
        this._emit(rec, `Deleted last key ${val}. Tree is now empty.`, {}, 540);
        return true;
      }

      const updatedLeaf = makeNode(nextLeafKeys, [], leaf.id, true, leaf.nextId);
      this.root = syncLeafLinks(replaceNode(this.root, leaf.id, updatedLeaf));

      const isRoot = leaf.id === this.root.id;
      const underflows = !isRoot && nextLeafKeys.length < this.minKeys;

      if (!underflows) {
        const ref = refreshSeparators(this.root);
        this.root = syncLeafLinks(ref.node);
        const kh = new Map();
        const hi = new Map([[leaf.id, 'NEW']]);
        for (const u of ref.updatedIds) {
          kh.set(keyId(u.nodeId, u.val), 'CHECK');
          hi.set(u.nodeId, 'CHECK');
        }
        this._emit(
          rec,
          ref.updatedIds.length > 0
            ? `Removed ${val} and refreshed internal separator key(s).`
            : `Removed ${val} from leaf [${keySet(nextLeafKeys)}].`,
          { highlights: hi, keyHighlights: kh },
          580
        );
        this._emit(rec, `Deleted ${val}.`, {}, 380);
        return true;
      }

      this._emit(
        rec,
        `Leaf [${keySet(nextLeafKeys) || '∅'}] underflows (${nextLeafKeys.length} < ${this.minKeys}) — rebalancing.`,
        {
          highlights: new Map([[leaf.id, 'DELETE']]),
          badgeOverrides: new Map([[leaf.id, { text: 'Underflow', colorKey: 'DELETE' }]])
        },
        620
      );

      this._fixUnderflow(leaf.id, rec);
      const ref = refreshSeparators(this.root);
      if (ref.updatedIds.length > 0) {
        this.root = syncLeafLinks(ref.node);
        const kh = new Map();
        const hi = new Map();
        for (const u of ref.updatedIds) {
          kh.set(keyId(u.nodeId, u.val), 'CHECK');
          hi.set(u.nodeId, 'CHECK');
        }
        this._emit(
          rec,
          'Updated internal separator key(s) to match leaf minimums.',
          { highlights: hi, keyHighlights: kh },
          540
        );
      }
      this._emit(rec, `Deleted ${val}. Tree balanced.`, {}, 420);
      return true;
    }

    _fixUnderflow(nodeId, rec) {
      let currId = nodeId;
      while (currId !== null && this.root) {
        const path = findPathNodes(this.root, currId);
        if (!path || path.length === 0) break;
        const curr = path[path.length - 1];
        const parent = path.length >= 2 ? path[path.length - 2] : null;

        if (!parent) {
          // Root collapse when internal root has 0 keys and 1 child
          if (!curr.isLeaf && curr.keys.length === 0 && curr.children.length === 1) {
            const newRoot = curr.children[0];
            this.root = syncLeafLinks(newRoot);
            this._emit(
              rec,
              'Collapsed empty root — tree height decreased by 1.',
              {
                highlights: new Map([[newRoot.id, 'CHECK']]),
                collapseRootId: curr.id,
                badgeOverrides: new Map([[newRoot.id, { text: 'New root', colorKey: 'CHECK' }]])
              },
              660
            );
          }
          break;
        }

        if (curr.keys.length >= this.minKeys) break;

        const idx = childIndexOf(parent, curr.id);
        const leftSib = idx > 0 ? parent.children[idx - 1] : null;
        const rightSib = idx + 1 < parent.children.length ? parent.children[idx + 1] : null;
        const isLeaf = curr.isLeaf || curr.children.length === 0;

        // 1. Borrow from left sibling
        if (leftSib && leftSib.keys.length > this.minKeys) {
          if (isLeaf) {
            const borrowed = leftSib.keys[leftSib.keys.length - 1];
            const newLeft = makeNode(leftSib.keys.slice(0, -1), [], leftSib.id, true, leftSib.nextId);
            const newCurr = makeNode([borrowed, ...curr.keys], [], curr.id, true, curr.nextId);
            const newParentKeys = [...parent.keys];
            newParentKeys[idx - 1] = borrowed;
            const newChildren = [...parent.children];
            newChildren[idx - 1] = newLeft;
            newChildren[idx] = newCurr;
            const newParent = makeNode(newParentKeys, newChildren, parent.id, false, null);
            this.root = syncLeafLinks(replaceNode(this.root, parent.id, newParent));

            this._emit(
              rec,
              `Borrowed ${borrowed} from left leaf sibling and updated separator to ${borrowed}.`,
              {
                highlights: new Map([
                  [leftSib.id, 'CHILD'],
                  [curr.id, 'NEW'],
                  [parent.id, 'CHECK']
                ]),
                keyHighlights: new Map([
                  [keyId(curr.id, borrowed), 'NEW'],
                  [keyId(parent.id, borrowed), 'CHECK']
                ]),
                borrowInfo: { direction: 'left', donorVal: borrowed, parentVal: borrowed }
              },
              700
            );
          } else {
            const donorKey = leftSib.keys[leftSib.keys.length - 1];
            const movedChild = leftSib.children[leftSib.children.length - 1];
            const parentKey = parent.keys[idx - 1];
            const newLeft = makeNode(leftSib.keys.slice(0, -1), leftSib.children.slice(0, -1), leftSib.id, false, null);
            const newCurr = makeNode([parentKey, ...curr.keys], [movedChild, ...curr.children], curr.id, false, null);
            const newParentKeys = [...parent.keys];
            newParentKeys[idx - 1] = donorKey;
            const newChildren = [...parent.children];
            newChildren[idx - 1] = newLeft;
            newChildren[idx] = newCurr;
            const newParent = makeNode(newParentKeys, newChildren, parent.id, false, null);
            this.root = syncLeafLinks(replaceNode(this.root, parent.id, newParent));

            this._emit(
              rec,
              `Borrowed ${donorKey} from left index sibling through parent (${parentKey} ↓).`,
              {
                highlights: new Map([
                  [leftSib.id, 'CHILD'],
                  [curr.id, 'NEW'],
                  [parent.id, 'CHECK']
                ]),
                keyHighlights: new Map([
                  [keyId(curr.id, parentKey), 'NEW'],
                  [keyId(parent.id, donorKey), 'CHECK']
                ]),
                borrowInfo: { direction: 'left', donorVal: donorKey, parentVal: parentKey }
              },
              700
            );
          }
          break;
        }

        // 2. Borrow from right sibling
        if (rightSib && rightSib.keys.length > this.minKeys) {
          if (isLeaf) {
            const borrowed = rightSib.keys[0];
            const nextRightKeys = rightSib.keys.slice(1);
            const newCurr = makeNode([...curr.keys, borrowed], [], curr.id, true, curr.nextId);
            const newRight = makeNode(nextRightKeys, [], rightSib.id, true, rightSib.nextId);
            const newParentKeys = [...parent.keys];
            newParentKeys[idx] = nextRightKeys[0];
            const newChildren = [...parent.children];
            newChildren[idx] = newCurr;
            newChildren[idx + 1] = newRight;
            const newParent = makeNode(newParentKeys, newChildren, parent.id, false, null);
            this.root = syncLeafLinks(replaceNode(this.root, parent.id, newParent));

            this._emit(
              rec,
              `Borrowed ${borrowed} from right leaf sibling and updated separator to ${nextRightKeys[0]}.`,
              {
                highlights: new Map([
                  [rightSib.id, 'CHILD'],
                  [curr.id, 'NEW'],
                  [parent.id, 'CHECK']
                ]),
                keyHighlights: new Map([
                  [keyId(curr.id, borrowed), 'NEW'],
                  [keyId(parent.id, nextRightKeys[0]), 'CHECK']
                ]),
                borrowInfo: { direction: 'right', donorVal: borrowed, parentVal: nextRightKeys[0] }
              },
              700
            );
          } else {
            const donorKey = rightSib.keys[0];
            const movedChild = rightSib.children[0];
            const parentKey = parent.keys[idx];
            const newCurr = makeNode([...curr.keys, parentKey], [...curr.children, movedChild], curr.id, false, null);
            const newRight = makeNode(rightSib.keys.slice(1), rightSib.children.slice(1), rightSib.id, false, null);
            const newParentKeys = [...parent.keys];
            newParentKeys[idx] = donorKey;
            const newChildren = [...parent.children];
            newChildren[idx] = newCurr;
            newChildren[idx + 1] = newRight;
            const newParent = makeNode(newParentKeys, newChildren, parent.id, false, null);
            this.root = syncLeafLinks(replaceNode(this.root, parent.id, newParent));

            this._emit(
              rec,
              `Borrowed ${donorKey} from right index sibling through parent (${parentKey} ↓).`,
              {
                highlights: new Map([
                  [rightSib.id, 'CHILD'],
                  [curr.id, 'NEW'],
                  [parent.id, 'CHECK']
                ]),
                keyHighlights: new Map([
                  [keyId(curr.id, parentKey), 'NEW'],
                  [keyId(parent.id, donorKey), 'CHECK']
                ]),
                borrowInfo: { direction: 'right', donorVal: donorKey, parentVal: parentKey }
              },
              700
            );
          }
          break;
        }

        // 3. Merge with left or right sibling
        const mergeLeft = Boolean(leftSib);
        const aNode = mergeLeft ? leftSib : curr;
        const bNode = mergeLeft ? curr : rightSib;
        const sepIdx = mergeLeft ? idx - 1 : idx;
        const sepVal = parent.keys[sepIdx];
        const mergedId = nextId();

        let mergedNode;
        if (isLeaf) {
          mergedNode = makeNode([...aNode.keys, ...bNode.keys], [], mergedId, true, bNode.nextId);
        } else {
          mergedNode = makeNode(
            [...aNode.keys, sepVal, ...bNode.keys],
            [...aNode.children, ...bNode.children],
            mergedId,
            false,
            null
          );
        }

        const newParentKeys = parent.keys.filter((_, i) => i !== sepIdx);
        const newChildren = [
          ...parent.children.slice(0, sepIdx),
          mergedNode,
          ...parent.children.slice(sepIdx + 2)
        ];
        const newParent = makeNode(newParentKeys, newChildren, parent.id, false, null);
        this.root = syncLeafLinks(replaceNode(this.root, parent.id, newParent));

        const parentUnderflow = parent.id === this.root.id ? newParentKeys.length === 0 : newParentKeys.length < this.minKeys;
        this._emit(
          rec,
          isLeaf
            ? `Merged leaves [${keySet(aNode.keys)}] + [${keySet(bNode.keys)}] (dropped separator ${sepVal}) and relinked next pointer.`
            : `Merged index nodes with separator ${sepVal} ↓ [${keySet(mergedNode.keys)}].`,
          {
            highlights: new Map([
              [mergedId, 'CHILD'],
              [parent.id, parentUnderflow ? 'DELETE' : 'CHECK']
            ]),
            mergeInfo: {
              fromIds: [aNode.id, bNode.id],
              mergedId,
              droppedVal: isLeaf ? null : sepVal
            },
            badgeOverrides: parentUnderflow ? new Map([[parent.id, { text: 'Underflow', colorKey: 'DELETE' }]]) : new Map()
          },
          740
        );

        currId = parentUnderflow ? parent.id : null;
      }
    }

    findMin(rec = null) {
      if (!this.root) {
        this._emit(rec, 'Tree is empty.', {}, 450);
        return null;
      }
      const pathIds = [];
      let curr = this.root;
      while (curr) {
        pathIds.push(curr.id);
        if (curr.isLeaf || curr.children.length === 0) {
          const m = curr.keys[0];
          this._emit(
            rec,
            `Minimum key is ${m} (first element of leftmost leaf).`,
            {
              keyHighlights: new Map([[keyId(curr.id, m), 'FOUND']]),
              pathIds
            },
            560
          );
          this._emit(
            rec,
            `Minimum key is ${m}.`,
            {
              keyHighlights: new Map([[keyId(curr.id, m), 'FOUND']])
            },
            560
          );
          this._emit(rec, `Minimum search complete (${m}).`, {}, 420);
          return m;
        }
        this._emit(
          rec,
          `Following leftmost child pointer from [${keySet(curr.keys)}].`,
          { highlights: new Map([[curr.id, 'VISIT']]), pathIds: [...pathIds] },
          460
        );
        curr = curr.children[0];
      }
      return null;
    }

    findMax(rec = null) {
      if (!this.root) {
        this._emit(rec, 'Tree is empty.', {}, 450);
        return null;
      }
      const pathIds = [];
      let curr = this.root;
      while (curr) {
        pathIds.push(curr.id);
        if (curr.isLeaf || curr.children.length === 0) {
          const m = curr.keys[curr.keys.length - 1];
          this._emit(
            rec,
            `Maximum key is ${m} (last element of rightmost leaf).`,
            {
              keyHighlights: new Map([[keyId(curr.id, m), 'FOUND']]),
              pathIds
            },
            560
          );
          this._emit(
            rec,
            `Maximum key is ${m}.`,
            {
              keyHighlights: new Map([[keyId(curr.id, m), 'FOUND']])
            },
            560
          );
          this._emit(rec, `Maximum search complete (${m}).`, {}, 420);
          return m;
        }
        this._emit(
          rec,
          `Following rightmost child pointer from [${keySet(curr.keys)}].`,
          { highlights: new Map([[curr.id, 'VISIT']]), pathIds: [...pathIds] },
          460
        );
        curr = curr.children[curr.children.length - 1];
      }
      return null;
    }

    scanLeaves(rec = null) {
      if (!this.root) {
        this._emit(rec, 'Tree is empty.', {}, 450);
        return [];
      }
      const pathIds = [];
      let curr = this.root;
      while (curr && !curr.isLeaf && curr.children.length > 0) {
        pathIds.push(curr.id);
        this._emit(
          rec,
          `Descending to leftmost leaf from [${keySet(curr.keys)}].`,
          { highlights: new Map([[curr.id, 'VISIT']]), pathIds: [...pathIds] },
          420
        );
        curr = curr.children[0];
      }
      pathIds.push(curr.id);
      const leafMap = new Map(collectLeaves(this.root).map(l => [l.id, l]));
      const leafPathIds = [curr.id];
      const seq = [];
      while (curr) {
        for (const k of curr.keys) {
          seq.push(k);
          this._emit(
            rec,
            `Iterator visiting ${k} in leaf [${keySet(curr.keys)}].`,
            {
              keyHighlights: new Map([[keyId(curr.id, k), 'FOUND']]),
              pathIds: [...pathIds],
              leafPathIds: [...leafPathIds],
              sequence: [...seq],
              sequenceLabel: 'Iterator:',
              sequenceHighlightLast: true
            },
            460
          );
        }
        if (!curr.nextId) break;
        curr = leafMap.get(curr.nextId) || null;
        if (curr) leafPathIds.push(curr.id);
      }
      this._emit(
        rec,
        `Iterator yielded ${seq.length} element${seq.length === 1 ? '' : 's'} across ${leafPathIds.length} linked leaf node(s).`,
        {
          sequence: [...seq],
          sequenceLabel: 'Iterator:',
          sequenceHighlightLast: false
        },
        620
      );
      this._emit(
        rec,
        `Iterator complete (${seq.length} element${seq.length === 1 ? '' : 's'}).`,
        {},
        420
      );
      return seq;
    }

    rangeSearch(lo, hi, rec = null) {
      if (!this.root) {
        this._emit(rec, 'Tree is empty.', {}, 450);
        return [];
      }
      if (this.compare(lo, hi) > 0) {
        this._emit(rec, `Invalid range [${lo}, ${hi}]: lower bound must be ≤ upper bound.`, {}, 540);
        return [];
      }
      const { pathNodes, leaf } = this._findLeafPath(lo, rec, lo, true);
      const pathIds = pathNodes.map(n => n.id);
      const leafMap = new Map(collectLeaves(this.root).map(l => [l.id, l]));
      const leafPathIds = [leaf.id];
      const seq = [];
      let curr = leaf;

      while (curr) {
        let stop = false;
        let matchedInLeaf = 0;
        for (const k of curr.keys) {
          if (this.compare(k, lo) < 0) continue;
          if (this.compare(k, hi) > 0) {
            stop = true;
            break;
          }
          matchedInLeaf++;
          seq.push(k);
          this._emit(
            rec,
            `Range [${lo}..${hi}] matched ${k} in leaf [${keySet(curr.keys)}].`,
            {
              keyHighlights: new Map([[keyId(curr.id, k), 'FOUND']]),
              pathIds: [...pathIds],
              leafPathIds: [...leafPathIds],
              sequence: [...seq],
              sequenceLabel: `Range [${lo}..${hi}]:`,
              sequenceHighlightLast: true
            },
            460
          );
        }
        if (matchedInLeaf === 0) {
          this._emit(
            rec,
            `Leaf [${keySet(curr.keys)}]: ${stop ? 'exceeds upper bound — stop.' : 'no matching keys → next leaf.'}`,
            {
              highlights: new Map([[curr.id, 'VISIT']]),
              pathIds: [...pathIds],
              leafPathIds: [...leafPathIds],
              sequence: [...seq],
              sequenceLabel: `Range [${lo}..${hi}]:`,
              sequenceHighlightLast: true
            },
            500
          );
        }
        if (stop || !curr.nextId) break;
        curr = leafMap.get(curr.nextId) || null;
        if (curr) leafPathIds.push(curr.id);
      }

      if (seq.length > 0) {
        this._emit(
          rec,
          `Range [${lo}, ${hi}] → [${seq.join(', ')}] (${seq.length} key${seq.length === 1 ? '' : 's'}).`,
          {
            sequence: [...seq],
            sequenceLabel: `Range [${lo}..${hi}]:`,
            sequenceHighlightLast: false
          },
          620
        );
      }
      this._emit(
        rec,
        `Range [${lo}, ${hi}] complete (${seq.length} match${seq.length === 1 ? '' : 'es'}).`,
        {},
        420
      );
      return seq;
    }
  }

  function buildFromValues(values, order = DEFAULT_ORDER, compare = NATURAL_INT_COMPARATOR) {
    const tree = new BPlusTree(null, order, compare);
    for (const v of values) tree.insert(v, null);
    return tree._snap();
  }

  function collectTraversals(state) {
    const rootNode = state && typeof state === 'object' && 'root' in state ? state.root : state;
    const order = state && typeof state === 'object' && state.order ? state.order : DEFAULT_ORDER;
    if (!rootNode) {
      return {
        summary: `Order m = ${order} · Keys: 0 · Leaves: 0 · Height: 0 · Empty`,
        leaves: '∅',
        internal: '∅',
        level: '∅',
        leafCount: 0,
        keyCount: 0,
        height: 0
      };
    }

    const leaves = collectLeaves(rootNode);
    const leafKeys = leaves.flatMap(l => l.keys);
    const leafGroups = leaves.map(l => `[${l.keys.join('|')}]`).join(' → ');
    const internalGroups = [];
    const levelRows = [];
    let queue = [rootNode];
    let height = 0;

    while (queue.length > 0) {
      height++;
      const next = [];
      levelRows.push(queue.map(n => (n.isLeaf ? `[${n.keys.join('|')}]` : `⟨${n.keys.join('|')}⟩`)).join(' '));
      for (const n of queue) {
        if (!n.isLeaf && n.children.length > 0) {
          internalGroups.push(`⟨${n.keys.join('|')}⟩`);
          next.push(...n.children);
        }
      }
      queue = next;
    }

    return {
      summary: `Order m = ${order} · Keys: ${leafKeys.length} · Leaves: ${leaves.length} · Height: ${height}`,
      leaves: leafGroups,
      internal: internalGroups.length > 0 ? internalGroups.join(', ') : '∅',
      level: levelRows.join(' / '),
      leafCount: leaves.length,
      keyCount: leafKeys.length,
      height
    };
  }

  function validate(state, compare = NATURAL_INT_COMPARATOR) {
    const rootNode = state && typeof state === 'object' && 'root' in state ? state.root : state;
    const order = normalizeOrder(state && typeof state === 'object' && state.order ? state.order : DEFAULT_ORDER);
    const maxK = maxKeysFor(order);
    const minK = minKeysFor(order);

    if (!rootNode) return { valid: true, errors: [], keys: [], leafCount: 0, height: 0 };

    const errors = [];
    const leaves = [];
    let leafDepth = -1;

    const checkNode = (node, depth, low, high, isRoot) => {
      if (!node) {
        errors.push('Encountered null child node.');
        return;
      }
      if (node.keys.length === 0) errors.push(`Node ${node.id} is empty.`);
      if (node.keys.length > maxK) errors.push(`Node ${node.id} has ${node.keys.length} keys > maxKeys(${maxK}).`);
      if (!isRoot && node.keys.length < minK) errors.push(`Non-root node ${node.id} has ${node.keys.length} keys < minKeys(${minK}).`);

      for (let i = 1; i < node.keys.length; i++) {
        if (compare(node.keys[i - 1], node.keys[i]) >= 0) {
          errors.push(`Node ${node.id} keys not strictly ascending: ${node.keys.join(', ')}.`);
        }
      }

      if (node.isLeaf) {
        if (node.children.length !== 0) errors.push(`Leaf node ${node.id} must have 0 children.`);
        if (leafDepth === -1) leafDepth = depth;
        else if (depth !== leafDepth) errors.push(`Leaf ${node.id} at depth ${depth} != expected ${leafDepth}.`);
        for (const k of node.keys) {
          if (low !== null && compare(k, low) < 0) errors.push(`Leaf key ${k} < lower bound ${low}.`);
          if (high !== null && compare(k, high) >= 0) errors.push(`Leaf key ${k} >= upper bound ${high}.`);
        }
        leaves.push(node);
        return;
      }

      if (node.children.length !== node.keys.length + 1) {
        errors.push(`Internal node ${node.id} has ${node.children.length} children for ${node.keys.length} keys.`);
        return;
      }
      if (node.nextId !== null) errors.push(`Internal node ${node.id} should have nextId === null.`);

      for (let i = 0; i < node.children.length; i++) {
        const cLow = i === 0 ? low : node.keys[i - 1];
        const cHigh = i === node.keys.length ? high : node.keys[i];
        checkNode(node.children[i], depth + 1, cLow, cHigh, false);
      }
    };

    checkNode(rootNode, 0, null, null, true);

    // Check leaf nextId chain matches left-to-right leaves exactly
    for (let i = 0; i < leaves.length; i++) {
      const wantNext = i + 1 < leaves.length ? leaves[i + 1].id : null;
      if (leaves[i].nextId !== wantNext) {
        errors.push(`Leaf ${leaves[i].id} nextId=${leaves[i].nextId} != expected ${wantNext}.`);
      }
    }

    const keys = leaves.flatMap(l => l.keys);
    for (let i = 1; i < keys.length; i++) {
      if (compare(keys[i - 1], keys[i]) >= 0) {
        errors.push(`Leaf chain keys not strictly ascending at ${keys[i - 1]}, ${keys[i]}.`);
      }
    }

    return {
      valid: errors.length === 0,
      errors,
      keys,
      leafCount: leaves.length,
      height: leafDepth >= 0 ? leafDepth + 1 : 0
    };
  }

  const PRESETS = Object.freeze({
    initial: {
      order: 4,
      values: [10, 50, 40, 20, 70, 60,30,70, 80, 90, 25, 35, 65]
    },
    split: {
      order: 4,
      setup: [10, 20, 30, 40, 50, 60, 70, 80],
      op: 'insert',
      val: 25,
      msg: 'Ready to insert 25 — triggers leaf overflow & copy-up split!',
      log: 'Demo Split: insert 25 (copy-up)'
    },
    cascade: {
      order: 3,
      setup: [10, 20, 30, 40, 50, 60],
      op: 'insert',
      val: 70,
      msg: 'Ready to insert 70 (order m = 3) — cascades leaf & index split to new root!',
      log: 'Demo Cascade: insert 70 (height +1)'
    },
    borrow: {
      order: 5,
      setup: [10, 20, 30, 40, 50, 60, 70],
      op: 'delete',
      val: 10,
      msg: 'Ready to delete 10 (order m = 5) — borrows from right leaf sibling & updates separator!',
      log: 'Demo Borrow: delete 10'
    },
    merge: {
      order: 4,
      setup: [10, 20, 30, 40, 50, 60, 70, 80],
      op: 'delete',
      val: 10,
      msg: 'Ready to delete 10 (order m = 4) — merges leaf with sibling & relinks next pointer!',
      log: 'Demo Merge: delete 10'
    },
    range: {
      order: 4,
      setup: [10, 20, 30, 40, 50, 60, 70, 80, 90, 25, 35, 65],
      op: 'range',
      lo: 35,
      hi: 60,
      msg: 'Range [35..60]: skips the leftmost and rightmost leaves, scanning only middle leaves via next!',
      log: 'Demo Range [35..60]'
    }
  });

  domain.DEFAULT_ORDER = DEFAULT_ORDER;
  domain.VALID_ORDERS = VALID_ORDERS;
  domain.NATURAL_INT_COMPARATOR = NATURAL_INT_COMPARATOR;
  domain.maxKeysFor = maxKeysFor;
  domain.minKeysFor = minKeysFor;
  domain.makeState = makeState;
  domain.collectLeaves = collectLeaves;
  domain.emptyMeta = emptyMeta;
  domain.keyId = keyId;
  domain.BPlusTree = BPlusTree;
  domain.buildFromValues = buildFromValues;
  domain.collectTraversals = collectTraversals;
  domain.validate = validate;
  domain.PRESETS = PRESETS;
})(globalThis);
