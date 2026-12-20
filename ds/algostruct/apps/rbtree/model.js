(function (root) {
  const AlgoStruct = (root.AlgoStruct = root.AlgoStruct || {});
  const domains = (AlgoStruct.domains = AlgoStruct.domains || {});
  const rbtree = (domains.rbtree = domains.rbtree || {});

  const RED = 'R';
  const BLACK = 'B';

  function emptyRBMeta() {
    return {
      highlights: new Map(),
      pathIds: [],
      unbalancedPathIds: [],
      floating: null,
      activeNull: null,
      rotation: null,
      arrows: [],
      transfer: null,
      doubleBlackId: null,
      doubleBlackNull: null,
      recolorIds: [],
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
      ...emptyRBMeta(),
      ...opts,
      pathIds: [...(opts.pathIds || [])],
      unbalancedPathIds: [...(opts.unbalancedPathIds || [])],
      arrows: [...(opts.arrows || [])],
      recolorIds: [...(opts.recolorIds || [])],
      processedIds: [...(opts.processedIds || [])],
      sequence: [...(opts.sequence || [])],
      highlights
    };
  }

  class RBNode {
    static nextId = 0;

    constructor(value, color = RED, left = null, right = null, id = RBNode.nextId++) {
      this.value = value;
      this.color = color === BLACK ? BLACK : RED;
      this.left = left;
      this.right = right;
      this.blackHeight =
        (left ? left.blackHeight : 1) + (left && left.color === BLACK ? 1 : 0);
      this.height = 1 + Math.max(left ? left.height : 0, right ? right.height : 0);
      this.id = id;
      Object.freeze(this);
    }
  }

  // Mutable working nodes used solely inside a single operation before emitting frozen RBNode snapshots.
  function toMutable(node, parent = null) {
    if (!node) return null;
    const m = {
      id: node.id,
      value: node.value,
      color: node.color,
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
    return new RBNode(mNode.value, mNode.color, l, r, mNode.id);
  }

  const colorOf = n => (n ? n.color : BLACK);
  const colorName = c => (c === RED ? 'RED' : 'BLACK');

  const TreeUtils = {
    getCount(rootNode) {
      if (!rootNode) return 0;
      return 1 + this.getCount(rootNode.left) + this.getCount(rootNode.right);
    },
    getHeight(rootNode) {
      return rootNode ? rootNode.height : 0;
    },
    getBlackHeight(rootNode) {
      if (!rootNode) return 0;
      let bh = 0;
      let cur = rootNode;
      while (cur) {
        if (cur.color === BLACK) bh++;
        cur = cur.left;
      }
      return bh;
    },
    validate(rootNode) {
      if (!rootNode) return { valid: true, blackHeight: 0, errors: [] };
      const errors = [];
      if (rootNode.color !== BLACK) errors.push('Root is not BLACK');

      const check = (node, min, max) => {
        if (!node) return 1; // NIL sentinel counts as 1 black node
        if (min !== null && node.value <= min) errors.push(`BST violation at ${node.value}`);
        if (max !== null && node.value >= max) errors.push(`BST violation at ${node.value}`);
        if (node.color === RED) {
          if (colorOf(node.left) === RED) errors.push(`Red-Red violation: ${node.value} -> ${node.left.value}`);
          if (colorOf(node.right) === RED) errors.push(`Red-Red violation: ${node.value} -> ${node.right.value}`);
        }
        const lbh = check(node.left, min, node.value);
        const rbh = check(node.right, node.value, max);
        if (lbh !== rbh) {
          errors.push(`Black-height mismatch at ${node.value} (L=${lbh}, R=${rbh})`);
        }
        return Math.max(lbh, rbh) + (node.color === BLACK ? 1 : 0);
      };

      const total = check(rootNode, null, null);
      // Exclude root itself if counting edges-to-NIL vs nodes; report nodes on path excluding NIL
      const blackHeight = Math.max(0, total - 1);
      return { valid: errors.length === 0, blackHeight, errors };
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
        for (let i = 0; i < q.length; i++) {
          const cur = q[i];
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
      const v = this.validate(rootNode);
      const { inorder, preorder, postorder, level } = this.getTraversals(rootNode);
      return {
        summary: `Nodes: ${count} | Height: ${height} | BH: ${v.blackHeight}`,
        valid: v.valid,
        blackHeight: v.blackHeight,
        inorder: inorder.length ? inorder.join(', ') : '-',
        preorder: preorder.length ? preorder.join(', ') : '-',
        postorder: postorder.length ? postorder.join(', ') : '-',
        level: level.length ? level.join(', ') : '-'
      };
    }
  };

  class RBTree {
    constructor(initialRoot = null) {
      this.root = initialRoot;
    }

    clear() {
      this.root = null;
    }

    _emit(mutRoot, recorder, meta, text, opts = {}) {
      if (!recorder || typeof recorder.emit !== 'function') return;
      recorder.emit(toImmutable(mutRoot), {
        meta: makeMeta(meta),
        text,
        pause: opts.pause,
        speed: opts.speed
      });
    }

    _leftRotateMut(state, x, recorder, metaExtra = {}, text = '') {
      const y = x.right;
      if (!y) return;

      this._emit(
        state.root,
        recorder,
        {
          ...metaExtra,
          highlights: [...(metaExtra.highlights || []), [x.id, 'PIVOT'], [y.id, 'CHILD']],
          rotation: { pivotId: x.id, childId: y.id, dir: 'CCW' }
        },
        text || `Left Rotation: ${x.value} moves down, ${y.value} moves up.`,
        { pause: true }
      );

      x.right = y.left;
      if (y.left) y.left.parent = x;
      y.parent = x.parent;
      if (!x.parent) {
        state.root = y;
      } else if (x === x.parent.left) {
        x.parent.left = y;
      } else {
        x.parent.right = y;
      }
      y.left = x;
      x.parent = y;
    }

    _rightRotateMut(state, y, recorder, metaExtra = {}, text = '') {
      const x = y.left;
      if (!x) return;

      this._emit(
        state.root,
        recorder,
        {
          ...metaExtra,
          highlights: [...(metaExtra.highlights || []), [y.id, 'PIVOT'], [x.id, 'CHILD']],
          rotation: { pivotId: y.id, childId: x.id, dir: 'CW' }
        },
        text || `Right Rotation: ${y.value} moves down, ${x.value} moves up.`,
        { pause: true }
      );

      y.left = x.right;
      if (x.right) x.right.parent = y;
      x.parent = y.parent;
      if (!y.parent) {
        state.root = x;
      } else if (y === y.parent.right) {
        y.parent.right = x;
      } else {
        y.parent.left = x;
      }
      x.right = y;
      y.parent = x;
    }

    insert(value, recorder, prefix = '') {
      const state = { root: toMutable(this.root) };
      let parent = null;
      let cur = state.root;
      const pathIds = [];

      while (cur) {
        pathIds.push(cur.id);
        const isMatch = cur.value === value;
        this._emit(
          state.root,
          recorder,
          {
            pathIds,
            floating: isMatch ? null : { val: value, targetId: cur.id, targetVal: cur.value },
            highlights: isMatch ? [[cur.id, 'FOUND']] : []
          },
          isMatch
            ? `${prefix}Found existing value ${value}. Updating in place...`
            : `${prefix}Comparing ${value} with ${cur.value}...`,
          { pause: isMatch }
        );

        if (isMatch) {
          // Repeated insert is an UPDATE (overwrite value in place; structure & color preserved)
          cur.value = value;
          this._emit(
            state.root,
            recorder,
            {
              pathIds,
              highlights: [[cur.id, 'NEW']],
              recolorIds: [cur.id]
            },
            `${prefix}Updated ${value} in place (color stays ${colorName(cur.color)}).`,
            { pause: true }
          );
          this.root = toImmutable(state.root);
          this._emit(state.root, recorder, {}, `${prefix}Updated ${value}. Ready.`);
          return true;
        }

        parent = cur;
        if (value < cur.value) {
          if (!cur.left) {
            this._emit(
              state.root,
              recorder,
              {
                pathIds,
                floating: { val: value, targetId: cur.id, side: 'L', isNullTarget: true },
                activeNull: { nodeId: cur.id, side: 'L', colorKey: 'VISIT' }
              },
              `${prefix}Reached null link (Left of ${cur.value})`
            );
          }
          cur = cur.left;
        } else {
          if (!cur.right) {
            this._emit(
              state.root,
              recorder,
              {
                pathIds,
                floating: { val: value, targetId: cur.id, side: 'R', isNullTarget: true },
                activeNull: { nodeId: cur.id, side: 'R', colorKey: 'VISIT' }
              },
              `${prefix}Reached null link (Right of ${cur.value})`
            );
          }
          cur = cur.right;
        }
      }

      const z = {
        id: RBNode.nextId++,
        value,
        color: RED,
        left: null,
        right: null,
        parent
      };

      if (!parent) {
        state.root = z;
      } else if (value < parent.value) {
        parent.left = z;
      } else {
        parent.right = z;
      }

      this._emit(
        state.root,
        recorder,
        {
          pathIds: [...pathIds, z.id],
          highlights: [[z.id, 'NEW']]
        },
        `${prefix}Inserted ${value} as RED node.`,
        { pause: Boolean(parent && parent.color === RED) }
      );

      // CLRS RB-Insert-Fixup
      let node = z;
      while (node.parent && node.parent.color === RED) {
        const p = node.parent;
        const gp = p.parent;
        if (!gp) break;

        if (p === gp.left) {
          const uncle = gp.right;
          if (colorOf(uncle) === RED) {
            // Case 1: Red Uncle -> recolor p, uncle to BLACK, gp to RED
            this._emit(
              state.root,
              recorder,
              {
                unbalancedPathIds: [gp.id, p.id, node.id],
                highlights: [
                  [p.id, 'CHECK'],
                  [uncle.id, 'CHECK'],
                  [gp.id, 'CHECK']
                ]
              },
              `${prefix}Red-Red violation (${node.value}, ${p.value}): Uncle ${uncle.value} is RED → Recolor`,
              { pause: true }
            );
            p.color = BLACK;
            uncle.color = BLACK;
            gp.color = RED;
            this._emit(
              state.root,
              recorder,
              {
                recolorIds: [p.id, uncle.id, gp.id]
              },
              `${prefix}Recolored ${p.value}→BLACK, ${uncle.value}→BLACK, ${gp.value}→RED. Moving check up to ${gp.value}.`,
              { pause: true }
            );
            node = gp;
          } else {
            // Black Uncle
            if (node === p.right) {
              // Case 2: Left-Right triangle -> Left Rotate at parent
              this._emit(
                state.root,
                recorder,
                {
                  unbalancedPathIds: [gp.id, p.id, node.id],
                  highlights: [[gp.id, 'CHECK']]
                },
                `${prefix}Red-Red violation at ${gp.value}: Left-Right Case (Double Rotation)`,
                { pause: true }
              );
              node = p;
              this._leftRotateMut(
                state,
                node,
                recorder,
                {},
                `${prefix}Left Rotation at ${node.value} (LR step 1: straighten to LL).`
              );
            } else {
              this._emit(
                state.root,
                recorder,
                {
                  unbalancedPathIds: [gp.id, p.id, node.id],
                  highlights: [[gp.id, 'CHECK']]
                },
                `${prefix}Red-Red violation at ${gp.value}: Left-Left Case (Right Rotation)`,
                { pause: true }
              );
            }
            // Case 3: Left-Left line -> recolor parent BLACK, gp RED, Right Rotate at gp
            node.parent.color = BLACK;
            node.parent.parent.color = RED;
            this._emit(
              state.root,
              recorder,
              {
                recolorIds: [node.parent.id, node.parent.parent.id]
              },
              `${prefix}Recolored ${node.parent.value}→BLACK, ${node.parent.parent.value}→RED.`
            );
            this._rightRotateMut(
              state,
              node.parent.parent,
              recorder,
              {},
              `${prefix}Right Rotation: ${node.parent.parent.value} moves down, ${node.parent.value} moves up.`
            );
          }
        } else {
          const uncle = gp.left;
          if (colorOf(uncle) === RED) {
            // Case 1: Red Uncle -> recolor p, uncle to BLACK, gp to RED
            this._emit(
              state.root,
              recorder,
              {
                unbalancedPathIds: [gp.id, p.id, node.id],
                highlights: [
                  [p.id, 'CHECK'],
                  [uncle.id, 'CHECK'],
                  [gp.id, 'CHECK']
                ]
              },
              `${prefix}Red-Red violation (${node.value}, ${p.value}): Uncle ${uncle.value} is RED → Recolor`,
              { pause: true }
            );
            p.color = BLACK;
            uncle.color = BLACK;
            gp.color = RED;
            this._emit(
              state.root,
              recorder,
              {
                recolorIds: [p.id, uncle.id, gp.id]
              },
              `${prefix}Recolored ${p.value}→BLACK, ${uncle.value}→BLACK, ${gp.value}→RED. Moving check up to ${gp.value}.`,
              { pause: true }
            );
            node = gp;
          } else {
            if (node === p.left) {
              // Case 2: Right-Left triangle -> Right Rotate at parent
              this._emit(
                state.root,
                recorder,
                {
                  unbalancedPathIds: [gp.id, p.id, node.id],
                  highlights: [[gp.id, 'CHECK']]
                },
                `${prefix}Red-Red violation at ${gp.value}: Right-Left Case (Double Rotation)`,
                { pause: true }
              );
              node = p;
              this._rightRotateMut(
                state,
                node,
                recorder,
                {},
                `${prefix}Right Rotation at ${node.value} (RL step 1: straighten to RR).`
              );
            } else {
              this._emit(
                state.root,
                recorder,
                {
                  unbalancedPathIds: [gp.id, p.id, node.id],
                  highlights: [[gp.id, 'CHECK']]
                },
                `${prefix}Red-Red violation at ${gp.value}: Right-Right Case (Left Rotation)`,
                { pause: true }
              );
            }
            // Case 3: Right-Right line -> recolor parent BLACK, gp RED, Left Rotate at gp
            node.parent.color = BLACK;
            node.parent.parent.color = RED;
            this._emit(
              state.root,
              recorder,
              {
                recolorIds: [node.parent.id, node.parent.parent.id]
              },
              `${prefix}Recolored ${node.parent.value}→BLACK, ${node.parent.parent.value}→RED.`
            );
            this._leftRotateMut(
              state,
              node.parent.parent,
              recorder,
              {},
              `${prefix}Left Rotation: ${node.parent.parent.value} moves down, ${node.parent.value} moves up.`
            );
          }
        }
      }

      if (state.root.color !== BLACK) {
        state.root.color = BLACK;
        this._emit(
          state.root,
          recorder,
          { recolorIds: [state.root.id] },
          `${prefix}Root invariant: recolored root ${state.root.value} to BLACK.`
        );
      }

      this.root = toImmutable(state.root);
      this._emit(state.root, recorder, {}, `${prefix}Inserted ${value}. Ready.`);
      return true;
    }

    _transplantMut(state, u, v) {
      if (!u.parent) {
        state.root = v;
      } else if (u === u.parent.left) {
        u.parent.left = v;
      } else {
        u.parent.right = v;
      }
      if (v) v.parent = u.parent;
    }

    _deleteFixupMut(state, xInit, parentInit, sideInit, recorder, prefix) {
      let x = xInit;
      let parent = parentInit;
      let side = sideInit;

      const emitDB = (metaExtra, text, pause = true) => {
        const dbMeta = x
          ? { doubleBlackId: x.id }
          : parent
            ? {
                doubleBlackNull: { nodeId: parent.id, side },
                activeNull: { nodeId: parent.id, side, colorKey: 'DELETE' }
              }
            : {};
        this._emit(state.root, recorder, { ...dbMeta, ...metaExtra }, text, { pause });
      };

      while (x !== state.root && colorOf(x) === BLACK) {
        if (!parent) break;
        const xIsLeft = x ? x === parent.left : side === 'L';
        let w = xIsLeft ? parent.right : parent.left;

        if (!w) {
          emitDB(
            { highlights: [[parent.id, 'CHECK']] },
            `${prefix}Double-Black propagates up to ${parent.value}.`
          );
          x = parent;
          parent = x.parent;
          side = parent ? (x === parent.left ? 'L' : 'R') : null;
          continue;
        }

        if (colorOf(w) === RED) {
          // Case 1: Sibling is RED
          emitDB(
            { highlights: [[parent.id, 'CHECK'], [w.id, 'CHILD']] },
            `${prefix}Double-Black Case 1: Sibling ${w.value} is RED → Recolor & rotate ${parent.value}.`
          );
          w.color = BLACK;
          parent.color = RED;
          this._emit(
            state.root,
            recorder,
            {
              recolorIds: [w.id, parent.id],
              ...(x ? { doubleBlackId: x.id } : { doubleBlackNull: { nodeId: parent.id, side }, activeNull: { nodeId: parent.id, side, colorKey: 'DELETE' } })
            },
            `${prefix}Recolored ${w.value}→BLACK, ${parent.value}→RED.`
          );
          if (xIsLeft) {
            this._leftRotateMut(
              state,
              parent,
              recorder,
              x ? { doubleBlackId: x.id } : { doubleBlackNull: { nodeId: parent.id, side }, activeNull: { nodeId: parent.id, side, colorKey: 'DELETE' } },
              `${prefix}Left Rotation at ${parent.value} (Case 1).`
            );
            w = parent.right;
          } else {
            this._rightRotateMut(
              state,
              parent,
              recorder,
              x ? { doubleBlackId: x.id } : { doubleBlackNull: { nodeId: parent.id, side }, activeNull: { nodeId: parent.id, side, colorKey: 'DELETE' } },
              `${prefix}Right Rotation at ${parent.value} (Case 1).`
            );
            w = parent.left;
          }
          if (!w) break;
        }

        const leftBlack = colorOf(w.left) === BLACK;
        const rightBlack = colorOf(w.right) === BLACK;

        if (leftBlack && rightBlack) {
          // Case 2: Both sibling's children are BLACK
          emitDB(
            { highlights: [[w.id, 'CHECK']] },
            `${prefix}Double-Black Case 2: Sibling ${w.value} has two BLACK children → Recolor ${w.value}→RED, move DB up.`
          );
          w.color = RED;
          this._emit(
            state.root,
            recorder,
            { recolorIds: [w.id] },
            `${prefix}Recolored sibling ${w.value} to RED.`
          );
          x = parent;
          parent = x.parent;
          side = parent ? (x === parent.left ? 'L' : 'R') : null;
        } else {
          if (xIsLeft) {
            if (colorOf(w.right) === BLACK) {
              // Case 3: Near child (w.left) is RED, far child (w.right) is BLACK
              emitDB(
                { highlights: [[w.id, 'CHECK'], [w.left.id, 'CHILD']] },
                `${prefix}Double-Black Case 3: Near child ${w.left.value} is RED → Recolor & right-rotate ${w.value}.`
              );
              if (w.left) w.left.color = BLACK;
              w.color = RED;
              this._rightRotateMut(
                state,
                w,
                recorder,
                x ? { doubleBlackId: x.id } : { doubleBlackNull: { nodeId: parent.id, side }, activeNull: { nodeId: parent.id, side, colorKey: 'DELETE' } },
                `${prefix}Right Rotation at ${w.value} (Case 3 → Case 4).`
              );
              w = parent.right;
            }
            // Case 4: Far child (w.right) is RED
            emitDB(
              { highlights: [[parent.id, 'CHECK'], [w.id, 'CHILD']] },
              `${prefix}Double-Black Case 4: Far child ${w.right.value} is RED → Recolor & left-rotate ${parent.value}.`
            );
            w.color = parent.color;
            parent.color = BLACK;
            if (w.right) w.right.color = BLACK;
            this._emit(
              state.root,
              recorder,
              { recolorIds: [w.id, parent.id, ...(w.right ? [w.right.id] : [])] },
              `${prefix}Recolored ${w.value}→${colorName(w.color)}, ${parent.value}→BLACK${w.right ? `, ${w.right.value}→BLACK` : ''}.`
            );
            this._leftRotateMut(
              state,
              parent,
              recorder,
              {},
              `${prefix}Left Rotation at ${parent.value} (Case 4 resolves Double-Black).`
            );
          } else {
            if (colorOf(w.left) === BLACK) {
              // Case 3 mirror
              emitDB(
                { highlights: [[w.id, 'CHECK'], [w.right.id, 'CHILD']] },
                `${prefix}Double-Black Case 3: Near child ${w.right.value} is RED → Recolor & left-rotate ${w.value}.`
              );
              if (w.right) w.right.color = BLACK;
              w.color = RED;
              this._leftRotateMut(
                state,
                w,
                recorder,
                x ? { doubleBlackId: x.id } : { doubleBlackNull: { nodeId: parent.id, side }, activeNull: { nodeId: parent.id, side, colorKey: 'DELETE' } },
                `${prefix}Left Rotation at ${w.value} (Case 3 → Case 4).`
              );
              w = parent.left;
            }
            // Case 4 mirror
            emitDB(
              { highlights: [[parent.id, 'CHECK'], [w.id, 'CHILD']] },
              `${prefix}Double-Black Case 4: Far child ${w.left.value} is RED → Recolor & right-rotate ${parent.value}.`
            );
            w.color = parent.color;
            parent.color = BLACK;
            if (w.left) w.left.color = BLACK;
            this._emit(
              state.root,
              recorder,
              { recolorIds: [w.id, parent.id, ...(w.left ? [w.left.id] : [])] },
              `${prefix}Recolored ${w.value}→${colorName(w.color)}, ${parent.value}→BLACK${w.left ? `, ${w.left.value}→BLACK` : ''}.`
            );
            this._rightRotateMut(
              state,
              parent,
              recorder,
              {},
              `${prefix}Right Rotation at ${parent.value} (Case 4 resolves Double-Black).`
            );
          }
          x = state.root;
          break;
        }
      }

      if (x && x.color !== BLACK) {
        x.color = BLACK;
        this._emit(
          state.root,
          recorder,
          { recolorIds: [x.id] },
          `${prefix}Absorbed Double-Black: recolored ${x.value} to BLACK.`
        );
      }
    }

    delete(value, recorder, prefix = '') {
      const state = { root: toMutable(this.root) };
      let z = state.root;
      const pathIds = [];

      if (!z) {
        this._emit(state.root, recorder, {}, `${prefix}Tree is empty.`, { pause: true });
        return false;
      }

      while (z && z.value !== value) {
        pathIds.push(z.id);
        this._emit(
          state.root,
          recorder,
          {
            pathIds,
            highlights: [[z.id, 'VISIT']],
            floating: { val: value, targetId: z.id, targetVal: z.value, pillOnly: true }
          },
          `${prefix}Comparing ${value} with ${z.value}...`
        );

        if (value < z.value) {
          if (!z.left) {
            this._emit(
              state.root,
              recorder,
              {
                pathIds,
                activeNull: { nodeId: z.id, side: 'L', colorKey: 'DELETE' }
              },
              `${prefix}${value} not found (Left of ${z.value} is null)`,
              { pause: true }
            );
          }
          z = z.left;
        } else {
          if (!z.right) {
            this._emit(
              state.root,
              recorder,
              {
                pathIds,
                activeNull: { nodeId: z.id, side: 'R', colorKey: 'DELETE' }
              },
              `${prefix}${value} not found (Right of ${z.value} is null)`,
              { pause: true }
            );
          }
          z = z.right;
        }
      }

      if (!z) {
        this._emit(state.root, recorder, {}, `${prefix}Value ${value} not found.`);
        return false;
      }

      pathIds.push(z.id);

      let y = z;
      let removedColor = y.color;
      let x = null;
      let xParent = null;
      let xSide = null;

      if (!z.left || !z.right) {
        this._emit(
          state.root,
          recorder,
          {
            pathIds,
            highlights: [[z.id, 'DELETE']]
          },
          `${prefix}Deleting ${z.value} (${colorName(z.color)})`,
          { pause: true }
        );
        x = z.left || z.right;
        xParent = z.parent;
        xSide = xParent ? (z === xParent.left ? 'L' : 'R') : null;
        this._transplantMut(state, z, x);
      } else {
        // Two children: find in-order successor (identical UX to BST & AVL)
        let succ = z.right;
        const succPath = [...pathIds, succ.id];
        this._emit(
          state.root,
          recorder,
          {
            pathIds,
            highlights: [[z.id, 'DELETE']]
          },
          `${prefix}Finding inorder successor of ${z.value}...`
        );

        while (succ.left) {
          this._emit(
            state.root,
            recorder,
            {
              pathIds: succPath,
              highlights: [
                [z.id, 'DELETE'],
                [succ.id, 'VISIT']
              ]
            },
            `${prefix}Visiting: ${succ.value}`
          );
          succ = succ.left;
          succPath.push(succ.id);
        }

        this._emit(
          state.root,
          recorder,
          {
            pathIds: succPath,
            highlights: [
              [z.id, 'DELETE'],
              [succ.id, 'PIVOT']
            ],
            activeNull: { nodeId: succ.id, side: 'L', colorKey: 'VISIT' }
          },
          `${prefix}Successor ${succ.value} found (Left is null)`
        );

        this._emit(
          state.root,
          recorder,
          {
            pathIds: succPath,
            highlights: [
              [z.id, 'DELETE'],
              [succ.id, 'PIVOT']
            ],
            arrows: [{ from: succ.id, to: z.id }]
          },
          `${prefix}Successor ${succ.value} replaces ${z.value} (node color stays ${colorName(z.color)})`,
          { pause: true }
        );

        const replacedVal = succ.value;
        z.value = replacedVal;
        this._emit(
          state.root,
          recorder,
          {
            pathIds: succPath,
            highlights: [
              [z.id, 'NEW'],
              [succ.id, 'PIVOT']
            ],
            transfer: { from: succ.id, to: z.id, val: replacedVal }
          },
          `${prefix}Value replaced with ${replacedVal}`
        );

        // Now splice out successor node `succ`
        y = succ;
        removedColor = y.color;
        x = y.right;
        xParent = y.parent;
        xSide = xParent ? (y === xParent.left ? 'L' : 'R') : null;
        this._emit(
          state.root,
          recorder,
          {
            highlights: [
              [z.id, 'NEW'],
              [y.id, 'DELETE']
            ]
          },
          `${prefix}Removing original successor node (${colorName(removedColor)}).`,
          { pause: true }
        );
        this._transplantMut(state, y, x);
      }

      if (removedColor === BLACK) {
        if (x && x.color === RED) {
          this._emit(
            state.root,
            recorder,
            { highlights: [[x.id, 'CHECK']] },
            `${prefix}Deleted BLACK node; replacing child ${x.value} is RED → recolor to BLACK.`,
            { pause: true }
          );
          x.color = BLACK;
          this._emit(
            state.root,
            recorder,
            { recolorIds: [x.id] },
            `${prefix}Recolored ${x.value} to BLACK. Properties restored.`
          );
        } else if (state.root) {
          this._deleteFixupMut(state, x, xParent, xSide, recorder, prefix);
        }
      }

      if (state.root && state.root.color !== BLACK) {
        state.root.color = BLACK;
      }

      this.root = toImmutable(state.root);
      this._emit(state.root, recorder, {}, `${prefix}Deleted ${value}. Ready.`);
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
          text: isMatch ? `Found ${value} (${colorName(current.color)})!` : `Comparing ${value} with ${current.value}...`,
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
        recorder.emit(null, { meta: makeMeta(), pause: true, text: 'Tree is empty; no minimum.' });
        return null;
      }
      while (cur.left) {
        pathIds.push(cur.id);
        recorder.emit(this.root, {
          meta: makeMeta({ pathIds, highlights: [[cur.id, 'VISIT']] }),
          text: `Node ${cur.value} has left child -> moving left`
        });
        cur = cur.left;
      }
      pathIds.push(cur.id);
      recorder.emit(this.root, {
        meta: makeMeta({ pathIds, highlights: [[cur.id, 'FOUND']] }),
        pause: true,
        text: `Minimum element is ${cur.value} (${colorName(cur.color)})`
      });
      recorder.emit(this.root, { meta: makeMeta(), text: `Minimum is ${cur.value}. Ready.` });
      return cur.value;
    }

    findMax(recorder) {
      let cur = this.root;
      const pathIds = [];
      if (!cur) {
        recorder.emit(null, { meta: makeMeta(), pause: true, text: 'Tree is empty; no maximum.' });
        return null;
      }
      while (cur.right) {
        pathIds.push(cur.id);
        recorder.emit(this.root, {
          meta: makeMeta({ pathIds, highlights: [[cur.id, 'VISIT']] }),
          text: `Node ${cur.value} has right child -> moving right`
        });
        cur = cur.right;
      }
      pathIds.push(cur.id);
      recorder.emit(this.root, {
        meta: makeMeta({ pathIds, highlights: [[cur.id, 'FOUND']] }),
        pause: true,
        text: `Maximum element is ${cur.value} (${colorName(cur.color)})`
      });
      recorder.emit(this.root, { meta: makeMeta(), text: `Maximum is ${cur.value}. Ready.` });
      return cur.value;
    }

    inOrderTraversal(recorder) {
      if (!this.root) {
        recorder.emit(null, { meta: makeMeta(), pause: true, text: 'Tree is empty; traversal is []' });
        return [];
      }
      const processedIds = [];
      const sequence = [];
      const stackIds = [];

      const visit = node => {
        if (!node) return;
        stackIds.push(node.id);
        recorder.emit(this.root, {
          meta: makeMeta({
            pathIds: stackIds,
            highlights: [[node.id, 'VISIT']],
            processedIds,
            sequence
          }),
          text: `Descending left subtree of ${node.value}`
        });
        if (node.left) visit(node.left);
        processedIds.push(node.id);
        sequence.push(node.value);
        recorder.emit(this.root, {
          meta: makeMeta({
            pathIds: stackIds,
            highlights: [[node.id, 'PROCESSED']],
            processedIds,
            sequence
          }),
          text: `Visited ${node.value} -> Sequence: [${sequence.join(', ')}]`
        });
        if (node.right) visit(node.right);
        stackIds.pop();
      };

      visit(this.root);
      recorder.emit(this.root, {
        meta: makeMeta({ processedIds, sequence, sequenceHighlightLast: false }),
        pause: true,
        text: `In-Order traversal complete: [${sequence.join(', ')}]`
      });
      recorder.emit(this.root, { meta: makeMeta(), text: 'Ready.' });
      return sequence;
    }
  }

  rbtree.RED = RED;
  rbtree.BLACK = BLACK;
  rbtree.emptyRBMeta = emptyRBMeta;
  rbtree.RBNode = RBNode;
  rbtree.TreeUtils = TreeUtils;
  rbtree.RBTree = RBTree;
})(globalThis);
