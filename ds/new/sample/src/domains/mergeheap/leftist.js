            class Node {
                constructor(val, left = null, right = null, id = Node.nextId++, weightOverride = null, flags = {}) {
                    this.val = val;
                    this.left = left;
                    this.right = right;
                    this.weight = weightOverride !== null
                        ? weightOverride
                        : 1 + (left ? left.weight : 0) + (right ? right.weight : 0);
                    this.id = id;
                    this.isEmptySlot = false;
                    this.unassignedLeft = Boolean(flags.unassignedLeft);
                    this.unassignedRight = Boolean(flags.unassignedRight);
                    Object.freeze(this);
                }
            }
            Node.nextId = 0;

            const TreeUtils = {
                getWeight(node) {
                    return node ? node.weight : 0;
                },

                getHeight(node) {
                    if (!node) return 0;
                    return 1 + Math.max(this.getHeight(node.left), this.getHeight(node.right));
                },

                getRightSpineLength(node) {
                    let len = 0;
                    let cur = node;
                    while (cur) {
                        len++;
                        cur = cur.right;
                    }
                    return len;
                },

                collectIds(node, set = new Set()) {
                    if (!node) return set;
                    set.add(node.id);
                    this.collectIds(node.left, set);
                    this.collectIds(node.right, set);
                    return set;
                },

                createEmptySlot(id) {
                    return Object.freeze({
                        id,
                        val: '∅',
                        weight: 0,
                        left: null,
                        right: null,
                        isEmptySlot: true,
                        unassignedLeft: false,
                        unassignedRight: false
                    });
                },

                getTraversals(root) {
                    const inorder = [], preorder = [], postorder = [], level = [];
                    const inFn = n => { if (!n) return; inFn(n.left); inorder.push(n.val); inFn(n.right); };
                    const preFn = n => { if (!n) return; preorder.push(n.val); preFn(n.left); preFn(n.right); };
                    const postFn = n => { if (!n) return; postFn(n.left); postFn(n.right); postorder.push(n.val); };
                    inFn(root);
                    preFn(root);
                    postFn(root);

                    if (root) {
                        const q = [root];
                        for (let i = 0; i < q.length; i++) {
                            const cur = q[i];
                            level.push(cur.val);
                            if (cur.left) q.push(cur.left);
                            if (cur.right) q.push(cur.right);
                        }
                    }
                    return { inorder, preorder, postorder, level };
                }
            };

            /**
             * Standardized snapshot contract:
             * { roots, rootDepths, statsRoot, highlights, tree2Ids, weightHighlights, slotLabels, swapNodeIds, violationNull, pathIds, focusIndices, activeIds, shouldFit, speedScale, text, pause }
             */
            class SnapshotRecorder {
                constructor(initialRoots = [], initialStatsRoot = null, initialText = null) {
                    this.snapshots = [{
                        roots: initialRoots ? [...initialRoots] : [],
                        rootDepths: (initialRoots || []).map(() => 0),
                        statsRoot: initialStatsRoot || null,
                        highlights: new Map(),
                        tree2Ids: new Set(),
                        weightHighlights: new Set(),
                        slotLabels: new Map(),
                        swapNodeIds: new Set(),
                        violationNull: null,
                        pathIds: [],
                        focusIndices: null,
                        activeIds: null,
                        shouldFit: false,
                        speedScale: 1,
                        text: initialText,
                        pause: 0
                    }];
                }

                emit(roots, options = {}) {
                    const rawH = options.highlights;
                    const highlights = rawH instanceof Map
                        ? new Map(rawH)
                        : new Map(Array.isArray(rawH) ? rawH : []);

                    const rawSL = options.slotLabels;
                    const slotLabels = rawSL instanceof Map
                        ? new Map(rawSL)
                        : new Map(Array.isArray(rawSL) ? rawSL : []);

                    const pause = typeof options.pause === 'number'
                        ? options.pause
                        : (options.pause ? 0.72 : 0);

                    const filteredRoots = [];
                    const filteredDepths = [];
                    const rawRoots = roots || [];
                    const rawDepths = options.rootDepths || [];
                    for (let i = 0; i < rawRoots.length; i++) {
                        if (rawRoots[i]) {
                            filteredRoots.push(rawRoots[i]);
                            filteredDepths.push(rawDepths[i] !== undefined ? rawDepths[i] : 0);
                        }
                    }

                    this.snapshots.push({
                        roots: filteredRoots,
                        rootDepths: filteredDepths,
                        statsRoot: options.statsRoot !== undefined ? options.statsRoot : null,
                        highlights,
                        tree2Ids: options.tree2Ids ? new Set(options.tree2Ids) : new Set(),
                        weightHighlights: options.weightHighlights ? new Set(options.weightHighlights) : new Set(),
                        slotLabels,
                        swapNodeIds: options.swapNodeIds ? new Set(options.swapNodeIds) : new Set(),
                        violationNull: options.violationNull || null,
                        pathIds: options.pathIds ? [...options.pathIds] : [],
                        focusIndices: options.focusIndices ? [...options.focusIndices] : null,
                        activeIds: options.activeIds ? new Set(options.activeIds) : null,
                        shouldFit: Boolean(options.shouldFit),
                        speedScale: options.speedScale || 1,
                        text: options.text ?? null,
                        pause
                    });
                }
            }

            /* =================================================================
             * 3. WEIGHT-BIASED LEFTIST MIN-HEAP ENGINE (STRATEGY)
             * ================================================================= */
            class WBLTHeap {
                constructor() {
                    this.root = null;
                    this.history = [];
                    this.maxHistory = 25;
                }

                pushHistory(prevRoot) {
                    if (prevRoot === this.root) return false;
                    this.history.push(prevRoot);
                    if (this.history.length > this.maxHistory) this.history.shift();
                    return true;
                }

                restoreFromHistory() {
                    if (this.history.length === 0) return undefined;
                    this.root = this.history.pop();
                    return this.root;
                }

                clear() {
                    this.root = null;
                }

                mergeWithSteps(h1, h2, recorder, options = {}) {
                    const unrelatedQueue = options.unrelatedQueue || [];
                    const tree2Ids = options.tree2Ids || new Set();
                    const focusIndices = options.focusIndices || null;
                    const shouldFit = Boolean(options.shouldFit);
                    const speedScale = options.speedScale || 1;
                    const msgPrefix = options.msgPrefix || '';
                    const statsRoot = options.statsRoot !== undefined ? options.statsRoot : null;

                    let mergeStepGroup = 0;

                    const takeSnapshot = (mainTree, floating = [], opts = {}) => {
                        const highlights = (opts.highlightIds || []).map(id => [id, 'COMPARE']);
                        const floatingDepths = opts.floatingDepths || floating.map(() => 0);
                        const allRoots = [mainTree, ...floating, ...unrelatedQueue];
                        const allDepths = [
                            0,
                            ...floatingDepths,
                            ...unrelatedQueue.map(() => 0)
                        ];
                        recorder.emit(allRoots, {
                            rootDepths: allDepths,
                            statsRoot,
                            highlights,
                            tree2Ids,
                            weightHighlights: opts.weightHighlightIds || [],
                            slotLabels: opts.slotLabels || new Map(),
                            swapNodeIds: opts.swapNodeIds || [],
                            violationNull: opts.violationNull || null,
                            pathIds: opts.pathIds || [],
                            focusIndices,
                            activeIds: opts.activeIds !== undefined ? opts.activeIds : null,
                            shouldFit,
                            speedScale,
                            text: `${msgPrefix}${opts.msg}`,
                            pause: opts.pause || false
                        });
                    };

                    const mergeRec = (a, b, parentVal, parentId, wrap, pathIds, depth = 0, passedEmptyA = null, passedEmptyB = null) => {
                        const grp = mergeStepGroup++;
                        const callIds = new Set();
                        TreeUtils.collectIds(a, callIds);
                        TreeUtils.collectIds(b, callIds);

                        // Base case 1: Both trees are empty -> explicit recursive call step aligned at depth
                        if (!a && !b) {
                            const emptyA = passedEmptyA || TreeUtils.createEmptySlot(`recEmptyA_${depth}_${grp}`);
                            const emptyB = passedEmptyB || TreeUtils.createEmptySlot(`recEmptyB_${depth}_${grp}`);
                            const activeSet = new Set([emptyA.id, emptyB.id]);

                            takeSnapshot(wrap(emptyA), [emptyB], {
                                msg: `Recursive call (depth ${depth}): merge(∅, ∅)`,
                                floatingDepths: [depth],
                                slotLabels: new Map([
                                    [emptyA.id, 'H1 (∅)'],
                                    [emptyB.id, 'H2 (∅)']
                                ]),
                                pathIds,
                                activeIds: activeSet,
                                pause: true
                            });

                            takeSnapshot(wrap(null), [], {
                                msg: `Base case (depth ${depth}): both trees are empty (∅) -> returns ∅.`,
                                pathIds,
                                activeIds: new Set(),
                                pause: true
                            });
                            return null;
                        }

                        // Base case 2: One tree is empty -> explicit recursive call step aligned at depth
                        if (!a || !b) {
                            const survivor = a || b;
                            const emptySlot = (!a ? passedEmptyA : passedEmptyB) ||
                                TreeUtils.createEmptySlot(`recEmpty_${depth}_${grp}`);
                            const activeSet = new Set([...callIds, emptySlot.id]);

                            if (!a) {
                                takeSnapshot(wrap(emptySlot), [b], {
                                    msg: `Recursive call (depth ${depth}): merge(∅, ${b.val})`,
                                    floatingDepths: [depth],
                                    highlightIds: [b.id],
                                    slotLabels: new Map([
                                        [emptySlot.id, 'H1 (∅)'],
                                        [b.id, 'H2']
                                    ]),
                                    pathIds,
                                    activeIds: activeSet,
                                    pause: true
                                });
                            } else {
                                takeSnapshot(wrap(a), [emptySlot], {
                                    msg: `Recursive call (depth ${depth}): merge(${a.val}, ∅)`,
                                    floatingDepths: [depth],
                                    highlightIds: [a.id],
                                    slotLabels: new Map([
                                        [a.id, 'H1'],
                                        [emptySlot.id, 'H2 (∅)']
                                    ]),
                                    pathIds,
                                    activeIds: activeSet,
                                    pause: true
                                });
                            }

                            const nextPath = parentId !== null ? [...pathIds, survivor.id] : pathIds;
                            takeSnapshot(wrap(survivor), [], {
                                msg: parentId !== null
                                    ? `Base case (depth ${depth}): other tree is empty (∅) -> attached ${survivor.val} to Right of ${parentVal}`
                                    : `Base case (depth ${depth}): other tree is empty (∅) -> returns ${survivor.val}.`,
                                highlightIds: parentId !== null ? [survivor.id, parentId] : [survivor.id],
                                pathIds: nextPath,
                                activeIds: new Set(callIds),
                                pause: true
                            });
                            return survivor;
                        }

                        // General case: Explicit recursive call aligned at `depth`
                        takeSnapshot(wrap(a), [b], {
                            msg: `Recursive call (depth ${depth}): merge(${a.val}, ${b.val})`,
                            floatingDepths: [depth],
                            highlightIds: [a.id, b.id],
                            slotLabels: new Map([
                                [a.id, 'H1'],
                                [b.id, 'H2']
                            ]),
                            pathIds,
                            activeIds: new Set(callIds),
                            pause: true
                        });

                        const winnerNode = a.val <= b.val ? a : b;
                        const floaterNode = a.val <= b.val ? b : a;

                        takeSnapshot(wrap(winnerNode), [floaterNode], {
                            msg: `Comparing roots (depth ${depth}): ${a.val} vs ${b.val} -> ${winnerNode.val} stays`,
                            floatingDepths: [depth],
                            highlightIds: [a.id, b.id],
                            pathIds,
                            activeIds: new Set(callIds),
                            pause: true
                        });

                        const cur = winnerNode;
                        const other = floaterNode;
                        const totalWeight = cur.weight + other.weight;
                        const nextPath = [...pathIds, cur.id];

                        // Right child of `cur` becomes unassigned (dashed line) while recursively merging cur.right and other
                        const curUnassignedRight = new Node(cur.val, cur.left, null, cur.id, totalWeight, {
                            unassignedRight: true
                        });
                        const emptyRight = cur.right ? null : TreeUtils.createEmptySlot(`emptyR_${cur.id}_${grp}`);
                        const rightCand = cur.right || emptyRight;
                        const descActiveIds = new Set([...callIds, rightCand.id]);

                        takeSnapshot(wrap(curUnassignedRight), [rightCand, other], {
                            msg: `Descending right spine of ${cur.val}: prepare merge(${cur.right ? cur.right.val : '∅'}, ${other.val}) at depth ${depth + 1}`,
                            floatingDepths: [depth + 1, depth + 1],
                            highlightIds: [cur.id],
                            slotLabels: new Map([
                                [rightCand.id, cur.right ? 'R' : 'R (empty)'],
                                [other.id, 'Other']
                            ]),
                            pathIds: nextPath,
                            activeIds: descActiveIds,
                            pause: true
                        });

                        const mergedRight = mergeRec(
                            cur.right,
                            other,
                            cur.val,
                            cur.id,
                            sub => wrap(new Node(
                                cur.val,
                                cur.left,
                                sub,
                                cur.id,
                                sub ? null : totalWeight,
                                { unassignedRight: !sub }
                            )),
                            nextPath,
                            depth + 1,
                            emptyRight,
                            null
                        );

                        const updatedCur = new Node(cur.val, cur.left, mergedRight, cur.id);
                        const wL = TreeUtils.getWeight(updatedCur.left);
                        const wR = TreeUtils.getWeight(updatedCur.right);
                        const unwindIds = TreeUtils.collectIds(updatedCur);

                        takeSnapshot(wrap(updatedCur), [], {
                            msg: `Back at ${updatedCur.val} (depth ${depth}). Weight: ${updatedCur.weight} (L:${wL}, R:${wR})`,
                            highlightIds: [updatedCur.id],
                            pathIds: nextPath,
                            activeIds: unwindIds
                        });

                        if (wL < wR) {
                            const highlightWeights = updatedCur.right ? [updatedCur.right.id] : [];
                            const violationNull = !updatedCur.left ? { nodeId: updatedCur.id, side: 'L' } : null;

                            takeSnapshot(wrap(updatedCur), [], {
                                msg: `Leftist Violation at ${updatedCur.val} (wL=${wL} < wR=${wR}). Swapping children.`,
                                highlightIds: [updatedCur.id],
                                weightHighlightIds: highlightWeights,
                                swapNodeIds: [updatedCur.id],
                                violationNull,
                                pathIds: nextPath,
                                activeIds: unwindIds,
                                pause: true
                            });

                            const swappedCur = new Node(updatedCur.val, updatedCur.right, updatedCur.left, updatedCur.id);
                            takeSnapshot(wrap(swappedCur), [], {
                                msg: `Children swapped at ${swappedCur.val} (wL=${wR} >= wR=${wL}).`,
                                highlightIds: [swappedCur.id],
                                weightHighlightIds: highlightWeights,
                                pathIds,
                                activeIds: unwindIds,
                                pause: true
                            });
                            return swappedCur;
                        }

                        return updatedCur;
                    };

                    const mergedResult = mergeRec(h1, h2, null, null, sub => sub, [], 0);
                    takeSnapshot(mergedResult, [], { msg: 'Merge Complete.', activeIds: null });
                    return mergedResult;
                }

                insert(val, recorder, msgPrefix = '') {
                    const newNode = new Node(val);
                    const tree2Ids = TreeUtils.collectIds(newNode);
                    const merged = this.mergeWithSteps(this.root, newNode, recorder, {
                        tree2Ids,
                        msgPrefix,
                        statsRoot: this.root
                    });
                    this.root = merged;
                    return merged;
                }

                deleteMin(recorder) {
                    if (!this.root) {
                        recorder.emit([], { statsRoot: null, pause: true, text: 'Heap is empty.' });
                        return null;
                    }

                    const deletedRoot = this.root;
                    const minVal = deletedRoot.val;

                    recorder.emit([deletedRoot], {
                        statsRoot: deletedRoot,
                        highlights: [[deletedRoot.id, 'DELETE']],
                        pause: true,
                        text: `Selected Minimum (${minVal}) for deletion`
                    });

                    const h1 = deletedRoot.left;
                    const h2 = deletedRoot.right;
                    const childrenRoots = [h1, h2].filter(Boolean);
                    const tree2Ids = h2 ? TreeUtils.collectIds(h2) : new Set();

                    recorder.emit(childrenRoots, {
                        statsRoot: deletedRoot,
                        tree2Ids,
                        text: 'Removing root...'
                    });

                    if (childrenRoots.length === 0) {
                        this.root = null;
                        recorder.emit([], { statsRoot: null, text: 'Heap is now empty.' });
                        return minVal;
                    }

                    if (childrenRoots.length === 1) {
                        this.root = childrenRoots[0];
                        recorder.emit([this.root], {
                            statsRoot: this.root,
                            tree2Ids,
                            text: 'Root removed. Single child becomes root.'
                        });
                        recorder.emit([this.root], {
                            statsRoot: this.root,
                            text: `Deleted Min (${minVal}). Ready.`
                        });
                        return minVal;
                    }

                    this.root = this.mergeWithSteps(h1, h2, recorder, {
                        tree2Ids,
                        statsRoot: deletedRoot
                    });

                    recorder.emit([this.root], {
                        statsRoot: this.root,
                        text: `Deleted Min (${minVal}). Ready.`
                    });
                    return minVal;
                }

                minimum(recorder) {
                    if (!this.root) {
                        recorder.emit([], { statsRoot: null, pause: true, text: 'Heap is empty.' });
                        return null;
                    }
                    const minVal = this.root.val;
                    recorder.emit([this.root], {
                        statsRoot: this.root,
                        highlights: [[this.root.id, 'MINIMUM']],
                        pause: true,
                        text: `Minimum element is ${minVal} (Root, O(1))`
                    });
                    recorder.emit([this.root], {
                        statsRoot: this.root,
                        text: `Minimum: ${minVal}. Ready.`
                    });
                    return minVal;
                }
            }


export { Node, TreeUtils, SnapshotRecorder, WBLTHeap };
