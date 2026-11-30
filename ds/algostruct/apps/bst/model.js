(function (root) {
  const AlgoStruct = (root.AlgoStruct = root.AlgoStruct || {});
  const domains = (AlgoStruct.domains = AlgoStruct.domains || {});
  const bst = (domains.bst = domains.bst || {});

  let nextNodeId = 1;

  class BSTNode {
    constructor(value, left = null, right = null, id = null) {
      this.id = id ?? nextNodeId++;
      this.value = value;
      this.left = left;
      this.right = right;
      this.height = 1 + Math.max(left ? left.height : 0, right ? right.height : 0);
      Object.freeze(this);
    }

    withChildren(left, right) {
      return new BSTNode(this.value, left, right, this.id);
    }

    withValue(value) {
      return new BSTNode(value, this.left, this.right, this.id);
    }
  }

  function emptyBSTMeta(overrides = {}) {
    return {
      highlights: new Map(),
      pathIds: [],
      processedIds: [],
      sequence: [],
      ...overrides
    };
  }

  function cloneBSTMeta(meta = {}) {
    return {
      highlights: new Map(meta.highlights || []),
      pathIds: [...(meta.pathIds || [])],
      processedIds: [...(meta.processedIds || [])],
      sequence: [...(meta.sequence || [])]
    };
  }

  class BST {
    constructor(rootNode = null) {
      this.root = rootNode;
    }

    emitStep(recorder, highlights, pathIds, text, opts = {}) {
      const processedIds = opts.processedIds || [];
      const sequence = opts.sequence || [];
      recorder.emit(this.root, {
        text,
        pause: opts.pause ?? true,
        meta: {
          highlights: new Map(highlights),
          pathIds: [...pathIds],
          processedIds: [...processedIds],
          sequence: [...sequence]
        }
      });
    }

    insert(value, recorder) {
      const prefix = arguments[2] || '';
      const pathIds = [];
      let duplicateFound = false;

      const _insert = (node, rootPath = []) => {
        if (!node) {
          const newNode = new BSTNode(value);
          return { newNode, inserted: newNode };
        }

        pathIds.push(node.id);
        this.emitStep(
          recorder,
          new Map([[node.id, 'VISIT']]),
          pathIds,
          `${prefix}Comparing ${value} with ${node.value}`
        );

        if (value === node.value) {
          duplicateFound = true;
          this.emitStep(
            recorder,
            new Map([[node.id, 'PIVOT']]),
            pathIds,
            `${prefix}Value ${value} already exists (duplicates ignored)`
          );
          return { newNode: node, inserted: null };
        }

        if (value < node.value) {
          if (!node.left) {
            const newNode = new BSTNode(value);
            const updated = node.withChildren(newNode, node.right);
            return { newNode: updated, inserted: newNode, parentRef: node };
          }
          const res = _insert(node.left, rootPath);
          if (duplicateFound) return { newNode: node, inserted: null };
          return { newNode: node.withChildren(res.newNode, node.right), inserted: res.inserted };
        }

        if (!node.right) {
          const newNode = new BSTNode(value);
          const updated = node.withChildren(node.left, newNode);
          return { newNode: updated, inserted: newNode, parentRef: node };
        }
        const res = _insert(node.right, rootPath);
        if (duplicateFound) return { newNode: node, inserted: null };
        return { newNode: node.withChildren(node.left, res.newNode), inserted: res.inserted };
      };

      if (!this.root) {
        const created = new BSTNode(value);
        this.root = created;
        this.emitStep(
          recorder,
          new Map([[created.id, 'NEW']]),
          [created.id],
          `${prefix}Tree is empty; inserted ${value} as root`
        );
        this.emitStep(recorder, new Map(), [], `${prefix}Inserted ${value}. Ready.`, { pause: false });
        return true;
      }

      const replaceChild = (treeNode, targetId, replacement) => {
        if (!treeNode) return null;
        if (treeNode.id === targetId) return replacement;
        const l = replaceChild(treeNode.left, targetId, replacement);
        const r = replaceChild(treeNode.right, targetId, replacement);
        return l !== treeNode.left || r !== treeNode.right ? treeNode.withChildren(l, r) : treeNode;
      };

      const { newNode, inserted } = _insert(this.root);
      if (duplicateFound) {
        this.emitStep(recorder, new Map(), [], 'Duplicate ignored. Ready.', { pause: false });
        return false;
      }

      this.root = newNode;
      if (inserted) {
        this.emitStep(
          recorder,
          new Map([[inserted.id, 'NEW']]),
          pathIds,
          `${prefix}Inserted ${value} at leaf position`
        );
      } else {
        void replaceChild;
      }
      this.emitStep(recorder, new Map(), [], `${prefix}Inserted ${value}. Ready.`, { pause: false });
      return true;
    }

    search(value, recorder) {
      let cur = this.root;
      const pathIds = [];
      if (!cur) {
        this.emitStep(recorder, new Map(), [], `Tree is empty; ${value} not found`);
        this.emitStep(recorder, new Map(), [], 'Ready.', { pause: false });
        return false;
      }

      while (cur) {
        pathIds.push(cur.id);
        this.emitStep(recorder, new Map([[cur.id, 'VISIT']]), pathIds, `Checking ${cur.value}`);
        if (value === cur.value) {
          this.emitStep(recorder, new Map([[cur.id, 'FOUND']]), pathIds, `Found ${value}!`);
          this.emitStep(recorder, new Map(), [], `Found ${value}. Ready.`, { pause: false });
          return true;
        }
        if (value < cur.value) {
          this.emitStep(
            recorder,
            new Map([[cur.id, 'VISIT']]),
            pathIds,
            `${value} < ${cur.value} -> going left`
          );
          cur = cur.left;
        } else {
          this.emitStep(
            recorder,
            new Map([[cur.id, 'VISIT']]),
            pathIds,
            `${value} > ${cur.value} -> going right`
          );
          cur = cur.right;
        }
      }

      this.emitStep(recorder, new Map(), pathIds, `Reached null: ${value} not found`);
      this.emitStep(recorder, new Map(), [], `${value} not found. Ready.`, { pause: false });
      return false;
    }

    findMin(recorder) {
      let cur = this.root;
      const pathIds = [];
      if (!cur) {
        this.emitStep(recorder, new Map(), [], 'Tree is empty; no minimum.');
        this.emitStep(recorder, new Map(), [], 'Ready.', { pause: false });
        return null;
      }

      while (cur.left) {
        pathIds.push(cur.id);
        this.emitStep(
          recorder,
          new Map([[cur.id, 'VISIT']]),
          pathIds,
          `Node ${cur.value} has left child -> moving left`
        );
        cur = cur.left;
      }
      pathIds.push(cur.id);
      this.emitStep(
        recorder,
        new Map([[cur.id, 'FOUND']]),
        pathIds,
        `Minimum element is ${cur.value}`
      );
      this.emitStep(recorder, new Map(), [], `Minimum is ${cur.value}. Ready.`, { pause: false });
      return cur.value;
    }

    findMax(recorder) {
      let cur = this.root;
      const pathIds = [];
      if (!cur) {
        this.emitStep(recorder, new Map(), [], 'Tree is empty; no maximum.');
        this.emitStep(recorder, new Map(), [], 'Ready.', { pause: false });
        return null;
      }

      while (cur.right) {
        pathIds.push(cur.id);
        this.emitStep(
          recorder,
          new Map([[cur.id, 'VISIT']]),
          pathIds,
          `Node ${cur.value} has right child -> moving right`
        );
        cur = cur.right;
      }
      pathIds.push(cur.id);
      this.emitStep(
        recorder,
        new Map([[cur.id, 'FOUND']]),
        pathIds,
        `Maximum element is ${cur.value}`
      );
      this.emitStep(recorder, new Map(), [], `Maximum is ${cur.value}. Ready.`, { pause: false });
      return cur.value;
    }

    inOrderTraversal(recorder) {
      if (!this.root) {
        this.emitStep(recorder, new Map(), [], 'Tree is empty; traversal is []');
        this.emitStep(recorder, new Map(), [], 'Ready.', { pause: false });
        return [];
      }

      const processedIds = [];
      const sequence = [];
      const stackIds = [];

      const visit = node => {
        if (!node) return;
        stackIds.push(node.id);
        this.emitStep(
          recorder,
          new Map([[node.id, 'VISIT']]),
          stackIds,
          `Descending left subtree of ${node.value}`,
          { processedIds, sequence }
        );

        if (node.left) visit(node.left);

        processedIds.push(node.id);
        sequence.push(node.value);
        this.emitStep(
          recorder,
          new Map([[node.id, 'PROCESSED']]),
          stackIds,
          `Visited ${node.value} -> Sequence: [${sequence.join(', ')}]`,
          { processedIds, sequence }
        );

        if (node.right) visit(node.right);
        stackIds.pop();
      };

      visit(this.root);
      this.emitStep(
        recorder,
        new Map(),
        [],
        `In-Order traversal complete: [${sequence.join(', ')}]`,
        { processedIds, sequence, pause: true }
      );
      this.emitStep(recorder, new Map(), [], 'Ready.', { processedIds: [], sequence: [], pause: false });
      return sequence;
    }

    delete(value, recorder, prefix = '') {
      const pathIds = [];
      let found = false;

      const _delete = node => {
        if (!node) return null;

        pathIds.push(node.id);
        this.emitStep(
          recorder,
          new Map([[node.id, 'VISIT']]),
          pathIds,
          `${prefix}Searching for ${value} at ${node.value}`
        );

        if (value < node.value) {
          const nextL = _delete(node.left);
          return nextL !== node.left ? node.withChildren(nextL, node.right) : node;
        }
        if (value > node.value) {
          const nextR = _delete(node.right);
          return nextR !== node.right ? node.withChildren(node.left, nextR) : node;
        }

        found = true;

        // Case 1 & 2: Leaf or 1 child
        if (!node.left || !node.right) {
          const replacement = node.left || node.right;
          this.emitStep(
            recorder,
            new Map([[node.id, 'DELETE']]),
            pathIds,
            !replacement
              ? `${prefix}Removing leaf node ${node.value}`
              : `${prefix}Bypassing single-child node ${node.value}`
          );
          return replacement;
        }

        // Case 3: 2 children -> Inorder successor (min of right subtree)
        this.emitStep(
          recorder,
          new Map([[node.id, 'PIVOT']]),
          pathIds,
          `${prefix}Node ${node.value} has two children; finding in-order successor`
        );

        const succPath = [...pathIds];
        let succ = node.right;
        while (succ.left) {
          succPath.push(succ.id);
          this.emitStep(
            recorder,
            new Map([
              [node.id, 'PIVOT'],
              [succ.id, 'VISIT']
            ]),
            succPath,
            `${prefix}Checking ${succ.value} (moving left for successor)`
          );
          succ = succ.left;
        }
        succPath.push(succ.id);
        this.emitStep(
          recorder,
          new Map([
            [node.id, 'PIVOT'],
            [succ.id, 'FOUND']
          ]),
          succPath,
          `${prefix}Found in-order successor: ${succ.value}`
        );

        const removeMin = n => {
          if (!n.left) return n.right;
          return n.withChildren(removeMin(n.left), n.right);
        };
        const newRight = removeMin(node.right);
        const updated = new BSTNode(succ.value, node.left, newRight, node.id);
        return updated;
      };

      const nextRoot = _delete(this.root);
      if (!found) {
        this.emitStep(recorder, new Map(), pathIds, `${prefix}Value ${value} not found`);
        this.emitStep(recorder, new Map(), [], `${prefix}Ready.`, { pause: false });
        return false;
      }

      this.root = nextRoot;
      this.emitStep(
        recorder,
        new Map(),
        [],
        `${prefix}Deleted ${value}. Ready.`,
        { pause: false }
      );
      return true;
    }
  }

  const TreeUtils = {
    getStats(rootNode) {
      let count = 0;
      const preorder = [];
      const inorder = [];
      const postorder = [];
      const level = [];

      const dfs = n => {
        if (!n) return;
        count++;
        preorder.push(n.value);
        dfs(n.left);
        inorder.push(n.value);
        dfs(n.right);
        postorder.push(n.value);
      };
      dfs(rootNode);

      if (rootNode) {
        const q = [rootNode];
        while (q.length) {
          const cur = q.shift();
          level.push(cur.value);
          if (cur.left) q.push(cur.left);
          if (cur.right) q.push(cur.right);
        }
      }

      const h = rootNode ? rootNode.height : 0;
      return {
        count,
        height: h,
        summary: `Nodes: ${count} | Height: ${h}`,
        inorder: inorder.length ? inorder.join(', ') : 'empty',
        preorder: preorder.length ? preorder.join(', ') : 'empty',
        postorder: postorder.length ? postorder.join(', ') : 'empty',
        level: level.length ? level.join(', ') : 'empty'
      };
    }
  };

  bst.BSTNode = BSTNode;
  bst.BST = BST;
  bst.TreeUtils = TreeUtils;
  bst.emptyBSTMeta = emptyBSTMeta;
  bst.cloneBSTMeta = cloneBSTMeta;
})(globalThis);
