(function (root) {
  const AlgoStruct = (root.AlgoStruct = root.AlgoStruct || {});
  const domains = (AlgoStruct.domains = AlgoStruct.domains || {});
  const domain = (domains.twothreetree = domains.twothreetree || {});

  let nextNodeId = 1;

  function createNode(keys = [], children = [], forcedId = null) {
    return {
      id: forcedId !== null ? forcedId : nextNodeId++,
      keys: [...keys],
      children: [...children]
    };
  }

  function isLeaf(node) {
    return !node || node.children.length === 0;
  }

  function cloneTree(node) {
    if (!node) return null;
    return {
      id: node.id,
      keys: [...node.keys],
      children: node.children.map(cloneTree)
    };
  }

  function emptyMeta() {
    return {
      highlights: new Map(),      // nodeId -> colorKey
      keyHighlights: new Map(),   // `${nodeId}:${keyVal}` -> colorKey
      pathIds: [],                // [nodeId, ...]
      processedIds: [],           // [nodeId, ...] for InOrder traversal
      sequence: [],               // [keyVal, ...] for InOrder ribbon
      activeEdge: null,           // { fromId, childIdx, toId, colorKey }
      floating: null,             // { targetId, val, decision, decisionTone, isNullTarget, slotIdx, pillOnly }
      activeNull: null,           // { nodeId, slotIdx, colorKey }
      splitInfo: null,            // { originId, leftId, rightId, promotedVal, promotedToId, isNewRoot }
      mergeInfo: null,            // { mergedId, fromIds: [a, b], droppedVal, droppedFromId }
      borrowInfo: null,           // { donorId, receiverId, parentId, donorVal, parentVal, direction }
      swapInfo: null,             // { fromNodeId, fromVal, toNodeId, toVal }
      collapseRootId: null,       // old root id fading out during height decrease
      badgeOverrides: new Map(),  // nodeId -> { text, colorKey }
      eventKind: null             // 'split' | 'merge' | 'borrow' | 'swap' | 'overflow' | 'underflow' | 'collapse'
    };
  }

  function cloneMeta(meta) {
    if (!meta) return emptyMeta();
    return {
      highlights: new Map(meta.highlights),
      keyHighlights: new Map(meta.keyHighlights),
      pathIds: [...(meta.pathIds || [])],
      processedIds: [...(meta.processedIds || [])],
      sequence: [...(meta.sequence || [])],
      sequenceHighlightLast: meta.sequenceHighlightLast !== false,
      activeEdge: meta.activeEdge ? { ...meta.activeEdge } : null,
      floating: meta.floating ? { ...meta.floating } : null,
      activeNull: meta.activeNull ? { ...meta.activeNull } : null,
      splitInfo: meta.splitInfo ? { ...meta.splitInfo } : null,
      mergeInfo: meta.mergeInfo ? { ...meta.mergeInfo, fromIds: [...meta.mergeInfo.fromIds] } : null,
      borrowInfo: meta.borrowInfo ? { ...meta.borrowInfo } : null,
      swapInfo: meta.swapInfo ? { ...meta.swapInfo } : null,
      collapseRootId: meta.collapseRootId ?? null,
      badgeOverrides: new Map(meta.badgeOverrides),
      eventKind: meta.eventKind || null
    };
  }

  function findChildIndex(node, val) {
    let i = 0;
    while (i < node.keys.length && val > node.keys[i]) i++;
    return i;
  }

  function describeDecision(node, val) {
    const k = node.keys;
    if (k.length === 1) {
      if (val === k[0]) return `${val} == ${k[0]}`;
      return val < k[0] ? `${val} < ${k[0]} → L` : `${val} > ${k[0]} → R`;
    }
    if (k.length === 2) {
      if (val === k[0]) return `${val} == ${k[0]}`;
      if (val === k[1]) return `${val} == ${k[1]}`;
      if (val < k[0]) return `${val} < ${k[0]} → L`;
      if (val < k[1]) return `${k[0]} < ${val} < ${k[1]} → M`;
      return `${val} > ${k[1]} → R`;
    }
    return `compare ${val}`;
  }

  function emitStep(recorder, rootNode, text, opts = {}) {
    if (!recorder || typeof recorder.emit !== 'function') return;
    const meta = emptyMeta();
    if (opts.highlights) {
      for (const [id, col] of Object.entries(opts.highlights)) {
        meta.highlights.set(Number(id), col);
      }
    }
    if (opts.highlightMap) {
      opts.highlightMap.forEach((col, id) => meta.highlights.set(id, col));
    }
    if (opts.keyHighlights) {
      opts.keyHighlights.forEach((col, k) => meta.keyHighlights.set(k, col));
    }
    if (opts.pathIds) meta.pathIds = [...opts.pathIds];
    if (opts.processedIds) meta.processedIds = [...opts.processedIds];
    if (opts.sequence) meta.sequence = [...opts.sequence];
    if (opts.activeEdge) meta.activeEdge = { ...opts.activeEdge };
    if (opts.floating) meta.floating = { ...opts.floating };
    if (opts.activeNull) meta.activeNull = { ...opts.activeNull };
    if (opts.splitInfo) meta.splitInfo = { ...opts.splitInfo };
    if (opts.mergeInfo) meta.mergeInfo = { ...opts.mergeInfo, fromIds: [...opts.mergeInfo.fromIds] };
    if (opts.borrowInfo) meta.borrowInfo = { ...opts.borrowInfo };
    if (opts.swapInfo) meta.swapInfo = { ...opts.swapInfo };
    if (opts.collapseRootId !== undefined) meta.collapseRootId = opts.collapseRootId;
    if (opts.badgeOverrides) meta.badgeOverrides = new Map(opts.badgeOverrides);
    if (opts.eventKind) meta.eventKind = opts.eventKind;

    recorder.emit(opts.reuseRef ? rootNode : cloneTree(rootNode), {
      meta,
      text,
      pause: opts.pause
    });
  }

  class TwoThreeTree {
    constructor(rootNode = null) {
      this.root = cloneTree(rootNode);
      this._snapCache = this.root ? cloneTree(this.root) : null;
      this._dirty = false;
      this._syncNextId(this.root);
    }

    _markDirty() {
      this._dirty = true;
    }

    _snap() {
      if (!this.root) {
        this._snapCache = null;
        this._dirty = false;
        return null;
      }
      if (this._dirty || !this._snapCache) {
        this._snapCache = cloneTree(this.root);
        this._dirty = false;
      }
      return this._snapCache;
    }

    _emitRead(recorder, text, opts = {}) {
      emitStep(recorder, this._snap(), text, { ...opts, reuseRef: true });
    }

    _syncNextId(node) {
      if (!node) return;
      if (node.id >= nextNodeId) nextNodeId = node.id + 1;
      for (const c of node.children) this._syncNextId(c);
    }

    search(val, recorder) {
      if (!this.root) {
        emitStep(recorder, null, `Search(${val}): tree is empty. Not found.`);
        return false;
      }

      let cur = this.root;
      const pathIds = [];

      while (cur) {
        pathIds.push(cur.id);
        const decision = describeDecision(cur, val);
        const keyHighlights = new Map();

        const foundIdx = cur.keys.indexOf(val);
        if (foundIdx !== -1) {
          keyHighlights.set(`${cur.id}:${val}`, 'FOUND');
          this._emitRead(recorder, `Search(${val}): found in node [${cur.keys.join(' | ')}].`, {
            keyHighlights,
            pathIds,
            floating: { targetId: cur.id, val, targetVal: cur.keys[foundIdx], decision: `${val} = ${cur.keys[foundIdx]}`, pillOnly: true }
          });
          this._emitRead(recorder, `Search(${val}): found! Ready.`, { pause: false });
          return true;
        }

        const cmpIdx = Math.min(cur.keys.length - 1, findChildIndex(cur, val));
        this._emitRead(recorder, `Search(${val}): inspecting [${cur.keys.join(' | ')}] · ${decision}`, {
          highlights: { [cur.id]: 'VISIT' },
          pathIds,
          floating: { targetId: cur.id, val, targetVal: cur.keys[cmpIdx], decision, pillOnly: true }
        });

        const childIdx = findChildIndex(cur, val);
        if (isLeaf(cur)) {
          this._emitRead(recorder, `Search(${val}): reached leaf [${cur.keys.join(' | ')}]. Value not found.`, {
            highlights: { [cur.id]: 'DELETE' },
            pathIds,
            activeNull: { nodeId: cur.id, slotIdx: childIdx, colorKey: 'DELETE' }
          });
          this._emitRead(recorder, `Search(${val}): not found. Ready.`, { pause: false });
          return false;
        }

        cur = cur.children[childIdx];
      }

      return false;
    }

    insert(val, recorder) {
      if (!this.root) {
        this.root = createNode([val], []);
        this._markDirty();
        this._emitRead(recorder, `Insert(${val}): created root 2-node [${val}].`, {
          highlights: { [this.root.id]: 'NEW' },
          keyHighlights: new Map([[`${this.root.id}:${val}`, 'NEW']]),
          pathIds: [this.root.id]
        });
        this._emitRead(recorder, `Insert(${val}) complete.`);
        return true;
      }

      // Track parent stack for upward split cascading
      const stack = [];
      let cur = this.root;
      const pathIds = [];

      while (true) {
        pathIds.push(cur.id);
        const dupIdx = cur.keys.indexOf(val);
        if (dupIdx !== -1) {
          this._emitRead(recorder, `Insert(${val}): key already in [${cur.keys.join(' | ')}] → overwriting value.`, {
            keyHighlights: new Map([[`${cur.id}:${val}`, 'NEW']]),
            pathIds,
            floating: { targetId: cur.id, val, targetVal: cur.keys[dupIdx], decision: 'Overwrite', pillOnly: true }
          });
          this._emitRead(recorder, `Insert(${val}): overwritten in place. Ready.`, {
            keyHighlights: new Map([[`${cur.id}:${val}`, 'NEW']]),
            pathIds,
            pause: false
          });
          return false;
        }

        const decision = describeDecision(cur, val);
        const cmpIdx = Math.min(cur.keys.length - 1, findChildIndex(cur, val));
        this._emitRead(recorder, `Insert(${val}): traversing [${cur.keys.join(' | ')}] · ${decision}`, {
          highlights: { [cur.id]: 'VISIT' },
          pathIds,
          floating: { targetId: cur.id, val, targetVal: cur.keys[cmpIdx], decision, pillOnly: false }
        });

        if (isLeaf(cur)) break;

        const childIdx = findChildIndex(cur, val);
        stack.push({ parent: cur, childIdx });
        cur = cur.children[childIdx];
      }

      // Insert sorted into leaf
      const insertPos = findChildIndex(cur, val);
      cur.keys.splice(insertPos, 0, val);
      this._markDirty();

      if (cur.keys.length <= 2) {
        emitStep(
          recorder,
          this.root,
          `Insert(${val}): expanded leaf into ${cur.keys.length + 1}-node [${cur.keys.join(' | ')}].`,
          {
            highlights: { [cur.id]: 'NEW' },
            keyHighlights: new Map([[`${cur.id}:${val}`, 'NEW']]),
            pathIds
          }
        );
        emitStep(recorder, this.root, `Insert(${val}) complete. All leaves remain balanced.`);
        return true;
      }

      // Temporary 4-node overflow! Show it clearly before splitting.
      emitStep(
        recorder,
        this.root,
        `Insert(${val}): temporary 4-node [${cur.keys.join(' | ')}] — overflow! Splitting…`,
        {
          highlights: { [cur.id]: 'PIVOT' },
          keyHighlights: new Map([
            [`${cur.id}:${cur.keys[1]}`, 'CHECK'],
            [`${cur.id}:${val}`, 'NEW']
          ]),
          pathIds,
          badgeOverrides: new Map([[cur.id, { text: '4-node!', colorKey: 'PIVOT' }]]),
          eventKind: 'overflow',
          pause: 1.25
        }
      );

      // Cascade splits upward
      let overflowNode = cur;
      while (overflowNode.keys.length === 3) {
        const originId = overflowNode.id;
        const leftKey = overflowNode.keys[0];
        const midKey = overflowNode.keys[1];
        const rightKey = overflowNode.keys[2];
        const c = overflowNode.children;

        // Reuse originId for neither or left? Give fresh IDs so splitInfo slides both outward symmetrically!
        const leftNode = createNode([leftKey], c.length === 4 ? [c[0], c[1]] : []);
        const rightNode = createNode([rightKey], c.length === 4 ? [c[2], c[3]] : []);

        if (stack.length === 0) {
          // Splitting the root -> new root, height increases by 1!
          const newRoot = createNode([midKey], [leftNode, rightNode]);
          this.root = newRoot;

          emitStep(
            recorder,
            this.root,
            `Split root: promote ${midKey} to new root; create [${leftKey}] & [${rightKey}] (height +1).`,
            {
              highlights: {
                [newRoot.id]: 'CHECK',
                [leftNode.id]: 'CHILD',
                [rightNode.id]: 'CHILD'
              },
              keyHighlights: new Map([[`${newRoot.id}:${midKey}`, 'CHECK']]),
              splitInfo: {
                originId,
                leftId: leftNode.id,
                rightId: rightNode.id,
                promotedVal: midKey,
                promotedToId: newRoot.id,
                isNewRoot: true
              },
              eventKind: 'split',
              pause: 1.35
            }
          );
          break;
        }

        const { parent, childIdx } = stack.pop();
        parent.keys.splice(childIdx, 0, midKey);
        parent.children.splice(childIdx, 1, leftNode, rightNode);

        const stillOverflow = parent.keys.length === 3;
        const msg = stillOverflow
          ? `Split: promote ${midKey} into parent → parent overflows as 4-node [${parent.keys.join(' | ')}]!`
          : `Split: promote ${midKey} into parent [${parent.keys.join(' | ')}]; children [${leftKey}] & [${rightKey}].`;

        const keyHighlights = new Map([[`${parent.id}:${midKey}`, 'CHECK']]);
        const badgeOverrides = stillOverflow
          ? new Map([[parent.id, { text: '4-node!', colorKey: 'PIVOT' }]])
          : new Map();

        emitStep(recorder, this.root, msg, {
          highlights: {
            [parent.id]: stillOverflow ? 'PIVOT' : 'CHECK',
            [leftNode.id]: 'CHILD',
            [rightNode.id]: 'CHILD'
          },
          keyHighlights,
          splitInfo: {
            originId,
            leftId: leftNode.id,
            rightId: rightNode.id,
            promotedVal: midKey,
            promotedToId: parent.id,
            isNewRoot: false
          },
          badgeOverrides,
          eventKind: 'split',
          pause: 1.35
        });

        overflowNode = parent;
      }

      emitStep(recorder, this.root, `Insert(${val}) complete. All leaves at equal depth.`);
      return true;
    }

    delete(val, recorder) {
      if (!this.root) {
        emitStep(recorder, null, `Delete(${val}): tree is empty.`);
        return false;
      }

      const stack = [];
      let cur = this.root;
      const pathIds = [];
      let keyIdx = -1;

      // 1. Locate key (read-only phase: reuse cached tree ref so ZERO morphing occurs!)
      while (cur) {
        pathIds.push(cur.id);
        keyIdx = cur.keys.indexOf(val);
        if (keyIdx !== -1) {
          this._emitRead(recorder, `Delete(${val}): found key in [${cur.keys.join(' | ')}].`, {
            keyHighlights: new Map([[`${cur.id}:${val}`, 'DELETE']]),
            pathIds
          });
          break;
        }

        const decision = describeDecision(cur, val);
        const cmpIdx = Math.min(cur.keys.length - 1, findChildIndex(cur, val));
        this._emitRead(recorder, `Delete(${val}): searching [${cur.keys.join(' | ')}] · ${decision}`, {
          highlights: { [cur.id]: 'VISIT' },
          pathIds,
          floating: { targetId: cur.id, val, targetVal: cur.keys[cmpIdx], decision, pillOnly: true }
        });

        if (isLeaf(cur)) {
          this._emitRead(recorder, `Delete(${val}): value not found in tree.`, {
            highlights: { [cur.id]: 'DELETE' },
            pathIds
          });
          return false;
        }

        const childIdx = findChildIndex(cur, val);
        stack.push({ parent: cur, childIdx });
        cur = cur.children[childIdx];
      }

      // 2. If internal node, swap with inorder successor in leftmost leaf of right subtree
      if (!isLeaf(cur)) {
        const targetNode = cur;
        const targetKeyIdx = keyIdx;
        stack.push({ parent: cur, childIdx: keyIdx + 1 });
        cur = cur.children[keyIdx + 1];
        pathIds.push(cur.id);

        while (!isLeaf(cur)) {
          this._emitRead(recorder, `Find inorder successor: go leftmost through [${cur.keys.join(' | ')}].`, {
            highlights: { [targetNode.id]: 'DELETE', [cur.id]: 'VISIT' },
            keyHighlights: new Map([[`${targetNode.id}:${val}`, 'DELETE']]),
            pathIds
          });
          stack.push({ parent: cur, childIdx: 0 });
          cur = cur.children[0];
          pathIds.push(cur.id);
        }

        const succVal = cur.keys[0];
        this._emitRead(
          recorder,
          `Inorder successor is ${succVal}. Swapping ${val} ↔ ${succVal}.`,
          {
            highlights: { [targetNode.id]: 'DELETE', [cur.id]: 'CHECK' },
            keyHighlights: new Map([
              [`${targetNode.id}:${val}`, 'DELETE'],
              [`${cur.id}:${succVal}`, 'CHECK']
            ]),
            pathIds,
            pause: 1.1
          }
        );

        this._markDirty();
        targetNode.keys[targetKeyIdx] = succVal;
        cur.keys[0] = val;

        emitStep(
          recorder,
          this.root,
          `Swapped ${val} ↔ ${succVal}. Now delete ${val} from leaf.`,
          {
            highlights: { [targetNode.id]: 'CHECK', [cur.id]: 'DELETE' },
            keyHighlights: new Map([
              [`${targetNode.id}:${succVal}`, 'CHECK'],
              [`${cur.id}:${val}`, 'DELETE']
            ]),
            pathIds,
            swapInfo: {
              fromNodeId: targetNode.id,
              fromVal: val,
              toNodeId: cur.id,
              toVal: succVal
            },
            eventKind: 'swap',
            pause: 1.3
          }
        );

        keyIdx = 0;
      }

      // 3. Remove key from leaf
      this._markDirty();
      cur.keys.splice(keyIdx, 1);

      if (cur.keys.length >= 1) {
        emitStep(recorder, this.root, `Delete(${val}): leaf shrinks to 2-node [${cur.keys.join(' | ')}].`, {
          highlights: { [cur.id]: 'FOUND' },
          pathIds
        });
        emitStep(recorder, this.root, `Delete(${val}) complete.`);
        return true;
      }

      // Leaf is now empty (0 keys) -> underflow!
      if (stack.length === 0) {
        this.root = null;
        this._markDirty();
        emitStep(recorder, null, `Delete(${val}): removed last key. Tree is now empty.`);
        return true;
      }

      emitStep(recorder, this.root, `Delete(${val}): empty leaf — underflow! Fixing upward…`, {
        highlights: { [cur.id]: 'DELETE' },
        badgeOverrides: new Map([[cur.id, { text: 'empty!', colorKey: 'DELETE' }]]),
        pathIds,
        eventKind: 'underflow',
        pause: 1.25
      });

      // 4. Resolve underflow bottom-up
      let hole = cur;
      while (hole.keys.length === 0) {
        if (stack.length === 0) {
          // Root became empty with exactly one child -> collapse height by 1!
          const oldRootId = this.root.id;
          this.root = hole.children[0] || null;
          this._markDirty();
          emitStep(
            recorder,
            this.root,
            `Root collapse: empty root removed, promoting child (height −1).`,
            {
              highlights: this.root ? { [this.root.id]: 'CHECK' } : {},
              collapseRootId: oldRootId,
              eventKind: 'collapse',
              pause: 1.35
            }
          );
          break;
        }

        const { parent, childIdx } = stack.pop();
        const leftSib = childIdx > 0 ? parent.children[childIdx - 1] : null;
        const rightSib = childIdx < parent.children.length - 1 ? parent.children[childIdx + 1] : null;

        // Prefer borrowing from a 3-node sibling (left first, then right)
        if (leftSib && leftSib.keys.length === 2) {
          const parentKey = parent.keys[childIdx - 1];
          const donorKey = leftSib.keys.pop();
          hole.keys.unshift(parentKey);
          parent.keys[childIdx - 1] = donorKey;
          if (!isLeaf(leftSib)) {
            hole.children.unshift(leftSib.children.pop());
          }
          emitStep(
            recorder,
            this.root,
            `Borrow from left sibling: ${donorKey} ↑ parent, ${parentKey} ↓ underflowing node.`,
            {
              highlights: {
                [leftSib.id]: 'CHILD',
                [parent.id]: 'CHECK',
                [hole.id]: 'NEW'
              },
              keyHighlights: new Map([
                [`${parent.id}:${donorKey}`, 'CHECK'],
                [`${hole.id}:${parentKey}`, 'NEW']
              ]),
              borrowInfo: {
                donorId: leftSib.id,
                receiverId: hole.id,
                parentId: parent.id,
                donorVal: donorKey,
                parentVal: parentKey,
                direction: 'right'
              },
              eventKind: 'borrow',
              pause: 1.35
            }
          );
          break;
        }

        if (rightSib && rightSib.keys.length === 2) {
          const parentKey = parent.keys[childIdx];
          const donorKey = rightSib.keys.shift();
          hole.keys.push(parentKey);
          parent.keys[childIdx] = donorKey;
          if (!isLeaf(rightSib)) {
            hole.children.push(rightSib.children.shift());
          }
          emitStep(
            recorder,
            this.root,
            `Borrow from right sibling: ${donorKey} ↑ parent, ${parentKey} ↓ underflowing node.`,
            {
              highlights: {
                [rightSib.id]: 'CHILD',
                [parent.id]: 'CHECK',
                [hole.id]: 'NEW'
              },
              keyHighlights: new Map([
                [`${parent.id}:${donorKey}`, 'CHECK'],
                [`${hole.id}:${parentKey}`, 'NEW']
              ]),
              borrowInfo: {
                donorId: rightSib.id,
                receiverId: hole.id,
                parentId: parent.id,
                donorVal: donorKey,
                parentVal: parentKey,
                direction: 'left'
              },
              eventKind: 'borrow',
              pause: 1.35
            }
          );
          break;
        }

        // Neither adjacent sibling can lend -> Merge!
        if (leftSib) {
          const sepKey = parent.keys.splice(childIdx - 1, 1)[0];
          const mergedNode = createNode(
            [...leftSib.keys, sepKey, ...hole.keys],
            [...leftSib.children, ...hole.children]
          );
          parent.children.splice(childIdx - 1, 2, mergedNode);

          const parentEmpty = parent.keys.length === 0;
          emitStep(
            recorder,
            this.root,
            parentEmpty
              ? `Merge with left sibling: pull ${sepKey} down into [${mergedNode.keys.join(' | ')}] → parent underflows!`
              : `Merge with left sibling: pull ${sepKey} down into [${mergedNode.keys.join(' | ')}].`,
            {
              highlights: {
                [mergedNode.id]: 'CHILD',
                [parent.id]: parentEmpty ? 'DELETE' : 'CHECK'
              },
              keyHighlights: new Map([[`${mergedNode.id}:${sepKey}`, 'CHECK']]),
              mergeInfo: {
                mergedId: mergedNode.id,
                fromIds: [leftSib.id, hole.id],
                droppedVal: sepKey,
                droppedFromId: parent.id
              },
              badgeOverrides: parentEmpty
                ? new Map([[parent.id, { text: 'empty!', colorKey: 'DELETE' }]])
                : new Map(),
              eventKind: 'merge',
              pause: 1.4
            }
          );
          hole = parent;
        } else if (rightSib) {
          const sepKey = parent.keys.splice(childIdx, 1)[0];
          const mergedNode = createNode(
            [...hole.keys, sepKey, ...rightSib.keys],
            [...hole.children, ...rightSib.children]
          );
          parent.children.splice(childIdx, 2, mergedNode);

          const parentEmpty = parent.keys.length === 0;
          emitStep(
            recorder,
            this.root,
            parentEmpty
              ? `Merge with right sibling: pull ${sepKey} down into [${mergedNode.keys.join(' | ')}] → parent underflows!`
              : `Merge with right sibling: pull ${sepKey} down into [${mergedNode.keys.join(' | ')}].`,
            {
              highlights: {
                [mergedNode.id]: 'CHILD',
                [parent.id]: parentEmpty ? 'DELETE' : 'CHECK'
              },
              keyHighlights: new Map([[`${mergedNode.id}:${sepKey}`, 'CHECK']]),
              mergeInfo: {
                mergedId: mergedNode.id,
                fromIds: [hole.id, rightSib.id],
                droppedVal: sepKey,
                droppedFromId: parent.id
              },
              badgeOverrides: parentEmpty
                ? new Map([[parent.id, { text: 'empty!', colorKey: 'DELETE' }]])
                : new Map(),
              eventKind: 'merge',
              pause: 1.4
            }
          );
          hole = parent;
        }
      }

      emitStep(recorder, this.root, `Delete(${val}) complete. All leaves remain at equal depth.`);
      return true;
    }

    findMin(recorder) {
      if (!this.root) {
        emitStep(recorder, null, 'Tree is empty; no minimum.');
        emitStep(recorder, null, 'Ready.', { pause: false });
        return null;
      }

      let cur = this.root;
      const pathIds = [];
      while (!isLeaf(cur)) {
        pathIds.push(cur.id);
        this._emitRead(recorder, `Node [${cur.keys.join(' | ')}] has leftmost child → moving left`, {
          highlights: { [cur.id]: 'VISIT' },
          pathIds
        });
        cur = cur.children[0];
      }
      pathIds.push(cur.id);
      const minVal = cur.keys[0];
      // Highlight ONLY the minimum key (important on 3-nodes!)
      this._emitRead(recorder, `Minimum element is ${minVal}`, {
        keyHighlights: new Map([[`${cur.id}:${minVal}`, 'FOUND']]),
        pathIds
      });
      this._emitRead(recorder, `Minimum is ${minVal}. Ready.`, { pause: false });
      return minVal;
    }

    findMax(recorder) {
      if (!this.root) {
        emitStep(recorder, null, 'Tree is empty; no maximum.');
        emitStep(recorder, null, 'Ready.', { pause: false });
        return null;
      }

      let cur = this.root;
      const pathIds = [];
      while (!isLeaf(cur)) {
        pathIds.push(cur.id);
        this._emitRead(recorder, `Node [${cur.keys.join(' | ')}] has rightmost child → moving right`, {
          highlights: { [cur.id]: 'VISIT' },
          pathIds
        });
        cur = cur.children[cur.children.length - 1];
      }
      pathIds.push(cur.id);
      const maxVal = cur.keys[cur.keys.length - 1];
      // Highlight ONLY the maximum key (important on 3-nodes!)
      this._emitRead(recorder, `Maximum element is ${maxVal}`, {
        keyHighlights: new Map([[`${cur.id}:${maxVal}`, 'FOUND']]),
        pathIds
      });
      this._emitRead(recorder, `Maximum is ${maxVal}. Ready.`, { pause: false });
      return maxVal;
    }

    inOrderTraversal(recorder) {
      if (!this.root) {
        emitStep(recorder, null, 'Tree is empty; traversal is []');
        emitStep(recorder, null, 'Ready.', { pause: false });
        return [];
      }

      const processedIds = [];
      const processedKeys = new Map();
      const sequence = [];
      const stackIds = [];

      const visit = node => {
        if (!node) return;
        stackIds.push(node.id);
        this._emitRead(recorder, `Visiting node [${node.keys.join(' | ')}]`, {
          highlights: { [node.id]: 'VISIT' },
          keyHighlights: new Map(processedKeys),
          pathIds: stackIds,
          processedIds,
          sequence
        });

        for (let i = 0; i < node.keys.length; i++) {
          if (node.children[i]) visit(node.children[i]);
          const val = node.keys[i];
          sequence.push(val);
          processedKeys.set(`${node.id}:${val}`, 'PROCESSED');
          const allNodeKeysDone = node.keys.every(k => processedKeys.has(`${node.id}:${k}`));
          if (allNodeKeysDone) processedIds.push(node.id);
          this._emitRead(recorder, `Visited ${val} → Sequence: [${sequence.join(', ')}]`, {
            keyHighlights: new Map(processedKeys),
            pathIds: stackIds,
            processedIds,
            sequence
          });
        }
        if (node.children[node.keys.length]) visit(node.children[node.keys.length]);
        stackIds.pop();
      };

      visit(this.root);
      this._emitRead(recorder, `In-Order traversal complete: [${sequence.join(', ')}]`, {
        keyHighlights: new Map(processedKeys),
        processedIds,
        sequence,
        sequenceHighlightLast: false,
        pause: true
      });
      this._emitRead(recorder, 'Ready.', { processedIds: [], sequence: [], pause: false });
      return sequence;
    }
  }

  function validateTree(rootNode) {
    if (!rootNode) {
      return { valid: true, height: 0, keys: 0, nodes2: 0, nodes3: 0, leafDepths: [] };
    }
    let valid = true;
    let keys = 0;
    let nodes2 = 0;
    let nodes3 = 0;
    const leafDepths = new Set();

    const walk = (node, depth, minBound, maxBound) => {
      if (node.keys.length < 1 || node.keys.length > 2) valid = false;
      if (node.keys.length === 1) nodes2++;
      if (node.keys.length === 2) nodes3++;
      keys += node.keys.length;

      for (let i = 0; i < node.keys.length; i++) {
        const k = node.keys[i];
        if (minBound !== null && k <= minBound) valid = false;
        if (maxBound !== null && k >= maxBound) valid = false;
        if (i > 0 && k <= node.keys[i - 1]) valid = false;
      }

      if (node.children.length === 0) {
        leafDepths.add(depth);
      } else {
        if (node.children.length !== node.keys.length + 1) valid = false;
        for (let i = 0; i < node.children.length; i++) {
          const lo = i === 0 ? minBound : node.keys[i - 1];
          const hi = i === node.keys.length ? maxBound : node.keys[i];
          walk(node.children[i], depth + 1, lo, hi);
        }
      }
    };

    walk(rootNode, 0, null, null);
    if (leafDepths.size > 1) valid = false;
    const height = leafDepths.size > 0 ? Math.max(...leafDepths) + 1 : 0;
    return { valid, height, keys, nodes2, nodes3, leafDepths: [...leafDepths] };
  }

  function collectTraversals(rootNode) {
    const inorder = [];
    const preorder = [];
    const levelOrder = [];

    const walkIn = node => {
      if (!node) return;
      for (let i = 0; i < node.keys.length; i++) {
        if (node.children[i]) walkIn(node.children[i]);
        inorder.push(node.keys[i]);
      }
      if (node.children[node.keys.length]) walkIn(node.children[node.keys.length]);
    };

    const walkPre = node => {
      if (!node) return;
      preorder.push(`[${node.keys.join('|')}]`);
      for (const c of node.children) walkPre(c);
    };

    if (rootNode) {
      walkIn(rootNode);
      walkPre(rootNode);
      const q = [rootNode];
      while (q.length) {
        const n = q.shift();
        levelOrder.push(`[${n.keys.join('|')}]`);
        for (const c of n.children) q.push(c);
      }
    }

    const stats = validateTree(rootNode);
    return {
      ...stats,
      summary: rootNode
        ? `Keys: ${stats.keys} · Height: ${stats.height} · 2-nodes: ${stats.nodes2} · 3-nodes: ${stats.nodes3}`
        : 'Empty tree (Keys: 0 · Height: 0)',
      inorder: inorder.length ? inorder.join(', ') : '∅',
      preorder: preorder.length ? preorder.join(' ') : '∅',
      level: levelOrder.length ? levelOrder.join(' ') : '∅'
    };
  }

  function buildFromValues(values) {
    const tree = new TwoThreeTree(null);
    for (const v of values) tree.insert(v, null);
    return tree.root;
  }

  const PRESETS = Object.freeze({
    initial: [50, 20, 70, 10, 30, 60, 80, 25, 40],
    split: {
      setup: [40, 20, 60, 10, 30, 50, 70, 25],
      op: 'insert',
      val: 28,
      msg: 'Setup ready. Next: Insert 28 → 4-node leaf [25|28|30] splits, promoting 28 into [20].',
      log: 'Demo: Leaf Split'
    },
    cascade: {
      setup: [10, 20, 30, 40, 50, 60],
      op: 'insert',
      val: 70,
      msg: 'Setup ready. Next: Insert 70 → cascading split creates a new root (height +1).',
      log: 'Demo: Cascading Split (New Root)'
    },
    borrow: {
      setup: [40, 20, 60, 10, 30, 50, 70, 5],
      op: 'delete',
      val: 30,
      msg: 'Setup ready. Next: Delete 30 → empty leaf borrows 10 from left 3-node via parent.',
      log: 'Demo: Delete with Sibling Borrow'
    },
    merge: {
      setup: [40, 20, 60, 10, 30, 50],
      op: 'delete',
      val: 10,
      msg: 'Setup ready. Next: Delete 10 → merges with sibling [30], pulling separator 20 down.',
      log: 'Demo: Delete with Sibling Merge'
    },
    collapse: {
      setup: [40, 20, 60, 10, 30, 50, 70],
      op: 'delete',
      val: 10,
      msg: 'Setup ready. Next: Delete 10 → cascading merge collapses root (height −1).',
      log: 'Demo: Root Collapse (Height −1)'
    }
  });

  domain.createNode = createNode;
  domain.cloneTree = cloneTree;
  domain.isLeaf = isLeaf;
  domain.emptyMeta = emptyMeta;
  domain.cloneMeta = cloneMeta;
  domain.TwoThreeTree = TwoThreeTree;
  domain.validateTree = validateTree;
  domain.collectTraversals = collectTraversals;
  domain.buildFromValues = buildFromValues;
  domain.PRESETS = PRESETS;
})(globalThis);
