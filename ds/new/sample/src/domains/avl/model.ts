import { TraceRecorder } from '../../core/trace';

export type AVLHighlightKey = 'DEFAULT' | 'NEW' | 'VISIT' | 'PIVOT' | 'CHILD' | 'FOUND' | 'DELETE' | 'CHECK' | 'PROCESSED';

export interface AVLTraceMeta extends Record<string, unknown> {
  highlights: Map<number, AVLHighlightKey>;
  pathIds: number[];
  unbalancedPathIds: number[];
  floating: {
    val: number;
    entryValue?: string;
    targetId: number;
    targetVal?: number;
    side?: 'L' | 'R';
    isNullTarget?: boolean;
    pillOnly?: boolean;
  } | null;
  activeNull: {
    nodeId: number;
    side: 'L' | 'R';
    colorKey: AVLHighlightKey;
  } | null;
  rotation: {
    pivotId: number;
    childId: number;
    dir: 'CW' | 'CCW';
  } | null;
  arrows: Array<{ from: number; to: number }>;
  transfer: { from: number; to: number; val: number; label?: string } | null;
  sequence?: number[] | null;
}

export function emptyAVLMeta(): AVLTraceMeta {
  return {
    highlights: new Map(),
    pathIds: [],
    unbalancedPathIds: [],
    floating: null,
    activeNull: null,
    rotation: null,
    arrows: [],
    transfer: null
  };
}

export class AVLNode {
  static nextId = 0;
  public readonly value: number;
  public readonly entryValue?: string;
  public readonly left: AVLNode | null;
  public readonly right: AVLNode | null;
  public readonly height: number;
  public readonly id: number;

  constructor(value: number, left: AVLNode | null = null, right: AVLNode | null = null, id = AVLNode.nextId++) {
    this.value = value;
    this.left = left;
    this.right = right;
    this.height = 1 + Math.max(left ? left.height : 0, right ? right.height : 0);
    this.id = id;
    Object.freeze(this);
  }
}

export const TreeUtils = {
  getCount(root: AVLNode | null): number {
    if (!root) return 0;
    return 1 + this.getCount(root.left) + this.getCount(root.right);
  },
  getHeight(root: AVLNode | null): number {
    return root ? root.height : 0;
  },
  getBalance(node: AVLNode | null): number {
    if (!node) return 0;
    return (node.left ? node.left.height : 0) - (node.right ? node.right.height : 0);
  },
  getTraversals(root: AVLNode | null) {
    const inorder: number[] = [];
    const preorder: number[] = [];
    const postorder: number[] = [];
    const level: number[] = [];

    const inFn = (n: AVLNode | null) => {
      if (!n) return;
      inFn(n.left);
      inorder.push(n.value);
      inFn(n.right);
    };
    const preFn = (n: AVLNode | null) => {
      if (!n) return;
      preorder.push(n.value);
      preFn(n.left);
      preFn(n.right);
    };
    const postFn = (n: AVLNode | null) => {
      if (!n) return;
      postFn(n.left);
      postFn(n.right);
      postorder.push(n.value);
    };

    inFn(root);
    preFn(root);
    postFn(root);

    if (root) {
      const q: AVLNode[] = [root];
      for (let i = 0; i < q.length; i++) {
        const cur = q[i];
        level.push(cur.value);
        if (cur.left) q.push(cur.left);
        if (cur.right) q.push(cur.right);
      }
    }
    return { inorder, preorder, postorder, level };
  },
  formatSummary(root: AVLNode | null) {
    const count = this.getCount(root);
    const height = this.getHeight(root);
    const { inorder, preorder, postorder, level } = this.getTraversals(root);
    return {
      summary: `Nodes: ${count} | Height: ${height}`,
      inorder: inorder.length ? inorder.join(', ') : '-',
      preorder: preorder.length ? preorder.join(', ') : '-',
      postorder: postorder.length ? postorder.join(', ') : '-',
      level: level.length ? level.join(', ') : '-'
    };
  }
};

type TraceLike = {
  emit: (
    state: AVLNode | null,
    opts?: { meta?: AVLTraceMeta; text?: string; pause?: boolean }
  ) => void;
};

function makeMeta(
  opts: Partial<Omit<AVLTraceMeta, 'highlights'>> & {
    highlights?: Map<number, AVLHighlightKey> | Array<[number, AVLHighlightKey]>;
  } = {}
): AVLTraceMeta {
  const highlights =
    opts.highlights instanceof Map
      ? new Map(opts.highlights)
      : new Map(opts.highlights || []);
  return {
    ...emptyAVLMeta(),
    ...opts,
    highlights
  };
}

export class AVLTree {
  public root: AVLNode | null = null;

  constructor(initialRoot: AVLNode | null = null) {
    this.root = initialRoot;
  }

  clear(): void {
    this.root = null;
  }

  private rightRotate(
    y: AVLNode,
    wrap: (n: AVLNode | null) => AVLNode | null,
    recorder: TraceLike,
    fixedHighlights: Array<[number, AVLHighlightKey]> = []
  ): AVLNode {
    const x = y.left!;
    const T2 = x.right;

    recorder.emit(wrap(y), {
      meta: makeMeta({
        highlights: [...fixedHighlights, [y.id, 'PIVOT'], [x.id, 'CHILD']],
        rotation: { pivotId: y.id, childId: x.id, dir: 'CW' }
      }),
      pause: true,
      text: `Right Rotation: ${y.value} moves down, ${x.value} moves up.`
    });

    const newY = new AVLNode(y.value, T2, y.right, y.id);
    return new AVLNode(x.value, x.left, newY, x.id);
  }

  private leftRotate(
    x: AVLNode,
    wrap: (n: AVLNode | null) => AVLNode | null,
    recorder: TraceLike,
    fixedHighlights: Array<[number, AVLHighlightKey]> = []
  ): AVLNode {
    const y = x.right!;
    const T2 = y.left;

    recorder.emit(wrap(x), {
      meta: makeMeta({
        highlights: [...fixedHighlights, [x.id, 'PIVOT'], [y.id, 'CHILD']],
        rotation: { pivotId: x.id, childId: y.id, dir: 'CCW' }
      }),
      pause: true,
      text: `Left Rotation: ${x.value} moves down, ${y.value} moves up.`
    });

    const newX = new AVLNode(x.value, x.left, T2, x.id);
    return new AVLNode(y.value, newX, y.right, y.id);
  }

  insert(value: number, recorder: TraceLike): boolean {
    let insertedId: number | null = null;

    const _insert = (
      node: AVLNode | null,
      wrap: (n: AVLNode | null) => AVLNode | null,
      path: number[]
    ): AVLNode | null => {
      if (node) {
        const nextPath = [...path, node.id];
        recorder.emit(wrap(node), {
          meta: makeMeta({
            pathIds: nextPath,
            floating: { val: value, targetId: node.id, targetVal: node.value }
          }),
          text: `Comparing ${value} with ${node.value}...`
        });

        let cur: AVLNode;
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
            sub => (sub === node.left ? wrap(node) : wrap(new AVLNode(node.value, sub, node.right, node.id))),
            nextPath
          );
          if (nextLeft === node.left) return node;
          cur = new AVLNode(node.value, nextLeft, node.right, node.id);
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
            sub => (sub === node.right ? wrap(node) : wrap(new AVLNode(node.value, node.left, sub, node.id))),
            nextPath
          );
          if (nextRight === node.right) return node;
          cur = new AVLNode(node.value, node.left, nextRight, node.id);
        } else {
          recorder.emit(wrap(node), {
            meta: makeMeta({
              pathIds: nextPath,
              highlights: [[node.id, 'FOUND']]
            }),
            pause: true,
            text: `Value ${value} already exists (duplicates ignored).`
          });
          return node;
        }

        const balance = TreeUtils.getBalance(cur);
        const fixedNew: Array<[number, AVLHighlightKey]> = insertedId !== null ? [[insertedId, 'NEW']] : [];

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
              unbalancedPathIds: [cur.id, cur.left.id, cur.left.left!.id]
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
              unbalancedPathIds: [cur.id, cur.right.id, cur.right.right!.id]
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
              unbalancedPathIds: [cur.id, cur.left.id, cur.left.right!.id]
            }),
            pause: true,
            text: `Unbalanced at ${cur.value}: Left-Right Case (Double Rotation)`
          });
          const rotatedLeft = this.leftRotate(
            cur.left,
            sub => wrap(new AVLNode(cur.value, sub, cur.right, cur.id)),
            recorder,
            fixedNew
          );
          const updatedCur = new AVLNode(cur.value, rotatedLeft, cur.right, cur.id);
          return this.rightRotate(updatedCur, wrap, recorder, fixedNew);
        }

        if (balance < -1 && cur.right && value < cur.right.value) {
          recorder.emit(wrap(cur), {
            meta: makeMeta({
              highlights: [...fixedNew, [cur.id, 'CHECK']],
              unbalancedPathIds: [cur.id, cur.right.id, cur.right.left!.id]
            }),
            pause: true,
            text: `Unbalanced at ${cur.value}: Right-Left Case (Double Rotation)`
          });
          const rotatedRight = this.rightRotate(
            cur.right,
            sub => wrap(new AVLNode(cur.value, cur.left, sub, cur.id)),
            recorder,
            fixedNew
          );
          const updatedCur = new AVLNode(cur.value, cur.left, rotatedRight, cur.id);
          return this.leftRotate(updatedCur, wrap, recorder, fixedNew);
        }

        return cur;
      }

      const nn = new AVLNode(value);
      insertedId = nn.id;
      return nn;
    };

    const newRoot = _insert(this.root, sub => sub, []);

    if (insertedId === null) {
      recorder.emit(this.root, { meta: makeMeta(), text: `Value ${value} already exists.` });
      return false;
    }

    this.root = newRoot;
    recorder.emit(this.root, {
      meta: makeMeta({ highlights: [[insertedId, 'NEW']] }),
      text: `Inserted ${value}`
    });
    recorder.emit(this.root, { meta: makeMeta(), text: `Inserted ${value}. Ready.` });
    return true;
  }

  delete(value: number, recorder: TraceLike): boolean {
    let found = false;

    const _delete = (
      node: AVLNode | null,
      val: number,
      showSearch: boolean,
      wrap: (n: AVLNode | null) => AVLNode | null,
      path: number[],
      fixedHighlights: Array<[number, AVLHighlightKey]> = []
    ): AVLNode | null => {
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

      let cur: AVLNode | null = node;

      if (val < node.value) {
        if (showSearch && !node.left) {
          recorder.emit(wrap(node), {
            meta: makeMeta({
              pathIds: nextPath,
              highlights: fixedHighlights,
              activeNull: { nodeId: node.id, side: 'L', colorKey: 'DELETE' }
            }),
            pause: true,
            text: `${val} not found (Left of ${node.value} is null)`
          });
        }
        const nextLeft = _delete(
          node.left,
          val,
          showSearch,
          sub => (sub === node.left ? wrap(node) : wrap(new AVLNode(node.value, sub, node.right, node.id))),
          nextPath,
          fixedHighlights
        );
        if (!found) return node;
        cur = new AVLNode(node.value, nextLeft, node.right, node.id);
      } else if (val > node.value) {
        if (showSearch && !node.right) {
          recorder.emit(wrap(node), {
            meta: makeMeta({
              pathIds: nextPath,
              highlights: fixedHighlights,
              activeNull: { nodeId: node.id, side: 'R', colorKey: 'DELETE' }
            }),
            pause: true,
            text: `${val} not found (Right of ${node.value} is null)`
          });
        }
        const nextRight = _delete(
          node.right,
          val,
          showSearch,
          sub => (sub === node.right ? wrap(node) : wrap(new AVLNode(node.value, node.left, sub, node.id))),
          nextPath,
          fixedHighlights
        );
        if (!found) return node;
        cur = new AVLNode(node.value, node.left, nextRight, node.id);
      } else {
        found = true;

        if (!node.left || !node.right) {
          recorder.emit(wrap(node), {
            meta: makeMeta({
              pathIds: showSearch ? nextPath : [],
              highlights: [...fixedHighlights, [node.id, 'DELETE']]
            }),
            pause: true,
            text: `Deleting ${node.value}`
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
            text: `Finding inorder successor of ${node.value}...`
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

          const replacedNode = new AVLNode(temp.value, node.left, node.right, node.id);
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
                : wrap(new AVLNode(replacedNode.value, replacedNode.left, sub, replacedNode.id)),
            nextPath,
            [[node.id, 'NEW']]
          );
          cur = new AVLNode(replacedNode.value, replacedNode.left, nextRight, replacedNode.id);
        }
      }

      if (!cur) return null;

      const balance = TreeUtils.getBalance(cur);
      recorder.emit(wrap(cur), {
        meta: makeMeta({
          highlights: [...fixedHighlights, [cur.id, 'CHECK']]
        }),
        text: `Backtracking: Checking balance of ${cur.value} (BF: ${balance > 0 ? '+' + balance : balance})`
      });

      if (balance > 1 && cur.left && TreeUtils.getBalance(cur.left) >= 0) {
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

      if (balance > 1 && cur.left && TreeUtils.getBalance(cur.left) < 0) {
        recorder.emit(wrap(cur), {
          meta: makeMeta({
            highlights: [...fixedHighlights, [cur.id, 'CHECK']],
            unbalancedPathIds: [cur.id, cur.left.id, cur.left.right!.id]
          }),
          pause: true,
          text: `Unbalanced at ${cur.value}: Left-Right Case (Double Rotation)`
        });
        const rotatedLeft = this.leftRotate(
          cur.left,
          sub => wrap(new AVLNode(cur.value, sub, cur.right, cur.id)),
          recorder,
          fixedHighlights
        );
        const updatedCur = new AVLNode(cur.value, rotatedLeft, cur.right, cur.id);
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
          text: `Unbalanced at ${cur.value}: Right-Right Case (Left Rotation)`
        });
        return this.leftRotate(cur, wrap, recorder, fixedHighlights);
      }

      if (balance < -1 && cur.right && TreeUtils.getBalance(cur.right) > 0) {
        recorder.emit(wrap(cur), {
          meta: makeMeta({
            highlights: [...fixedHighlights, [cur.id, 'CHECK']],
            unbalancedPathIds: [cur.id, cur.right.id, cur.right.left!.id]
          }),
          pause: true,
          text: `Unbalanced at ${cur.value}: Right-Left Case (Double Rotation)`
        });
        const rotatedRight = this.rightRotate(
          cur.right,
          sub => wrap(new AVLNode(cur.value, cur.left, sub, cur.id)),
          recorder,
          fixedHighlights
        );
        const updatedCur = new AVLNode(cur.value, cur.left, rotatedRight, cur.id);
        return this.leftRotate(updatedCur, wrap, recorder, fixedHighlights);
      }

      return cur;
    };

    const newRoot = _delete(this.root, value, true, sub => sub, []);

    if (!found) {
      recorder.emit(this.root, { meta: makeMeta(), text: `Value ${value} not found.` });
      return false;
    }

    this.root = newRoot;
    recorder.emit(this.root, { meta: makeMeta(), text: `Deleted ${value}` });
    recorder.emit(this.root, { meta: makeMeta(), text: `Deleted ${value}. Ready.` });
    return true;
  }

  search(value: number, recorder: TraceRecorder<AVLNode | null, AVLTraceMeta>): boolean {
    let current = this.root;
    let found = false;
    const path: number[] = [];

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
}
