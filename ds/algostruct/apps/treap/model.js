(function (root) {
  const AlgoStruct = (root.AlgoStruct = root.AlgoStruct || {});
  const domains = (AlgoStruct.domains = AlgoStruct.domains || {});
  const treap = (domains.treap = domains.treap || {});

  function emptyTreapMeta() {
    return {
      highlights: new Map(),
      pathIds: [],
      unbalancedPathIds: [],
      floating: null,
      activeNull: null,
      rotation: null,
      arrows: [],
      transfer: null,
      processedIds: [],
      sequence: [],
      sequenceLabel: 'In-Order:'
    };
  }

  function makeMeta(opts = {}) {
    const highlights =
      opts.highlights instanceof Map
        ? new Map(opts.highlights)
        : new Map(opts.highlights || []);
    return {
      ...emptyTreapMeta(),
      ...opts,
      pathIds: [...(opts.pathIds || [])],
      unbalancedPathIds: [...(opts.unbalancedPathIds || [])],
      arrows: [...(opts.arrows || [])],
      processedIds: [...(opts.processedIds || [])],
      sequence: [...(opts.sequence || [])],
      highlights
    };
  }

  class TreapNode {
    static nextId = 0;

    constructor(value, priority, left = null, right = null, id = TreapNode.nextId++) {
      this.value = value;
      this.priority = priority;
      this.left = left;
      this.right = right;
      this.height = 1 + Math.max(left ? left.height : 0, right ? right.height : 0);
      this.id = id;
      Object.freeze(this);
    }
  }

  function toMutable(node, parent = null) {
    if (!node) return null;
    const m = {
      id: node.id,
      value: node.value,
      priority: node.priority,
      left: null,
      right: null,
      parent
    };
    m.left = toMutable(node.left, m);
    m.right = toMutable(node.right, m);
    return m;
  }

  function toImmutable(mNode) {
    if (!mNode) return null;
    const l = toImmutable(mNode.left);
    const r = toImmutable(mNode.right);
    return new TreapNode(mNode.value, mNode.priority, l, r, mNode.id);
  }

  function collectPriorities(node, set = new Set()) {
    if (!node) return set;
    set.add(node.priority);
    collectPriorities(node.left, set);
    collectPriorities(node.right, set);
    return set;
  }

  function generatePriority(existingRoot) {
    const used = collectPriorities(existingRoot);
    for (let i = 0; i < 120; i++) {
      const p = Math.floor(Math.random() * 99) + 1;
      if (!used.has(p)) return p;
    }
    let fallback = 100;
    while (used.has(fallback)) fallback++;
    return fallback;
  }

  const TreeUtils = {
    getCount(rootNode) {
      if (!rootNode) return 0;
      return 1 + this.getCount(rootNode.left) + this.getCount(rootNode.right);
    },
    getHeight(rootNode) {
      return rootNode ? rootNode.height : 0;
    },
    validate(rootNode) {
      const errors = [];
      const check = (node, min, max) => {
        if (!node) return;
        if (min !== null && node.value <= min) errors.push(`BST violation at ${node.value}`);
        if (max !== null && node.value >= max) errors.push(`BST violation at ${node.value}`);
        if (node.left && node.left.priority < node.priority) {
          errors.push(`Min-Heap violation: ${node.value}(p=${node.priority}) > left ${node.left.value}(p=${node.left.priority})`);
        }
        if (node.right && node.right.priority < node.priority) {
          errors.push(`Min-Heap violation: ${node.value}(p=${node.priority}) > right ${node.right.value}(p=${node.right.priority})`);
        }
        check(node.left, min, node.value);
        check(node.right, node.value, max);
      };
      check(rootNode, null, null);
      return { valid: errors.length === 0, errors };
    },
    getTraversals(rootNode) {
      const inorder = [];
      const preorder = [];
      const postorder = [];
      const level = [];

      const inFn = n => {
        if (!n) return;
        inFn(n.left);
        inorder.push(n.value);
        inFn(n.right);
      };
      const preFn = n => {
        if (!n) return;
        preorder.push(n.value);
        preFn(n.left);
        preFn(n.right);
      };
      const postFn = n => {
        if (!n) return;
        postFn(n.left);
        postFn(n.right);
        postorder.push(n.value);
      };
      inFn(rootNode);
      preFn(rootNode);
      postFn(rootNode);

      if (rootNode) {
        const q = [rootNode];
        while (q.length > 0) {
          const cur = q.shift();
          level.push(`${cur.value}(p:${cur.priority})`);
          if (cur.left) q.push(cur.left);
          if (cur.right) q.push(cur.right);
        }
      }
      return { inorder, preorder, postorder, level };
    },
    formatSummary(rootNode) {
      const count = this.getCount(rootNode);
      const height = this.getHeight(rootNode);
      const validation = this.validate(rootNode);
      const trav = this.getTraversals(rootNode);
      const fmt = arr => (arr.length ? arr.join(', ') : '(empty)');
      return {
        count,
        height,
        valid: validation.valid,
        summary: `Nodes: ${count} | Height: ${height} | ${validation.valid ? 'BST + Min-Heap Valid' : 'Invariant Violation'}`,
        inorder: fmt(trav.inorder),
        preorder: fmt(trav.preorder),
        postorder: fmt(trav.postorder),
        level: fmt(trav.level)
      };
    }
  };

  class Treap {
    constructor(initialRoot = null) {
      this.root = initialRoot;
    }

    _emit(recorder, mRoot, text, opts = {}) {
      const frozen = toImmutable(mRoot);
      this.root = frozen;
      recorder.emit(frozen, {
        text,
        meta: makeMeta(opts),
        pause: Boolean(opts.pause),
        speed: opts.speed ?? 1
      });
    }

    _rotateLeft(mRootRef, x) {
      const y = x.right;
      x.right = y.left;
      if (y.left) y.left.parent = x;
      y.parent = x.parent;
      if (!x.parent) mRootRef.root = y;
      else if (x === x.parent.left) x.parent.left = y;
      else x.parent.right = y;
      y.left = x;
      x.parent = y;
      return y;
    }

    _rotateRight(mRootRef, y) {
      const x = y.left;
      y.left = x.right;
      if (x.right) x.right.parent = y;
      x.parent = y.parent;
      if (!y.parent) mRootRef.root = x;
      else if (y === y.parent.left) y.parent.left = x;
      else y.parent.right = x;
      x.right = y;
      y.parent = x;
      return x;
    }

    _heapifyUp(mRootRef, node, recorder, prefix) {
      while (node.parent && node.priority < node.parent.priority) {
        const p = node.parent;
        const isLeftChild = node === p.left;
        const dir = isLeftChild ? 'CW' : 'CCW';
        const rotLabel = isLeftChild ? 'Right Rotation' : 'Left Rotation';

        this._emit(
          recorder,
          mRootRef.root,
          `${prefix}Min-Heap violation: ${node.value}(p=${node.priority}) < parent ${p.value}(p=${p.priority}) → ${rotLabel}.`,
          {
            highlights: [
              [p.id, 'PIVOT'],
              [node.id, 'CHILD']
            ],
            unbalancedPathIds: [p.id, node.id],
            rotation: { pivotId: p.id, childId: node.id, dir },
            pause: true
          }
        );

        if (isLeftChild) this._rotateRight(mRootRef, p);
        else this._rotateLeft(mRootRef, p);

        this._emit(
          recorder,
          mRootRef.root,
          `${prefix}${rotLabel} complete: ${node.value}(p=${node.priority}) moved above ${p.value}(p=${p.priority}).`,
          {
            highlights: [
              [node.id, 'NEW'],
              [p.id, 'VISIT']
            ],
            pathIds: [node.id, p.id],
            pause: true
          }
        );
      }
    }

    _heapifyDown(mRootRef, node, recorder, prefix) {
      while (true) {
        const l = node.left;
        const r = node.right;
        let smallest = node;
        if (l && l.priority < smallest.priority) smallest = l;
        if (r && r.priority < smallest.priority) smallest = r;
        if (smallest === node) break;

        const isLeftChild = smallest === l;
        const dir = isLeftChild ? 'CW' : 'CCW';
        const rotLabel = isLeftChild ? 'Right Rotation' : 'Left Rotation';

        this._emit(
          recorder,
          mRootRef.root,
          `${prefix}Heap violation: child ${smallest.value}(p=${smallest.priority}) < ${node.value}(p=${node.priority}) → ${rotLabel}.`,
          {
            highlights: [
              [node.id, 'PIVOT'],
              [smallest.id, 'CHILD']
            ],
            unbalancedPathIds: [node.id, smallest.id],
            rotation: { pivotId: node.id, childId: smallest.id, dir },
            pause: true
          }
        );

        if (isLeftChild) this._rotateRight(mRootRef, node);
        else this._rotateLeft(mRootRef, node);

        this._emit(
          recorder,
          mRootRef.root,
          `${prefix}${rotLabel} complete: ${smallest.value}(p=${smallest.priority}) promoted.`,
          {
            highlights: [
              [smallest.id, 'NEW'],
              [node.id, 'VISIT']
            ],
            pathIds: [smallest.id, node.id],
            pause: true
          }
        );
      }
    }

    insert(value, recorder, prefix = '', explicitPriority = null) {
      const priority =
        typeof explicitPriority === 'number' && Number.isFinite(explicitPriority)
          ? Math.trunc(explicitPriority)
          : generatePriority(this.root);

      const mRootRef = { root: toMutable(this.root) };

      if (!mRootRef.root) {
        const node = {
          id: TreapNode.nextId++,
          value,
          priority,
          left: null,
          right: null,
          parent: null
        };
        mRootRef.root = node;
        this._emit(
          recorder,
          mRootRef.root,
          `${prefix}Inserted root ${value} with priority ${priority}.`,
          { highlights: [[node.id, 'NEW']], pause: true }
        );
        this._emit(recorder, mRootRef.root, `${prefix}Insert(${value}, p=${priority}) complete.`);
        return { nodeId: node.id, priority, updated: false };
      }

      let cur = mRootRef.root;
      const pathIds = [];
      let parent = null;
      let side = null;

      while (cur) {
        pathIds.push(cur.id);
        this._emit(
          recorder,
          mRootRef.root,
          `${prefix}BST compare: ${value} vs ${cur.value} (p=${cur.priority})`,
          {
            highlights: [[cur.id, 'VISIT']],
            pathIds,
            floating: { targetId: cur.id, val: value, targetVal: cur.value }
          }
        );

        if (value === cur.value) {
          if (typeof explicitPriority === 'number' && Number.isFinite(explicitPriority)) {
            const oldP = cur.priority;
            cur.priority = priority;
            this._emit(
              recorder,
              mRootRef.root,
              `${prefix}Key ${value} exists: updating priority ${oldP} → ${priority}.`,
              { highlights: [[cur.id, 'NEW']], pathIds, pause: true }
            );
            if (priority < oldP) {
              this._heapifyUp(mRootRef, cur, recorder, prefix);
            } else if (priority > oldP) {
              this._heapifyDown(mRootRef, cur, recorder, prefix);
            }
          } else {
            this._emit(
              recorder,
              mRootRef.root,
              `${prefix}Key ${value} already exists: updated in place (priority stays ${cur.priority}).`,
              { highlights: [[cur.id, 'NEW']], pathIds, pause: true }
            );
          }
          this._emit(recorder, mRootRef.root, `${prefix}Updated ${value}. Ready.`);
          return { nodeId: cur.id, priority: cur.priority, updated: true };
        }

        parent = cur;
        if (value < cur.value) {
          side = 'L';
          if (!cur.left) {
            this._emit(
              recorder,
              mRootRef.root,
              `${prefix}${value} < ${cur.value}: empty left child found. Attaching with priority ${priority}.`,
              {
                highlights: [[cur.id, 'CHECK']],
                pathIds,
                activeNull: { nodeId: cur.id, side: 'L', colorKey: 'NEW' },
                floating: { targetId: cur.id, val: value, side: 'L', isNullTarget: true }
              }
            );
            break;
          }
          cur = cur.left;
        } else {
          side = 'R';
          if (!cur.right) {
            this._emit(
              recorder,
              mRootRef.root,
              `${prefix}${value} > ${cur.value}: empty right child found. Attaching with priority ${priority}.`,
              {
                highlights: [[cur.id, 'CHECK']],
                pathIds,
                activeNull: { nodeId: cur.id, side: 'R', colorKey: 'NEW' },
                floating: { targetId: cur.id, val: value, side: 'R', isNullTarget: true }
              }
            );
            break;
          }
          cur = cur.right;
        }
      }

      const newNode = {
        id: TreapNode.nextId++,
        value,
        priority,
        left: null,
        right: null,
        parent
      };
      if (side === 'L') parent.left = newNode;
      else parent.right = newNode;
      pathIds.push(newNode.id);

      this._emit(
        recorder,
        mRootRef.root,
        `${prefix}Attached ${value} (p=${priority}) as ${side === 'L' ? 'left' : 'right'} child of ${parent.value}.`,
        { highlights: [[newNode.id, 'NEW']], pathIds, pause: true }
      );

      this._heapifyUp(mRootRef, newNode, recorder, prefix);

      this._emit(recorder, mRootRef.root, `${prefix}Insert(${value}, p=${priority}) complete. BST + Min-Heap restored.`);
      return { nodeId: newNode.id, priority, updated: false };
    }

    delete(value, recorder, prefix = '') {
      const mRootRef = { root: toMutable(this.root) };
      if (!mRootRef.root) {
        this._emit(recorder, null, `${prefix}Tree is empty.`);
        return false;
      }

      let cur = mRootRef.root;
      const pathIds = [];

      while (cur) {
        pathIds.push(cur.id);
        this._emit(
          recorder,
          mRootRef.root,
          `${prefix}Search for ${value}: comparing with ${cur.value} (p=${cur.priority}).`,
          {
            highlights: [[cur.id, 'VISIT']],
            pathIds,
            floating: { targetId: cur.id, val: value, targetVal: cur.value }
          }
        );

        if (value === cur.value) break;
        if (value < cur.value) {
          if (!cur.left) {
            this._emit(
              recorder,
              mRootRef.root,
              `${prefix}${value} not found (left child is null).`,
              {
                highlights: [[cur.id, 'CHECK']],
                pathIds,
                activeNull: { nodeId: cur.id, side: 'L', colorKey: 'DELETE' },
                pause: true
              }
            );
            this._emit(recorder, mRootRef.root, `${prefix}${value} not found.`);
            return false;
          }
          cur = cur.left;
        } else {
          if (!cur.right) {
            this._emit(
              recorder,
              mRootRef.root,
              `${prefix}${value} not found (right child is null).`,
              {
                highlights: [[cur.id, 'CHECK']],
                pathIds,
                activeNull: { nodeId: cur.id, side: 'R', colorKey: 'DELETE' },
                pause: true
              }
            );
            this._emit(recorder, mRootRef.root, `${prefix}${value} not found.`);
            return false;
          }
          cur = cur.right;
        }
      }

      this._emit(
        recorder,
        mRootRef.root,
        `${prefix}Found ${cur.value} (p=${cur.priority}). Rotating it down to a leaf to delete...`,
        { highlights: [[cur.id, 'DELETE']], pathIds, pause: true }
      );

      // Classic Treap deletion: rotate target down until it is a leaf, always promoting the smaller-priority child
      while (cur.left || cur.right) {
        let rotateRight;
        if (cur.left && !cur.right) {
          rotateRight = true;
        } else if (!cur.left && cur.right) {
          rotateRight = false;
        } else {
          rotateRight = cur.left.priority <= cur.right.priority;
        }

        const childToPromote = rotateRight ? cur.left : cur.right;
        const otherChild = rotateRight ? cur.right : cur.left;
        const dir = rotateRight ? 'CW' : 'CCW';
        const rotLabel = rotateRight ? 'Right Rotation' : 'Left Rotation';

        const hl = [
          [cur.id, 'DELETE'],
          [childToPromote.id, 'PIVOT']
        ];
        if (otherChild) hl.push([otherChild.id, 'CHILD']);

        const msg = otherChild
          ? `${prefix}Both children exist: ${childToPromote.value}(p=${childToPromote.priority}) ≤ ${otherChild.value}(p=${otherChild.priority}) → ${rotLabel}.`
          : `${prefix}Only ${rotateRight ? 'left' : 'right'} child ${childToPromote.value}(p=${childToPromote.priority}) → ${rotLabel}.`;

        this._emit(recorder, mRootRef.root, msg, {
          highlights: hl,
          unbalancedPathIds: [cur.id, childToPromote.id],
          rotation: { pivotId: cur.id, childId: childToPromote.id, dir },
          pause: true
        });

        if (rotateRight) this._rotateRight(mRootRef, cur);
        else this._rotateLeft(mRootRef, cur);

        this._emit(
          recorder,
          mRootRef.root,
          `${prefix}${rotLabel} complete: ${childToPromote.value}(p=${childToPromote.priority}) moved up; ${cur.value} moved down.`,
          {
            highlights: [
              [childToPromote.id, 'VISIT'],
              [cur.id, 'DELETE']
            ],
            pathIds: [childToPromote.id, cur.id],
            pause: true
          }
        );
      }

      // Detach leaf cur
      if (!cur.parent) {
        mRootRef.root = null;
      } else if (cur === cur.parent.left) {
        cur.parent.left = null;
      } else {
        cur.parent.right = null;
      }

      this._emit(
        recorder,
        mRootRef.root,
        `${prefix}Removed leaf node ${value}. Delete complete. Ready.`,
        { pause: true }
      );
      return true;
    }

    search(value, recorder) {
      if (!this.root) {
        recorder.emit(null, { text: 'Tree is empty.', meta: emptyTreapMeta() });
        return null;
      }

      const mRoot = toMutable(this.root);
      let cur = mRoot;
      const pathIds = [];

      while (cur) {
        pathIds.push(cur.id);
        this._emit(
          recorder,
          mRoot,
          `Searching ${value}: comparing with ${cur.value} (p=${cur.priority}).`,
          {
            highlights: [[cur.id, 'VISIT']],
            pathIds,
            floating: { targetId: cur.id, val: value, targetVal: cur.value }
          }
        );

        if (value === cur.value) {
          this._emit(
            recorder,
            mRoot,
            `Found ${value} (priority = ${cur.priority}).`,
            { highlights: [[cur.id, 'FOUND']], pathIds, pause: true }
          );
          this._emit(recorder, mRoot, `Found ${value}. Ready.`);
          return cur.id;
        }
        if (value < cur.value) {
          if (!cur.left) {
            this._emit(
              recorder,
              mRoot,
              `${value} < ${cur.value} and left child is null. Not found.`,
              {
                highlights: [[cur.id, 'CHECK']],
                pathIds,
                activeNull: { nodeId: cur.id, side: 'L', colorKey: 'DELETE' },
                pause: true
              }
            );
            this._emit(recorder, mRoot, `${value} not found.`);
            return null;
          }
          cur = cur.left;
        } else {
          if (!cur.right) {
            this._emit(
              recorder,
              mRoot,
              `${value} > ${cur.value} and right child is null. Not found.`,
              {
                highlights: [[cur.id, 'CHECK']],
                pathIds,
                activeNull: { nodeId: cur.id, side: 'R', colorKey: 'DELETE' },
                pause: true
              }
            );
            this._emit(recorder, mRoot, `${value} not found.`);
            return null;
          }
          cur = cur.right;
        }
      }
      return null;
    }

    findMin(recorder) {
      if (!this.root) return null;
      const mRoot = toMutable(this.root);
      let cur = mRoot;
      const pathIds = [];
      while (cur.left) {
        pathIds.push(cur.id);
        this._emit(recorder, mRoot, `Min: moving left from ${cur.value}.`, {
          highlights: [[cur.id, 'VISIT']],
          pathIds
        });
        cur = cur.left;
      }
      pathIds.push(cur.id);
      this._emit(
        recorder,
        mRoot,
        `Minimum key is ${cur.value} (priority = ${cur.priority}).`,
        { highlights: [[cur.id, 'FOUND']], pathIds, pause: true }
      );
      this._emit(recorder, mRoot, `Min = ${cur.value}. Ready.`);
      return cur.value;
    }

    findMax(recorder) {
      if (!this.root) return null;
      const mRoot = toMutable(this.root);
      let cur = mRoot;
      const pathIds = [];
      while (cur.right) {
        pathIds.push(cur.id);
        this._emit(recorder, mRoot, `Max: moving right from ${cur.value}.`, {
          highlights: [[cur.id, 'VISIT']],
          pathIds
        });
        cur = cur.right;
      }
      pathIds.push(cur.id);
      this._emit(
        recorder,
        mRoot,
        `Maximum key is ${cur.value} (priority = ${cur.priority}).`,
        { highlights: [[cur.id, 'FOUND']], pathIds, pause: true }
      );
      this._emit(recorder, mRoot, `Max = ${cur.value}. Ready.`);
      return cur.value;
    }

    inOrderTraversal(recorder) {
      if (!this.root) return [];
      const mRoot = toMutable(this.root);
      const processedIds = [];
      const sequence = [];

      const dfs = node => {
        if (!node) return;
        this._emit(recorder, mRoot, `In-Order: descending left from ${node.value}.`, {
          highlights: [[node.id, 'VISIT']],
          processedIds,
          sequence,
          sequenceLabel: 'In-Order:'
        });
        dfs(node.left);
        processedIds.push(node.id);
        sequence.push(String(node.value));
        this._emit(recorder, mRoot, `In-Order: emit ${node.value} (p=${node.priority}).`, {
          highlights: [[node.id, 'FOUND']],
          processedIds,
          sequence,
          sequenceLabel: 'In-Order:',
          pause: true
        });
        dfs(node.right);
      };

      dfs(mRoot);
      this._emit(
        recorder,
        mRoot,
        `In-Order complete: [${sequence.join(', ')}].`,
        { processedIds, sequence, sequenceLabel: 'In-Order:', sequenceHighlightLast: false, pause: true }
      );
      this._emit(recorder, mRoot, `In-Order: [${sequence.join(', ')}]. Ready.`);
      return sequence.map(Number);
    }
  }

  treap.TreapNode = TreapNode;
  treap.Treap = Treap;
  treap.TreeUtils = TreeUtils;
  treap.emptyTreapMeta = emptyTreapMeta;
  treap.makeMeta = makeMeta;
})(globalThis);
