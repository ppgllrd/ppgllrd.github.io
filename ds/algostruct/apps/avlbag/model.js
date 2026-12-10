(function (root) {
  const AlgoStruct = (root.AlgoStruct = root.AlgoStruct || {});
  const domains = (AlgoStruct.domains = AlgoStruct.domains || {});
  const avlbag = (domains.avlbag = domains.avlbag || {});

  function emptyAVLBagMeta() {
    return {
      highlights: new Map(),
      pathIds: [],
      unbalancedPathIds: [],
      flashCountIds: [],
      floating: null,
      activeNull: null,
      rotation: null,
      arrows: [],
      transfer: null
    };
  }

  function makeMeta(opts = {}) {
    const highlights =
      opts.highlights instanceof Map
        ? new Map(opts.highlights)
        : new Map(opts.highlights || []);
    return {
      ...emptyAVLBagMeta(),
      ...opts,
      pathIds: [...(opts.pathIds || [])],
      unbalancedPathIds: [...(opts.unbalancedPathIds || [])],
      flashCountIds: [...(opts.flashCountIds || [])],
      arrows: [...(opts.arrows || [])],
      highlights
    };
  }

  class AVLBagNode {
    static nextId = 0;

    constructor(elem, count = 1, left = null, right = null, id = AVLBagNode.nextId++) {
      this.elem = elem;
      this.count = Math.max(1, Number(count) || 1);
      this.left = left;
      this.right = right;
      this.height = 1 + Math.max(left ? left.height : 0, right ? right.height : 0);
      this.id = id;
      Object.freeze(this);
    }
  }

  const TreeUtils = {
    getDistinctCount(rootNode) {
      if (!rootNode) return 0;
      return 1 + this.getDistinctCount(rootNode.left) + this.getDistinctCount(rootNode.right);
    },
    getTotalSize(rootNode) {
      if (!rootNode) return 0;
      return rootNode.count + this.getTotalSize(rootNode.left) + this.getTotalSize(rootNode.right);
    },
    getHeight(rootNode) {
      return rootNode ? rootNode.height : 0;
    },
    getBalance(node) {
      if (!node) return 0;
      return (node.left ? node.left.height : 0) - (node.right ? node.right.height : 0);
    },
    getBagViews(rootNode) {
      const distinct = [];
      const multiplicities = [];
      const expanded = [];
      const level = [];

      const inFn = n => {
        if (!n) return;
        inFn(n.left);
        distinct.push(n.elem);
        multiplicities.push(`${n.elem} (×${n.count})`);
        for (let i = 0; i < n.count; i++) expanded.push(n.elem);
        inFn(n.right);
      };
      inFn(rootNode);

      if (rootNode) {
        const q = [rootNode];
        for (let i = 0; i < q.length; i++) {
          const cur = q[i];
          level.push(`${cur.elem}(×${cur.count})`);
          if (cur.left) q.push(cur.left);
          if (cur.right) q.push(cur.right);
        }
      }
      return { distinct, multiplicities, expanded, level };
    },
    formatSummary(rootNode) {
      const total = this.getTotalSize(rootNode);
      const distinctCount = this.getDistinctCount(rootNode);
      const height = this.getHeight(rootNode);
      const { expanded, multiplicities, level } = this.getBagViews(rootNode);
      return {
        summary: `Size: ${total} · Distinct: ${distinctCount} | Height: ${height}`,
        elements: expanded.length ? expanded.join(', ') : '∅',
        multiplicities: multiplicities.length ? multiplicities.join(', ') : '∅',
        size: String(total),
        level: level.length ? `[${level.join(', ')}]` : '[]'
      };
    }
  };

  class AVLBag {
    constructor(initialRoot = null) {
      this.root = initialRoot;
    }

    clear() {
      this.root = null;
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
        text: `Right Rotation: ${y.elem} moves down, ${x.elem} moves up.`
      });

      const newY = new AVLBagNode(y.elem, y.count, T2, y.right, y.id);
      return new AVLBagNode(x.elem, x.count, x.left, newY, x.id);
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
        text: `Left Rotation: ${x.elem} moves down, ${y.elem} moves up.`
      });

      const newX = new AVLBagNode(x.elem, x.count, x.left, T2, x.id);
      return new AVLBagNode(y.elem, y.count, newX, y.right, y.id);
    }

    insert(elem, recorder) {
      let insertedId = null;
      let incrementedId = null;

      const _insert = (node, wrap, path) => {
        if (node) {
          const nextPath = [...path, node.id];
          recorder.emit(wrap(node), {
            meta: makeMeta({
              pathIds: nextPath,
              floating: { elem, targetId: node.id, targetElem: node.elem }
            }),
            text: `Comparing ${elem} with ${node.elem}...`
          });

          let cur;
          if (elem < node.elem) {
            if (!node.left) {
              recorder.emit(wrap(node), {
                meta: makeMeta({
                  pathIds: nextPath,
                  floating: { elem, targetId: node.id, side: 'L', isNullTarget: true },
                  activeNull: { nodeId: node.id, side: 'L', colorKey: 'VISIT' }
                }),
                text: `Reached null link (Left of ${node.elem})`
              });
            }
            const nextLeft = _insert(
              node.left,
              sub =>
                sub === node.left
                  ? wrap(node)
                  : wrap(new AVLBagNode(node.elem, node.count, sub, node.right, node.id)),
              nextPath
            );
            if (nextLeft === node.left) return node;
            cur = new AVLBagNode(node.elem, node.count, nextLeft, node.right, node.id);
          } else if (elem > node.elem) {
            if (!node.right) {
              recorder.emit(wrap(node), {
                meta: makeMeta({
                  pathIds: nextPath,
                  floating: { elem, targetId: node.id, side: 'R', isNullTarget: true },
                  activeNull: { nodeId: node.id, side: 'R', colorKey: 'VISIT' }
                }),
                text: `Reached null link (Right of ${node.elem})`
              });
            }
            const nextRight = _insert(
              node.right,
              sub =>
                sub === node.right
                  ? wrap(node)
                  : wrap(new AVLBagNode(node.elem, node.count, node.left, sub, node.id)),
              nextPath
            );
            if (nextRight === node.right) return node;
            cur = new AVLBagNode(node.elem, node.count, node.left, nextRight, node.id);
          } else {
            incrementedId = node.id;
            const nextCount = node.count + 1;
            const updatedNode = new AVLBagNode(node.elem, nextCount, node.left, node.right, node.id);
            recorder.emit(wrap(updatedNode), {
              meta: makeMeta({
                pathIds: nextPath,
                highlights: [[node.id, 'NEW']],
                flashCountIds: [node.id]
              }),
              pause: true,
              text: `${elem} already present: incremented occurrences (${node.count} → ${nextCount}).`
            });
            return updatedNode;
          }

          if (incrementedId !== null) return cur;

          const balance = TreeUtils.getBalance(cur);
          const fixedNew = insertedId !== null ? [[insertedId, 'NEW']] : [];

          recorder.emit(wrap(cur), {
            meta: makeMeta({
              highlights: [...fixedNew, [cur.id, 'CHECK']]
            }),
            text: `Backtracking: Checking balance of ${cur.elem} (BF: ${balance > 0 ? '+' + balance : balance})`
          });

          if (balance > 1 && cur.left && elem < cur.left.elem) {
            recorder.emit(wrap(cur), {
              meta: makeMeta({
                highlights: [...fixedNew, [cur.id, 'CHECK']],
                unbalancedPathIds: [cur.id, cur.left.id, cur.left.left.id]
              }),
              pause: true,
              text: `Unbalanced at ${cur.elem}: Left-Left Case (Right Rotation)`
            });
            return this.rightRotate(cur, wrap, recorder, fixedNew);
          }

          if (balance < -1 && cur.right && elem > cur.right.elem) {
            recorder.emit(wrap(cur), {
              meta: makeMeta({
                highlights: [...fixedNew, [cur.id, 'CHECK']],
                unbalancedPathIds: [cur.id, cur.right.id, cur.right.right.id]
              }),
              pause: true,
              text: `Unbalanced at ${cur.elem}: Right-Right Case (Left Rotation)`
            });
            return this.leftRotate(cur, wrap, recorder, fixedNew);
          }

          if (balance > 1 && cur.left && elem > cur.left.elem) {
            recorder.emit(wrap(cur), {
              meta: makeMeta({
                highlights: [...fixedNew, [cur.id, 'CHECK']],
                unbalancedPathIds: [cur.id, cur.left.id, cur.left.right.id]
              }),
              pause: true,
              text: `Unbalanced at ${cur.elem}: Left-Right Case (Double Rotation)`
            });
            const rotatedLeft = this.leftRotate(
              cur.left,
              sub => wrap(new AVLBagNode(cur.elem, cur.count, sub, cur.right, cur.id)),
              recorder,
              fixedNew
            );
            const updatedCur = new AVLBagNode(cur.elem, cur.count, rotatedLeft, cur.right, cur.id);
            return this.rightRotate(updatedCur, wrap, recorder, fixedNew);
          }

          if (balance < -1 && cur.right && elem < cur.right.elem) {
            recorder.emit(wrap(cur), {
              meta: makeMeta({
                highlights: [...fixedNew, [cur.id, 'CHECK']],
                unbalancedPathIds: [cur.id, cur.right.id, cur.right.left.id]
              }),
              pause: true,
              text: `Unbalanced at ${cur.elem}: Right-Left Case (Double Rotation)`
            });
            const rotatedRight = this.rightRotate(
              cur.right,
              sub => wrap(new AVLBagNode(cur.elem, cur.count, cur.left, sub, cur.id)),
              recorder,
              fixedNew
            );
            const updatedCur = new AVLBagNode(cur.elem, cur.count, cur.left, rotatedRight, cur.id);
            return this.leftRotate(updatedCur, wrap, recorder, fixedNew);
          }

          return cur;
        }

        const nn = new AVLBagNode(elem, 1);
        insertedId = nn.id;
        return nn;
      };

      const newRoot = _insert(this.root, sub => sub, []);
      this.root = newRoot;

      if (incrementedId !== null) {
        recorder.emit(this.root, {
          meta: makeMeta(),
          text: `Incremented occurrences of ${elem}. Ready.`
        });
        return 'incremented';
      }

      recorder.emit(this.root, {
        meta: makeMeta({
          highlights: [[insertedId, 'NEW']],
          flashCountIds: [insertedId]
        }),
        text: `Inserted ${elem} (×1)`
      });
      recorder.emit(this.root, {
        meta: makeMeta(),
        text: `Inserted ${elem} (×1). Ready.`
      });
      return 'inserted';
    }

    delete(elem, recorder) {
      let found = false;
      let decrementedOnly = false;

      const _delete = (node, x, showSearch, wrap, path, fixedHighlights = [], forceRemove = false) => {
        if (!node) return node;

        const nextPath = [...path, node.id];
        if (showSearch) {
          recorder.emit(wrap(node), {
            meta: makeMeta({
              pathIds: nextPath,
              highlights: [...fixedHighlights, [node.id, 'VISIT']],
              floating: { elem: x, targetId: node.id, targetElem: node.elem, pillOnly: true }
            }),
            text: `Comparing ${x} with ${node.elem}...`
          });
        }

        let cur = node;

        if (x < node.elem) {
          if (showSearch && !node.left) {
            recorder.emit(wrap(node), {
              meta: makeMeta({
                pathIds: nextPath,
                highlights: fixedHighlights,
                activeNull: { nodeId: node.id, side: 'L', colorKey: 'DELETE' }
              }),
              pause: true,
              text: `${x} not found (Left of ${node.elem} is null)`
            });
          }
          const nextLeft = _delete(
            node.left,
            x,
            showSearch,
            sub =>
              sub === node.left
                ? wrap(node)
                : wrap(new AVLBagNode(node.elem, node.count, sub, node.right, node.id)),
            nextPath,
            fixedHighlights,
            forceRemove
          );
          if (!found) return node;
          cur = new AVLBagNode(node.elem, node.count, nextLeft, node.right, node.id);
        } else if (x > node.elem) {
          if (showSearch && !node.right) {
            recorder.emit(wrap(node), {
              meta: makeMeta({
                pathIds: nextPath,
                highlights: fixedHighlights,
                activeNull: { nodeId: node.id, side: 'R', colorKey: 'DELETE' }
              }),
              pause: true,
              text: `${x} not found (Right of ${node.elem} is null)`
            });
          }
          const nextRight = _delete(
            node.right,
            x,
            showSearch,
            sub =>
              sub === node.right
                ? wrap(node)
                : wrap(new AVLBagNode(node.elem, node.count, node.left, sub, node.id)),
            nextPath,
            fixedHighlights,
            forceRemove
          );
          if (!found) return node;
          cur = new AVLBagNode(node.elem, node.count, node.left, nextRight, node.id);
        } else {
          found = true;

          if (!forceRemove && node.count > 1) {
            decrementedOnly = true;
            const nextCount = node.count - 1;
            const updatedNode = new AVLBagNode(node.elem, nextCount, node.left, node.right, node.id);
            recorder.emit(wrap(updatedNode), {
              meta: makeMeta({
                pathIds: nextPath,
                highlights: [...fixedHighlights, [node.id, 'DELETE']],
                flashCountIds: [node.id]
              }),
              pause: true,
              text: `Decremented occurrences of ${node.elem} (${node.count} → ${nextCount}).`
            });
            return updatedNode;
          }

          if (!node.left || !node.right) {
            recorder.emit(wrap(node), {
              meta: makeMeta({
                pathIds: showSearch ? nextPath : [],
                highlights: [...fixedHighlights, [node.id, 'DELETE']]
              }),
              pause: true,
              text: `Deleting node ${node.elem} (×${node.count})`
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
              text: `Finding inorder successor of ${node.elem}...`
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
                text: `Visiting: ${temp.elem} (×${temp.count})`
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
              text: `Successor ${temp.elem} (×${temp.count}) found (Left is null)`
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
              text: `Successor ${temp.elem} (×${temp.count}) replaces ${node.elem} (×${node.count})`
            });

            const replacedNode = new AVLBagNode(temp.elem, temp.count, node.left, node.right, node.id);
            recorder.emit(wrap(replacedNode), {
              meta: makeMeta({
                pathIds: succPath,
                highlights: [
                  [node.id, 'NEW'],
                  [temp.id, 'PIVOT']
                ],
                flashCountIds: [node.id],
                transfer: { from: temp.id, to: node.id, label: `${temp.elem} (×${temp.count})` }
              }),
              text: `Node replaced with ${temp.elem} (×${temp.count})`
            });

            const nextRight = _delete(
              replacedNode.right,
              temp.elem,
              false,
              sub =>
                sub === replacedNode.right
                  ? wrap(replacedNode)
                  : wrap(
                      new AVLBagNode(
                        replacedNode.elem,
                        replacedNode.count,
                        replacedNode.left,
                        sub,
                        replacedNode.id
                      )
                    ),
              nextPath,
              [[node.id, 'NEW']],
              true
            );
            cur = new AVLBagNode(
              replacedNode.elem,
              replacedNode.count,
              replacedNode.left,
              nextRight,
              replacedNode.id
            );
          }
        }

        if (decrementedOnly || !cur) return cur;

        const balance = TreeUtils.getBalance(cur);
        recorder.emit(wrap(cur), {
          meta: makeMeta({
            highlights: [...fixedHighlights, [cur.id, 'CHECK']]
          }),
          text: `Backtracking: Checking balance of ${cur.elem} (BF: ${balance > 0 ? '+' + balance : balance})`
        });

        if (balance > 1 && cur.left && TreeUtils.getBalance(cur.left) >= 0) {
          const grandchild = cur.left.left ? cur.left.left : cur.left.right;
          recorder.emit(wrap(cur), {
            meta: makeMeta({
              highlights: [...fixedHighlights, [cur.id, 'CHECK']],
              unbalancedPathIds: [cur.id, cur.left.id, grandchild ? grandchild.id : cur.left.id]
            }),
            pause: true,
            text: `Unbalanced at ${cur.elem}: Left-Left Case (Right Rotation)`
          });
          return this.rightRotate(cur, wrap, recorder, fixedHighlights);
        }

        if (balance > 1 && cur.left && TreeUtils.getBalance(cur.left) < 0) {
          recorder.emit(wrap(cur), {
            meta: makeMeta({
              highlights: [...fixedHighlights, [cur.id, 'CHECK']],
              unbalancedPathIds: [cur.id, cur.left.id, cur.left.right.id]
            }),
            pause: true,
            text: `Unbalanced at ${cur.elem}: Left-Right Case (Double Rotation)`
          });
          const rotatedLeft = this.leftRotate(
            cur.left,
            sub => wrap(new AVLBagNode(cur.elem, cur.count, sub, cur.right, cur.id)),
            recorder,
            fixedHighlights
          );
          const updatedCur = new AVLBagNode(cur.elem, cur.count, rotatedLeft, cur.right, cur.id);
          return this.rightRotate(updatedCur, wrap, recorder, fixedHighlights);
        }

        if (balance < -1 && cur.right && TreeUtils.getBalance(cur.right) <= 0) {
          const grandchild = cur.right.right ? cur.right.right : cur.right.left;
          recorder.emit(wrap(cur), {
            meta: makeMeta({
              highlights: [...fixedHighlights, [cur.id, 'CHECK']],
              unbalancedPathIds: [cur.id, cur.right.id, grandchild ? grandchild.id : cur.right.id]
            }),
            pause: true,
            text: `Unbalanced at ${cur.elem}: Right-Right Case (Left Rotation)`
          });
          return this.leftRotate(cur, wrap, recorder, fixedHighlights);
        }

        if (balance < -1 && cur.right && TreeUtils.getBalance(cur.right) > 0) {
          recorder.emit(wrap(cur), {
            meta: makeMeta({
              highlights: [...fixedHighlights, [cur.id, 'CHECK']],
              unbalancedPathIds: [cur.id, cur.right.id, cur.right.left.id]
            }),
            pause: true,
            text: `Unbalanced at ${cur.elem}: Right-Left Case (Double Rotation)`
          });
          const rotatedRight = this.rightRotate(
            cur.right,
            sub => wrap(new AVLBagNode(cur.elem, cur.count, cur.left, sub, cur.id)),
            recorder,
            fixedHighlights
          );
          const updatedCur = new AVLBagNode(cur.elem, cur.count, cur.left, rotatedRight, cur.id);
          return this.leftRotate(updatedCur, wrap, recorder, fixedHighlights);
        }

        return cur;
      };

      const newRoot = _delete(this.root, elem, true, sub => sub, []);

      if (!found) {
        recorder.emit(this.root, { meta: makeMeta(), text: `Element ${elem} not found.` });
        return false;
      }

      this.root = newRoot;
      if (decrementedOnly) {
        recorder.emit(this.root, { meta: makeMeta(), text: `Decremented ${elem}. Ready.` });
        return 'decremented';
      }

      recorder.emit(this.root, { meta: makeMeta(), text: `Removed node ${elem}` });
      recorder.emit(this.root, { meta: makeMeta(), text: `Removed node ${elem}. Ready.` });
      return 'removed';
    }

    occurrences(elem, recorder) {
      let current = this.root;
      let foundNode = null;
      const path = [];

      if (!current) {
        recorder.emit(null, {
          meta: makeMeta(),
          pause: true,
          text: `Bag is empty → occurrences(${elem}) = 0`
        });
        return 0;
      }

      while (current) {
        path.push(current.id);
        const isMatch = current.elem === elem;

        recorder.emit(this.root, {
          meta: makeMeta({
            pathIds: path,
            highlights: [[current.id, isMatch ? 'FOUND' : 'VISIT']],
            flashCountIds: isMatch ? [current.id] : [],
            floating: { elem, targetId: current.id, targetElem: current.elem, pillOnly: true }
          }),
          text: isMatch
            ? `occurrences(${elem}) = ${current.count}`
            : `Comparing ${elem} with ${current.elem}...`,
          pause: isMatch
        });

        if (isMatch) {
          foundNode = current;
          break;
        } else if (elem < current.elem) {
          if (!current.left) {
            recorder.emit(this.root, {
              meta: makeMeta({
                pathIds: path,
                activeNull: { nodeId: current.id, side: 'L', colorKey: 'DELETE' }
              }),
              pause: true,
              text: `${elem} not found (Left of ${current.elem} is null) → occurrences(${elem}) = 0`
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
              text: `${elem} not found (Right of ${current.elem} is null) → occurrences(${elem}) = 0`
            });
          }
          current = current.right;
        }
      }

      const resultCount = foundNode ? foundNode.count : 0;
      recorder.emit(this.root, {
        meta: makeMeta(),
        text: `occurrences(${elem}) = ${resultCount}. Ready.`
      });
      return resultCount;
    }

    findExtreme(side, recorder) {
      const isMin = side === 'L';
      const opName = isMin ? 'minimum()' : 'maximum()';

      if (!this.root) {
        recorder.emit(null, {
          meta: makeMeta(),
          pause: true,
          text: `Bag is empty: ${opName} throws NoSuchElementException.`
        });
        return null;
      }

      let current = this.root;
      const path = [current.id];

      while (isMin ? current.left : current.right) {
        recorder.emit(this.root, {
          meta: makeMeta({
            pathIds: path,
            highlights: [[current.id, 'VISIT']]
          }),
          text: `${opName}: traversing ${isMin ? 'left' : 'right'} from ${current.elem}...`
        });
        current = isMin ? current.left : current.right;
        path.push(current.id);
      }

      recorder.emit(this.root, {
        meta: makeMeta({
          pathIds: path,
          highlights: [[current.id, 'FOUND']],
          activeNull: { nodeId: current.id, side, colorKey: 'VISIT' }
        }),
        pause: true,
        text: `${opName} = ${current.elem} (×${current.count})`
      });

      recorder.emit(this.root, {
        meta: makeMeta(),
        text: `${opName} = ${current.elem} (×${current.count}). Ready.`
      });
      return current;
    }
  }

  avlbag.emptyAVLBagMeta = emptyAVLBagMeta;
  avlbag.makeMeta = makeMeta;
  avlbag.AVLBagNode = AVLBagNode;
  avlbag.TreeUtils = TreeUtils;
  avlbag.AVLBag = AVLBag;
})(globalThis);
