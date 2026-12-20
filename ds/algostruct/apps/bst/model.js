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
      floating: null,
      activeNull: null,
      arrows: [],
      transfer: null,
      processedIds: [],
      sequence: [],
      ...overrides
    };
  }

  function cloneBSTMeta(meta = {}) {
    return {
      highlights: new Map(meta.highlights || []),
      pathIds: [...(meta.pathIds || [])],
      floating: meta.floating ? { ...meta.floating } : null,
      activeNull: meta.activeNull ? { ...meta.activeNull } : null,
      arrows: [...(meta.arrows || [])],
      transfer: meta.transfer ? { ...meta.transfer } : null,
      processedIds: [...(meta.processedIds || [])],
      sequence: [...(meta.sequence || [])],
      sequenceHighlightLast: meta.sequenceHighlightLast !== false
    };
  }

  function makeMeta(opts = {}) {
    const highlights =
      opts.highlights instanceof Map
        ? new Map(opts.highlights)
        : new Map(opts.highlights || []);
    return {
      ...emptyBSTMeta(),
      ...opts,
      highlights,
      pathIds: [...(opts.pathIds || [])],
      arrows: [...(opts.arrows || [])],
      processedIds: [...(opts.processedIds || [])],
      sequence: [...(opts.sequence || [])]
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
        meta: makeMeta({
          highlights,
          pathIds,
          processedIds,
          sequence,
          sequenceHighlightLast: opts.sequenceHighlightLast !== false
        })
      });
    }

    insert(value, recorder, prefix = '') {
      let insertedId = null;

      const _insert = (node, wrap, path) => {
        if (node) {
          const nextPath = [...path, node.id];
          recorder.emit(wrap(node), {
            meta: makeMeta({
              pathIds: nextPath,
              floating: { val: value, targetId: node.id, targetVal: node.value }
            }),
            text: `${prefix}Comparing ${value} with ${node.value}...`
          });

          if (value < node.value) {
            if (!node.left) {
              recorder.emit(wrap(node), {
                meta: makeMeta({
                  pathIds: nextPath,
                  floating: { val: value, targetId: node.id, side: 'L', isNullTarget: true },
                  activeNull: { nodeId: node.id, side: 'L', colorKey: 'VISIT' }
                }),
                text: `${prefix}Reached null link (Left of ${node.value})`
              });
            }
            const nextLeft = _insert(
              node.left,
              sub => (sub === node.left ? wrap(node) : wrap(new BSTNode(node.value, sub, node.right, node.id))),
              nextPath
            );
            if (nextLeft === node.left) return node;
            return new BSTNode(node.value, nextLeft, node.right, node.id);
          }

          if (value > node.value) {
            if (!node.right) {
              recorder.emit(wrap(node), {
                meta: makeMeta({
                  pathIds: nextPath,
                  floating: { val: value, targetId: node.id, side: 'R', isNullTarget: true },
                  activeNull: { nodeId: node.id, side: 'R', colorKey: 'VISIT' }
                }),
                text: `${prefix}Reached null link (Right of ${node.value})`
              });
            }
            const nextRight = _insert(
              node.right,
              sub => (sub === node.right ? wrap(node) : wrap(new BSTNode(node.value, node.left, sub, node.id))),
              nextPath
            );
            if (nextRight === node.right) return node;
            return new BSTNode(node.value, node.left, nextRight, node.id);
          }

          recorder.emit(wrap(node), {
            meta: makeMeta({
              pathIds: nextPath,
              highlights: [[node.id, 'FOUND']]
            }),
            pause: true,
            text: `${prefix}Value ${value} already exists (duplicates ignored).`
          });
          return node;
        }

        const nn = new BSTNode(value);
        insertedId = nn.id;
        return nn;
      };

      const newRoot = _insert(this.root, sub => sub, []);

      if (insertedId === null) {
        recorder.emit(this.root, { meta: makeMeta(), text: `${prefix}Value ${value} already exists.` });
        return false;
      }

      this.root = newRoot;
      recorder.emit(this.root, {
        meta: makeMeta({ highlights: [[insertedId, 'NEW']] }),
        text: `${prefix}Inserted ${value}`
      });
      recorder.emit(this.root, { meta: makeMeta(), text: `${prefix}Inserted ${value}. Ready.` });
      return true;
    }

    search(value, recorder) {
      let current = this.root;
      let found = false;
      const path = [];

      if (!current) {
        recorder.emit(null, { meta: makeMeta(), pause: true, text: 'Tree is empty.' });
        return false;
      }

      while (current) {
        path.push(current.id);
        const isMatch = current.value === value;
        recorder.emit(this.root, {
          meta: makeMeta({
            pathIds: path,
            highlights: [[current.id, isMatch ? 'FOUND' : 'VISIT']],
            floating: { val: value, targetId: current.id, targetVal: current.value, pillOnly: true }
          }),
          text: isMatch ? `Found ${value}!` : `Comparing ${value} with ${current.value}...`,
          pause: isMatch
        });

        if (isMatch) {
          found = true;
          break;
        } else if (value < current.value) {
          if (!current.left) {
            recorder.emit(this.root, {
              meta: makeMeta({
                pathIds: path,
                activeNull: { nodeId: current.id, side: 'L', colorKey: 'DELETE' }
              }),
              pause: true,
              text: `${value} not found (Left of ${current.value} is null)`
            });
          }
          current = current.left;
        } else {
          if (!current.right) {
            recorder.emit(this.root, {
              meta: makeMeta({
                pathIds: path,
                activeNull: { nodeId: current.id, side: 'R', colorKey: 'DELETE' }
              }),
              pause: true,
              text: `${value} not found (Right of ${current.value} is null)`
            });
          }
          current = current.right;
        }
      }

      recorder.emit(this.root, {
        meta: makeMeta(),
        text: found ? `Found ${value}. Ready.` : `Value ${value} not found.`
      });
      return found;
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
        { processedIds, sequence, sequenceHighlightLast: false, pause: true }
      );
      this.emitStep(recorder, new Map(), [], 'Ready.', { processedIds: [], sequence: [], pause: false });
      return sequence;
    }

    delete(value, recorder, prefix = '') {
      let found = false;

      const _delete = (node, val, showSearch, wrap, path, fixedHighlights = []) => {
        if (!node) return node;

        const nextPath = [...path, node.id];
        if (showSearch) {
          recorder.emit(wrap(node), {
            meta: makeMeta({
              pathIds: nextPath,
              highlights: [...fixedHighlights, [node.id, 'VISIT']],
              floating: { val, targetId: node.id, targetVal: node.value, pillOnly: true }
            }),
            text: `${prefix}Comparing ${val} with ${node.value}...`
          });
        }

        let cur = node;

        if (val < node.value) {
          if (showSearch && !node.left) {
            recorder.emit(wrap(node), {
              meta: makeMeta({
                pathIds: nextPath,
                highlights: fixedHighlights,
                activeNull: { nodeId: node.id, side: 'L', colorKey: 'DELETE' }
              }),
              pause: true,
              text: `${prefix}${val} not found (Left of ${node.value} is null)`
            });
          }
          const nextLeft = _delete(
            node.left,
            val,
            showSearch,
            sub => (sub === node.left ? wrap(node) : wrap(new BSTNode(node.value, sub, node.right, node.id))),
            nextPath,
            fixedHighlights
          );
          if (!found) return node;
          cur = new BSTNode(node.value, nextLeft, node.right, node.id);
        } else if (val > node.value) {
          if (showSearch && !node.right) {
            recorder.emit(wrap(node), {
              meta: makeMeta({
                pathIds: nextPath,
                highlights: fixedHighlights,
                activeNull: { nodeId: node.id, side: 'R', colorKey: 'DELETE' }
              }),
              pause: true,
              text: `${prefix}${val} not found (Right of ${node.value} is null)`
            });
          }
          const nextRight = _delete(
            node.right,
            val,
            showSearch,
            sub => (sub === node.right ? wrap(node) : wrap(new BSTNode(node.value, node.left, sub, node.id))),
            nextPath,
            fixedHighlights
          );
          if (!found) return node;
          cur = new BSTNode(node.value, node.left, nextRight, node.id);
        } else {
          found = true;

          if (!node.left || !node.right) {
            recorder.emit(wrap(node), {
              meta: makeMeta({
                pathIds: showSearch ? nextPath : [],
                highlights: [...fixedHighlights, [node.id, 'DELETE']]
              }),
              pause: true,
              text: `${prefix}Deleting ${node.value}`
            });
            cur = node.left ? node.left : node.right;
          } else {
            const baseRoot = wrap(node);
            let temp = node.right;
            const succPath = [...nextPath, temp.id];

            recorder.emit(baseRoot, {
              meta: makeMeta({
                pathIds: nextPath,
                highlights: [[node.id, 'DELETE']]
              }),
              text: `${prefix}Finding inorder successor of ${node.value}...`
            });

            while (temp.left) {
              recorder.emit(baseRoot, {
                meta: makeMeta({
                  pathIds: succPath,
                  highlights: [
                    [node.id, 'DELETE'],
                    [temp.id, 'VISIT']
                  ]
                }),
                text: `${prefix}Visiting: ${temp.value}`
              });
              temp = temp.left;
              succPath.push(temp.id);
            }

            recorder.emit(baseRoot, {
              meta: makeMeta({
                pathIds: succPath,
                highlights: [
                  [node.id, 'DELETE'],
                  [temp.id, 'PIVOT']
                ],
                activeNull: { nodeId: temp.id, side: 'L', colorKey: 'VISIT' }
              }),
              text: `${prefix}Successor ${temp.value} found (Left is null)`
            });

            recorder.emit(baseRoot, {
              meta: makeMeta({
                pathIds: succPath,
                highlights: [
                  [node.id, 'DELETE'],
                  [temp.id, 'PIVOT']
                ],
                arrows: [{ from: temp.id, to: node.id }]
              }),
              pause: true,
              text: `${prefix}Successor ${temp.value} replaces ${node.value}`
            });

            const replacedNode = new BSTNode(temp.value, node.left, node.right, node.id);
            recorder.emit(wrap(replacedNode), {
              meta: makeMeta({
                pathIds: succPath,
                highlights: [
                  [node.id, 'NEW'],
                  [temp.id, 'PIVOT']
                ],
                transfer: { from: temp.id, to: node.id, val: temp.value }
              }),
              text: `${prefix}Value replaced with ${temp.value}`
            });

            const nextRight = _delete(
              replacedNode.right,
              temp.value,
              false,
              sub =>
                sub === replacedNode.right
                  ? wrap(replacedNode)
                  : wrap(new BSTNode(replacedNode.value, replacedNode.left, sub, replacedNode.id)),
              nextPath,
              [[node.id, 'NEW']]
            );
            cur = new BSTNode(replacedNode.value, replacedNode.left, nextRight, replacedNode.id);
          }
        }

        return cur;
      };

      const newRoot = _delete(this.root, value, true, sub => sub, []);

      if (!found) {
        recorder.emit(this.root, { meta: makeMeta(), text: `${prefix}Value ${value} not found.` });
        return false;
      }

      this.root = newRoot;
      recorder.emit(this.root, { meta: makeMeta(), text: `${prefix}Deleted ${value}` });
      recorder.emit(this.root, { meta: makeMeta(), text: `${prefix}Deleted ${value}. Ready.` });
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
