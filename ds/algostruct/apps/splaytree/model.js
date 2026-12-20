(function (root) {
  const AlgoStruct = (root.AlgoStruct = root.AlgoStruct || {});
  const domains = (AlgoStruct.domains = AlgoStruct.domains || {});
  const splaytree = (domains.splaytree = domains.splaytree || {});

  function emptySplayMeta() {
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
      ...emptySplayMeta(),
      ...opts,
      pathIds: [...(opts.pathIds || [])],
      unbalancedPathIds: [...(opts.unbalancedPathIds || [])],
      arrows: [...(opts.arrows || [])],
      processedIds: [...(opts.processedIds || [])],
      sequence: [...(opts.sequence || [])],
      highlights
    };
  }

  class SplayNode {
    static nextId = 0;

    constructor(value, left = null, right = null, id = SplayNode.nextId++) {
      this.value = value;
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
    return new SplayNode(mNode.value, l, r, mNode.id);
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
          level.push(cur.value);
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
        summary: `Nodes: ${count} | Height: ${height} | Root: ${rootNode ? rootNode.value : 'null'}`,
        inorder: fmt(trav.inorder),
        preorder: fmt(trav.preorder),
        postorder: fmt(trav.postorder),
        level: fmt(trav.level)
      };
    }
  };

  class SplayTree {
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

    _splay(mRootRef, node, recorder, prefix = '') {
      while (node.parent) {
        const p = node.parent;
        const g = p.parent;

        if (!g) {
          // ZIG step
          const isLeft = node === p.left;
          const dir = isLeft ? 'CW' : 'CCW';
          const rotLabel = isLeft ? 'Right Rotation' : 'Left Rotation';
          this._emit(
            recorder,
            mRootRef.root,
            `${prefix}Zig step: ${node.value} is a child of root ${p.value} → ${rotLabel}.`,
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
          if (isLeft) this._rotateRight(mRootRef, p);
          else this._rotateLeft(mRootRef, p);
          this._emit(
            recorder,
            mRootRef.root,
            `${prefix}Zig complete: ${node.value} is now the root.`,
            {
              highlights: [
                [node.id, 'FOUND'],
                [p.id, 'VISIT']
              ],
              pathIds: [node.id, p.id],
              pause: true
            }
          );
        } else if (node === p.left && p === g.left) {
          // ZIG-ZIG (LL): right rotate g, then right rotate p
          this._emit(
            recorder,
            mRootRef.root,
            `${prefix}Zig-Zig (LL): ${node.value}–${p.value}–${g.value} → Right Rotate at ${g.value}.`,
            {
              highlights: [
                [g.id, 'PIVOT'],
                [p.id, 'CHILD'],
                [node.id, 'NEW']
              ],
              unbalancedPathIds: [g.id, p.id, node.id],
              rotation: { pivotId: g.id, childId: p.id, dir: 'CW' },
              pause: true
            }
          );
          this._rotateRight(mRootRef, g);
          this._emit(
            recorder,
            mRootRef.root,
            `${prefix}Zig-Zig (LL) step 2: Right Rotate at ${p.value} to lift ${node.value}.`,
            {
              highlights: [
                [p.id, 'PIVOT'],
                [node.id, 'CHILD'],
                [g.id, 'VISIT']
              ],
              unbalancedPathIds: [p.id, node.id],
              rotation: { pivotId: p.id, childId: node.id, dir: 'CW' },
              pause: true
            }
          );
          this._rotateRight(mRootRef, p);
          this._emit(
            recorder,
            mRootRef.root,
            `${prefix}Zig-Zig (LL) complete: ${node.value} moved above ${p.value} and ${g.value}.`,
            {
              highlights: [
                [node.id, 'NEW'],
                [p.id, 'VISIT'],
                [g.id, 'VISIT']
              ],
              pathIds: [node.id, p.id, g.id],
              pause: true
            }
          );
        } else if (node === p.right && p === g.right) {
          // ZIG-ZIG (RR): left rotate g, then left rotate p
          this._emit(
            recorder,
            mRootRef.root,
            `${prefix}Zig-Zig (RR): ${g.value}–${p.value}–${node.value} → Left Rotate at ${g.value}.`,
            {
              highlights: [
                [g.id, 'PIVOT'],
                [p.id, 'CHILD'],
                [node.id, 'NEW']
              ],
              unbalancedPathIds: [g.id, p.id, node.id],
              rotation: { pivotId: g.id, childId: p.id, dir: 'CCW' },
              pause: true
            }
          );
          this._rotateLeft(mRootRef, g);
          this._emit(
            recorder,
            mRootRef.root,
            `${prefix}Zig-Zig (RR) step 2: Left Rotate at ${p.value} to lift ${node.value}.`,
            {
              highlights: [
                [p.id, 'PIVOT'],
                [node.id, 'CHILD'],
                [g.id, 'VISIT']
              ],
              unbalancedPathIds: [p.id, node.id],
              rotation: { pivotId: p.id, childId: node.id, dir: 'CCW' },
              pause: true
            }
          );
          this._rotateLeft(mRootRef, p);
          this._emit(
            recorder,
            mRootRef.root,
            `${prefix}Zig-Zig (RR) complete: ${node.value} moved above ${p.value} and ${g.value}.`,
            {
              highlights: [
                [node.id, 'NEW'],
                [p.id, 'VISIT'],
                [g.id, 'VISIT']
              ],
              pathIds: [node.id, p.id, g.id],
              pause: true
            }
          );
        } else if (node === p.right && p === g.left) {
          // ZIG-ZAG (LR): left rotate p, then right rotate g
          this._emit(
            recorder,
            mRootRef.root,
            `${prefix}Zig-Zag (LR): ${g.value}–${p.value}–${node.value} → Left Rotate at ${p.value}.`,
            {
              highlights: [
                [p.id, 'PIVOT'],
                [node.id, 'CHILD'],
                [g.id, 'VISIT']
              ],
              unbalancedPathIds: [g.id, p.id, node.id],
              rotation: { pivotId: p.id, childId: node.id, dir: 'CCW' },
              pause: true
            }
          );
          this._rotateLeft(mRootRef, p);
          this._emit(
            recorder,
            mRootRef.root,
            `${prefix}Zig-Zag (LR) step 2: Right Rotate at ${g.value}.`,
            {
              highlights: [
                [g.id, 'PIVOT'],
                [node.id, 'CHILD'],
                [p.id, 'VISIT']
              ],
              unbalancedPathIds: [g.id, node.id],
              rotation: { pivotId: g.id, childId: node.id, dir: 'CW' },
              pause: true
            }
          );
          this._rotateRight(mRootRef, g);
          this._emit(
            recorder,
            mRootRef.root,
            `${prefix}Zig-Zag (LR) complete: ${node.value} lifted between ${p.value} and ${g.value}.`,
            {
              highlights: [
                [node.id, 'NEW'],
                [p.id, 'VISIT'],
                [g.id, 'VISIT']
              ],
              pathIds: [node.id, p.id],
              pause: true
            }
          );
        } else {
          // ZIG-ZAG (RL): right rotate p, then left rotate g
          this._emit(
            recorder,
            mRootRef.root,
            `${prefix}Zig-Zag (RL): ${g.value}–${p.value}–${node.value} → Right Rotate at ${p.value}.`,
            {
              highlights: [
                [p.id, 'PIVOT'],
                [node.id, 'CHILD'],
                [g.id, 'VISIT']
              ],
              unbalancedPathIds: [g.id, p.id, node.id],
              rotation: { pivotId: p.id, childId: node.id, dir: 'CW' },
              pause: true
            }
          );
          this._rotateRight(mRootRef, p);
          this._emit(
            recorder,
            mRootRef.root,
            `${prefix}Zig-Zag (RL) step 2: Left Rotate at ${g.value}.`,
            {
              highlights: [
                [g.id, 'PIVOT'],
                [node.id, 'CHILD'],
                [p.id, 'VISIT']
              ],
              unbalancedPathIds: [g.id, node.id],
              rotation: { pivotId: g.id, childId: node.id, dir: 'CCW' },
              pause: true
            }
          );
          this._rotateLeft(mRootRef, g);
          this._emit(
            recorder,
            mRootRef.root,
            `${prefix}Zig-Zag (RL) complete: ${node.value} lifted between ${g.value} and ${p.value}.`,
            {
              highlights: [
                [node.id, 'NEW'],
                [p.id, 'VISIT'],
                [g.id, 'VISIT']
              ],
              pathIds: [node.id, g.id],
              pause: true
            }
          );
        }
      }
    }

    insert(value, recorder, prefix = '') {
      const mRootRef = { root: toMutable(this.root) };

      if (!mRootRef.root) {
        const node = { id: SplayNode.nextId++, value, left: null, right: null, parent: null };
        mRootRef.root = node;
        this._emit(recorder, mRootRef.root, `${prefix}Inserted ${value} as root.`, {
          highlights: [[node.id, 'NEW']],
          pause: true
        });
        this._emit(recorder, mRootRef.root, `${prefix}Insert(${value}) complete.`);
        return { inserted: true, value };
      }

      let cur = mRootRef.root;
      const pathIds = [cur.id];
      let parent = null;
      let side = null;

      while (cur) {
        if (value === cur.value) {
          this._emit(
            recorder,
            mRootRef.root,
            `${prefix}Key ${value} already exists; splaying it to the root.`,
            {
              highlights: [[cur.id, 'FOUND']],
              pathIds,
              pause: true
            }
          );
          this._splay(mRootRef, cur, recorder, prefix);
          this._emit(recorder, mRootRef.root, `${prefix}Key ${value} is now at the root.`, {
            highlights: [[cur.id, 'FOUND']],
            pause: true
          });
          this._emit(recorder, mRootRef.root, `${prefix}Insert(${value}) updated and splayed to root.`);
          return { inserted: false, value };
        }

        const goLeft = value < cur.value;
        this._emit(
          recorder,
          mRootRef.root,
          `${prefix}Compare ${value} with ${cur.value} → go ${goLeft ? 'left' : 'right'}.`,
          {
            highlights: [[cur.id, 'CHECK']],
            pathIds,
            floating: { val: value, targetId: cur.id, targetVal: cur.value },
            pause: true
          }
        );

        parent = cur;
        side = goLeft ? 'L' : 'R';
        cur = goLeft ? cur.left : cur.right;
        if (cur) pathIds.push(cur.id);
      }

      this._emit(
        recorder,
        mRootRef.root,
        `${prefix}Reached null ${side === 'L' ? 'left' : 'right'} child of ${parent.value}; inserting ${value}.`,
        {
          highlights: [[parent.id, 'VISIT']],
          pathIds,
          activeNull: { nodeId: parent.id, side, colorKey: 'NEW' },
          floating: { val: value, targetId: parent.id, side, isNullTarget: true },
          pause: true
        }
      );

      const newNode = { id: SplayNode.nextId++, value, left: null, right: null, parent };
      if (side === 'L') parent.left = newNode;
      else parent.right = newNode;
      pathIds.push(newNode.id);

      this._emit(
        recorder,
        mRootRef.root,
        `${prefix}Attached ${value}; now splaying it to the root.`,
        {
          highlights: [[newNode.id, 'NEW']],
          pathIds,
          pause: true
        }
      );

      this._splay(mRootRef, newNode, recorder, prefix);
      this._emit(recorder, mRootRef.root, `${prefix}Insert(${value}) complete; ${value} is now root.`);
      return { inserted: true, value };
    }

    search(value, recorder, prefix = '') {
      const mRootRef = { root: toMutable(this.root) };
      if (!mRootRef.root) {
        this._emit(recorder, null, `${prefix}Tree is empty; ${value} not found.`);
        return false;
      }

      let cur = mRootRef.root;
      let last = cur;
      const pathIds = [cur.id];
      let found = false;

      while (cur) {
        last = cur;
        if (value === cur.value) {
          found = true;
          this._emit(
            recorder,
            mRootRef.root,
            `${prefix}Found ${value}! Splaying it to the root.`,
            {
              highlights: [[cur.id, 'FOUND']],
              pathIds,
              pause: true
            }
          );
          break;
        }
        const goLeft = value < cur.value;
        this._emit(
          recorder,
          mRootRef.root,
          `${prefix}Compare ${value} with ${cur.value} → go ${goLeft ? 'left' : 'right'}.`,
          {
            highlights: [[cur.id, 'CHECK']],
            pathIds,
            floating: { val: value, targetId: cur.id, targetVal: cur.value },
            pause: true
          }
        );
        const next = goLeft ? cur.left : cur.right;
        if (!next) {
          this._emit(
            recorder,
            mRootRef.root,
            `${prefix}${value} not found; splaying last accessed node ${last.value} to the root.`,
            {
              highlights: [[last.id, 'VISIT']],
              pathIds,
              activeNull: { nodeId: last.id, side: goLeft ? 'L' : 'R', colorKey: 'CHECK' },
              pause: true
            }
          );
          break;
        }
        cur = next;
        pathIds.push(cur.id);
      }

      this._splay(mRootRef, last, recorder, prefix);
      this._emit(
        recorder,
        mRootRef.root,
        found
          ? `${prefix}Search(${value}) found — ${value} is now root.`
          : `${prefix}Search(${value}) not found — ${last.value} splayed to root.`,
        {
          highlights: [[last.id, found ? 'FOUND' : 'VISIT']],
          pause: true
        }
      );
      this._emit(
        recorder,
        mRootRef.root,
        found ? `${prefix}Found ${value} (now at root).` : `${prefix}${value} not found (${last.value} splayed to root).`
      );
      return found;
    }

    delete(value, recorder, prefix = '') {
      const mRootRef = { root: toMutable(this.root) };
      if (!mRootRef.root) {
        this._emit(recorder, null, `${prefix}Tree is empty; cannot delete ${value}.`);
        return false;
      }

      let cur = mRootRef.root;
      let last = cur;
      const pathIds = [cur.id];
      let found = false;

      while (cur) {
        last = cur;
        if (value === cur.value) {
          found = true;
          this._emit(
            recorder,
            mRootRef.root,
            `${prefix}Found ${value}; splaying it to the root before deletion.`,
            {
              highlights: [[cur.id, 'DELETE']],
              pathIds,
              pause: true
            }
          );
          break;
        }
        const goLeft = value < cur.value;
        this._emit(
          recorder,
          mRootRef.root,
          `${prefix}Compare ${value} with ${cur.value} → go ${goLeft ? 'left' : 'right'}.`,
          {
            highlights: [[cur.id, 'CHECK']],
            pathIds,
            floating: { val: value, targetId: cur.id, targetVal: cur.value },
            pause: true
          }
        );
        const next = goLeft ? cur.left : cur.right;
        if (!next) {
          this._emit(
            recorder,
            mRootRef.root,
            `${prefix}${value} not found; splaying last visited node ${last.value} to root.`,
            {
              highlights: [[last.id, 'VISIT']],
              pathIds,
              activeNull: { nodeId: last.id, side: goLeft ? 'L' : 'R', colorKey: 'CHECK' },
              pause: true
            }
          );
          break;
        }
        cur = next;
        pathIds.push(cur.id);
      }

      this._splay(mRootRef, last, recorder, prefix);
      if (!found) {
        this._emit(recorder, mRootRef.root, `${prefix}${value} not found; nothing deleted.`);
        return false;
      }

      const target = mRootRef.root;
      const leftSub = target.left;
      const rightSub = target.right;
      if (leftSub) leftSub.parent = null;
      if (rightSub) rightSub.parent = null;

      if (!leftSub) {
        this._emit(
          recorder,
          mRootRef.root,
          `${prefix}Root ${target.value} has no left subtree; promoting right subtree.`,
          {
            highlights: [[target.id, 'DELETE']],
            pause: true
          }
        );
        mRootRef.root = rightSub;
        this._emit(recorder, mRootRef.root, `${prefix}Deleted ${value}.`);
        return true;
      }

      if (!rightSub) {
        this._emit(
          recorder,
          mRootRef.root,
          `${prefix}Root ${target.value} has no right subtree; promoting left subtree.`,
          {
            highlights: [[target.id, 'DELETE']],
            pause: true
          }
        );
        mRootRef.root = leftSub;
        this._emit(recorder, mRootRef.root, `${prefix}Deleted ${value}.`);
        return true;
      }

      // Remove root, splay max of left subtree to its root, then attach rightSub
      this._emit(
        recorder,
        mRootRef.root,
        `${prefix}Deleting root ${target.value}: find max of left subtree, splay it to top, and attach right subtree.`,
        {
          highlights: [[target.id, 'DELETE'], [leftSub.id, 'VISIT'], [rightSub.id, 'CHILD']],
          pause: true
        }
      );

      mRootRef.root = leftSub;
      let maxLeft = leftSub;
      const maxPath = [maxLeft.id];
      while (maxLeft.right) {
        this._emit(
          recorder,
          mRootRef.root,
          `${prefix}Searching max in left subtree: ${maxLeft.value} has right child ${maxLeft.right.value}.`,
          {
            highlights: [[maxLeft.id, 'VISIT']],
            pathIds: maxPath,
            pause: true
          }
        );
        maxLeft = maxLeft.right;
        maxPath.push(maxLeft.id);
      }

      this._emit(
        recorder,
        mRootRef.root,
        `${prefix}Found max ${maxLeft.value} in left subtree; splaying it to the root.`,
        {
          highlights: [[maxLeft.id, 'FOUND']],
          pathIds: maxPath,
          pause: true
        }
      );
      this._splay(mRootRef, maxLeft, recorder, prefix);

      // Attach rightSub to maxLeft.right (guaranteed null)
      maxLeft.right = rightSub;
      rightSub.parent = maxLeft;
      this._emit(
        recorder,
        mRootRef.root,
        `${prefix}Attached former right subtree (${rightSub.value}) as right child of ${maxLeft.value}.`,
        {
          highlights: [
            [maxLeft.id, 'NEW'],
            [rightSub.id, 'CHILD']
          ],
          pathIds: [maxLeft.id, rightSub.id],
          pause: true
        }
      );
      this._emit(recorder, mRootRef.root, `${prefix}Deleted ${value}.`);
      return true;
    }

    findMin(recorder) {
      const mRootRef = { root: toMutable(this.root) };
      if (!mRootRef.root) {
        this._emit(recorder, null, 'Tree is empty.');
        return null;
      }
      let cur = mRootRef.root;
      const pathIds = [cur.id];
      while (cur.left) {
        this._emit(recorder, mRootRef.root, `Walking left from ${cur.value} to ${cur.left.value}.`, {
          highlights: [[cur.id, 'VISIT']],
          pathIds,
          pause: true
        });
        cur = cur.left;
        pathIds.push(cur.id);
      }
      this._emit(recorder, mRootRef.root, `Minimum is ${cur.value}; splaying it to the root.`, {
        highlights: [[cur.id, 'FOUND']],
        pathIds,
        pause: true
      });
      this._splay(mRootRef, cur, recorder);
      this._emit(recorder, mRootRef.root, `Min = ${cur.value} (now at root).`, {
        highlights: [[cur.id, 'FOUND']],
        pause: true
      });
      this._emit(recorder, mRootRef.root, `Min -> ${cur.value}`);
      return cur.value;
    }

    findMax(recorder) {
      const mRootRef = { root: toMutable(this.root) };
      if (!mRootRef.root) {
        this._emit(recorder, null, 'Tree is empty.');
        return null;
      }
      let cur = mRootRef.root;
      const pathIds = [cur.id];
      while (cur.right) {
        this._emit(recorder, mRootRef.root, `Walking right from ${cur.value} to ${cur.right.value}.`, {
          highlights: [[cur.id, 'VISIT']],
          pathIds,
          pause: true
        });
        cur = cur.right;
        pathIds.push(cur.id);
      }
      this._emit(recorder, mRootRef.root, `Maximum is ${cur.value}; splaying it to the root.`, {
        highlights: [[cur.id, 'FOUND']],
        pathIds,
        pause: true
      });
      this._splay(mRootRef, cur, recorder);
      this._emit(recorder, mRootRef.root, `Max = ${cur.value} (now at root).`, {
        highlights: [[cur.id, 'FOUND']],
        pause: true
      });
      this._emit(recorder, mRootRef.root, `Max -> ${cur.value}`);
      return cur.value;
    }

    inOrderTraversal(recorder) {
      const mRootRef = { root: toMutable(this.root) };
      const seq = [];
      const processed = [];
      if (!mRootRef.root) {
        this._emit(recorder, null, 'Tree is empty. In-Order: []');
        return seq;
      }
      const walk = node => {
        if (!node) return;
        walk(node.left);
        seq.push(node.value);
        processed.push(node.id);
        this._emit(recorder, mRootRef.root, `In-Order visit: ${node.value}`, {
          highlights: [[node.id, 'VISIT']],
          processedIds: processed.slice(0, -1),
          sequence: seq,
          pause: true
        });
        walk(node.right);
      };
      walk(mRootRef.root);
      this._emit(recorder, mRootRef.root, `In-Order complete: [${seq.join(', ')}]`, {
        processedIds: processed,
        sequence: seq,
        sequenceHighlightLast: false,
        pause: true
      });
      this._emit(recorder, mRootRef.root, `In-Order: [${seq.join(', ')}]. Ready.`);
      return seq;
    }
  }

  Object.assign(splaytree, {
    emptySplayMeta,
    SplayNode,
    TreeUtils,
    SplayTree
  });
})(globalThis);
