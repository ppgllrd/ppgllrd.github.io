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
             * { roots, rootDepths, statsRoot, highlights, tree2Ids, weightHighlights, slotLabels, focusIndices, activeIds, shouldFit, speedScale, text, pause }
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
             * 3. MAXIPHOBIC MIN-HEAP ENGINE (STRATEGY)
             * ================================================================= */
            class MaxiphobicHeap {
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

                    const takeSnapshot = (
                        mainTree,
                        msg,
                        {
                            floatingNodes = [],
                            floatingDepths = [],
                            highlightIds = [],
                            weightHighlightIds = [],
                            pause = false,
                            slotLabels = new Map(),
                            activeIds = null
                        } = {}
                    ) => {
                        const highlights = highlightIds.map(id => [id, 'COMPARE']);
                        const allRoots = [mainTree, ...floatingNodes, ...unrelatedQueue];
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
                            weightHighlights: weightHighlightIds,
                            slotLabels,
                            focusIndices,
                            activeIds,
                            shouldFit,
                            speedScale,
                            text: `${msgPrefix}${msg}`,
                            pause
                        });
                    };

                    const mergeRec = (a, b, wrap, depth = 0, passedEmptyA = null, passedEmptyB = null) => {
                        const grp = mergeStepGroup++;
                        const callIds = new Set();
                        TreeUtils.collectIds(a, callIds);
                        TreeUtils.collectIds(b, callIds);

                        // Base case 1: Both trees are empty -> reuse empty nodes so they glide smoothly
                        if (!a && !b) {
                            const emptyA = passedEmptyA || TreeUtils.createEmptySlot(`recEmptyA_${depth}_${grp}`);
                            const emptyB = passedEmptyB || TreeUtils.createEmptySlot(`recEmptyB_${depth}_${grp}`);
                            const activeSet = new Set([emptyA.id, emptyB.id]);

                            takeSnapshot(
                                wrap(emptyA),
                                `Recursive call (depth ${depth}): merge(∅, ∅)`,
                                {
                                    floatingNodes: [emptyB],
                                    floatingDepths: [depth],
                                    pause: true,
                                    slotLabels: new Map([
                                        [emptyA.id, 'H1 (∅)'],
                                        [emptyB.id, 'H2 (∅)']
                                    ]),
                                    activeIds: activeSet
                                }
                            );

                            takeSnapshot(
                                wrap(null),
                                `Base case (depth ${depth}): both trees are empty (∅) -> returns ∅.`,
                                {
                                    pause: true,
                                    activeIds: new Set()
                                }
                            );
                            return null;
                        }

                        // Base case 2: One tree is empty -> reuse empty node so it glides smoothly into H1(∅) / H2(∅)
                        if (!a || !b) {
                            const survivor = a || b;
                            const emptySlot = (!a ? passedEmptyA : passedEmptyB) ||
                                TreeUtils.createEmptySlot(`recEmpty_${depth}_${grp}`);
                            const activeSet = new Set([...callIds, emptySlot.id]);

                            if (!a) {
                                takeSnapshot(
                                    wrap(emptySlot),
                                    `Recursive call (depth ${depth}): merge(∅, ${b.val})`,
                                    {
                                        floatingNodes: [b],
                                        floatingDepths: [depth],
                                        highlightIds: [b.id],
                                        pause: true,
                                        slotLabels: new Map([
                                            [emptySlot.id, 'H1 (∅)'],
                                            [b.id, 'H2']
                                        ]),
                                        activeIds: activeSet
                                    }
                                );
                            } else {
                                takeSnapshot(
                                    wrap(a),
                                    `Recursive call (depth ${depth}): merge(${a.val}, ∅)`,
                                    {
                                        floatingNodes: [emptySlot],
                                        floatingDepths: [depth],
                                        highlightIds: [a.id],
                                        pause: true,
                                        slotLabels: new Map([
                                            [a.id, 'H1'],
                                            [emptySlot.id, 'H2 (∅)']
                                        ]),
                                        activeIds: activeSet
                                    }
                                );
                            }

                            takeSnapshot(
                                wrap(survivor),
                                `Base case (depth ${depth}): other tree is empty (∅) -> returns ${survivor.val} (w=${survivor.weight}).`,
                                {
                                    highlightIds: [survivor.id],
                                    pause: true,
                                    activeIds: new Set(callIds)
                                }
                            );
                            return survivor;
                        }

                        // General case: Both trees non-empty -> explicit recursive call aligned at `depth`
                        takeSnapshot(
                            wrap(a),
                            `Recursive call (depth ${depth}): merge(${a.val}, ${b.val})`,
                            {
                                floatingNodes: [b],
                                floatingDepths: [depth],
                                highlightIds: [a.id, b.id],
                                pause: true,
                                slotLabels: new Map([
                                    [a.id, 'H1'],
                                    [b.id, 'H2']
                                ]),
                                activeIds: new Set(callIds)
                            }
                        );

                        const winnerNode = a.val <= b.val ? a : b;
                        const floaterNode = a.val <= b.val ? b : a;

                        takeSnapshot(
                            wrap(winnerNode),
                            `Comparing roots (depth ${depth}): ${a.val} vs ${b.val} -> ${winnerNode.val} stays`,
                            {
                                floatingNodes: [floaterNode],
                                floatingDepths: [depth],
                                highlightIds: [a.id, b.id],
                                pause: true,
                                activeIds: new Set(callIds)
                            }
                        );

                        const cur = winnerNode;
                        const other = floaterNode;
                        const totalWeight = cur.weight + other.weight;
                        const left = cur.left;
                        const right = cur.right;

                        // Both Left and Right children are unassigned yet -> render with dashed lines
                        const curDetached = new Node(cur.val, null, null, cur.id, totalWeight, {
                            unassignedLeft: true,
                            unassignedRight: true
                        });

                        const wL = TreeUtils.getWeight(left);
                        const wR = TreeUtils.getWeight(right);
                        const wO = TreeUtils.getWeight(other);
                        const maxW = Math.max(wL, wR, wO);

                        const emptyL = left ? null : TreeUtils.createEmptySlot(`emptyL_${cur.id}_${grp}`);
                        const emptyR = right ? null : TreeUtils.createEmptySlot(`emptyR_${cur.id}_${grp}`);

                        const candL = left || emptyL;
                        const candR = right || emptyR;
                        const candO = other;

                        const slotLabels = new Map([
                            [candL.id, left ? 'L' : 'L (empty)'],
                            [candR.id, right ? 'R' : 'R (empty)'],
                            [candO.id, 'Other']
                        ]);

                        let winner, loser1, loser2, rem1, rem2, choiceMsg;
                        if (wL === maxW) {
                            winner = left;
                            loser1 = right; loser2 = other;
                            rem1 = candR; rem2 = candO;
                            choiceMsg = `Left child (w=${wL}) is heaviest -> stays Left.`;
                        } else if (wR === maxW) {
                            winner = right;
                            loser1 = left; loser2 = other;
                            rem1 = candL; rem2 = candO;
                            choiceMsg = `Right child (w=${wR}) is heaviest -> moves to Left.`;
                        } else {
                            winner = other;
                            loser1 = left; loser2 = right;
                            rem1 = candL; rem2 = candR;
                            choiceMsg = `Other heap (w=${wO}) is heaviest -> moves to Left.`;
                        }

                        const labelL = left ? `L(w=${wL})` : 'L(∅, w=0)';
                        const labelR = right ? `R(w=${wR})` : 'R(∅, w=0)';
                        const labelO = `Other(w=${wO})`;
                        const allCands = [candL, candR, candO];
                        const candActiveIds = new Set([cur.id, ...callIds, candL.id, candR.id, candO.id]);

                        takeSnapshot(
                            wrap(curDetached),
                            `3 Subheaps: ${labelL}, ${labelR}, ${labelO}`,
                            {
                                floatingNodes: allCands,
                                floatingDepths: [depth + 1, depth + 1, depth + 1],
                                highlightIds: [cur.id],
                                pause: true,
                                slotLabels,
                                activeIds: candActiveIds
                            }
                        );

                        const weightHighs = winner ? [winner.id] : [];
                        takeSnapshot(
                            wrap(curDetached),
                            choiceMsg,
                            {
                                floatingNodes: allCands,
                                floatingDepths: [depth + 1, depth + 1, depth + 1],
                                highlightIds: [cur.id],
                                weightHighlightIds: weightHighs,
                                pause: true,
                                slotLabels,
                                activeIds: candActiveIds
                            }
                        );

                        // Left child is now assigned; Right child remains unassigned (dashed line) until recursive merge resolves
                        const curWithLeft = new Node(cur.val, winner, null, cur.id, totalWeight, {
                            unassignedRight: true
                        });

                        const rem1Label = slotLabels.get(rem1.id);
                        const rem2Label = slotLabels.get(rem2.id);

                        const remActiveIds = new Set([cur.id, ...callIds, rem1.id, rem2.id]);
                        takeSnapshot(
                            wrap(curWithLeft),
                            `Attach heaviest to Left; prepare recursive merge of ${rem1Label} & ${rem2Label} at depth ${depth + 1}.`,
                            {
                                floatingNodes: [rem1, rem2],
                                floatingDepths: [depth + 1, depth + 1],
                                highlightIds: [cur.id],
                                weightHighlightIds: weightHighs,
                                pause: true,
                                slotLabels: new Map([
                                    [rem1.id, rem1Label],
                                    [rem2.id, rem2Label]
                                ]),
                                activeIds: remActiveIds
                            }
                        );

                        // Pass existing empty slot instances forward so they glide smoothly into H1(∅) / H2(∅)
                        const mergedRight = mergeRec(
                            loser1,
                            loser2,
                            sub => wrap(new Node(
                                cur.val,
                                winner,
                                sub,
                                cur.id,
                                sub ? null : totalWeight,
                                { unassignedRight: !sub }
                            )),
                            depth + 1,
                            rem1.isEmptySlot ? rem1 : null,
                            rem2.isEmptySlot ? rem2 : null
                        );

                        return new Node(cur.val, winner, mergedRight, cur.id);
                    };

                    const mergedResult = mergeRec(h1, h2, sub => sub, 0);
                    takeSnapshot(mergedResult, 'Merge complete.', { activeIds: null });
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


export { Node, TreeUtils, SnapshotRecorder, MaxiphobicHeap };
