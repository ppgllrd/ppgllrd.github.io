(function (root) {
  const AlgoStruct = (root.AlgoStruct = root.AlgoStruct || {});
  const domains = (AlgoStruct.domains = AlgoStruct.domains || {});
  const domain = (domains.sortedlinkedset = domains.sortedlinkedset || {});
  const UNINITIALIZED = '__UNINITIALIZED__';
  const VISUAL = (() => {
    const S = AlgoStruct.core.VISUAL_STANDARD;
    const CELL = S.cell;
    const NW = S.nodeW;
    return Object.freeze({
      node: Object.freeze({
        cell: CELL,
        width: NW,
        step: S.singlyStep,
        elementYOffset: S.elemOffsetY
      }),
      list: Object.freeze({
        originX: 380,
        originY: 170,
        tempNodeYOffset: 155,
        nullPointerXOffset: 50
      }),
      struct: Object.freeze({
        x: 220,
        y: 170
      }),
      stroke: Object.freeze({
        detourOffset: S.stroke.detourOffset
      }),
      fonts: Object.freeze({
        value: `700 28px ${S.fonts.valueFamily}`,
        structValue: S.fonts.structValue,
        structLabel: S.fonts.structLabel,
        pointerLabel: S.fonts.pointerLabel,
        auxPointerLabel: S.fonts.pointerLabel,
        small: S.fonts.roleLabel
      }),
      random: Object.freeze({
        minSize: 3,
        sizeRange: 4,
        minValue: 1,
        valueRange: 25
      }),
      undo: Object.freeze({
        maxHistoryEntries: 30
      }),
      drawing: Object.freeze({
        crossPadding: 7
      })
    });
  })();
  domain.VISUAL = VISUAL;
  domain.UNINITIALIZED = UNINITIALIZED;
  function relink(nodes) { nodes.forEach((n, i) => { n.next = i < nodes.length - 1 ? nodes[i + 1].id : null; }); }

  domain.createModel = function (state) {
    let nextId = state.nextId;
    const model = {
      values: [...state.values], ids: [...state.ids], history: [], input: '', other: '', error: null, log: null, scenes: [],
      viz: { base: () => ({ x: VISUAL.list.originX, y: VISUAL.list.originY, up: VISUAL.list.originY - VISUAL.list.tempNodeYOffset }), enqueue(scenes) { model.scenes = scenes; } },
      isBusy() { return false; }, updateSetInfo() {}, updateUI() {},
      showInputError(id, message) { this.error = { id, message }; },
      addLog(message) { this.log = message; },
baseNodes(vals = this.values, ids = this.ids, shift = 0, y = null) {
    const yy = y ?? this.viz.base().y;
    return vals.map((e, i) => ({
        id: ids[i],
        e,
        x: VISUAL.list.originX + shift + i * VISUAL.node.step,
        y: yy,
        next: i < ids.length - 1 ? ids[i + 1] : null
    }));
},

snapshot(text, nodes, extra = {}) {
    nodes = nodes.map(n => ({ ...n }));
    if (!extra.preserveLinks) relink(nodes);
    const originalText = String(text ?? '');
    const visualOnly = extra.visualOnly !== undefined ? !!extra.visualOnly : /^\s*Visualization only:/i.test(originalText);
    const cleanText = originalText.replace(/^\s*Visualization only:\s*/i, '');
    return {
        nodes,
        firstId: extra.firstId !== undefined ? extra.firstId : (nodes[0]?.id ?? null),
        size: extra.size ?? nodes.length,
        ...extra,
        visualOnly,
        text: cleanText || 'Ready.'
    };
},

showCurrent(text = 'Ready.') {
    this.viz.enqueue([this.snapshot(text, this.baseNodes())], true);
},

parseValList(singleOnly = false) {
    const raw = this.input.trim();
    if (!raw) {
        this.showInputError('val', 'Please enter an integer first.');
        return null;
    }
    const parts = raw.split(/[\s,;]+/).filter(Boolean);
    if (singleOnly && parts.length > 1) {
        this.showInputError('val', 'Contains accepts a single integer.');
        return null;
    }
    const nums = [];
    for (const p of parts) {
        if (!/^-?\d+$/.test(p)) {
            this.showInputError('val', `Invalid integer: "${p}"`);
            return null;
        }
        const n = parseInt(p, 10);
        if (n < -9999 || n > 99999) {
            this.showInputError('val', 'Values must be between -9999 and 99999.');
            return null;
        }
        nums.push(n);
    }
    return nums;
},

save() {
    this.history.push({ values: [...this.values], ids: [...this.ids] });
    if (this.history.length > VISUAL.undo.maxHistoryEntries) this.history.shift();
},

discardLastSave() {
    if (this.history.length > 0) this.history.pop();
},

emitAssignment(snaps, { beforeNodes, beforeExtra = {}, afterNodes, afterExtra = {}, access = [], source = [], targets, texts }) {
    const flashTarget = {};
    targets.forEach(target => {
        if (target === 'first') flashTarget.flashFirst = true;
        else if (target.startsWith('next:')) flashTarget.flashNext = Number(target.slice(5));
        else if (target === 'finder:previous') flashTarget.flashFinderPrev = true;
        else if (target === 'finder:current') flashTarget.flashFinderCur = true;
        else if (target === 'iterator:current') flashTarget.flashIteratorCurrent = true;
    });
    const push = (nodes, extra, text, marks, flash = false, redRefs = []) => {
        snaps.push(this.snapshot(text, nodes, {
            ...extra,
            greenRefs: marks,
            redRefs,
            ...(flash ? flashTarget : {}),
            preserveLinks: true,
            pause: true
        }));
    };

    const selectMarks = [...new Set([...access, ...source])];
    push(beforeNodes, beforeExtra, texts[0], source, false);
    push(beforeNodes, beforeExtra, texts[1], selectMarks, true);
    push(afterNodes, afterExtra, texts[2], source, false, targets);
    snaps.push(this.snapshot(texts[2], afterNodes, {
        ...afterExtra,
        preserveLinks: true,
        visualOnly: true
    }));
},

finderX(prev, cur, nodes) {
    const p = nodes.find(n => n.id === prev);
    const c = cur === UNINITIALIZED ? null : nodes.find(n => n.id === cur);
    return p ? p.x - 40 : (c ? c.x - 220 : VISUAL.list.originX - 100);
},

runFinder(val, nodes, size, firstId) {
    const snaps = [];
    let prev = null, cur = UNINITIALIZED;
    let finder = {
        x: this.finderX(prev, firstId, nodes),
        y: VISUAL.struct.y + 240,
        previous: prev,
        current: cur,
        found: null
    };

    snaps.push(this.snapshot(`Finder created for ${val}: previous = null, current uninitialized.`, nodes, {
        firstId, size, finder, pause: true
    }));

    const initializedFinder = { ...finder, current: firstId };
    this.emitAssignment(snaps, {
        beforeNodes: nodes,
        beforeExtra: { firstId, size, finder },
        afterNodes: nodes,
        afterExtra: { firstId, size, finder: initializedFinder },
        source: ['first'],
        targets: ['finder:current'],
        texts: [
            'set.first is going to initialize finder.current.',
            'finder.current is selected to be updated.',
            initializedFinder.current == null
                ? 'finder.current now stores null.'
                : 'finder.current now references first.'
        ]
    });
    cur = firstId;
    finder = initializedFinder;

    while (true) {
        const cn = nodes.find(n => n.id === cur);
        if (!cn || cn.e >= val) break;

        const nextPrevFinder = { ...finder, previous: cur };
        this.emitAssignment(snaps, {
            beforeNodes: nodes,
            beforeExtra: { firstId, size, finder },
            afterNodes: nodes,
            afterExtra: { firstId, size, finder: nextPrevFinder },
            source: ['finder:current'],
            targets: ['finder:previous'],
            texts: [
                'finder.current is read to update finder.previous.',
                'finder.previous is selected to be updated.',
                `finder.previous now references node(${cn.e}).`
            ]
        });
        prev = cur;
        finder = nextPrevFinder;

        const nextFinder = { ...finder, current: cn.next };
        this.emitAssignment(snaps, {
            beforeNodes: nodes,
            beforeExtra: { firstId, size, finder },
            afterNodes: nodes,
            afterExtra: { firstId, size, finder: nextFinder },
            source: ['finder:previous', 'next:' + cn.id],
            targets: ['finder:current'],
            texts: [
                'finder.previous.next is read to advance finder.current.',
                'finder.current is selected to be updated.',
                'finder.current advances to next node.'
            ]
        });
        cur = cn.next;
        finder = nextFinder;

        finder = { ...finder, x: this.finderX(prev, cur, nodes) };
        snaps.push(this.snapshot('Visualization only: Finder repositioned.', nodes, {
            firstId, size, finder
        }));
    }

    const cn = nodes.find(n => n.id === cur);
    const found = !!(cn && cn.e === val);
    finder = { ...finder, found };
    snaps.push(this.snapshot(
        `Finder stops: ${found ? `current.element == ${val}` : (cn ? `current.element (${cn.e}) > ${val}` : 'current is null')}; found = ${found}.`,
        nodes,
        { firstId, size, finder, greenRefs: cn ? ['finder:current', 'element:' + cn.id] : ['finder:current'], flashFinderFound: true, pause: true }
    ));
    return { snaps, prev, cur, found, finder };
},

insert() {
    if (this.isBusy()) return;
    const inputList = this.parseValList(false);
    if (!inputList) return;

    const instant = false;
    this.input = '';
    this.save();

    const curVals = [...this.values], curIds = [...this.ids];
    const snaps = [this.snapshot('Starting insertion...', this.baseNodes(curVals, curIds))];
    let anyModified = false;

    for (const e of inputList) {
        const curSize = curVals.length;
        const curFirst = curIds[0] ?? null;
        const curNodes = this.baseNodes(curVals, curIds);

        const res = this.runFinder(e, curNodes, curSize, curFirst);
        snaps.push(...res.snaps);
        const finder = res.finder;

        if (res.found) {
            anyModified = true;
            const existingIdx = curVals.indexOf(e);
            const updatedNodes = curNodes.map(n => n.id === res.cur ? { ...n, e } : n);
            snaps.push(this.snapshot(
                `Element ${e} already exists; finder.current.element is selected to be updated.`,
                curNodes.map(n => n.id === res.cur ? { ...n, flashElementRef: true } : n),
                { firstId: curFirst, size: curSize, finder, greenRefs: ['finder:current'], preserveLinks: true, pause: true }
            ));
            snaps.push(this.snapshot(
                `finder.current.element now references ${e}.`,
                updatedNodes.map(n => n.id === res.cur ? { ...n, flashElement: true } : n),
                { firstId: curFirst, size: curSize, finder, greenRefs: ['finder:current'], redRefs: ['element:' + res.cur], preserveLinks: true, pause: true }
            ));
            snaps.push(this.snapshot(
                'Method returns; Finder leaves call stack.',
                updatedNodes,
                { firstId: curFirst, size: curSize, finder, crossFinder: true, preserveLinks: true, pause: true }
            ));
            if (existingIdx >= 0) curVals[existingIdx] = e;
            continue;
        }

        anyModified = true;
        const newId = nextId++, gap = VISUAL.node.step;
        let insertIdx = curVals.findIndex(v => v > e);
        if (insertIdx < 0) insertIdx = curSize;

        let shifted = curNodes.map((n, j) => j >= insertIdx ? { ...n, x: n.x + gap } : { ...n });
        snaps.push(this.snapshot('Visualization only: making room at insertion point.', [...shifted], {
            firstId: curFirst, size: curSize, finder, preserveLinks: true
        }));

        let newNode = {
            id: newId, e,
            x: VISUAL.list.originX + insertIdx * gap,
            y: this.viz.base().up,
            next: UNINITIALIZED,
            flashNew: true
        };
        let newVar = {
            label: 'newNode',
            target: newId,
            x: newNode.x - 110,
            y: newNode.y,
            targetPart: 'node'
        };

        snaps.push(this.snapshot(`Created newNode(${e}) with uninitialized next.`, [...shifted, newNode], {
            firstId: curFirst, size: curSize, finder, localVars: [newVar], preserveLinks: true, pause: true
        }));

        newNode = { ...newNode, flashNew: false };
        const linkedNewNode = { ...newNode, next: res.cur };
        this.emitAssignment(snaps, {
            beforeNodes: [...shifted, newNode],
            beforeExtra: { firstId: curFirst, size: curSize, finder, localVars: [newVar] },
            afterNodes: [...shifted, linkedNewNode],
            afterExtra: { firstId: curFirst, size: curSize, finder, localVars: [newVar] },
            access: ['var:newNode'],
            source: ['finder:current'],
            targets: ['next:' + newId],
            texts: [
                'finder.current is going to be stored in newNode.next.',
                'newNode.next is selected to be updated.',
                res.cur == null ? 'newNode.next now stores null.' : 'newNode.next now references finder.current.'
            ]
        });
        newNode = linkedNewNode;
        if (res.prev === null) {
            this.emitAssignment(snaps, {
                beforeNodes: [...shifted, newNode],
                beforeExtra: { firstId: curFirst, size: curSize, finder, localVars: [newVar] },
                afterNodes: [...shifted, newNode],
                afterExtra: { firstId: newId, size: curSize, finder, localVars: [newVar] },
                source: ['var:newNode'], targets: ['first'],
                texts: ['newNode is going to be stored in set.first.', 'set.first is selected to be updated.', 'set.first now references newNode.']
            });
        } else {
            shifted = shifted.map(n => n.id === res.prev ? { ...n, next: newId } : n);
            this.emitAssignment(snaps, {
                beforeNodes: [...shifted.map(n => n.id === res.prev ? { ...n, next: res.cur } : n), newNode],
                beforeExtra: { firstId: curFirst, size: curSize, finder, localVars: [newVar] },
                afterNodes: [...shifted, newNode],
                afterExtra: { firstId: curFirst, size: curSize, finder, localVars: [newVar] },
                access: ['finder:previous'], source: ['var:newNode'], targets: ['next:' + res.prev],
                texts: ['newNode is going to be stored in previous.next.', 'previous.next is selected to be updated.', 'previous.next now references newNode.']
            });
        }

        newNode = { ...newNode, y: this.viz.base().y };
        newVar = { ...newVar, y: this.viz.base().up };
        snaps.push(this.snapshot('Visualization only: node placed in sorted chain.', [...shifted, newNode], {
            firstId: res.prev === null ? newId : curFirst,
            size: curSize, finder, localVars: [newVar], preserveLinks: true
        }));

        snaps.push(this.snapshot(`Incremented size to ${curSize + 1}.`, [...shifted, newNode], {
            firstId: res.prev === null ? newId : curFirst,
            size: curSize + 1, finder, localVars: [newVar], flashSize: true, preserveLinks: true, pause: true
        }));

        snaps.push(this.snapshot('Method returns; local variables Finder and newNode leave stack.', [...shifted, newNode], {
            firstId: res.prev === null ? newId : curFirst,
            size: curSize + 1, finder, crossFinder: true,
            localVars: [{ ...newVar, cross: true }], preserveLinks: true, pause: true
        }));

        curVals.splice(insertIdx, 0, e);
        curIds.splice(insertIdx, 0, newId);
    }

    if (!anyModified) {
        this.discardLastSave();
    } else {
        this.values = curVals;
        this.ids = curIds;
    }

    snaps.push(this.snapshot(anyModified ? `Inserted ${inputList.join(', ')}. Ready.` : 'No elements inserted.', this.baseNodes(curVals, curIds), {
        firstId: curIds[0] ?? null,
        size: curVals.length,
        visualOnly: true
    }));

    this.viz.enqueue(snaps, instant);
    this.updateSetInfo();
    this.updateUI();
    this.addLog(`Insert (${inputList.join(', ')})`);
},

del() {
    if (this.isBusy()) return;
    const inputList = this.parseValList(false);
    if (!inputList) return;

    const instant = false;
    this.input = '';
    this.save();

    const curVals = [...this.values], curIds = [...this.ids];
    const snaps = [this.snapshot('Starting deletion...', this.baseNodes(curVals, curIds))];
    let anyDeleted = false;

    for (const e of inputList) {
        const curSize = curVals.length;
        const curFirst = curIds[0] ?? null;
        const curNodes = this.baseNodes(curVals, curIds);

        const res = this.runFinder(e, curNodes, curSize, curFirst);
        snaps.push(...res.snaps);
        const finder = res.finder;

        if (!res.found) {
            snaps.push(this.snapshot(`Element ${e} not found; skipping deletion.`, curNodes, {
                firstId: curFirst, size: curSize, finder, crossFinder: true, pause: true
            }));
            continue;
        }

        anyDeleted = true;
        const cur = res.cur;
        const nextOfCur = curNodes.find(n => n.id === cur).next;
        let linked = curNodes.map(n => ({ ...n }));
        let firstAfter = curFirst;
        let firstNeedsDetour = false;

        if (res.prev === null) {
            firstAfter = nextOfCur;
            firstNeedsDetour = nextOfCur !== null;
            this.emitAssignment(snaps, {
                beforeNodes: linked,
                beforeExtra: { firstId: curFirst, size: curSize, finder },
                afterNodes: linked,
                afterExtra: {
                    firstId: firstAfter, size: curSize, finder,
                    detourFirst: firstNeedsDetour, firstDetourAmount: firstNeedsDetour ? 1 : 0
                },
                source: ['finder:current', 'next:' + cur], targets: ['first'],
                texts: ['finder.current.next is going to be read to update set.first.', 'set.first is selected to be updated.', 'set.first now references finder.current.next.']
            });
        } else {
            const needsDetour = nextOfCur !== null;
            const beforeLinked = linked.map(n => ({ ...n }));
            linked = linked.map(n => n.id === res.prev ? {
                ...n, next: nextOfCur, detourNext: needsDetour, detourAmount: needsDetour ? 1 : 0
            } : n);
            this.emitAssignment(snaps, {
                beforeNodes: beforeLinked,
                beforeExtra: { firstId: curFirst, size: curSize, finder },
                afterNodes: linked,
                afterExtra: { firstId: curFirst, size: curSize, finder },
                access: ['finder:previous'], source: ['finder:current', 'next:' + cur], targets: ['next:' + res.prev],
                texts: ['finder.current.next is going to be read to update previous.next.', 'previous.next is selected to be updated.', 'previous.next now references finder.current.next.']
            });
        }

        snaps.push(this.snapshot(`Decremented size to ${curSize - 1}.`, linked, {
            firstId: firstAfter, size: curSize - 1, finder, flashSize: true,
            detourFirst: firstNeedsDetour, firstDetourAmount: firstNeedsDetour ? 1 : undefined,
            preserveLinks: true, pause: true
        }));

        snaps.push(this.snapshot('Method returns; Finder leaves call stack.', linked, {
            firstId: firstAfter, size: curSize - 1, finder, crossFinder: true,
            detourFirst: firstNeedsDetour, firstDetourAmount: firstNeedsDetour ? 1 : undefined,
            preserveLinks: true, pause: true
        }));

        snaps.push(this.snapshot(`Node(${e}) is now unreachable (eligible for GC).`, linked.map(n => n.id === cur ? { ...n, flashNodeCross: true } : n), {
            firstId: firstAfter, size: curSize - 1,
            detourFirst: firstNeedsDetour, firstDetourAmount: firstNeedsDetour ? 1 : undefined,
            preserveLinks: true, pause: true
        }));

        let gone = linked.filter(n => n.id !== cur).map(n => ({ ...n }));
        snaps.push(this.snapshot('Visualization only: unreachable node reclaimed.', gone, {
            firstId: firstAfter, size: curSize - 1,
            detourFirst: firstNeedsDetour, firstDetourAmount: firstNeedsDetour ? 1 : undefined,
            preserveLinks: true
        }));

        gone = gone.map(n => n.id === res.prev ? { ...n, detourAmount: 0 } : n);
        snaps.push(this.snapshot('Visualization only: straightening bypass link.', gone, {
            firstId: firstAfter, size: curSize - 1,
            detourFirst: firstNeedsDetour, firstDetourAmount: firstNeedsDetour ? 0 : undefined,
            preserveLinks: true
        }));

        const idx = curVals.indexOf(e);
        curVals.splice(idx, 1);
        curIds.splice(idx, 1);

        snaps.push(this.snapshot('Visualization only: closing visual gap.', this.baseNodes(curVals, curIds), {
            firstId: curIds[0] ?? null, size: curVals.length
        }));
    }

    if (!anyDeleted) {
        this.discardLastSave();
    } else {
        this.values = curVals;
        this.ids = curIds;
    }

    snaps.push(this.snapshot(anyDeleted ? `Deleted ${inputList.join(', ')}. Ready.` : 'No elements deleted.', this.baseNodes(curVals, curIds), {
        firstId: curIds[0] ?? null, size: curVals.length, visualOnly: true
    }));

    this.viz.enqueue(snaps, instant);
    this.updateSetInfo();
    this.updateUI();
    this.addLog(`Delete (${inputList.join(', ')})`);
},

contains() {
    if (this.isBusy()) return;
    const list = this.parseValList(true);
    if (!list) return;
    const e = list[0];
    const instant = false;

    const vals = [...this.values], ids = [...this.ids], nodes = this.baseNodes(vals, ids);
    const res = this.runFinder(e, nodes, vals.length, ids[0] ?? null);
    const snaps = [
        this.snapshot(`Checking contains(${e})...`, nodes, { firstId: ids[0] ?? null, size: vals.length }),
        ...res.snaps,
        this.snapshot('Method returns; Finder leaves call stack.', nodes, {
            firstId: ids[0] ?? null, size: vals.length, finder: res.finder, crossFinder: true, pause: true
        }),
        this.snapshot(`contains(${e}) returns ${res.found}.`, nodes, {
            firstId: ids[0] ?? null, size: vals.length, pause: true
        }),
        this.snapshot(`contains(${e}) = ${res.found}. Ready.`, nodes, {
            firstId: ids[0] ?? null, size: vals.length, visualOnly: true
        })
    ];
    this.viz.enqueue(snaps, instant);
    this.updateUI();
    this.addLog(`Contains(${e}) -> ${res.found}`);
},

minimum() {
    if (this.isBusy()) return null;
    const instant = false;
    const vals = [...this.values], ids = [...this.ids], size = vals.length;
    const nodes = this.baseNodes(vals, ids);
    const firstId = ids[0] ?? null;

    if (size === 0) {
        this.viz.enqueue([
            this.snapshot('minimum() -> null (set is empty).', nodes, { firstId: null, size: 0, pause: true }),
            this.snapshot('Ready.', nodes, { firstId: null, size: 0, visualOnly: true })
        ], instant);
        this.updateUI();
        this.addLog('Minimum -> null');
        return null;
    }

    const firstNode = nodes[0];
    const snaps = [
        this.snapshot('minimum(): reading set.first in O(1).', nodes, {
            firstId, size, flashFirst: true, greenRefs: ['first'], pause: true
        }),
        this.snapshot(
            `minimum() -> ${firstNode.e}.`,
            nodes.map(n => n.id === firstNode.id ? { ...n, flashElementRef: true, flashElement: true } : n),
            { firstId, size, greenRefs: ['first', 'element:' + firstNode.id], pause: true }
        ),
        this.snapshot(`minimum() = ${firstNode.e}. Ready.`, nodes, {
            firstId, size, visualOnly: true
        })
    ];
    this.viz.enqueue(snaps, instant);
    this.updateUI();
    this.addLog(`Minimum -> ${firstNode.e}`);
    return firstNode.e;
},

maximum() {
    if (this.isBusy()) return null;
    const instant = false;
    const vals = [...this.values], ids = [...this.ids], size = vals.length;
    const nodes = this.baseNodes(vals, ids);
    const firstId = ids[0] ?? null;

    if (size === 0) {
        this.viz.enqueue([
            this.snapshot('maximum() -> null (set is empty).', nodes, { firstId: null, size: 0, pause: true }),
            this.snapshot('Ready.', nodes, { firstId: null, size: 0, visualOnly: true })
        ], instant);
        this.updateUI();
        this.addLog('Maximum -> null');
        return null;
    }

    const varAt = (node, targetId, extra = {}) => ({
        label: 'current',
        target: targetId,
        x: node.x - 60,
        y: node.y + 145,
        targetPart: 'node',
        ...extra
    });

    const snaps = [
        this.snapshot('Starting maximum(): traversing from set.first to the last node in O(n).', nodes, {
            firstId, size
        }),
        this.snapshot('Local pointer current created (uninitialized).', nodes, {
            firstId, size, localVars: [varAt(nodes[0], UNINITIALIZED)], pause: true
        }),
        this.snapshot('set.first is going to initialize current.', nodes, {
            firstId, size, localVars: [varAt(nodes[0], UNINITIALIZED)], greenRefs: ['first'], pause: true
        }),
        this.snapshot('current is selected to be updated.', nodes, {
            firstId, size, localVars: [varAt(nodes[0], UNINITIALIZED, { flash: true })], greenRefs: ['first'], flashFirst: true, pause: true
        }),
        this.snapshot('current now references set.first.', nodes, {
            firstId, size, localVars: [varAt(nodes[0], firstId)], greenRefs: ['first'], redRefs: ['var:current'], pause: true
        }),
        this.snapshot('Visualization only: assignment highlights cleared.', nodes, {
            firstId, size, localVars: [varAt(nodes[0], firstId)], visualOnly: true
        })
    ];

    for (let k = 0; k < nodes.length - 1; k++) {
        const curNode = nodes[k];
        const nextNode = nodes[k + 1];
        snaps.push(this.snapshot(`current.next is not null; advancing current to node(${nextNode.e}).`, nodes, {
            firstId, size, localVars: [varAt(curNode, curNode.id)], greenRefs: ['var:current', 'next:' + curNode.id], pause: true
        }));
        snaps.push(this.snapshot('current is selected to be updated.', nodes, {
            firstId, size, localVars: [varAt(curNode, curNode.id, { flash: true })], greenRefs: ['var:current', 'next:' + curNode.id], pause: true
        }));
        snaps.push(this.snapshot('current now references current.next.', nodes, {
            firstId, size, localVars: [varAt(curNode, nextNode.id)], redRefs: ['var:current'], pause: true
        }));
        snaps.push(this.snapshot('Visualization only: pointer current repositioned.', nodes, {
            firstId, size, localVars: [varAt(nextNode, nextNode.id)]
        }));
    }

    const lastNode = nodes[nodes.length - 1];
    snaps.push(this.snapshot('current.next is null; current points to the last (maximum) node.', nodes, {
        firstId, size, localVars: [varAt(lastNode, lastNode.id)], greenRefs: ['var:current', 'next:' + lastNode.id], pause: true
    }));
    snaps.push(this.snapshot(
        `maximum() -> ${lastNode.e}.`,
        nodes.map(n => n.id === lastNode.id ? { ...n, flashElementRef: true, flashElement: true } : n),
        { firstId, size, localVars: [varAt(lastNode, lastNode.id)], greenRefs: ['var:current', 'element:' + lastNode.id], pause: true }
    ));
    snaps.push(this.snapshot('Method returns; local pointer current leaves call stack.', nodes, {
        firstId, size, localVars: [varAt(lastNode, lastNode.id, { cross: true })], pause: true
    }));
    snaps.push(this.snapshot(`maximum() = ${lastNode.e}. Ready.`, nodes, {
        firstId, size, visualOnly: true
    }));

    this.viz.enqueue(snaps, instant);
    this.updateUI();
    this.addLog(`Maximum -> ${lastNode.e}`);
    return lastNode.e;
},

iterate() {
    if (this.isBusy()) return;
    const instant = false;
    const vals = [...this.values], ids = [...this.ids], size = vals.length;
    const b = this.viz.base(), nodes = this.baseNodes(vals, ids);

    const snaps = [this.snapshot('Starting SortedLinkedSetIterator...', nodes, { size })];
    let iterator = {
        target: UNINITIALIZED,
        x: (nodes[0]?.x ?? b.x + VISUAL.node.step) - 100,
        y: b.y - 150
    };

    snaps.push(this.snapshot('Iterator created with uninitialized current.', nodes, { size, iterator, pause: true }));
    const initializedIterator = { ...iterator, target: ids[0] ?? null };
    this.emitAssignment(snaps, {
        beforeNodes: nodes,
        beforeExtra: { size, iterator },
        afterNodes: nodes,
        afterExtra: { size, iterator: initializedIterator },
        source: ['first'],
        targets: ['iterator:current'],
        texts: [
            'set.first is going to initialize iterator.current.',
            'iterator.current is selected to be updated.',
            initializedIterator.target == null
                ? 'iterator.current now stores null.'
                : 'iterator.current now references the first node.'
        ]
    });
    iterator = initializedIterator;

    for (let k = 0; k < size; k++) {
        const cur = ids[k], next = ids[k + 1] ?? null;
        const highlight = nodes.map(n => n.id === cur ? { ...n, flashElement: true } : n);
        snaps.push(this.snapshot(`next() returns element ${vals[k]}.`, highlight, { size, iterator, pause: true }));

        const nextNode = nodes.find(n => n.id === next);
        const nextIteratorX = (nextNode ? nextNode.x : b.x + size * VISUAL.node.step - VISUAL.list.nullPointerXOffset) - 100;
        const nextIterator = { ...iterator, target: next };
        this.emitAssignment(snaps, {
            beforeNodes: nodes,
            beforeExtra: { size, iterator },
            afterNodes: nodes,
            afterExtra: { size, iterator: nextIterator },
            source: ['iterator:current', 'next:' + cur],
            targets: ['iterator:current'],
            texts: [
                'current.next is going to be read to update iterator.current.',
                'iterator.current is selected to be updated.',
                'iterator.current now references current.next.'
            ]
        });
        iterator = nextIterator;

        iterator = { ...iterator, x: nextIteratorX, y: b.y - 150 };
        snaps.push(this.snapshot('Visualization only: iterator repositioned.', nodes, { size, iterator }));
    }

    snaps.push(this.snapshot('Iteration complete (iterator.current == null).', nodes, { size, iterator, pause: true }));
    snaps.push(this.snapshot('Iteration complete. Ready.', nodes, { size, visualOnly: true }));

    this.viz.enqueue(snaps, instant);
    this.updateUI();
    this.addLog(`Iterate (${size} items)`);
},

parseOtherSet() {
    const value = this.other.trim();
    if (!value) return [];

    const tokens = value.split(/[\s,;]+/).filter(Boolean);
    const elems = [];
    for (const t of tokens) {
        if (!/^-?\d+$/.test(t)) {
            this.showInputError('other', `Invalid integer in Other set: "${t}"`);
            return undefined;
        }
        const n = parseInt(t, 10);
        if (n < -9999 || n > 99999) {
            this.showInputError('other', 'Other set values must be between -9999 and 99999.');
            return undefined;
        }
        elems.push(n);
    }
    return [...new Set(elems)].sort((a, b) => a - b);
},

opNodes(vals, ids, y) {
    return vals.map((e, i) => ({
        id: ids[i], e,
        x: VISUAL.list.originX + i * VISUAL.node.step,
        y,
        next: i < ids.length - 1 ? ids[i + 1] : null
    }));
},

setOperationSnapshot(kind, leftVals, leftIds, rightVals, rightIds, resultVals, resultIds, i, j, text, extra = {}) {
    const y1 = VISUAL.list.originY, y2 = VISUAL.list.originY + 300, yb = VISUAL.list.originY + 560;
    const left = this.opNodes(leftVals, leftIds, y1);
    const right = this.opNodes(rightVals, rightIds, y2);
    const res = this.opNodes(resultVals, resultIds, yb);

    const boxI = extra.boxI !== undefined ? extra.boxI : i;
    const boxJ = extra.boxJ !== undefined ? extra.boxJ : j;
    const targetI = extra.targetI !== undefined ? extra.targetI : i;
    const targetJ = extra.targetJ !== undefined ? extra.targetJ : j;

    const nextVars = [
        {
            label: 'elem1',
            target: targetI < leftIds.length ? leftIds[targetI] : null,
            x: VISUAL.list.originX - 70 + Math.max(boxI, 0) * VISUAL.node.step,
            y: y1 + VISUAL.node.elementYOffset - 80,
            flash: extra.flashNext1,
            flashCell: extra.flashCell1,
            targetPart: 'element'
        },
        {
            label: 'elem2',
            target: targetJ < rightIds.length ? rightIds[targetJ] : null,
            x: VISUAL.list.originX - 70 + Math.max(boxJ, 0) * VISUAL.node.step,
            y: y2 + VISUAL.node.elementYOffset - 80,
            flash: extra.flashNext2,
            flashCell: extra.flashCell2,
            targetPart: 'element'
        }
    ];

    const opSetStructs = [
        { label: 'set1', x: VISUAL.struct.x, y: y1, firstId: leftIds[0] ?? null, size: leftVals.length },
        { label: 'set2', x: VISUAL.struct.x, y: y2, firstId: rightIds[0] ?? null, size: rightVals.length }
    ];

    const builderStruct = {
        x: VISUAL.struct.x,
        y: yb,
        firstId: resultIds[0] ?? null,
        lastId: resultIds.at(-1) ?? null,
        size: resultVals.length,
        flashFirst: extra.flashBuilderFirst,
        flashLast: extra.flashBuilderLast,
        flashSize: extra.flashBuilderSize
    };

    let all = [...left, ...right, ...res];
    if (extra.flashPrevNext) all = all.map(n => n.id === extra.flashPrevNext ? { ...n, flashNext: true } : n);
    if (extra.flashNewId) all = all.map(n => n.id === extra.flashNewId ? { ...n, flashNew: true } : n);

    const {
        boxI: _bi, boxJ: _bj, targetI: _ti, targetJ: _tj,
        flashNext1: _fn1, flashNext2: _fn2, flashPrevNext: _fpn, flashNewId: _fni,
        flashBuilderFirst: _fbf, flashBuilderLast: _fbl, flashBuilderSize: _fbs,
        flashCell1: _fc1, flashCell2: _fc2,
        ...cleanExtra
    } = extra;

    return this.snapshot(text, all, {
        hideMainStruct: true,
        firstId: null,
        size: 0,
        opLabels: [{ text: kind, x: VISUAL.struct.x - 160, y: y1 - 150 }],
        opSetStructs,
        nextVars,
        builderStruct,
        preserveLinks: true,
        ...cleanExtra
    });
},

setOperation(kind) {
    if (this.isBusy()) return;
    const rightVals = this.parseOtherSet();
    if (rightVals === undefined) return;

    const instant = false;
    const leftVals = [...this.values], leftIds = [...this.ids];
    const rightIds = rightVals.map(() => 'r' + nextId++);
    this.save();

    const resultVals = [], resultIds = [], snaps = [];
    let i = 0, j = 0;

    snaps.push(this.setOperationSnapshot(
        kind, leftVals, leftIds, rightVals, rightIds, resultVals, resultIds, i, j,
        `${kind}: elem1, elem2, and result builder initialized.`,
        { pause: true }
    ));

    const appendResult = (value, reason) => {
        const prev = resultIds.at(-1) ?? null, id = nextId++;
        resultVals.push(value);
        resultIds.push(id);
        snaps.push(this.setOperationSnapshot(
            kind, leftVals, leftIds, rightVals, rightIds, resultVals, resultIds, i, j,
            `${kind}: append ${value} to builder (${reason}).`,
            { pause: true, flashPrevNext: prev, flashNewId: id, flashBuilderFirst: prev === null, flashBuilderLast: true, flashBuilderSize: true }
        ));
    };

    const advance = (oldI, oldJ) => {
        const move1 = oldI !== i, move2 = oldJ !== j;
        if (!move1 && !move2) return;
        snaps.push(this.setOperationSnapshot(
            kind, leftVals, leftIds, rightVals, rightIds, resultVals, resultIds, i, j,
            `${kind}: advancing pointer${move1 && move2 ? 's' : ''}.`,
            { pause: true, boxI: oldI, boxJ: oldJ, targetI: oldI, targetJ: oldJ, flashCell1: move1, flashCell2: move2 }
        ));
        snaps.push(this.setOperationSnapshot(
            kind, leftVals, leftIds, rightVals, rightIds, resultVals, resultIds, i, j,
            'Visualization only: element pointer aligned.',
            { boxI: i, boxJ: j, targetI: i, targetJ: j }
        ));
    };

    while ((kind === 'Union' && (i < leftVals.length || j < rightVals.length)) ||
        (kind === 'Intersection' && i < leftVals.length && j < rightVals.length) ||
        (kind === 'Difference' && i < leftVals.length)) {
        const oldI = i, oldJ = j;
        const a = i < leftVals.length ? leftVals[i] : null;
        const b = j < rightVals.length ? rightVals[j] : null;

        if (kind === 'Union') {
            if (a === null) { appendResult(b, 'elem1 is null'); j++; }
            else if (b === null) { appendResult(a, 'elem2 is null'); i++; }
            else if (a < b) { appendResult(a, `${a} < ${b}`); i++; }
            else if (a > b) { appendResult(b, `${b} < ${a}`); j++; }
            else { appendResult(a, `${a} == ${b}, copied once`); i++; j++; }
        } else if (kind === 'Intersection') {
            if (a < b) { i++; }
            else if (a > b) { j++; }
            else { appendResult(a, `both contain ${a}`); i++; j++; }
        } else {
            if (b === null) { appendResult(a, 'elem2 is null'); i++; }
            else if (a < b) { appendResult(a, `${a} not in set2`); i++; }
            else if (a > b) { j++; }
            else { i++; j++; }
        }
        advance(oldI, oldJ);
    }

    snaps.push(this.setOperationSnapshot(
        kind, leftVals, leftIds, rightVals, rightIds, resultVals, resultIds, i, j,
        `${kind}: merge loop complete.`,
        { pause: true }
    ));

    const y1 = VISUAL.list.originY, yb = VISUAL.list.originY + 560;
    const makeTransition = (text, nodeY, { newFirstId = null, newSize = 0, flashNewFirst = false, flashNewSize = false, crossBuilder = false, visualOnly = false, greenRefs = [], redRefs = [] } = {}) => {
        const moved = this.opNodes(resultVals, resultIds, nodeY);
        return this.snapshot(text, moved, {
            hideMainStruct: true,
            firstId: null,
            size: 0,
            opLabels: [{ text: kind, x: VISUAL.struct.x - 160, y: y1 - 150 }],
            opSetStructs: [{ label: 'set', x: VISUAL.struct.x, y: y1, firstId: newFirstId, size: newSize, flashFirst: flashNewFirst, flashSize: flashNewSize }],
            nextVars: [],
            builderStruct: { x: VISUAL.struct.x, y: yb, firstId: resultIds[0] ?? null, lastId: resultIds.at(-1) ?? null, size: resultVals.length },
            greenRefs,
            redRefs,
            crossBuilder,
            preserveLinks: true,
            visualOnly,
            pause: true
        });
    };

    snaps.push(makeTransition(`${kind}: new result set prepared (first = null, size = 0).`, yb));
    snaps.push(makeTransition(`${kind}: builder.first is read as the source reference.`, yb, { greenRefs: ['builder:first'] }));
    snaps.push(makeTransition(`${kind}: result.first is selected to be updated.`, yb, { greenRefs: ['builder:first'], flashNewFirst: true }));
    snaps.push(makeTransition(`${kind}: result.first now references builder.first.`, yb, {
        newFirstId: resultIds[0] ?? null,
        greenRefs: ['builder:first'],
        redRefs: ['result:first']
    }));
    snaps.push(makeTransition('Visualization only: result.first assignment highlights cleared.', yb, {
        newFirstId: resultIds[0] ?? null,
        visualOnly: true
    }));
    snaps.push(makeTransition(`${kind}: assigned result.size = builder.size (${resultVals.length}).`, yb, { newFirstId: resultIds[0] ?? null, newSize: resultVals.length, flashNewSize: true }));
    snaps.push(makeTransition('Visualization only: result chain positioned.', y1, { newFirstId: resultIds[0] ?? null, newSize: resultVals.length, visualOnly: true }));
    snaps.push(makeTransition(`${kind}: method returns; builder leaves call stack.`, y1, { newFirstId: resultIds[0] ?? null, newSize: resultVals.length, crossBuilder: true }));

    this.values = [...resultVals];
    this.ids = [...resultIds];
    const final = this.baseNodes(this.values, this.ids);
    snaps.push(this.snapshot(`${kind} complete. Ready.`, final, {
        firstId: this.ids[0] ?? null,
        size: this.values.length,
        visualOnly: true
    }));

    this.viz.enqueue(snaps, instant);
    this.updateSetInfo();
    this.updateUI();
    this.addLog(`${kind} with {${rightVals.join(', ')}} -> {${this.values.join(', ')}}`);
},

union() { this.setOperation('Union'); },
intersection() { this.setOperation('Intersection'); },
difference() { this.setOperation('Difference'); },

randomFill() {
    const set = new Set();
    const sz = Math.floor(Math.random() * VISUAL.random.sizeRange) + VISUAL.random.minSize;
    while (set.size < sz) set.add(Math.floor(Math.random() * VISUAL.random.valueRange) + VISUAL.random.minValue);
    this.values = Array.from(set).sort((a, b) => a - b);
},

newList() {
    if (this.isBusy()) return;
    if (this.values.length > 0) this.save();
    this.values = [];
    this.ids = [];
    this.showCurrent('Created new empty SortedLinkedSet (first = null, size = 0).');
    this.updateSetInfo();
    this.updateUI();
    this.addLog('New empty set');
},

random() {
    if (this.isBusy()) return;
    if (this.values.length > 0) this.save();
    this.randomFill();
    this.ids = this.values.map(() => nextId++);
    this.showCurrent('Generated random SortedLinkedSet.');
    this.updateSetInfo();
    this.updateUI();
    this.addLog(`Random set {${this.values.join(', ')}}`);
},

clear() {
    if (this.isBusy()) return;
    const instant = false;
    const oldVals = [...this.values], oldIds = [...this.ids], oldSize = oldVals.length;

    if (oldSize === 0) {
        this.viz.enqueue([
            this.snapshot('Set is already empty (first = null, size = 0).', [], { firstId: null, size: 0, pause: true }),
            this.snapshot('Ready.', [], { firstId: null, size: 0, visualOnly: true })
        ], instant);
        return;
    }

    this.save();
    const nodes = this.baseNodes(oldVals, oldIds);
    const snaps = [this.snapshot('Starting SortedLinkedSet.clear()...', nodes, { firstId: oldIds[0], size: oldSize })];

    this.emitAssignment(snaps, {
        beforeNodes: nodes,
        beforeExtra: { firstId: oldIds[0], size: oldSize },
        afterNodes: nodes,
        afterExtra: { firstId: null, size: oldSize },
        source: [],
        targets: ['first'],
        texts: [
            'null is going to be stored in set.first.',
            'set.first is selected to be updated.',
            'set.first now stores null.'
        ]
    });
    snaps.push(this.snapshot('Set size = 0.', nodes, {
        firstId: null, size: 0, flashSize: true, pause: true
    }));

    let cur = nodes.map(n => ({ ...n }));
    for (const id of oldIds) {
        snaps.push(this.snapshot('Node is unreachable; eligible for GC.', cur.map(n => n.id === id ? { ...n, flashNodeCross: true } : n), {
            firstId: null, size: 0, preserveLinks: true, pause: true
        }));
        cur = cur.filter(n => n.id !== id);
        snaps.push(this.snapshot('Visualization only: unreachable node reclaimed.', cur, {
            firstId: null, size: 0, preserveLinks: true
        }));
    }

    this.values = [];
    this.ids = [];
    snaps.push(this.snapshot('Cleared SortedLinkedSet. Ready.', [], { firstId: null, size: 0, visualOnly: true }));

    this.viz.enqueue(snaps, instant);
    this.updateSetInfo();
    this.updateUI();
    this.addLog('Clear set');
},

undo() {
    if (this.isBusy() || !this.history.length) return;
    const h = this.history.pop();
    this.values = h.values;
    this.ids = h.ids;
    this.showCurrent('Undo successful. Restored previous SortedLinkedSet state.');
    this.updateSetInfo();
    this.updateUI();
    this.addLog('Undo');
},


      result() { return { state: { values: [...this.values], ids: [...this.ids], nextId }, scenes: this.scenes, changed: this.history.length > 0, error: this.error, log: this.log }; }
    };
    return model;
  };
})(globalThis);
