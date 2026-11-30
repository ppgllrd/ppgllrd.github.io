(function (root) {
  const AlgoStruct = (root.AlgoStruct = root.AlgoStruct || {});
  const domains = (AlgoStruct.domains = AlgoStruct.domains || {});
  const domain = (domains.clinkedlist = domains.clinkedlist || {});
            const THEMES = {
                light: {
                    BG_DOT: 'rgba(31, 35, 40, 0.11)',
                    PTR_BLUE: '#1565C0',
                    GREEN: '#00B843',
                    NODE_PTR_BG: '#91F4F4',
                    NODE_VAL_BG: '#B6F8B6',
                    VAL_TEXT: '#E60000',
                    RED: '#E60000',
                    LIST_BG: '#C78CFF',
                    LIST_ARROW: '#8D35C9',
                    DANGLING: '#EF6C00',
                    TEXT_DARK: '#1F2328',
                    PILL_BG: '#FFFFFF',
                    PILL_BORDER: '#CBD5E1',
                    RING_FOCUS: '#1565C0'
                },
                dark: {
                    BG_DOT: 'rgba(230, 237, 243, 0.09)',
                    PTR_BLUE: '#58A6FF',
                    GREEN: '#4ADE80',
                    NODE_PTR_BG: '#0D4F5C',
                    NODE_VAL_BG: '#235334',
                    VAL_TEXT: '#FF8A80',
                    RED: '#FF5252',
                    LIST_BG: '#4A236E',
                    LIST_ARROW: '#CE93D8',
                    DANGLING: '#FFA726',
                    TEXT_DARK: '#E6EDF3',
                    PILL_BG: '#1F2630',
                    PILL_BORDER: '#444C56',
                    RING_FOCUS: '#58A6FF'
                }
            };

            const VISUAL = (() => {
                const CELL = 58;
                const NODE_WIDTH = CELL * 2;
                const NODE_GAP = CELL;
                const NODE_STEP = NODE_WIDTH + NODE_GAP;
                const STRUCT_X = 205;
                const STRUCT_Y = 155;
                const STRUCT_FIELD_WIDTH = 58;
                const POINTER_BOX_WIDTH = 60;
                const POINTER_BOX_HEIGHT = CELL;

                return Object.freeze({
                    node: Object.freeze({
                        cell: CELL,
                        width: NODE_WIDTH,
                        gap: NODE_GAP,
                        step: NODE_STEP,
                        pointerDotRadius: 7.5,
                        indexLabelOffsetX: 4,
                        indexLabelOffsetY: 8,
                        valueBaselineCorrection: 2,
                        flashPadding: 8,
                        elementFlashPadding: 1
                    }),
                    list: Object.freeze({
                        originX: 360,
                        originY: STRUCT_Y,
                        tempY: 78,
                        tempNodeYOffset: 120,
                        tempPointerXOffset: 100,
                        insertPointerXOffset: 120,
                        pointerTraversalYOffset: 107,
                        pointerFallbackXOffset: 180,
                        toDeleteXOffsetFromCurrent: 160,
                        nullPointerXOffset: 50,
                        nullPointerFallbackXOffset: 220
                    }),
                    struct: Object.freeze({
                        x: STRUCT_X,
                        y: STRUCT_Y,
                        fieldWidth: STRUCT_FIELD_WIDTH,
                        rowHeightFactor: 0.95,
                        labelOffsetX: 16,
                        listLabelOffsetX: 145,
                        listLabelOffsetY: 62,
                        listPointerBoxOffsetX: 125,
                        listPointerBoxOffsetY: 108,
                        listPointerDotOffsetX: 125 - CELL / 2,
                        listPointerDotOffsetY: 108 - CELL / 2,
                        listPointerArrowTargetYOffset: 8,
                        pointerDotRadius: 8,
                        lastArrowTargetYFactor: 1.0
                    }),
                    pointerBox: Object.freeze({
                        width: POINTER_BOX_WIDTH,
                        height: POINTER_BOX_HEIGHT,
                        centerX: POINTER_BOX_WIDTH / 2,
                        centerY: POINTER_BOX_HEIGHT / 2,
                        dotRadius: 8,
                        labelOffsetX: 12,
                        labelBaselineOffsetY: 40,
                        auxLabelYOffset: 10,
                        auxTargetXOffset: 50
                    }),
                    bounds: Object.freeze({
                        defaultMinX: 20,
                        defaultMinY: 35,
                        defaultMaxX: 760,
                        defaultMaxY: 460,
                        nodeLeftPadding: 170,
                        nodeRightPadding: 230,
                        nodeTopPadding: 150,
                        nodeBottomPadding: 210,
                        pnodeLeftPadding: 30,
                        pnodeRightPadding: 220,
                        pnodeTopPadding: 40,
                        pnodeBottomPadding: 120,
                        pointerLeftPadding: 80,
                        pointerRightPadding: 120,
                        pointerTopPadding: 50,
                        pointerBottomPadding: 100
                    }),
                    stroke: Object.freeze({
                        normalWidth: 3,
                        flashWidth: 5,
                        crossWidth: 6,
                        arrowHeadLength: 16,
                        detourOffset: 46,
                        lastArrowHorizontalOffset: 24,
                        detourThreshold: 0.001
                    }),
                    animation: Object.freeze({
                        flashMinAlpha: 0.3,
                        flashMaxAlphaDelta: 0.7,
                        flashPeriodMs: 110
                    }),
                    fonts: Object.freeze({
                        structLabel: '25px monospace',
                        index: '24px monospace',
                        pointerLabel: '23px monospace',
                        auxPointerLabel: '21px monospace'
                    }),
                    overlay: Object.freeze({
                        nodeFlashExpansion: 16,
                        elementFlashExpansion: 2,
                        nodeFlashCornerRadius: 8,
                        structFlashRadius: 28,
                        pNextFlashRadius: 29,
                        crossExpansion: 7
                    }),
                    random: Object.freeze({
                        minSize: 2,
                        sizeRange: 4,
                        minValue: 1,
                        valueRange: 9,
                        sortedProbability: 0.33
                    })
                });
            })();

            /* =================================================================
             * 2. PURE DATA MODEL & UNIFIED SNAPSHOT CONTRACT
             * ================================================================= */
            class ListNode {
                constructor(val, id = ListNode.nextId++) {
                    this.val = val;
                    this.id = id;
                    Object.freeze(this);
                }
            }
            ListNode.nextId = 0;

            const EMPTY_ITEMS = Object.freeze([]);

            const ListUtils = {
                getSize(items) { return items ? items.length : 0; },
                getFirst(items) { return items && items.length > 0 ? items[0].val : null; },
                getLast(items) { return items && items.length > 0 ? items[items.length - 1].val : null; },
                toArray(items) { return items ? items.map(n => n.val) : []; }
            };

            function resolvePointerState(explicitState, target, hasExplicitCoords = false) {
                if (explicitState === 'uninitialized' || explicitState === 'null' || explicitState === 'initialized') {
                    return explicitState;
                }
                if (target === undefined) return 'uninitialized';
                if (target === null && !hasExplicitCoords) return 'null';
                return 'initialized';
            }

            class SnapshotRecorder {
                constructor(initialItems = EMPTY_ITEMS) {
                    this.snapshots = [];
                    this.defaultStats = initialItems;
                }

                relink(nodes) {
                    nodes.forEach((n, i) => {
                        n.index = i;
                        n.next = i < nodes.length - 1 ? nodes[i + 1].id : null;
                        n.nextState = n.next === null ? 'null' : 'initialized';
                    });
                }

                buildSnap(text, nodes, extra = {}) {
                    const clonedNodes = (nodes || []).map(n => ({ ...n }));
                    if (!extra.preserveLinks) this.relink(clonedNodes);

                    const originalText = String(text ?? '');
                    const visualOnly = extra.visualOnly !== undefined
                        ? Boolean(extra.visualOnly)
                        : /^\s*Visualization only:/i.test(originalText);

                    const statsItems = extra.statsItems !== undefined ? extra.statsItems : this.defaultStats;
                    if (extra.statsItems !== undefined) this.defaultStats = extra.statsItems;

                    return {
                        nodes: clonedNodes,
                        firstId: extra.firstId !== undefined ? extra.firstId : (clonedNodes[0]?.id ?? null),
                        lastId: extra.lastId !== undefined ? extra.lastId : (clonedNodes[clonedNodes.length - 1]?.id ?? null),
                        size: extra.size ?? clonedNodes.length,
                        statsItems,
                        ...extra,
                        visualOnly,
                        keepStatus: Boolean(extra.keepStatus),
                        text: (visualOnly && !extra.keepStatus) ? '' : originalText,
                        pause: Boolean(extra.pause)
                    };
                }

                emit(text, nodes, extra = {}) {
                    this.snapshots.push(this.buildSnap(text, nodes, extra));
                }

                cloneSnap(s) {
                    return {
                        ...s,
                        nodes: (s.nodes || []).map(n => ({ ...n })),
                        pnode: s.pnode ? { ...s.pnode } : undefined,
                        ptrs: s.ptrs ? s.ptrs.map(p => ({ ...p })) : undefined,
                        redPtrs: s.redPtrs ? [...s.redPtrs] : [],
                        greenPtrs: s.greenPtrs ? [...s.greenPtrs] : [],
                        redPNext: s.redPNext ? [...s.redPNext] : [],
                        greenPNext: s.greenPNext ? [...s.greenPNext] : [],
                        flashPtrs: s.flashPtrs ? [...s.flashPtrs] : [],
                        flashPtrCross: s.flashPtrCross ? [...s.flashPtrCross] : undefined
                    };
                }

                clearHighlights(s) {
                    const q = this.cloneSnap(s);
                    delete q.redPFirst;
                    delete q.greenPFirst;
                    delete q.redPLast;
                    delete q.greenPLast;
                    delete q.redPNode;
                    delete q.greenPNode;
                    delete q.markPLastArrow;
                    delete q.greenPList;
                    q.redPtrs = [];
                    q.greenPtrs = [];
                    q.redPNext = [];
                    q.greenPNext = [];
                    delete q.flashPFirst;
                    delete q.flashPLast;
                    delete q.flashSize;
                    delete q.flashPNext;
                    q.flashPtrs = [];
                    q.nodes = q.nodes.map(n => {
                        const copy = { ...n };
                        delete copy.flashNew;
                        delete copy.flashPNext;
                        delete copy.flashElement;
                        return copy;
                    });
                    return q;
                }

                applyColor(s, ref, color) {
                    if (!ref) return s;
                    const isGreen = color === 'green';
                    if (ref.kind === 'ptr') {
                        const list = isGreen ? s.greenPtrs : s.redPtrs;
                        if (!list.includes(ref.label)) list.push(ref.label);
                    } else if (ref.kind === 'struct') {
                        if (ref.name === 'first') {
                            if (isGreen) s.greenPFirst = true;
                            else s.redPFirst = true;
                        } else if (ref.name === 'last') {
                            if (isGreen) s.greenPLast = true;
                            else s.redPLast = true;
                        }
                    } else if (ref.kind === 'plist') {
                        if (isGreen) s.greenPList = true;
                    } else if (ref.kind === 'next' && ref.id != null) {
                        const list = isGreen ? s.greenPNext : s.redPNext;
                        if (!list.includes(ref.id)) list.push(ref.id);
                    } else if (ref.kind === 'pnode') {
                        if (isGreen) s.greenPNode = true;
                        else s.redPNode = true;
                    }
                    return s;
                }

                applyFlash(s, ref) {
                    if (!ref) return s;
                    if (ref.kind === 'ptr') {
                        if (!s.flashPtrs.includes(ref.label)) s.flashPtrs.push(ref.label);
                    } else if (ref.kind === 'struct') {
                        if (ref.name === 'first') s.flashPFirst = true;
                        else if (ref.name === 'last') s.flashPLast = true;
                    } else if (ref.kind === 'next' && ref.id != null) {
                        s.flashPNext = ref.id;
                    }
                    return s;
                }

                /**
                 * Strict 4-phase pointer assignment:
                 * Case A (direct assignment to variable/field, e.g., dest = src):
                 *  1. Source pointer marked green, destination unchanged.
                 *  2. Source green + circular red flash on destination(s), destination still unchanged.
                 *  3. Destination updated, flash removed, source green & destination red.
                 *  4. Highlights cleared (keeping phase 3 status text).
                 *
                 * Case B (assignment to a field accessed through another pointer, e.g., ptr->p_next = src):
                 *  1. Access pointer marked green + circular red flash on destination .p_next field.
                 *  2. Access pointer returns to blue, source marked green + circular red flash on destination .p_next field.
                 *  3. Destination .p_next field updated in red + source kept green.
                 *  4. Highlights cleared (keeping phase 3 status text).
                 */
                emitAssignment({
                    beforeNodes,
                    beforeExtra = {},
                    afterNodes,
                    afterExtra = {},
                    accessPtr = null,
                    source,
                    targets,
                    phase1Text,
                    phase2Text,
                    phase3Text
                }) {
                    const baseBefore = this.clearHighlights(
                        this.buildSnap(phase1Text, beforeNodes, { ...beforeExtra, visualOnly: false, pause: true })
                    );
                    const baseAfter = this.clearHighlights(
                        this.buildSnap(phase3Text, afterNodes, { ...afterExtra, visualOnly: false, pause: true })
                    );
                    const sources = Array.isArray(source) ? source : [source];

                    if (accessPtr) {
                        const accessList = Array.isArray(accessPtr) ? accessPtr : [accessPtr];

                        const p1 = this.cloneSnap(baseBefore);
                        accessList.forEach(ap => this.applyColor(p1, ap, 'green'));
                        targets.forEach(t => this.applyFlash(p1, t));
                        p1.text = phase1Text;
                        p1.visualOnly = false;
                        p1.pause = true;
                        this.snapshots.push(p1);

                        const p2 = this.cloneSnap(baseBefore);
                        sources.forEach(src => this.applyColor(p2, src, 'green'));
                        targets.forEach(t => this.applyFlash(p2, t));
                        p2.text = phase2Text;
                        p2.visualOnly = false;
                        p2.pause = true;
                        this.snapshots.push(p2);

                        const p3 = this.cloneSnap(baseAfter);
                        sources.forEach(src => this.applyColor(p3, src, 'green'));
                        targets.forEach(t => this.applyColor(p3, t, 'red'));
                        p3.text = phase3Text;
                        p3.visualOnly = false;
                        p3.pause = true;
                        this.snapshots.push(p3);

                        const p4 = this.cloneSnap(baseAfter);
                        p4.text = phase3Text;
                        p4.visualOnly = true;
                        p4.keepStatus = true;
                        p4.pause = false;
                        this.snapshots.push(p4);
                    } else {
                        const p1 = this.cloneSnap(baseBefore);
                        sources.forEach(src => this.applyColor(p1, src, 'green'));
                        p1.text = phase1Text;
                        p1.visualOnly = false;
                        p1.pause = true;
                        this.snapshots.push(p1);

                        const p2 = this.cloneSnap(baseBefore);
                        sources.forEach(src => this.applyColor(p2, src, 'green'));
                        targets.forEach(t => this.applyFlash(p2, t));
                        p2.text = phase2Text;
                        p2.visualOnly = false;
                        p2.pause = true;
                        this.snapshots.push(p2);

                        const p3 = this.cloneSnap(baseAfter);
                        sources.forEach(src => this.applyColor(p3, src, 'green'));
                        targets.forEach(t => this.applyColor(p3, t, 'red'));
                        p3.text = phase3Text;
                        p3.visualOnly = false;
                        p3.pause = true;
                        this.snapshots.push(p3);

                        const p4 = this.cloneSnap(baseAfter);
                        p4.text = phase3Text;
                        p4.visualOnly = true;
                        p4.keepStatus = true;
                        p4.pause = false;
                        this.snapshots.push(p4);
                    }
                }
            }

            /* =================================================================
             * 3. LINKED LIST ENGINE (STRATEGY / C-STYLE ALGORITHMS)
             * ================================================================= */
            class LinkedList {
                constructor() {
                    this.items = EMPTY_ITEMS;
                    this.history = [];
                    this.maxHistory = 30;
                }

                pushHistory(prevItems) {
                    if (prevItems === this.items) return false;
                    this.history.push(prevItems);
                    if (this.history.length > this.maxHistory) this.history.shift();
                    return true;
                }

                restoreFromHistory() {
                    if (this.history.length === 0) return undefined;
                    this.items = this.history.pop();
                    return this.items;
                }

                clearState() {
                    this.items = EMPTY_ITEMS;
                }

                buildBaseNodes(items = this.items, shift = 0, y = VISUAL.list.originY) {
                    return items.map((item, i) => ({
                        id: item.id,
                        e: item.val,
                        index: i,
                        x: VISUAL.list.originX + shift + i * VISUAL.node.step,
                        y,
                        next: i < items.length - 1 ? items[i + 1].id : null,
                        nextState: i < items.length - 1 ? 'initialized' : 'null'
                    }));
                }

                makeAuxPtr(label, target, nodes, fixed = null, fallbackX = null, state = undefined) {
                    const t = (nodes || []).find(n => n.id === target);
                    const ptrState = resolvePointerState(state, target);
                    return {
                        label,
                        target,
                        state: ptrState,
                        x: fixed?.x ?? (t ? t.x - VISUAL.pointerBox.auxTargetXOffset : (fallbackX ?? VISUAL.list.originX - VISUAL.list.pointerFallbackXOffset)),
                        y: fixed?.y ?? (VISUAL.list.originY - VISUAL.list.pointerTraversalYOffset)
                    };
                }

                prepend(val, recorder) {
                    const oldItems = this.items;
                    const oldSize = oldItems.length;
                    const newItem = new ListNode(val);
                    const newId = newItem.id;
                    const gap = VISUAL.node.step;
                    const oldFirst = oldItems[0]?.id ?? null;
                    const oldLast = oldItems.at(-1)?.id ?? null;
                    const originX = VISUAL.list.originX;
                    const originY = VISUAL.list.originY;
                    const upY = VISUAL.list.tempY;

                    const oldNodes = this.buildBaseNodes(oldItems, 0, originY);
                    recorder.emit('Visualization only: the current list state is displayed before the algorithm begins.', oldNodes, {
                        size: oldSize,
                        statsItems: oldItems,
                        preserveLinks: true
                    });

                    const shiftedOld = this.buildBaseNodes(oldItems, gap, originY);
                    if (oldSize > 0) {
                        recorder.emit('Visualization only: existing nodes are shifted on the canvas to make room for the new first node.', shiftedOld, {
                            size: oldSize,
                            firstId: oldFirst,
                            lastId: oldLast,
                            preserveLinks: true,
                            pause: true
                        });
                    }

                    const pnode = {
                        x: originX - VISUAL.list.tempPointerXOffset,
                        y: upY,
                        target: newId,
                        state: 'initialized'
                    };
                    const newUpNoLink = {
                        id: newId,
                        e: val,
                        index: undefined,
                        x: originX,
                        y: upY,
                        next: undefined,
                        nextState: 'uninitialized',
                        flashNew: true
                    };

                    recorder.emit('A new node is allocated (p_next is uninitialized) and p_node stores its address', [newUpNoLink, ...shiftedOld], {
                        size: oldSize,
                        pnode,
                        firstId: oldFirst,
                        lastId: oldLast,
                        preserveLinks: true,
                        pause: true
                    });

                    const newUpBefore = { ...newUpNoLink, flashNew: false };
                    const newUpLinked = {
                        ...newUpBefore,
                        next: oldFirst,
                        nextState: oldFirst !== null ? 'initialized' : 'null'
                    };

                    // Assignment 1 (Case B): p_node->p_next = p_list->p_first
                    recorder.emitAssignment({
                        beforeNodes: [newUpBefore, ...shiftedOld],
                        beforeExtra: { size: oldSize, pnode, firstId: oldFirst, lastId: oldLast, preserveLinks: true },
                        afterNodes: [newUpLinked, ...shiftedOld],
                        afterExtra: { size: oldSize, pnode, firstId: oldFirst, lastId: oldLast, preserveLinks: true },
                        accessPtr: { kind: 'pnode' },
                        source: [{ kind: 'plist' }, { kind: 'struct', name: 'first' }],
                        targets: [{ kind: 'next', id: newId }],
                        phase1Text: 'p_node accesses the new node and its p_next field is selected to be updated.',
                        phase2Text: oldFirst !== null
                            ? 'p_list->p_first is read as the value to assign to p_node->p_next.'
                            : 'p_list->p_first (NULL) is read as the value to assign to p_node->p_next.',
                        phase3Text: oldFirst !== null
                            ? 'The p_next field of the new node now points to the former first node.'
                            : 'The p_next field of the new node is set to NULL.'
                    });

                    // Assignment 2 (Case A): p_list->p_first = p_node (and p_list->p_last = p_node if empty)
                    const shiftedReindexed = shiftedOld.map((n, idx) => ({ ...n, index: idx + 1 }));
                    const newUpIndexed = { ...newUpLinked, index: 0 };
                    const targets2 = oldSize === 0
                        ? [{ kind: 'struct', name: 'first' }, { kind: 'struct', name: 'last' }]
                        : [{ kind: 'struct', name: 'first' }];

                    recorder.emitAssignment({
                        beforeNodes: [newUpLinked, ...shiftedOld],
                        beforeExtra: { size: oldSize, pnode, firstId: oldFirst, lastId: oldLast, preserveLinks: true },
                        afterNodes: [newUpIndexed, ...shiftedReindexed],
                        afterExtra: { size: oldSize, pnode, firstId: newId, lastId: oldLast ?? newId, preserveLinks: true },
                        source: { kind: 'pnode' },
                        targets: targets2,
                        phase1Text: oldSize === 0
                            ? 'The list is empty; p_node is going to be read to update p_first and p_last.'
                            : 'p_node is going to be read to update p_first.',
                        phase2Text: oldSize === 0
                            ? 'p_first and p_last are selected to be updated.'
                            : 'p_first is selected to be updated.',
                        phase3Text: oldSize === 0
                            ? 'p_first and p_last now point to the new node.'
                            : 'p_first now points to the new node, which becomes the first node.'
                    });

                    const newDown = { ...newUpIndexed, y: originY };
                    recorder.emit('Visualization only: the new node is drawn in its final list position.', [newDown, ...shiftedReindexed], {
                        size: oldSize,
                        pnode,
                        firstId: newId,
                        lastId: oldLast ?? newId,
                        preserveLinks: true,
                        pause: true
                    });

                    recorder.emit('Visualization only: the size field is highlighted before the algorithm updates it.', [newDown, ...shiftedReindexed], {
                        size: oldSize,
                        pnode,
                        firstId: newId,
                        lastId: oldLast ?? newId,
                        flashSize: true,
                        preserveLinks: true,
                        pause: true
                    });

                    const nextItems = Object.freeze([newItem, ...oldItems]);
                    recorder.emit('The list size increases by one', [newDown, ...shiftedReindexed], {
                        size: oldSize + 1,
                        statsItems: nextItems,
                        pnode,
                        firstId: newId,
                        lastId: oldLast ?? newId,
                        preserveLinks: true,
                        pause: true
                    });

                    recorder.emit('The function-local pointer variable to the new node goes out of scope after the operation returns.', [newDown, ...shiftedReindexed], {
                        size: oldSize + 1,
                        pnode,
                        firstId: newId,
                        lastId: oldLast ?? newId,
                        flashPNodeCross: true,
                        preserveLinks: true,
                        pause: true
                    });

                    recorder.emit('Visualization only: the completed list state is displayed.', [newDown, ...shiftedReindexed], {
                        size: oldSize + 1,
                        firstId: newId,
                        lastId: oldLast ?? newId,
                        preserveLinks: true
                    });

                    this.items = nextItems;
                }

                append(val, recorder) {
                    const oldItems = this.items;
                    const oldSize = oldItems.length;
                    const newItem = new ListNode(val);
                    const newId = newItem.id;
                    const originX = VISUAL.list.originX;
                    const originY = VISUAL.list.originY;
                    const upY = VISUAL.list.tempY;

                    const oldNodes = this.buildBaseNodes(oldItems, 0, originY);
                    recorder.emit('Visualization only: the current list state is displayed before the algorithm begins.', oldNodes, {
                        size: oldSize,
                        statsItems: oldItems,
                        preserveLinks: true
                    });

                    const x = originX + oldSize * VISUAL.node.step;
                    const pnode = {
                        x: x - VISUAL.list.tempPointerXOffset,
                        y: upY,
                        target: newId,
                        state: 'initialized'
                    };
                    const newNodeFlash = {
                        id: newId,
                        e: val,
                        index: undefined,
                        x,
                        y: upY,
                        next: null,
                        nextState: 'null',
                        flashNew: true
                    };

                    const oldFirst = oldItems[0]?.id ?? null;
                    const oldLast = oldItems.at(-1)?.id ?? null;

                    recorder.emit('A new node is allocated with no successor (p_next = NULL)', [...oldNodes, newNodeFlash], {
                        size: oldSize,
                        pnode,
                        firstId: oldFirst,
                        lastId: oldLast,
                        straightPLastArrow: oldSize === 1,
                        preserveLinks: true,
                        pause: true
                    });

                    const newNode = { ...newNodeFlash, flashNew: false };
                    const newNodeIndexed = { ...newNode, index: oldSize };
                    const nextItems = Object.freeze([...oldItems, newItem]);

                    if (oldSize === 0) {
                        recorder.emitAssignment({
                            beforeNodes: [newNode],
                            beforeExtra: { size: 0, pnode, firstId: null, lastId: null, preserveLinks: true },
                            afterNodes: [newNodeIndexed],
                            afterExtra: { size: 0, pnode, firstId: newId, lastId: newId, preserveLinks: true },
                            source: { kind: 'pnode' },
                            targets: [{ kind: 'struct', name: 'first' }, { kind: 'struct', name: 'last' }],
                            phase1Text: 'The list is empty; p_node is going to be read to update p_first and p_last.',
                            phase2Text: 'p_first and p_last are selected to be updated.',
                            phase3Text: 'The new node becomes both the first and last node.'
                        });

                        const nd = { ...newNodeIndexed, y: originY };
                        recorder.emit('Visualization only: the new node is drawn in its final list position.', [nd], {
                            size: 0,
                            pnode,
                            firstId: newId,
                            lastId: newId,
                            preserveLinks: true,
                            pause: true
                        });

                        recorder.emit('Visualization only: the size field is highlighted before the algorithm updates it.', [nd], {
                            size: 0,
                            pnode,
                            firstId: newId,
                            lastId: newId,
                            flashSize: true,
                            preserveLinks: true,
                            pause: true
                        });

                        recorder.emit('The list size increases by one', [nd], {
                            size: 1,
                            statsItems: nextItems,
                            pnode,
                            firstId: newId,
                            lastId: newId,
                            preserveLinks: true,
                            pause: true
                        });

                        recorder.emit('The function-local pointer variable to the new node goes out of scope after the operation returns.', [nd], {
                            size: 1,
                            pnode,
                            firstId: newId,
                            lastId: newId,
                            flashPNodeCross: true,
                            preserveLinks: true,
                            pause: true
                        });

                        recorder.emit('Visualization only: the completed list state is displayed.', [nd], {
                            size: 1,
                            firstId: newId,
                            lastId: newId,
                            preserveLinks: true
                        });
                    } else {
                        const lastNode = oldNodes[oldNodes.length - 1];
                        const linkedOld = oldNodes.map(n => ({ ...n }));
                        linkedOld[linkedOld.length - 1].next = newId;
                        linkedOld[linkedOld.length - 1].nextState = 'initialized';

                        // Assignment 1 (Case B): p_list->p_last->p_next = p_node
                        recorder.emitAssignment({
                            beforeNodes: [...oldNodes, newNode],
                            beforeExtra: { size: oldSize, pnode, firstId: oldFirst, lastId: oldLast, straightPLastArrow: oldSize === 1, preserveLinks: true },
                            afterNodes: [...linkedOld, newNodeIndexed],
                            afterExtra: { size: oldSize, pnode, firstId: oldFirst, lastId: oldLast, straightPLastArrow: oldSize === 1, preserveLinks: true },
                            accessPtr: [{ kind: 'plist' }, { kind: 'struct', name: 'last' }],
                            source: { kind: 'pnode' },
                            targets: [{ kind: 'next', id: lastNode.id }],
                            phase1Text: 'p_list->p_last accesses the former tail node and its p_next field is selected to be updated.',
                            phase2Text: 'p_node is read as the new value for p_list->p_last->p_next.',
                            phase3Text: 'The former last node now points to the new node.'
                        });

                        const nd = { ...newNodeIndexed, y: originY };
                        recorder.emit('Visualization only: the new node is drawn in its final list position.', [...linkedOld, nd], {
                            size: oldSize,
                            pnode,
                            firstId: oldFirst,
                            lastId: oldLast,
                            straightPLastArrow: oldSize === 1,
                            preserveLinks: true,
                            pause: true
                        });

                        // Assignment 2 (Case A): p_list->p_last = p_node
                        recorder.emitAssignment({
                            beforeNodes: [...linkedOld, nd],
                            beforeExtra: { size: oldSize, pnode, firstId: oldFirst, lastId: oldLast, straightPLastArrow: oldSize === 1, preserveLinks: true },
                            afterNodes: [...linkedOld, nd],
                            afterExtra: { size: oldSize, pnode, firstId: oldFirst, lastId: newId, preserveLinks: true },
                            source: { kind: 'pnode' },
                            targets: [{ kind: 'struct', name: 'last' }],
                            phase1Text: 'p_node is going to be read to update p_last.',
                            phase2Text: 'p_last is selected to be updated.',
                            phase3Text: 'The new node becomes the last node of the list.'
                        });

                        recorder.emit('Visualization only: the size field is highlighted before the algorithm updates it.', [...linkedOld, nd], {
                            size: oldSize,
                            pnode,
                            firstId: oldFirst,
                            lastId: newId,
                            flashSize: true,
                            preserveLinks: true,
                            pause: true
                        });

                        recorder.emit('The list size increases by one', [...linkedOld, nd], {
                            size: oldSize + 1,
                            statsItems: nextItems,
                            pnode,
                            firstId: oldFirst,
                            lastId: newId,
                            preserveLinks: true,
                            pause: true
                        });

                        recorder.emit('The function-local pointer variable to the new node goes out of scope after the operation returns.', [...linkedOld, nd], {
                            size: oldSize + 1,
                            pnode,
                            firstId: oldFirst,
                            lastId: newId,
                            flashPNodeCross: true,
                            preserveLinks: true,
                            pause: true
                        });

                        recorder.emit('Visualization only: the completed list state is displayed.', [...linkedOld, nd], {
                            size: oldSize + 1,
                            firstId: oldFirst,
                            lastId: newId,
                            preserveLinks: true
                        });
                    }

                    this.items = nextItems;
                }

                insert(i, val, recorder) {
                    if (i === 0) {
                        this.prepend(val, recorder);
                        return;
                    }
                    if (i === this.items.length) {
                        this.append(val, recorder);
                        return;
                    }

                    const oldItems = this.items;
                    const oldSize = oldItems.length;
                    const newItem = new ListNode(val);
                    const newId = newItem.id;
                    const originX = VISUAL.list.originX;
                    const originY = VISUAL.list.originY;
                    const gap = VISUAL.node.step;
                    const newNodeY = originY + VISUAL.list.tempNodeYOffset;

                    const oldNodes = this.buildBaseNodes(oldItems, 0, originY);
                    const ptrsFor = (prev, cur, nodes = oldNodes, fixedPrev = null, fixedCur = null, prevState = undefined, curState = undefined) => [
                        this.makeAuxPtr('p_previous', prev, nodes, fixedPrev, null, prevState),
                        this.makeAuxPtr('p_current', cur, nodes, fixedCur, null, curState)
                    ];

                    recorder.emit('Visualization only: the current list state is displayed before the algorithm begins.', oldNodes, {
                        size: oldSize,
                        statsItems: oldItems,
                        preserveLinks: true
                    });

                    const initPtrsNull = [
                        this.makeAuxPtr('p_previous', null, oldNodes, {
                            x: originX - VISUAL.list.pointerFallbackXOffset,
                            y: originY - VISUAL.list.pointerTraversalYOffset
                        }, null, 'null'),
                        this.makeAuxPtr('p_current', undefined, oldNodes, {
                            x: originX - VISUAL.pointerBox.auxTargetXOffset,
                            y: originY - VISUAL.list.pointerTraversalYOffset
                        }, null, 'uninitialized')
                    ];
                    recorder.emit('Function-local pointer p_previous is created as NULL and p_current is uninitialized', oldNodes, {
                        size: oldSize,
                        ptrs: initPtrsNull,
                        preserveLinks: true,
                        pause: true
                    });

                    let prevId = null;
                    let curId = oldItems[0].id;
                    const initPtrsFirst = ptrsFor(prevId, curId, oldNodes, initPtrsNull[0], initPtrsNull[1], 'null', 'initialized');
                    recorder.emitAssignment({
                        beforeNodes: oldNodes,
                        beforeExtra: { size: oldSize, ptrs: initPtrsNull, preserveLinks: true },
                        afterNodes: oldNodes,
                        afterExtra: { size: oldSize, ptrs: initPtrsFirst, preserveLinks: true },
                        source: [{ kind: 'plist' }, { kind: 'struct', name: 'first' }],
                        targets: [{ kind: 'ptr', label: 'p_current' }],
                        phase1Text: 'p_list->p_first is going to be read to initialize p_current at the first node.',
                        phase2Text: 'p_current is selected to be updated.',
                        phase3Text: 'p_current now refers to the first node of the list.'
                    });

                    for (let k = 0; k < i; k++) {
                        const oldCur = curId;
                        const nextCur = oldItems[k + 1].id;
                        const prevSt = k === 0 ? 'null' : 'initialized';
                        const oldPtrs = ptrsFor(prevId, curId, oldNodes, k === 0 ? initPtrsNull[0] : null, null, prevSt, 'initialized');

                        const prevArrowUpdated = ptrsFor(oldCur, curId, oldNodes, oldPtrs[0], oldPtrs[1], 'initialized', 'initialized');
                        recorder.emitAssignment({
                            beforeNodes: oldNodes,
                            beforeExtra: { size: oldSize, ptrs: oldPtrs, preserveLinks: true },
                            afterNodes: oldNodes,
                            afterExtra: { size: oldSize, ptrs: prevArrowUpdated, preserveLinks: true },
                            source: { kind: 'ptr', label: 'p_current' },
                            targets: [{ kind: 'ptr', label: 'p_previous' }],
                            phase1Text: 'p_current is going to be read to advance p_previous.',
                            phase2Text: 'p_previous is selected to be updated.',
                            phase3Text: 'p_previous now refers to the current node.'
                        });

                        prevId = oldCur;

                        const bothArrowsUpdated = ptrsFor(prevId, nextCur, oldNodes, oldPtrs[0], oldPtrs[1], 'initialized', 'initialized');
                        recorder.emitAssignment({
                            beforeNodes: oldNodes,
                            beforeExtra: { size: oldSize, ptrs: prevArrowUpdated, preserveLinks: true },
                            afterNodes: oldNodes,
                            afterExtra: { size: oldSize, ptrs: bothArrowsUpdated, preserveLinks: true },
                            source: [{ kind: 'ptr', label: 'p_current' }, { kind: 'next', id: curId }],
                            targets: [{ kind: 'ptr', label: 'p_current' }],
                            phase1Text: 'p_current->p_next is going to be read to advance p_current.',
                            phase2Text: 'p_current is selected to be updated.',
                            phase3Text: 'p_current now refers to the next node.'
                        });

                        curId = nextCur;

                        recorder.emit('Visualization only: traversal pointer boxes are redrawn in their next-step positions.', oldNodes, {
                            size: oldSize,
                            ptrs: ptrsFor(prevId, curId),
                            preserveLinks: true,
                            pause: true
                        });
                    }

                    const shiftedBeforeLink = oldItems.map((item, j) => ({
                        id: item.id,
                        e: item.val,
                        index: j,
                        x: originX + (j + (j >= i ? 1 : 0)) * gap,
                        y: originY,
                        next: j < oldItems.length - 1 ? oldItems[j + 1].id : null,
                        nextState: j < oldItems.length - 1 ? 'initialized' : 'null'
                    }));
                    const withShiftedPtrs = (nodes = shiftedBeforeLink) => ptrsFor(oldItems[i - 1].id, oldItems[i].id, nodes);
                    const oldFirst = oldItems[0].id;
                    const oldLast = oldItems.at(-1).id;

                    recorder.emit('Visualization only: nodes from the insertion point are shifted on the canvas to open a gap.', shiftedBeforeLink, {
                        size: oldSize,
                        firstId: oldFirst,
                        lastId: oldLast,
                        ptrs: withShiftedPtrs(shiftedBeforeLink),
                        preserveLinks: true,
                        pause: true
                    });

                    const pnode = {
                        x: originX + i * gap - VISUAL.list.insertPointerXOffset,
                        y: newNodeY,
                        target: newId,
                        state: 'initialized',
                        label: 'p_node'
                    };
                    const newNodeFlash = {
                        id: newId,
                        e: val,
                        index: undefined,
                        x: originX + i * gap,
                        y: newNodeY,
                        next: undefined,
                        nextState: 'uninitialized',
                        flashNew: true
                    };

                    recorder.emit('A new node is allocated (p_next is uninitialized) and p_node stores its address', [...shiftedBeforeLink, newNodeFlash], {
                        size: oldSize,
                        pnode,
                        firstId: oldFirst,
                        lastId: oldLast,
                        ptrs: withShiftedPtrs(shiftedBeforeLink),
                        preserveLinks: true,
                        pause: true
                    });

                    const newNodeBefore = { ...newNodeFlash, flashNew: false };
                    const newNodeLinked = { ...newNodeBefore, next: oldItems[i].id, nextState: 'initialized' };

                    // Case B: p_node->p_next = p_current
                    recorder.emitAssignment({
                        beforeNodes: [...shiftedBeforeLink, newNodeBefore],
                        beforeExtra: { size: oldSize, pnode, firstId: oldFirst, lastId: oldLast, ptrs: withShiftedPtrs(shiftedBeforeLink), preserveLinks: true },
                        afterNodes: [...shiftedBeforeLink, newNodeLinked],
                        afterExtra: { size: oldSize, pnode, firstId: oldFirst, lastId: oldLast, ptrs: withShiftedPtrs(shiftedBeforeLink), preserveLinks: true },
                        accessPtr: { kind: 'pnode' },
                        source: { kind: 'ptr', label: 'p_current' },
                        targets: [{ kind: 'next', id: newId }],
                        phase1Text: 'p_node accesses the new node and its p_next field is selected to be updated.',
                        phase2Text: 'p_current is read as the new value for p_node->p_next.',
                        phase3Text: 'The p_next field of the new node now points to the node that will follow it.'
                    });

                    const shiftedReindexed = shiftedBeforeLink.map((n, j) => ({
                        ...n,
                        index: j < i ? j : j + 1
                    }));
                    shiftedReindexed[i - 1].next = newId;
                    shiftedReindexed[i - 1].nextState = 'initialized';
                    const newNodeIndexed = { ...newNodeLinked, index: i };

                    // Case B: p_previous->p_next = p_node
                    recorder.emitAssignment({
                        beforeNodes: [...shiftedBeforeLink, newNodeLinked],
                        beforeExtra: { size: oldSize, pnode, firstId: oldFirst, lastId: oldLast, ptrs: withShiftedPtrs(shiftedBeforeLink), preserveLinks: true },
                        afterNodes: [...shiftedReindexed, newNodeIndexed],
                        afterExtra: { size: oldSize, pnode, firstId: oldFirst, lastId: oldLast, ptrs: withShiftedPtrs(shiftedReindexed), preserveLinks: true },
                        accessPtr: { kind: 'ptr', label: 'p_previous' },
                        source: { kind: 'pnode' },
                        targets: [{ kind: 'next', id: oldItems[i - 1].id }],
                        phase1Text: 'p_previous accesses the previous node and its p_next field is selected to be updated.',
                        phase2Text: 'p_node is read as the new value for p_previous->p_next.',
                        phase3Text: 'The previous node now points to the new node.'
                    });

                    const newUp = { ...newNodeIndexed, y: originY };
                    recorder.emit('Visualization only: the new node is drawn in the main list sequence.', [...shiftedReindexed, newUp], {
                        size: oldSize,
                        pnode,
                        firstId: oldFirst,
                        lastId: oldLast,
                        ptrs: withShiftedPtrs(shiftedReindexed),
                        preserveLinks: true,
                        pause: true
                    });

                    recorder.emit('Visualization only: the size field is highlighted before the algorithm updates it.', [...shiftedReindexed, newUp], {
                        size: oldSize,
                        pnode,
                        firstId: oldFirst,
                        lastId: oldLast,
                        ptrs: withShiftedPtrs(shiftedReindexed),
                        flashSize: true,
                        preserveLinks: true,
                        pause: true
                    });

                    const arr = [...oldItems];
                    arr.splice(i, 0, newItem);
                    const nextItems = Object.freeze(arr);

                    recorder.emit('The list size increases by one', [...shiftedReindexed, newUp], {
                        size: oldSize + 1,
                        statsItems: nextItems,
                        pnode,
                        firstId: oldFirst,
                        lastId: oldLast,
                        ptrs: withShiftedPtrs(shiftedReindexed),
                        preserveLinks: true,
                        pause: true
                    });

                    recorder.emit('The function-local pointer variables go out of scope after the operation returns.', [...shiftedReindexed, newUp], {
                        size: oldSize + 1,
                        pnode,
                        firstId: oldFirst,
                        lastId: oldLast,
                        ptrs: withShiftedPtrs(shiftedReindexed),
                        flashPNodeCross: true,
                        flashAuxCross: true,
                        preserveLinks: true,
                        pause: true
                    });

                    recorder.emit('Visualization only: the completed list state is displayed.', [...shiftedReindexed, newUp], {
                        size: oldSize + 1,
                        firstId: oldFirst,
                        lastId: oldLast,
                        preserveLinks: true
                    });

                    this.items = nextItems;
                }

                get(i, recorder) {
                    const items = this.items;
                    const nodes = this.buildBaseNodes(items);

                    recorder.emit('Visualization only: the current list state is displayed before the algorithm begins.', nodes, {
                        size: items.length,
                        statsItems: items,
                        preserveLinks: true
                    });

                    if (i === items.length - 1) {
                        const lastId = items.at(-1).id;
                        recorder.emit('The algorithm uses p_last to access the last node directly', nodes, {
                            size: items.length,
                            greenPList: true,
                            greenPLast: true,
                            preserveLinks: true,
                            pause: true
                        });
                        const found = nodes.map(n => n.id === lastId ? { ...n, flashElement: true } : n);
                        recorder.emit(`The target node has been found: get(${i}) = ${items[i].val}`, found, {
                            size: items.length,
                            greenPList: true,
                            greenPLast: true,
                            preserveLinks: true,
                            pause: true
                        });
                        recorder.emit(`Visualization only: the lookup result is displayed: get(${i}) = ${items[i].val}`, nodes, {
                            size: items.length,
                            preserveLinks: true
                        });
                        return items[i].val;
                    }

                    const initPtrUninit = this.makeAuxPtr('p_current', undefined, nodes, {
                        x: VISUAL.list.originX - VISUAL.pointerBox.auxTargetXOffset,
                        y: VISUAL.list.originY - VISUAL.list.pointerTraversalYOffset
                    }, null, 'uninitialized');
                    recorder.emit('Function-local pointer p_current is declared (uninitialized)', nodes, {
                        size: items.length,
                        ptrs: [initPtrUninit],
                        preserveLinks: true,
                        pause: true
                    });

                    let curId = items[0].id;
                    recorder.emitAssignment({
                        beforeNodes: nodes,
                        beforeExtra: { size: items.length, ptrs: [initPtrUninit], preserveLinks: true },
                        afterNodes: nodes,
                        afterExtra: { size: items.length, ptrs: [this.makeAuxPtr('p_current', curId, nodes, initPtrUninit)], preserveLinks: true },
                        source: [{ kind: 'plist' }, { kind: 'struct', name: 'first' }],
                        targets: [{ kind: 'ptr', label: 'p_current' }],
                        phase1Text: 'p_list->p_first is going to be read to initialize p_current at the first node.',
                        phase2Text: 'p_current is selected to be updated.',
                        phase3Text: 'p_current now refers to the first node of the list.'
                    });

                    for (let k = 0; k < i; k++) {
                        const oldPtr = this.makeAuxPtr('p_current', curId, nodes);
                        const nextId = items[k + 1].id;

                        recorder.emitAssignment({
                            beforeNodes: nodes,
                            beforeExtra: { size: items.length, ptrs: [oldPtr], preserveLinks: true },
                            afterNodes: nodes,
                            afterExtra: { size: items.length, ptrs: [this.makeAuxPtr('p_current', nextId, nodes, oldPtr)], preserveLinks: true },
                            source: [{ kind: 'ptr', label: 'p_current' }, { kind: 'next', id: curId }],
                            targets: [{ kind: 'ptr', label: 'p_current' }],
                            phase1Text: 'p_current->p_next is going to be read to advance p_current.',
                            phase2Text: 'p_current is selected to be updated.',
                            phase3Text: 'p_current now refers to the next node.'
                        });

                        curId = nextId;
                        recorder.emit('Visualization only: the current pointer box is redrawn beside the next node.', nodes, {
                            size: items.length,
                            ptrs: [this.makeAuxPtr('p_current', curId, nodes)],
                            preserveLinks: true,
                            pause: true
                        });
                    }

                    const found = nodes.map(n => n.id === curId ? { ...n, flashElement: true } : n);
                    recorder.emit(`The target node has been found: get(${i}) = ${items[i].val}`, found, {
                        size: items.length,
                        ptrs: [this.makeAuxPtr('p_current', curId, nodes)],
                        preserveLinks: true,
                        pause: true
                    });

                    recorder.emit('The function-local traversal pointer p_current is deallocated after exiting the function.', nodes, {
                        size: items.length,
                        ptrs: [this.makeAuxPtr('p_current', curId, nodes)],
                        flashAuxCross: true,
                        preserveLinks: true,
                        pause: true
                    });

                    recorder.emit(`Visualization only: the lookup result is displayed: get(${i}) = ${items[i].val}`, nodes, {
                        size: items.length,
                        preserveLinks: true
                    });
                    return items[i].val;
                }

                set(i, val, recorder) {
                    const oldItems = this.items;
                    const nodes = this.buildBaseNodes(oldItems);
                    const nextItems = Object.freeze(oldItems.map((it, idx) => idx === i ? new ListNode(val, it.id) : it));
                    const updatedNodes = this.buildBaseNodes(nextItems);

                    recorder.emit('Visualization only: the current list state is displayed before the algorithm begins.', nodes, {
                        size: oldItems.length,
                        statsItems: oldItems,
                        preserveLinks: true
                    });

                    if (i === oldItems.length - 1) {
                        const lastId = oldItems.at(-1).id;
                        recorder.emit('The algorithm uses p_last to access the last node directly', nodes, {
                            size: oldItems.length,
                            greenPList: true,
                            greenPLast: true,
                            preserveLinks: true,
                            pause: true
                        });

                        const before = nodes.map(n => n.id === lastId ? { ...n, flashElement: true } : n);
                        recorder.emit('The target node has been located and its value will be replaced', before, {
                            size: oldItems.length,
                            greenPList: true,
                            greenPLast: true,
                            preserveLinks: true,
                            pause: true
                        });

                        recorder.emit(`The node value is updated to ${val}`, updatedNodes, {
                            size: oldItems.length,
                            statsItems: nextItems,
                            greenPList: true,
                            greenPLast: true,
                            preserveLinks: true,
                            pause: true
                        });

                        recorder.emit('Visualization only: the completed list state is displayed.', updatedNodes, {
                            size: oldItems.length,
                            preserveLinks: true
                        });

                        this.items = nextItems;
                        return;
                    }

                    const initPtrUninit = this.makeAuxPtr('p_current', undefined, nodes, {
                        x: VISUAL.list.originX - VISUAL.pointerBox.auxTargetXOffset,
                        y: VISUAL.list.originY - VISUAL.list.pointerTraversalYOffset
                    }, null, 'uninitialized');
                    recorder.emit('Function-local pointer p_current is declared (uninitialized)', nodes, {
                        size: oldItems.length,
                        ptrs: [initPtrUninit],
                        preserveLinks: true,
                        pause: true
                    });

                    let curId = oldItems[0].id;
                    recorder.emitAssignment({
                        beforeNodes: nodes,
                        beforeExtra: { size: oldItems.length, ptrs: [initPtrUninit], preserveLinks: true },
                        afterNodes: nodes,
                        afterExtra: { size: oldItems.length, ptrs: [this.makeAuxPtr('p_current', curId, nodes, initPtrUninit)], preserveLinks: true },
                        source: [{ kind: 'plist' }, { kind: 'struct', name: 'first' }],
                        targets: [{ kind: 'ptr', label: 'p_current' }],
                        phase1Text: 'p_list->p_first is going to be read to initialize p_current at the first node.',
                        phase2Text: 'p_current is selected to be updated.',
                        phase3Text: 'p_current now refers to the first node of the list.'
                    });

                    for (let k = 0; k < i; k++) {
                        const oldPtr = this.makeAuxPtr('p_current', curId, nodes);
                        const nextId = oldItems[k + 1].id;

                        recorder.emitAssignment({
                            beforeNodes: nodes,
                            beforeExtra: { size: oldItems.length, ptrs: [oldPtr], preserveLinks: true },
                            afterNodes: nodes,
                            afterExtra: { size: oldItems.length, ptrs: [this.makeAuxPtr('p_current', nextId, nodes, oldPtr)], preserveLinks: true },
                            source: [{ kind: 'ptr', label: 'p_current' }, { kind: 'next', id: curId }],
                            targets: [{ kind: 'ptr', label: 'p_current' }],
                            phase1Text: 'p_current->p_next is going to be read to advance p_current.',
                            phase2Text: 'p_current is selected to be updated.',
                            phase3Text: 'p_current now refers to the next node.'
                        });

                        curId = nextId;
                        recorder.emit('Visualization only: the current pointer box is redrawn beside the next node.', nodes, {
                            size: oldItems.length,
                            ptrs: [this.makeAuxPtr('p_current', curId, nodes)],
                            preserveLinks: true,
                            pause: true
                        });
                    }

                    const before = nodes.map(n => n.id === curId ? { ...n, flashElement: true } : n);
                    recorder.emit('The target node has been located and its value will be replaced', before, {
                        size: oldItems.length,
                        ptrs: [this.makeAuxPtr('p_current', curId, nodes)],
                        preserveLinks: true,
                        pause: true
                    });

                    recorder.emit(`The node value is updated to ${val}`, updatedNodes, {
                        size: oldItems.length,
                        statsItems: nextItems,
                        ptrs: [this.makeAuxPtr('p_current', curId, updatedNodes)],
                        preserveLinks: true,
                        pause: true
                    });

                    recorder.emit('The function-local traversal pointer p_current is deallocated after exiting the function.', updatedNodes, {
                        size: oldItems.length,
                        ptrs: [this.makeAuxPtr('p_current', curId, updatedNodes)],
                        flashAuxCross: true,
                        preserveLinks: true,
                        pause: true
                    });

                    recorder.emit('Visualization only: the completed list state is displayed.', updatedNodes, {
                        size: oldItems.length,
                        preserveLinks: true
                    });

                    this.items = nextItems;
                }

                deleteAt(i, recorder) {
                    const oldItems = this.items;
                    const oldSize = oldItems.length;
                    const removedVal = oldItems[i].val;
                    const originX = VISUAL.list.originX;
                    const originY = VISUAL.list.originY;
                    const oldNodes = this.buildBaseNodes(oldItems, 0, originY);
                    const oldNodeMap = new Map(oldNodes.map(n => [n.id, n]));

                    const makePtr = (label, target, nodes, fixed = null, state = undefined) => {
                        const t = (nodes || []).find(n => n.id === target);
                        const oldT = oldNodeMap.get(target);
                        const hasExplicitCoords = Boolean(!t && oldT);
                        const ptrState = resolvePointerState(state, target, hasExplicitCoords);
                        return {
                            label,
                            target,
                            state: ptrState,
                            x: fixed?.x ?? (t ? t.x - VISUAL.pointerBox.auxTargetXOffset : (oldT ? oldT.x - VISUAL.pointerBox.auxTargetXOffset : originX - VISUAL.list.pointerFallbackXOffset)),
                            y: fixed?.y ?? (originY - VISUAL.list.pointerTraversalYOffset),
                            targetX: t ? undefined : oldT?.x,
                            targetY: t ? undefined : oldT?.y
                        };
                    };
                    const ptrsFor = (prev, cur, nodes = oldNodes, fixedPrev = null, fixedCur = null, prevState = undefined, curState = undefined) => [
                        makePtr('p_previous', prev, nodes, fixedPrev, prevState),
                        makePtr('p_current', cur, nodes, fixedCur, curState)
                    ];

                    recorder.emit('Visualization only: the current list state is displayed before the algorithm begins.', oldNodes, {
                        size: oldSize,
                        statsItems: oldItems,
                        preserveLinks: true
                    });

                    const initPtrsNull = [
                        makePtr('p_previous', null, oldNodes, {
                            x: originX - VISUAL.list.pointerFallbackXOffset,
                            y: originY - VISUAL.list.pointerTraversalYOffset
                        }, 'null'),
                        makePtr('p_current', undefined, oldNodes, {
                            x: originX - VISUAL.pointerBox.auxTargetXOffset,
                            y: originY - VISUAL.list.pointerTraversalYOffset
                        }, 'uninitialized')
                    ];
                    recorder.emit('Function-local pointer p_previous is created as NULL and p_current is uninitialized', oldNodes, {
                        size: oldSize,
                        ptrs: initPtrsNull,
                        preserveLinks: true,
                        pause: true
                    });

                    let prevId = null;
                    let curId = oldItems[0].id;
                    const initPtrsFirst = ptrsFor(prevId, curId, oldNodes, initPtrsNull[0], initPtrsNull[1], 'null', 'initialized');
                    recorder.emitAssignment({
                        beforeNodes: oldNodes,
                        beforeExtra: { size: oldSize, ptrs: initPtrsNull, preserveLinks: true },
                        afterNodes: oldNodes,
                        afterExtra: { size: oldSize, ptrs: initPtrsFirst, preserveLinks: true },
                        source: [{ kind: 'plist' }, { kind: 'struct', name: 'first' }],
                        targets: [{ kind: 'ptr', label: 'p_current' }],
                        phase1Text: 'p_list->p_first is going to be read to initialize p_current at the first node.',
                        phase2Text: 'p_current is selected to be updated.',
                        phase3Text: 'p_current now refers to the first node of the list.'
                    });

                    for (let k = 0; k < i; k++) {
                        const oldCur = curId;
                        const nextCur = oldItems[k + 1].id;
                        const prevSt = k === 0 ? 'null' : 'initialized';
                        const oldPtrs = ptrsFor(prevId, curId, oldNodes, k === 0 ? initPtrsNull[0] : null, null, prevSt, 'initialized');

                        const prevArrowUpdated = ptrsFor(oldCur, curId, oldNodes, oldPtrs[0], oldPtrs[1], 'initialized', 'initialized');
                        recorder.emitAssignment({
                            beforeNodes: oldNodes,
                            beforeExtra: { size: oldSize, ptrs: oldPtrs, preserveLinks: true },
                            afterNodes: oldNodes,
                            afterExtra: { size: oldSize, ptrs: prevArrowUpdated, preserveLinks: true },
                            source: { kind: 'ptr', label: 'p_current' },
                            targets: [{ kind: 'ptr', label: 'p_previous' }],
                            phase1Text: 'p_current is going to be read to advance p_previous.',
                            phase2Text: 'p_previous is selected to be updated.',
                            phase3Text: 'p_previous now refers to the current node.'
                        });

                        prevId = oldCur;

                        const bothArrowsUpdated = ptrsFor(prevId, nextCur, oldNodes, oldPtrs[0], oldPtrs[1], 'initialized', 'initialized');
                        recorder.emitAssignment({
                            beforeNodes: oldNodes,
                            beforeExtra: { size: oldSize, ptrs: prevArrowUpdated, preserveLinks: true },
                            afterNodes: oldNodes,
                            afterExtra: { size: oldSize, ptrs: bothArrowsUpdated, preserveLinks: true },
                            source: [{ kind: 'ptr', label: 'p_current' }, { kind: 'next', id: curId }],
                            targets: [{ kind: 'ptr', label: 'p_current' }],
                            phase1Text: 'p_current->p_next is going to be read to advance p_current.',
                            phase2Text: 'p_current is selected to be updated.',
                            phase3Text: 'p_current now refers to the next node.'
                        });

                        curId = nextCur;

                        recorder.emit('Visualization only: traversal pointer boxes are redrawn in their next-step positions.', oldNodes, {
                            size: oldSize,
                            ptrs: ptrsFor(prevId, curId),
                            preserveLinks: true,
                            pause: true
                        });
                    }

                    const currentNext = oldItems[i + 1]?.id ?? null;
                    const linkedNodes = oldNodes.map(n => ({ ...n }));
                    const oldFirst = oldItems[0].id;
                    const oldLast = oldItems.at(-1).id;
                    let firstAfterLink = oldFirst;
                    let lastAfterLink = oldLast;
                    const needsDetour = prevId !== null && currentNext !== null;
                    const firstNeedsDetour = prevId === null && currentNext !== null;
                    const prevStDel = prevId === null ? 'null' : 'initialized';
                    const ptrsAtDelete = ptrsFor(prevId, curId, oldNodes, prevId === null ? initPtrsNull[0] : null, null, prevStDel, 'initialized');

                    if (prevId === null) {
                        firstAfterLink = currentNext;
                        recorder.emitAssignment({
                            beforeNodes: oldNodes,
                            beforeExtra: { size: oldSize, firstId: oldFirst, lastId: oldLast, ptrs: ptrsAtDelete, preserveLinks: true },
                            afterNodes: linkedNodes,
                            afterExtra: {
                                size: oldSize,
                                firstId: firstAfterLink,
                                lastId: oldLast,
                                ptrs: ptrsAtDelete,
                                detourPFirst: firstNeedsDetour,
                                pFirstDetourAmount: firstNeedsDetour ? 1 : 0,
                                preserveLinks: true
                            },
                            source: [{ kind: 'ptr', label: 'p_current' }, { kind: 'next', id: curId }],
                            targets: [{ kind: 'struct', name: 'first' }],
                            phase1Text: currentNext !== null
                                ? 'p_current->p_next is going to be read to update p_first.'
                                : 'p_current->p_next (NULL) is going to be read to update p_first.',
                            phase2Text: 'p_first is selected to be updated.',
                            phase3Text: currentNext !== null
                                ? 'p_first now bypasses the node being removed.'
                                : 'p_first is now NULL.'
                        });
                    } else {
                        const prevNode = linkedNodes.find(n => n.id === prevId);
                        if (prevNode) {
                            prevNode.next = currentNext;
                            prevNode.nextState = currentNext !== null ? 'initialized' : 'null';
                            prevNode.detourNext = needsDetour;
                            prevNode.detourAmount = needsDetour ? 1 : 0;
                        }

                        // Case B: p_previous->p_next = p_current->p_next
                        recorder.emitAssignment({
                            beforeNodes: oldNodes,
                            beforeExtra: { size: oldSize, firstId: oldFirst, lastId: oldLast, ptrs: ptrsAtDelete, preserveLinks: true },
                            afterNodes: linkedNodes,
                            afterExtra: { size: oldSize, firstId: oldFirst, lastId: oldLast, ptrs: ptrsAtDelete, preserveLinks: true },
                            accessPtr: { kind: 'ptr', label: 'p_previous' },
                            source: [{ kind: 'ptr', label: 'p_current' }, { kind: 'next', id: curId }],
                            targets: [{ kind: 'next', id: prevId }],
                            phase1Text: 'p_previous accesses the previous node and its p_next field is selected to be updated.',
                            phase2Text: currentNext !== null
                                ? 'p_current->p_next is read as the new value for p_previous->p_next.'
                                : 'p_current->p_next (NULL) is read as the new value for p_previous->p_next.',
                            phase3Text: currentNext !== null
                                ? 'The previous node now links around the node being removed.'
                                : 'The p_next field of the previous node is now NULL.'
                        });
                    }

                    if (curId === oldLast) {
                        lastAfterLink = prevId;
                        recorder.emitAssignment({
                            beforeNodes: linkedNodes,
                            beforeExtra: {
                                size: oldSize,
                                firstId: firstAfterLink,
                                lastId: oldLast,
                                ptrs: ptrsAtDelete,
                                detourPFirst: firstNeedsDetour,
                                pFirstDetourAmount: firstNeedsDetour ? 1 : undefined,
                                preserveLinks: true
                            },
                            afterNodes: linkedNodes,
                            afterExtra: {
                                size: oldSize,
                                firstId: firstAfterLink,
                                lastId: lastAfterLink,
                                ptrs: ptrsAtDelete,
                                detourPFirst: firstNeedsDetour,
                                pFirstDetourAmount: firstNeedsDetour ? 1 : undefined,
                                preserveLinks: true
                            },
                            source: { kind: 'ptr', label: 'p_previous' },
                            targets: [{ kind: 'struct', name: 'last' }],
                            phase1Text: prevId !== null
                                ? 'The tail is being removed; p_previous is going to be read to update p_last.'
                                : 'The only node is being removed; p_previous (NULL) is going to be read to update p_last.',
                            phase2Text: 'p_last is selected to be updated.',
                            phase3Text: prevId !== null
                                ? 'p_last now points to the previous node, which becomes the last node.'
                                : 'p_last is now NULL.'
                        });
                    }

                    const crossNodes = linkedNodes.map(n => n.id === curId ? { ...n, flashNodeCross: true } : n);
                    const twoNodeDeleteFirst = oldSize === 2 && prevId === null && currentNext !== null;
                    recorder.emit('The node selected for deletion is freed', crossNodes, {
                        size: oldSize,
                        firstId: firstAfterLink,
                        lastId: lastAfterLink,
                        ptrs: ptrsAtDelete,
                        detourPFirst: firstNeedsDetour,
                        pFirstDetourAmount: firstNeedsDetour ? 1 : undefined,
                        keepCurvedPLastArrow: twoNodeDeleteFirst,
                        preserveLinks: true,
                        pause: true
                    });

                    const freedGoneNodes = linkedNodes.filter(n => n.id !== curId).map(n => ({ ...n }));
                    const ptrsAfterFree = ptrsFor(prevId, curId, freedGoneNodes, prevId === null ? initPtrsNull[0] : null, null, prevStDel, 'initialized');
                    recorder.emit('Visualization only: the freed node disappears from the drawing of heap memory.', freedGoneNodes, {
                        size: oldSize,
                        firstId: firstAfterLink,
                        lastId: lastAfterLink,
                        ptrs: ptrsAfterFree,
                        detourPFirst: firstNeedsDetour,
                        pFirstDetourAmount: firstNeedsDetour ? 1 : undefined,
                        keepCurvedPLastArrow: twoNodeDeleteFirst,
                        preserveLinks: true,
                        pause: true
                    });

                    const straightNodes = freedGoneNodes.map(n => n.id === prevId
                        ? { ...n, detourNext: needsDetour, detourAmount: 0 }
                        : { ...n }
                    );
                    recorder.emit(
                        (needsDetour || firstNeedsDetour)
                            ? 'Visualization only: the bypass link is redrawn in its final straight shape.'
                            : 'Visualization only: the remaining links are drawn in their final shape.',
                        straightNodes,
                        {
                            size: oldSize,
                            firstId: firstAfterLink,
                            lastId: lastAfterLink,
                            ptrs: ptrsFor(prevId, curId, straightNodes, prevId === null ? initPtrsNull[0] : null, null, prevStDel, 'initialized'),
                            detourPFirst: firstNeedsDetour,
                            pFirstDetourAmount: firstNeedsDetour ? 0 : undefined,
                            keepCurvedPLastArrow: twoNodeDeleteFirst,
                            preserveLinks: true,
                            pause: true
                        }
                    );

                    if (twoNodeDeleteFirst) {
                        recorder.emit('Visualization only: the last-node arrow is redrawn in its final shape.', straightNodes, {
                            size: oldSize,
                            firstId: firstAfterLink,
                            lastId: lastAfterLink,
                            ptrs: ptrsFor(prevId, curId, straightNodes, initPtrsNull[0], null, 'null', 'initialized'),
                            detourPFirst: true,
                            pFirstDetourAmount: 0,
                            preserveLinks: true,
                            pause: true
                        });
                    }

                    const nextItems = Object.freeze(oldItems.filter((_, idx) => idx !== i));
                    const newFirst = nextItems[0]?.id ?? null;
                    const newLast = nextItems.at(-1)?.id ?? null;
                    const compactNodes = this.buildBaseNodes(nextItems, 0, originY);
                    const ptrsCompact = ptrsFor(prevId, curId, compactNodes, prevId === null ? initPtrsNull[0] : null, null, prevStDel, 'initialized');

                    recorder.emit('Visualization only: remaining nodes close the visual gap and refresh displayed indices.', compactNodes, {
                        size: oldSize,
                        firstId: newFirst,
                        lastId: newLast,
                        ptrs: ptrsCompact,
                        preserveLinks: true,
                        pause: true
                    });

                    recorder.emit('Visualization only: the size field is highlighted before the algorithm updates it.', compactNodes, {
                        size: oldSize,
                        firstId: newFirst,
                        lastId: newLast,
                        ptrs: ptrsCompact,
                        flashSize: true,
                        preserveLinks: true,
                        pause: true
                    });

                    recorder.emit('The list size decreases by one', compactNodes, {
                        size: oldSize - 1,
                        statsItems: nextItems,
                        firstId: newFirst,
                        lastId: newLast,
                        ptrs: ptrsCompact,
                        preserveLinks: true,
                        pause: true
                    });

                    recorder.emit('The function-local pointer variables go out of scope after the operation returns.', compactNodes, {
                        size: oldSize - 1,
                        firstId: newFirst,
                        lastId: newLast,
                        ptrs: ptrsCompact,
                        flashAuxCross: true,
                        preserveLinks: true,
                        pause: true
                    });

                    recorder.emit('Visualization only: the completed list state is displayed.', compactNodes, {
                        size: oldSize - 1,
                        firstId: newFirst,
                        lastId: newLast,
                        preserveLinks: true
                    });

                    this.items = nextItems;
                    return removedVal;
                }

                clear(recorder) {
                    const oldItems = this.items;
                    const oldSize = oldItems.length;
                    const originX = VISUAL.list.originX;
                    const originY = VISUAL.list.originY;
                    const cell = VISUAL.node.cell;
                    const originalNodes = this.buildBaseNodes(oldItems, 0, originY);
                    const oldNodeMap = new Map(originalNodes.map(n => [n.id, n]));
                    const oldFirstId = oldItems[0]?.id ?? null;
                    const oldLastId = oldItems.at(-1)?.id ?? null;
                    const oldFirstNode = originalNodes[0] ?? null;
                    const oldLastNode = originalNodes.at(-1) ?? null;

                    const firstDanglingTarget = oldFirstNode ? {
                        firstTargetX: oldFirstNode.x,
                        firstTargetY: oldFirstNode.y + cell / 2
                    } : {};
                    const lastDanglingTarget = oldLastNode ? {
                        lastTargetX: oldLastNode.x,
                        lastTargetY: oldLastNode.y + cell * VISUAL.struct.lastArrowTargetYFactor
                    } : {};

                    const listNormal = () => ({ firstId: oldFirstId, lastId: oldLastId, size: oldSize, preserveLinks: true });
                    const listFirstDangling = (nodes = []) => ({
                        firstId: oldFirstId,
                        lastId: oldLastId,
                        size: oldSize,
                        firstDangling: true,
                        lastDangling: false,
                        ...firstDanglingTarget,
                        straightPLastArrow: nodes.length <= 1,
                        preserveLinks: true
                    });
                    const listBothDangling = () => ({
                        firstId: oldFirstId,
                        lastId: oldLastId,
                        size: oldSize,
                        firstDangling: true,
                        lastDangling: true,
                        ...firstDanglingTarget,
                        ...lastDanglingTarget,
                        straightPLastArrow: true,
                        preserveLinks: true
                    });

                    const currentNullX = originX + Math.max(oldSize, 1) * VISUAL.node.step - VISUAL.list.nullPointerXOffset;
                    const makePtr = (label, target, nodes, fixed = null, state = undefined) => {
                        const fallback = (target === null || target === undefined)
                            ? (label === 'p_current' ? currentNullX : originX - VISUAL.list.nullPointerFallbackXOffset)
                            : originX - VISUAL.list.pointerFallbackXOffset;
                        const visible = (nodes || []).some(n => n.id === target);
                        const oldNode = oldNodeMap.get(target);
                        const isDangling = Boolean(target !== undefined && target !== null && !visible && oldNode);
                        const ptr = this.makeAuxPtr(label, target, nodes, fixed, fallback, isDangling ? 'initialized' : state);
                        if (isDangling) {
                            ptr.targetX = oldNode.x;
                            ptr.targetY = oldNode.y;
                            ptr.dangling = true;
                        }
                        return ptr;
                    };
                    const pToDeleteAt = (pCurrentPtr, target, nodes, state = undefined) => makePtr('p_delete', target, nodes, {
                        x: pCurrentPtr.x - VISUAL.list.toDeleteXOffsetFromCurrent,
                        y: pCurrentPtr.y
                    }, state);
                    const compactRemaining = startIndex =>
                        oldItems.slice(startIndex).map((item, j) => ({
                            id: item.id,
                            e: item.val,
                            index: startIndex + j,
                            x: originX + (startIndex + j) * VISUAL.node.step,
                            y: originY,
                            next: startIndex + j < oldItems.length - 1 ? oldItems[startIndex + j + 1].id : null,
                            nextState: startIndex + j < oldItems.length - 1 ? 'initialized' : 'null'
                        }));

                    recorder.emit('Visualization only: the current list state is displayed before the algorithm begins.', originalNodes, {
                        ...listNormal(),
                        statsItems: oldItems
                    });

                    const initCurrentUninit = makePtr('p_current', undefined, originalNodes, {
                        x: originX - VISUAL.pointerBox.auxTargetXOffset,
                        y: originY - VISUAL.list.pointerTraversalYOffset
                    }, 'uninitialized');
                    const initDeleteNull = pToDeleteAt(initCurrentUninit, null, originalNodes, 'null');

                    recorder.emit('Function-local pointer p_delete is created as NULL and p_current is uninitialized', originalNodes, {
                        ...listNormal(),
                        ptrs: [initCurrentUninit, initDeleteNull],
                        pause: true
                    });

                    const pCurrentAtFirst = makePtr('p_current', oldFirstId, originalNodes, initCurrentUninit, oldFirstId !== null ? 'initialized' : 'null');
                    const pDeleteAtFirst = pToDeleteAt(pCurrentAtFirst, null, originalNodes, 'null');

                    recorder.emitAssignment({
                        beforeNodes: originalNodes,
                        beforeExtra: { ...listNormal(), ptrs: [initCurrentUninit, initDeleteNull] },
                        afterNodes: originalNodes,
                        afterExtra: { ...listNormal(), ptrs: [pCurrentAtFirst, pDeleteAtFirst] },
                        source: [{ kind: 'plist' }, { kind: 'struct', name: 'first' }],
                        targets: [{ kind: 'ptr', label: 'p_current' }],
                        phase1Text: oldSize > 0
                            ? 'p_list->p_first is going to be read to initialize p_current.'
                            : 'p_list->p_first (NULL) is going to be read to initialize p_current.',
                        phase2Text: 'p_current is selected to be updated.',
                        phase3Text: oldSize > 0
                            ? 'p_current now refers to the first node of the list.'
                            : 'p_current is set to NULL because the list is empty.'
                    });

                    if (oldSize === 0) {
                        recorder.emit('The traversal pointer p_current is NULL, so the freeing loop is not entered', originalNodes, {
                            firstId: null, lastId: null, size: 0, ptrs: [pCurrentAtFirst, pDeleteAtFirst], preserveLinks: true, pause: true
                        });
                        recorder.emit('The first-node pointer is already NULL', originalNodes, {
                            firstId: null, lastId: null, size: 0, ptrs: [pCurrentAtFirst, pDeleteAtFirst], flashPFirst: true, preserveLinks: true, pause: true
                        });
                        recorder.emit('The last-node pointer is already NULL', originalNodes, {
                            firstId: null, lastId: null, size: 0, ptrs: [pCurrentAtFirst, pDeleteAtFirst], flashPLast: true, preserveLinks: true, pause: true
                        });
                        recorder.emit('The size field is already 0', originalNodes, {
                            firstId: null, lastId: null, size: 0, ptrs: [pCurrentAtFirst, pDeleteAtFirst], flashSize: true, preserveLinks: true, pause: true
                        });
                        recorder.emit('The function-local pointers are deallocated after exiting the function', originalNodes, {
                            firstId: null, lastId: null, size: 0, ptrs: [pCurrentAtFirst, pDeleteAtFirst], flashPtrCross: ['p_current', 'p_delete'], preserveLinks: true, pause: true
                        });
                        recorder.emit('Visualization only: the completed list state is displayed.', [], {
                            firstId: null, lastId: null, size: 0, statsItems: EMPTY_ITEMS, preserveLinks: true
                        });
                        return;
                    }

                    let pToDeleteValue = null;

                    for (let k = 0; k < oldSize; k++) {
                        const isLastIteration = k === oldSize - 1;
                        const curId = oldItems[k].id;
                        const nextId = oldItems[k + 1]?.id ?? null;
                        const visibleNodes = compactRemaining(k);
                        const listState = k === 0 ? listNormal() : listFirstDangling(visibleNodes);
                        const pCurrent = makePtr('p_current', curId, visibleNodes);
                        const delStateBefore = pToDeleteValue === null ? 'null' : 'initialized';
                        const pToDeleteBefore = pToDeleteAt(pCurrent, pToDeleteValue, visibleNodes, delStateBefore);

                        recorder.emit('Loop test: p_current is not NULL', visibleNodes, {
                            ...listState,
                            ptrs: [pCurrent, pToDeleteBefore],
                            pause: true
                        });

                        pToDeleteValue = curId;
                        const pToDeleteAssigned = pToDeleteAt(pCurrent, pToDeleteValue, visibleNodes, 'initialized');

                        recorder.emitAssignment({
                            beforeNodes: visibleNodes,
                            beforeExtra: { ...listState, ptrs: [pCurrent, pToDeleteBefore] },
                            afterNodes: visibleNodes,
                            afterExtra: { ...listState, ptrs: [pCurrent, pToDeleteAssigned] },
                            source: { kind: 'ptr', label: 'p_current' },
                            targets: [{ kind: 'ptr', label: 'p_delete' }],
                            phase1Text: 'p_current is going to be read to update p_delete.',
                            phase2Text: 'p_delete is selected to be updated.',
                            phase3Text: 'p_delete now points to the node selected to be freed.'
                        });

                        const pMoving = makePtr('p_current', nextId, visibleNodes, pCurrent, nextId !== null ? 'initialized' : 'null');
                        recorder.emitAssignment({
                            beforeNodes: visibleNodes,
                            beforeExtra: { ...listState, ptrs: [pCurrent, pToDeleteAssigned] },
                            afterNodes: visibleNodes,
                            afterExtra: { ...listState, ptrs: [pMoving, pToDeleteAssigned] },
                            source: [{ kind: 'ptr', label: 'p_current' }, { kind: 'next', id: curId }],
                            targets: [{ kind: 'ptr', label: 'p_current' }],
                            phase1Text: nextId !== null
                                ? 'p_current->p_next is going to be read to advance p_current before freeing.'
                                : 'p_current->p_next (NULL) is going to be read to advance p_current before freeing.',
                            phase2Text: 'p_current is selected to be updated.',
                            phase3Text: nextId === null
                                ? 'p_current is now NULL; this is the last node to free.'
                                : 'p_current now points to the next node.'
                        });

                        const pNext = makePtr('p_current', nextId, visibleNodes, null, nextId !== null ? 'initialized' : 'null');
                        const pToDeleteLeftOfP = pToDeleteAt(pNext, pToDeleteValue, visibleNodes, 'initialized');
                        recorder.emit('Visualization only: traversal pointer boxes are aligned for freeing.', visibleNodes, {
                            ...listState,
                            ptrs: [pNext, pToDeleteLeftOfP],
                            pause: true
                        });

                        const crossedNodes = visibleNodes.map(n => n.id === curId ? { ...n, flashNodeCross: true } : n);
                        recorder.emit('The node pointed by p_delete is freed; p_delete becomes dangling', crossedNodes, {
                            ...listState,
                            ptrs: [pNext, pToDeleteLeftOfP],
                            pause: true
                        });

                        const remainingNodes = compactRemaining(k + 1);
                        const pAfterFree = makePtr('p_current', nextId, remainingNodes, null, nextId !== null ? 'initialized' : 'null');
                        const pToDeleteAfterFree = pToDeleteAt(pAfterFree, pToDeleteValue, remainingNodes, 'initialized');
                        recorder.emit(
                            isLastIteration
                                ? 'Visualization only: the last node disappears from the drawing; p_first, p_last, and p_delete show dangling references.'
                                : 'Visualization only: the freed node disappears from the drawing; p_first and p_delete show dangling references.',
                            remainingNodes,
                            {
                                ...(isLastIteration ? listBothDangling() : listFirstDangling(remainingNodes)),
                                ptrs: [pAfterFree, pToDeleteAfterFree],
                                pause: true
                            }
                        );
                    }

                    const nullPtr = makePtr('p_current', null, [], {
                        x: currentNullX,
                        y: originY - VISUAL.list.pointerTraversalYOffset
                    }, 'null');
                    const pToDeleteFinal = pToDeleteAt(nullPtr, pToDeleteValue, [], 'initialized');

                    recorder.emit('All nodes have been freed; p_current is NULL and list fields still contain dangling pointers', [], {
                        ...listBothDangling(),
                        ptrs: [nullPtr, pToDeleteFinal],
                        pause: true
                    });
                    recorder.emit('The first-node pointer p_first is cleared to NULL', [], {
                        ...listBothDangling(),
                        ptrs: [nullPtr, pToDeleteFinal],
                        flashPFirst: true,
                        pause: true
                    });
                    recorder.emit('p_first is now NULL; p_last is still dangling', [], {
                        firstId: null,
                        lastId: oldLastId,
                        size: oldSize,
                        lastDangling: true,
                        ...lastDanglingTarget,
                        ptrs: [nullPtr, pToDeleteFinal],
                        straightPLastArrow: true,
                        preserveLinks: true,
                        pause: true
                    });
                    recorder.emit('The last-node pointer p_last is cleared to NULL', [], {
                        firstId: null,
                        lastId: oldLastId,
                        size: oldSize,
                        lastDangling: true,
                        ...lastDanglingTarget,
                        ptrs: [nullPtr, pToDeleteFinal],
                        flashPLast: true,
                        straightPLastArrow: true,
                        preserveLinks: true,
                        pause: true
                    });
                    recorder.emit('p_last is now NULL', [], {
                        firstId: null,
                        lastId: null,
                        size: oldSize,
                        ptrs: [nullPtr, pToDeleteFinal],
                        preserveLinks: true,
                        pause: true
                    });
                    recorder.emit('Visualization only: the size field is highlighted before setting it to 0.', [], {
                        firstId: null,
                        lastId: null,
                        size: oldSize,
                        ptrs: [nullPtr, pToDeleteFinal],
                        flashSize: true,
                        preserveLinks: true,
                        pause: true
                    });
                    recorder.emit('The size field is set to 0', [], {
                        firstId: null,
                        lastId: null,
                        size: 0,
                        statsItems: EMPTY_ITEMS,
                        ptrs: [nullPtr, pToDeleteFinal],
                        preserveLinks: true,
                        pause: true
                    });
                    recorder.emit('The function-local pointers p_current and p_delete are deallocated after exiting the function', [], {
                        firstId: null,
                        lastId: null,
                        size: 0,
                        ptrs: [nullPtr, pToDeleteFinal],
                        flashPtrCross: ['p_current', 'p_delete'],
                        preserveLinks: true,
                        pause: true
                    });
                    recorder.emit('Visualization only: the completed list state is displayed.', [], {
                        firstId: null,
                        lastId: null,
                        size: 0,
                        statsItems: EMPTY_ITEMS,
                        preserveLinks: true
                    });

                    this.items = EMPTY_ITEMS;
                }
            }


  Object.assign(domain, { THEMES, VISUAL, ListNode, EMPTY_ITEMS, ListUtils, resolvePointerState, SnapshotRecorder, LinkedList });
})(globalThis);
