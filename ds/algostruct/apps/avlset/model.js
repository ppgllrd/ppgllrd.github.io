(function (root) {
  const AlgoStruct = (root.AlgoStruct = root.AlgoStruct || {});
  const domains = (AlgoStruct.domains = AlgoStruct.domains || {});
  const avlset = (domains.avlset = domains.avlset || {});

  function emptyAVLSetMeta(overrides = {}) {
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
      sequenceHighlightLast: true,
      ...overrides
    };
  }

  class AVLSetNode {
    static nextId = 0;

    constructor(value, left = null, right = null, id = AVLSetNode.nextId++) {
      this.value = value;
      this.left = left;
      this.right = right;
      this.height = 1 + Math.max(left ? left.height : 0, right ? right.height : 0);
      this.id = id;
      Object.freeze(this);
    }
  }

  const SetTreeUtils = {
    getCount(rootNode) {
      if (!rootNode) return 0;
      return 1 + this.getCount(rootNode.left) + this.getCount(rootNode.right);
    },
    getHeight(rootNode) {
      return rootNode ? rootNode.height : 0;
    },
    getBalance(node) {
      if (!node) return 0;
      return (node.left ? node.left.height : 0) - (node.right ? node.right.height : 0);
    },
    getTraversals(rootNode) {
      const inorder = [];
      const level = [];

      const inFn = n => {
        if (!n) return;
        inFn(n.left);
        inorder.push(n.value);
        inFn(n.right);
      };
      inFn(rootNode);

      if (rootNode) {
        const q = [rootNode];
        for (let i = 0; i < q.length; i++) {
          const cur = q[i];
          level.push(cur.value);
          if (cur.left) q.push(cur.left);
          if (cur.right) q.push(cur.right);
        }
      }
      return { inorder, level };
    },
    formatSummary(rootNode) {
      const count = this.getCount(rootNode);
      const height = this.getHeight(rootNode);
      const { inorder, level } = this.getTraversals(rootNode);
      return {
        summary: `Size: ${count} | Height: ${height}`,
        elements: inorder.length ? `{${inorder.join(', ')}}` : '{}',
        size: String(count),
        height: String(height),
        level: level.length ? level.join(', ') : '-'
      };
    }
  };

  function makeMeta(opts = {}) {
    const highlights =
      opts.highlights instanceof Map
        ? new Map(opts.highlights)
        : new Map(opts.highlights || []);
    return {
      ...emptyAVLSetMeta(),
      ...opts,
      pathIds: [...(opts.pathIds || [])],
      unbalancedPathIds: [...(opts.unbalancedPathIds || [])],
      arrows: [...(opts.arrows || [])],
      processedIds: [...(opts.processedIds || [])],
      sequence: [...(opts.sequence || [])],
      sequenceHighlightLast: opts.sequenceHighlightLast !== false,
      highlights
    };
  }

  class AVLSet {
    constructor(initialRoot = null) {
      this.root = initialRoot;
    }

    clear() {
      this.root = null;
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

    rightRotate(y, wrap, recorder, fixedHighlights = []) {
      const x = y.left;
      const T2 = x.right;

      recorder.emit(wrap(y), {
        meta: makeMeta({
          highlights: [...fixedHighlights, [y.id, 'PIVOT'], [x.id, 'CHILD']],
          rotation: { pivotId: y.id, childId: x.id, dir: 'CW' }
        }),
        pause: true,
        text: `Right Rotation: ${y.value} moves down, ${x.value} moves up.`
      });

      const newY = new AVLSetNode(y.value, T2, y.right, y.id);
      return new AVLSetNode(x.value, x.left, newY, x.id);
    }

    leftRotate(x, wrap, recorder, fixedHighlights = []) {
      const y = x.right;
      const T2 = y.left;

      recorder.emit(wrap(x), {
        meta: makeMeta({
          highlights: [...fixedHighlights, [x.id, 'PIVOT'], [y.id, 'CHILD']],
          rotation: { pivotId: x.id, childId: y.id, dir: 'CCW' }
        }),
        pause: true,
        text: `Left Rotation: ${x.value} moves down, ${y.value} moves up.`
      });

      const newX = new AVLSetNode(x.value, x.left, T2, x.id);
      return new AVLSetNode(y.value, newX, y.right, y.id);
    }

    insert(value, recorder) {
      let insertedId = null;
      let updatedId = null;

      const _insert = (node, wrap, path) => {
        if (node) {
          const nextPath = [...path, node.id];
          recorder.emit(wrap(node), {
            meta: makeMeta({
              pathIds: nextPath,
              floating: { val: value, targetId: node.id, targetVal: node.value }
            }),
            text: `Comparing ${value} with ${node.value}...`
          });

          let cur;
          if (value < node.value) {
            if (!node.left) {
              recorder.emit(wrap(node), {
                meta: makeMeta({
                  pathIds: nextPath,
                  floating: { val: value, targetId: node.id, side: 'L', isNullTarget: true },
                  activeNull: { nodeId: node.id, side: 'L', colorKey: 'VISIT' }
                }),
                text: `Reached null link (Left of ${node.value})`
              });
            }
            const nextLeft = _insert(
              node.left,
              sub => (sub === node.left ? wrap(node) : wrap(new AVLSetNode(node.value, sub, node.right, node.id))),
              nextPath
            );
            if (nextLeft === node.left) return node;
            cur = new AVLSetNode(node.value, nextLeft, node.right, node.id);
          } else if (value > node.value) {
            if (!node.right) {
              recorder.emit(wrap(node), {
                meta: makeMeta({
                  pathIds: nextPath,
                  floating: { val: value, targetId: node.id, side: 'R', isNullTarget: true },
                  activeNull: { nodeId: node.id, side: 'R', colorKey: 'VISIT' }
                }),
                text: `Reached null link (Right of ${node.value})`
              });
            }
            const nextRight = _insert(
              node.right,
              sub => (sub === node.right ? wrap(node) : wrap(new AVLSetNode(node.value, node.left, sub, node.id))),
              nextPath
            );
            if (nextRight === node.right) return node;
            cur = new AVLSetNode(node.value, node.left, nextRight, node.id);
          } else {
            updatedId = node.id;
            const updatedNode = new AVLSetNode(value, node.left, node.right, node.id);
            recorder.emit(wrap(node), {
              meta: makeMeta({
                pathIds: nextPath,
                highlights: [[node.id, 'FOUND']]
              }),
              pause: true,
              text: `Element ${value} already exists in set. Updating in place...`
            });
            recorder.emit(wrap(updatedNode), {
              meta: makeMeta({
                pathIds: nextPath,
                highlights: [[node.id, 'NEW']]
              }),
              pause: true,
              text: `Updated element ${value} in place (structure unchanged).`
            });
            return updatedNode;
          }

          if (updatedId !== null) return cur;

          const balance = SetTreeUtils.getBalance(cur);
          const fixedNew = insertedId !== null ? [[insertedId, 'NEW']] : [];

          recorder.emit(wrap(cur), {
            meta: makeMeta({
              highlights: [...fixedNew, [cur.id, 'CHECK']]
            }),
            text: `Backtracking: Checking balance of ${cur.value} (BF: ${balance > 0 ? '+' + balance : balance})`
          });

          if (balance > 1 && cur.left && value < cur.left.value) {
            recorder.emit(wrap(cur), {
              meta: makeMeta({
                highlights: [...fixedNew, [cur.id, 'CHECK']],
                unbalancedPathIds: [cur.id, cur.left.id, cur.left.left.id]
              }),
              pause: true,
              text: `Unbalanced at ${cur.value}: Left-Left Case (Right Rotation)`
            });
            return this.rightRotate(cur, wrap, recorder, fixedNew);
          }

          if (balance < -1 && cur.right && value > cur.right.value) {
            recorder.emit(wrap(cur), {
              meta: makeMeta({
                highlights: [...fixedNew, [cur.id, 'CHECK']],
                unbalancedPathIds: [cur.id, cur.right.id, cur.right.right.id]
              }),
              pause: true,
              text: `Unbalanced at ${cur.value}: Right-Right Case (Left Rotation)`
            });
            return this.leftRotate(cur, wrap, recorder, fixedNew);
          }

          if (balance > 1 && cur.left && value > cur.left.value) {
            recorder.emit(wrap(cur), {
              meta: makeMeta({
                highlights: [...fixedNew, [cur.id, 'CHECK']],
                unbalancedPathIds: [cur.id, cur.left.id, cur.left.right.id]
              }),
              pause: true,
              text: `Unbalanced at ${cur.value}: Left-Right Case (Double Rotation)`
            });
            const rotatedLeft = this.leftRotate(
              cur.left,
              sub => wrap(new AVLSetNode(cur.value, sub, cur.right, cur.id)),
              recorder,
              fixedNew
            );
            const updatedCur = new AVLSetNode(cur.value, rotatedLeft, cur.right, cur.id);
            return this.rightRotate(updatedCur, wrap, recorder, fixedNew);
          }

          if (balance < -1 && cur.right && value < cur.right.value) {
            recorder.emit(wrap(cur), {
              meta: makeMeta({
                highlights: [...fixedNew, [cur.id, 'CHECK']],
                unbalancedPathIds: [cur.id, cur.right.id, cur.right.left.id]
              }),
              pause: true,
              text: `Unbalanced at ${cur.value}: Right-Left Case (Double Rotation)`
            });
            const rotatedRight = this.rightRotate(
              cur.right,
              sub => wrap(new AVLSetNode(cur.value, cur.left, sub, cur.id)),
              recorder,
              fixedNew
            );
            const updatedCur = new AVLSetNode(cur.value, cur.left, rotatedRight, cur.id);
            return this.leftRotate(updatedCur, wrap, recorder, fixedNew);
          }

          return cur;
        }

        const nn = new AVLSetNode(value);
        insertedId = nn.id;
        return nn;
      };

      const newRoot = _insert(this.root, sub => sub, []);

      if (updatedId !== null) {
        this.root = newRoot;
        recorder.emit(this.root, {
          meta: makeMeta(),
          text: `Updated ${value}. Ready.`
        });
        return 'updated';
      }

      if (insertedId === null) {
        recorder.emit(this.root, {
          meta: makeMeta(),
          text: `No changes made. Ready.`
        });
        return false;
      }

      this.root = newRoot;
      recorder.emit(this.root, {
        meta: makeMeta({ highlights: [[insertedId, 'NEW']] }),
        text: `Inserted ${value} into the set`
      });
      recorder.emit(this.root, { meta: makeMeta(), text: `Inserted ${value}. Ready.` });
      return 'inserted';
    }

    delete(value, recorder) {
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
            text: `Comparing ${val} with ${node.value}...`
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
              text: `${val} is not in the set (Left of ${node.value} is null)`
            });
          }
          const nextLeft = _delete(
            node.left,
            val,
            showSearch,
            sub => (sub === node.left ? wrap(node) : wrap(new AVLSetNode(node.value, sub, node.right, node.id))),
            nextPath,
            fixedHighlights
          );
          if (!found) return node;
          cur = new AVLSetNode(node.value, nextLeft, node.right, node.id);
        } else if (val > node.value) {
          if (showSearch && !node.right) {
            recorder.emit(wrap(node), {
              meta: makeMeta({
                pathIds: nextPath,
                highlights: fixedHighlights,
                activeNull: { nodeId: node.id, side: 'R', colorKey: 'DELETE' }
              }),
              pause: true,
              text: `${val} is not in the set (Right of ${node.value} is null)`
            });
          }
          const nextRight = _delete(
            node.right,
            val,
            showSearch,
            sub => (sub === node.right ? wrap(node) : wrap(new AVLSetNode(node.value, node.left, sub, node.id))),
            nextPath,
            fixedHighlights
          );
          if (!found) return node;
          cur = new AVLSetNode(node.value, node.left, nextRight, node.id);
        } else {
          found = true;

          if (!node.left || !node.right) {
            recorder.emit(wrap(node), {
              meta: makeMeta({
                pathIds: showSearch ? nextPath : [],
                highlights: [...fixedHighlights, [node.id, 'DELETE']]
              }),
              pause: true,
              text: `Deleting ${node.value} from set`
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
              text: `Finding in-order successor of ${node.value}...`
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
                text: `Visiting: ${temp.value}`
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
              text: `Successor ${temp.value} found (Left is null)`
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
              text: `Successor ${temp.value} replaces ${node.value}`
            });

            const replacedNode = new AVLSetNode(temp.value, node.left, node.right, node.id);
            recorder.emit(wrap(replacedNode), {
              meta: makeMeta({
                pathIds: succPath,
                highlights: [
                  [node.id, 'NEW'],
                  [temp.id, 'PIVOT']
                ],
                transfer: { from: temp.id, to: node.id, val: temp.value }
              }),
              text: `Value replaced with ${temp.value}`
            });

            const nextRight = _delete(
              replacedNode.right,
              temp.value,
              false,
              sub =>
                sub === replacedNode.right
                  ? wrap(replacedNode)
                  : wrap(new AVLSetNode(replacedNode.value, replacedNode.left, sub, replacedNode.id)),
              nextPath,
              [[node.id, 'NEW']]
            );
            cur = new AVLSetNode(replacedNode.value, replacedNode.left, nextRight, replacedNode.id);
          }
        }

        if (!cur) return null;

        const balance = SetTreeUtils.getBalance(cur);
        recorder.emit(wrap(cur), {
          meta: makeMeta({
            highlights: [...fixedHighlights, [cur.id, 'CHECK']]
          }),
          text: `Backtracking: Checking balance of ${cur.value} (BF: ${balance > 0 ? '+' + balance : balance})`
        });

        if (balance > 1 && cur.left && SetTreeUtils.getBalance(cur.left) >= 0) {
          const grandchild = cur.left.left ? cur.left.left : cur.left.right;
          recorder.emit(wrap(cur), {
            meta: makeMeta({
              highlights: [...fixedHighlights, [cur.id, 'CHECK']],
              unbalancedPathIds: [cur.id, cur.left.id, grandchild ? grandchild.id : cur.left.id]
            }),
            pause: true,
            text: `Unbalanced at ${cur.value}: Left-Left Case (Right Rotation)`
          });
          return this.rightRotate(cur, wrap, recorder, fixedHighlights);
        }

        if (balance > 1 && cur.left && SetTreeUtils.getBalance(cur.left) < 0) {
          recorder.emit(wrap(cur), {
            meta: makeMeta({
              highlights: [...fixedHighlights, [cur.id, 'CHECK']],
              unbalancedPathIds: [cur.id, cur.left.id, cur.left.right.id]
            }),
            pause: true,
            text: `Unbalanced at ${cur.value}: Left-Right Case (Double Rotation)`
          });
          const rotatedLeft = this.leftRotate(
            cur.left,
            sub => wrap(new AVLSetNode(cur.value, sub, cur.right, cur.id)),
            recorder,
            fixedHighlights
          );
          const updatedCur = new AVLSetNode(cur.value, rotatedLeft, cur.right, cur.id);
          return this.rightRotate(updatedCur, wrap, recorder, fixedHighlights);
        }

        if (balance < -1 && cur.right && SetTreeUtils.getBalance(cur.right) <= 0) {
          const grandchild = cur.right.right ? cur.right.right : cur.right.left;
          recorder.emit(wrap(cur), {
            meta: makeMeta({
              highlights: [...fixedHighlights, [cur.id, 'CHECK']],
              unbalancedPathIds: [cur.id, cur.right.id, grandchild ? grandchild.id : cur.right.id]
            }),
            pause: true,
            text: `Unbalanced at ${cur.value}: Right-Right Case (Left Rotation)`
          });
          return this.leftRotate(cur, wrap, recorder, fixedHighlights);
        }

        if (balance < -1 && cur.right && SetTreeUtils.getBalance(cur.right) > 0) {
          recorder.emit(wrap(cur), {
            meta: makeMeta({
              highlights: [...fixedHighlights, [cur.id, 'CHECK']],
              unbalancedPathIds: [cur.id, cur.right.id, cur.right.left.id]
            }),
            pause: true,
            text: `Unbalanced at ${cur.value}: Right-Left Case (Double Rotation)`
          });
          const rotatedRight = this.rightRotate(
            cur.right,
            sub => wrap(new AVLSetNode(cur.value, cur.left, sub, cur.id)),
            recorder,
            fixedHighlights
          );
          const updatedCur = new AVLSetNode(cur.value, cur.left, rotatedRight, cur.id);
          return this.leftRotate(updatedCur, wrap, recorder, fixedHighlights);
        }

        return cur;
      };

      const newRoot = _delete(this.root, value, true, sub => sub, []);

      if (!found) {
        recorder.emit(this.root, { meta: makeMeta(), text: `${value} is not in the set.` });
        return false;
      }

      this.root = newRoot;
      recorder.emit(this.root, { meta: makeMeta(), text: `Deleted ${value} from set` });
      recorder.emit(this.root, { meta: makeMeta(), text: `Deleted ${value}. Ready.` });
      return true;
    }

    contains(value, recorder) {
      let current = this.root;
      let found = false;
      const path = [];

      if (!current) {
        recorder.emit(null, { meta: makeMeta(), pause: true, text: `Set is empty; Contains(${value}) -> false.` });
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
          text: isMatch ? `Contains(${value}) -> true!` : `Comparing ${value} with ${current.value}...`,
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
              text: `${value} not in set (Left of ${current.value} is null)`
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
              text: `${value} not in set (Right of ${current.value} is null)`
            });
          }
          current = current.right;
        }
      }

      recorder.emit(this.root, {
        meta: makeMeta(),
        text: found ? `Contains(${value}) -> true. Ready.` : `Contains(${value}) -> false. Ready.`
      });
      return found;
    }

    minimum(recorder) {
      let cur = this.root;
      const pathIds = [];
      if (!cur) {
        this.emitStep(recorder, new Map(), [], 'Set is empty; no minimum.');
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
        `Minimum element in set is ${cur.value}`
      );
      this.emitStep(recorder, new Map(), [], `Minimum() -> ${cur.value}. Ready.`, { pause: false });
      return cur.value;
    }

    maximum(recorder) {
      let cur = this.root;
      const pathIds = [];
      if (!cur) {
        this.emitStep(recorder, new Map(), [], 'Set is empty; no maximum.');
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
        `Maximum element in set is ${cur.value}`
      );
      this.emitStep(recorder, new Map(), [], `Maximum() -> ${cur.value}. Ready.`, { pause: false });
      return cur.value;
    }

    iterate(recorder) {
      if (!this.root) {
        this.emitStep(recorder, new Map(), [], 'Set is empty; iterator yields {}.');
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
          `Yielded ${node.value} -> Set sequence: {${sequence.join(', ')}}`,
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
        `In-Order iterator complete: {${sequence.join(', ')}}`,
        { processedIds, sequence, sequenceHighlightLast: false, pause: true }
      );
      this.emitStep(recorder, new Map(), [], 'Ready.', { processedIds: [], sequence: [], pause: false });
      return sequence;
    }
  }

  avlset.emptyAVLSetMeta = emptyAVLSetMeta;
  avlset.AVLSetNode = AVLSetNode;
  avlset.SetTreeUtils = SetTreeUtils;
  avlset.AVLSet = AVLSet;
})(globalThis);
