(function (root) {
  const AlgoStruct = (root.AlgoStruct = root.AlgoStruct || {});
  const domains = (AlgoStruct.domains = AlgoStruct.domains || {});
  const sl = (domains.skiplist = domains.skiplist || {});

  const MAX_LEVEL = 6; // Valid level indices: 0 .. 5
  const DEFAULT_P = 0.5;
  const NATURAL_COMPARE = (a, b) => (a < b ? -1 : a > b ? 1 : 0);

  let _nextId = 1;
  const nextId = () => `s${_nextId++}`;

  function ensureFreshIds(state) {
    if (!state || !state.nodes) return;
    for (const id of Object.keys(state.nodes)) {
      const m = /^s(\d+)$/.exec(id);
      if (m) {
        const n = Number(m[1]);
        if (n >= _nextId) _nextId = n + 1;
      }
    }
  }

  function makeHead(maxLevel = MAX_LEVEL, next = null) {
    const arr = next ? [...next] : new Array(maxLevel).fill(null);
    return Object.freeze({
      id: 'head',
      value: null,
      height: maxLevel,
      next: Object.freeze(arr)
    });
  }

  function makeNode(id, value, height, next = null) {
    const h = Math.max(1, Math.min(MAX_LEVEL, Number(height) || 1));
    const arr = next ? [...next] : new Array(h).fill(null);
    while (arr.length < h) arr.push(null);
    if (arr.length > h) arr.length = h;
    return Object.freeze({
      id,
      value,
      height: h,
      next: Object.freeze(arr)
    });
  }

  function createEmptyState(maxLevel = MAX_LEVEL, p = DEFAULT_P) {
    return Object.freeze({
      maxLevel,
      level: 0,
      p: p === 0.25 ? 0.25 : 0.5,
      size: 0,
      head: makeHead(maxLevel),
      nodes: Object.freeze({})
    });
  }

  function cloneState(state) {
    if (!state) return createEmptyState();
    const nodes = {};
    for (const [id, n] of Object.entries(state.nodes || {})) {
      nodes[id] = makeNode(id, n.value, n.height, n.next);
    }
    return Object.freeze({
      maxLevel: state.maxLevel || MAX_LEVEL,
      level: state.level || 0,
      p: state.p === 0.25 ? 0.25 : 0.5,
      size: Object.keys(nodes).length,
      head: makeHead(state.maxLevel || MAX_LEVEL, state.head?.next),
      nodes: Object.freeze(nodes)
    });
  }

  function getOrderedNodes(state) {
    if (!state || !state.head) return [];
    const out = [];
    const seen = new Set();
    let currId = state.head.next[0];
    while (currId && !seen.has(currId)) {
      seen.add(currId);
      const node = state.nodes[currId];
      if (!node) break;
      out.push(node);
      currId = node.next[0];
    }
    return out;
  }

  function getNode(state, id) {
    if (id === 'head') return state.head;
    return state.nodes[id] || null;
  }

  function emptyMeta(overrides = {}) {
    return {
      highlights: new Map(),      // nodeId -> colorKey (whole tower)
      cellHighlights: new Map(),  // `${nodeId}:${level}` -> colorKey
      activeEdges: [],            // { fromId, toId, level }
      activeDrops: [],            // { nodeId, fromLevel, toLevel }
      updateBadges: new Map(),    // `${nodeId}:${level}` -> label e.g. 'u2'
      floating: null,             // { label, nodeId, level, isMissing, isCreating }
      coinInfo: null,             // { text, colorKey }
      sequence: [],
      sequenceLabel: 'Iterator:',
      sequenceHighlightLast: true,
      ...overrides
    };
  }

  function randomHeight(maxLevel, p, rng = Math.random) {
    const flips = [];
    let h = 1;
    while (h < maxLevel) {
      const head = rng() < p;
      flips.push(head ? 'H' : 'T');
      if (!head) break;
      h++;
    }
    return { height: h, flips };
  }

  function validate(state, compare = NATURAL_COMPARE) {
    const errors = [];
    if (!state || !state.head) return { valid: false, errors: ['State or head missing.'], values: [] };
    if (state.head.id !== 'head') errors.push('Head id must be "head".');
    if (state.head.next.length !== state.maxLevel) errors.push(`Head next length ${state.head.next.length} != maxLevel ${state.maxLevel}.`);

    const nodeIds = Object.keys(state.nodes);
    if (state.size !== nodeIds.length) errors.push(`size (${state.size}) != actual node count (${nodeIds.length}).`);

    let expectedMaxLvl = 0;
    for (const id of nodeIds) {
      const n = state.nodes[id];
      if (n.height < 1 || n.height > state.maxLevel) errors.push(`Node ${id} invalid height ${n.height}.`);
      if (n.next.length !== n.height) errors.push(`Node ${id} next.length (${n.next.length}) != height (${n.height}).`);
      if (n.height - 1 > expectedMaxLvl) expectedMaxLvl = n.height - 1;
    }
    if (state.level !== expectedMaxLvl) errors.push(`level (${state.level}) != expected max active level (${expectedMaxLvl}).`);

    // Check every level chain strictly sorted, acyclic, and exact membership
    let values = [];
    for (let lv = 0; lv < state.maxLevel; lv++) {
      const expectedSet = new Set(nodeIds.filter(id => state.nodes[id].height > lv));
      const visited = [];
      const seen = new Set();
      let currId = state.head.next[lv];
      let prevVal = null;
      let hasPrev = false;

      while (currId !== null) {
        if (seen.has(currId)) {
          errors.push(`Cycle detected at level ${lv} on node ${currId}.`);
          break;
        }
        seen.add(currId);
        const n = state.nodes[currId];
        if (!n) {
          errors.push(`Dangling pointer at level ${lv} to missing node ${currId}.`);
          break;
        }
        if (n.height <= lv) errors.push(`Node ${currId} appears at level ${lv} but has height ${n.height}.`);
        if (hasPrev && compare(prevVal, n.value) >= 0) {
          errors.push(`Level ${lv} not strictly ascending at ${prevVal}, ${n.value}.`);
        }
        prevVal = n.value;
        hasPrev = true;
        visited.push(n);
        currId = n.next[lv];
      }

      if (seen.size !== expectedSet.size) {
        errors.push(`Level ${lv} visited ${seen.size} nodes, expected ${expectedSet.size}.`);
      }
      if (lv === 0) values = visited.map(n => n.value);
    }

    return { valid: errors.length === 0, errors, values };
  }

  function collectStats(state) {
    const ordered = getOrderedNodes(state);
    const values = ordered.map(n => n.value);
    const levelsSummary = [];
    for (let lv = state.level; lv >= 0; lv--) {
      const items = [];
      let currId = state.head.next[lv];
      while (currId) {
        const n = state.nodes[currId];
        if (!n) break;
        items.push(n.value);
        currId = n.next[lv];
      }
      levelsSummary.push({ level: lv, text: items.length ? `[${items.join(' → ')}]` : '∅' });
    }
    const maxH = ordered.reduce((m, n) => Math.max(m, n.height), 0);
    const avgH = ordered.length ? (ordered.reduce((s, n) => s + n.height, 0) / ordered.length).toFixed(2) : '0.00';
    return {
      size: ordered.length,
      level: state.level,
      maxLevel: state.maxLevel,
      maxHeight: maxH,
      avgHeight: avgH,
      p: state.p,
      values,
      levelsSummary,
      summary: `Size: ${ordered.length} · Active level: L${state.level} (max L${state.maxLevel - 1}) · p = ${state.p} · Avg height: ${avgH}`
    };
  }

  class SkipList {
    constructor(initialState = null, compare = NATURAL_COMPARE) {
      this.state = initialState ? cloneState(initialState) : createEmptyState();
      this.compare = typeof compare === 'function' ? compare : NATURAL_COMPARE;
      ensureFreshIds(this.state);
    }

    _snap() {
      return cloneState(this.state);
    }

    _emit(rec, text, metaOverrides = {}, duration = 520) {
      if (!rec) return;
      rec.emit(this._snap(), { meta: emptyMeta(metaOverrides), text, duration });
    }

    _setNext(nodeId, lv, targetId) {
      if (nodeId === 'head') {
        const nextArr = [...this.state.head.next];
        nextArr[lv] = targetId;
        this.state = Object.freeze({ ...this.state, head: makeHead(this.state.maxLevel, nextArr) });
        return;
      }
      const node = this.state.nodes[nodeId];
      if (!node) return;
      const nextArr = [...node.next];
      nextArr[lv] = targetId;
      this.state = Object.freeze({
        ...this.state,
        nodes: Object.freeze({ ...this.state.nodes, [nodeId]: makeNode(nodeId, node.value, node.height, nextArr) })
      });
    }

    search(val, rec = null) {
      if (this.state.size === 0) {
        this._emit(rec, `Skip List is empty — ${val} not found.`, {}, 460);
        return false;
      }

      const activeEdges = [];
      const activeDrops = [];
      let currId = 'head';

      for (let lv = this.state.level; lv >= 0; lv--) {
        let curr = getNode(this.state, currId);
        while (curr.next[lv] !== null) {
          const nextNode = getNode(this.state, curr.next[lv]);
          const cmp = this.compare(nextNode.value, val);
          if (cmp < 0) {
            activeEdges.push({ fromId: currId, toId: nextNode.id, level: lv });
            this._emit(
              rec,
              `L${lv}: ${nextNode.value} < ${val} → advance forward.`,
              {
                cellHighlights: new Map([
                  [`${currId}:${lv}`, 'VISIT'],
                  [`${nextNode.id}:${lv}`, 'VISIT']
                ]),
                activeEdges: [...activeEdges],
                activeDrops: [...activeDrops],
                floating: { label: `${nextNode.value} < ${val}`, nodeId: nextNode.id, level: lv }
              },
              460
            );
            currId = nextNode.id;
            curr = nextNode;
          } else if (cmp === 0) {
            activeEdges.push({ fromId: currId, toId: nextNode.id, level: lv });
            this._emit(
              rec,
              `L${lv}: found ${val}!`,
              {
                cellHighlights: new Map([
                  [`${nextNode.id}:${lv}`, 'FOUND'],
                  [`${nextNode.id}:0`, 'FOUND']
                ]),
                activeEdges: [...activeEdges],
                activeDrops: [...activeDrops]
              },
              640
            );
            this._emit(rec, `Search complete: found ${val}.`, {}, 420);
            return true;
          } else {
            this._emit(
              rec,
              `L${lv}: ${nextNode.value} > ${val}${lv > 0 ? ` → drop to L${lv - 1}.` : ' → stop.'}`,
              {
                cellHighlights: new Map([
                  [`${currId}:${lv}`, 'PIVOT'],
                  [`${nextNode.id}:${lv}`, 'VISIT']
                ]),
                activeEdges: [...activeEdges],
                activeDrops: [...activeDrops],
                floating: { label: `${nextNode.value} > ${val}`, nodeId: currId, level: lv }
              },
              460
            );
            break;
          }
        }
        if (lv > 0) {
          activeDrops.push({ nodeId: currId, fromLevel: lv, toLevel: lv - 1 });
        }
      }

      this._emit(
        rec,
        `${val} not found at base level L0.`,
        {
          cellHighlights: new Map([[`${currId}:0`, 'DELETE']]),
          activeEdges: [...activeEdges],
          activeDrops: [...activeDrops],
          floating: { label: `${val} not found`, nodeId: currId, level: 0, isMissing: true }
        },
        620
      );
      this._emit(rec, `Search complete: ${val} not found.`, {}, 420);
      return false;
    }

    insert(val, rec = null, opts = {}) {
      const update = new Array(this.state.maxLevel).fill('head');
      const updateBadges = new Map();
      const activeEdges = [];
      const activeDrops = [];
      let currId = 'head';

      for (let lv = this.state.level; lv >= 0; lv--) {
        let curr = getNode(this.state, currId);
        while (curr.next[lv] !== null) {
          const nextNode = getNode(this.state, curr.next[lv]);
          const cmp = this.compare(nextNode.value, val);
          if (cmp < 0) {
            activeEdges.push({ fromId: currId, toId: nextNode.id, level: lv });
            this._emit(
              rec,
              `L${lv}: ${nextNode.value} < ${val} → advance forward.`,
              {
                cellHighlights: new Map([[`${nextNode.id}:${lv}`, 'VISIT']]),
                activeEdges: [...activeEdges],
                activeDrops: [...activeDrops],
                updateBadges: new Map(updateBadges),
                floating: { label: `${nextNode.value} < ${val}`, nodeId: nextNode.id, level: lv }
              },
              400
            );
            currId = nextNode.id;
            curr = nextNode;
          } else {
            break;
          }
        }
        update[lv] = currId;
        updateBadges.set(`${currId}:${lv}`, `u${lv}`);
        if (lv > 0) activeDrops.push({ nodeId: currId, fromLevel: lv, toLevel: lv - 1 });
        this._emit(
          rec,
          `L${lv}: recorded predecessor update[${lv}] = ${currId === 'head' ? 'head' : getNode(this.state, currId).value}.`,
          {
            cellHighlights: new Map([[`${currId}:${lv}`, 'CHECK']]),
            activeEdges: [...activeEdges],
            activeDrops: [...activeDrops],
            updateBadges: new Map(updateBadges)
          },
          400
        );
      }

      // Duplicate check on base level L0
      const candidateId = getNode(this.state, update[0]).next[0];
      if (candidateId && this.compare(getNode(this.state, candidateId).value, val) === 0) {
        this._emit(
          rec,
          `Element ${val} already exists in the Skip List.`,
          {
            cellHighlights: new Map([[`${candidateId}:0`, 'FOUND']]),
            activeEdges: [...activeEdges],
            activeDrops: [...activeDrops]
          },
          620
        );
        this._emit(rec, `${val} already exists — list unchanged.`, {}, 400);
        return false;
      }

      // Determine new node tower height
      let h;
      let flipSummary;
      if (Number.isInteger(opts.forcedHeight)) {
        h = Math.max(1, Math.min(this.state.maxLevel, opts.forcedHeight));
        flipSummary = `Manual tower height = ${h} (levels L0..L${h - 1}).`;
      } else {
        const rolled = randomHeight(this.state.maxLevel, this.state.p, opts.rng || Math.random);
        h = rolled.height;
        flipSummary = `Coin flips (p=${this.state.p}): [${rolled.flips.join(' ') || 'max'}] → height = ${h}.`;
      }

      const prevLevel = this.state.level;
      const newLevel = Math.max(prevLevel, h - 1);
      const id = nextId();
      const newNodeNext = new Array(h).fill(null);

      // Fill update[] for newly opened levels with 'head'
      for (let lv = prevLevel + 1; lv < h; lv++) {
        update[lv] = 'head';
        updateBadges.set(`head:${lv}`, `u${lv}`);
      }

      // Link node into list atomically first so it appears cleanly at its sorted column
      const nextNodes = { ...this.state.nodes, [id]: makeNode(id, val, h, newNodeNext) };
      this.state = Object.freeze({
        ...this.state,
        level: newLevel,
        size: this.state.size + 1,
        nodes: Object.freeze(nextNodes)
      });

      this._emit(
        rec,
        `Allocated node ${val} with next[${h}]. ${flipSummary}`,
        {
          highlights: new Map([[id, 'NEW']]),
          updateBadges: new Map(updateBadges),
          coinInfo: { text: flipSummary, colorKey: h > prevLevel + 1 ? 'CHECK' : 'NEW' }
        },
        660
      );

      // Wire pointers level by level (L0 .. h-1)
      for (let lv = 0; lv < h; lv++) {
        const predId = update[lv];
        const predNode = getNode(this.state, predId);
        const afterId = predNode.next[lv];
        this._setNext(id, lv, afterId);
        this._setNext(predId, lv, id);
        this._emit(
          rec,
          `L${lv}: linked update[${lv}] → ${val} → ${afterId ? getNode(this.state, afterId).value : 'null'}.`,
          {
            cellHighlights: new Map([
              [`${predId}:${lv}`, 'CHECK'],
              [`${id}:${lv}`, 'NEW']
            ]),
            activeEdges: [{ fromId: predId, toId: id, level: lv }, ...(afterId ? [{ fromId: id, toId: afterId, level: lv }] : [])],
            updateBadges: new Map(updateBadges)
          },
          480
        );
      }

      this._emit(
        rec,
        newLevel > prevLevel
          ? `Inserted ${val} (height ${h}). Active level raised to L${newLevel}.`
          : `Inserted ${val} (height ${h}).`,
        {},
        420
      );
      return true;
    }

    delete(val, rec = null) {
      if (this.state.size === 0) {
        this._emit(rec, `Skip List is empty — cannot delete ${val}.`, {}, 460);
        return false;
      }

      const update = new Array(this.state.maxLevel).fill('head');
      const updateBadges = new Map();
      const activeEdges = [];
      const activeDrops = [];
      let currId = 'head';

      for (let lv = this.state.level; lv >= 0; lv--) {
        let curr = getNode(this.state, currId);
        while (curr.next[lv] !== null) {
          const nextNode = getNode(this.state, curr.next[lv]);
          if (this.compare(nextNode.value, val) < 0) {
            activeEdges.push({ fromId: currId, toId: nextNode.id, level: lv });
            this._emit(
              rec,
              `L${lv}: ${nextNode.value} < ${val} → advance forward.`,
              {
                cellHighlights: new Map([[`${nextNode.id}:${lv}`, 'VISIT']]),
                activeEdges: [...activeEdges],
                activeDrops: [...activeDrops],
                updateBadges: new Map(updateBadges)
              },
              380
            );
            currId = nextNode.id;
            curr = nextNode;
          } else {
            break;
          }
        }
        update[lv] = currId;
        updateBadges.set(`${currId}:${lv}`, `u${lv}`);
        if (lv > 0) activeDrops.push({ nodeId: currId, fromLevel: lv, toLevel: lv - 1 });
      }

      const targetId = getNode(this.state, update[0]).next[0];
      if (!targetId || this.compare(getNode(this.state, targetId).value, val) !== 0) {
        this._emit(
          rec,
          `${val} not found — nothing deleted.`,
          {
            cellHighlights: new Map([[`${update[0]}:0`, 'DELETE']]),
            activeEdges: [...activeEdges],
            activeDrops: [...activeDrops],
            floating: { label: `${val} not found`, nodeId: update[0], level: 0, isMissing: true }
          },
          600
        );
        this._emit(rec, `Delete complete: ${val} not found.`, {}, 400);
        return false;
      }

      const target = getNode(this.state, targetId);
      this._emit(
        rec,
        `Found ${val} (height ${target.height}) — unlinking from L${target.height - 1} down to L0.`,
        {
          highlights: new Map([[targetId, 'DELETE']]),
          updateBadges: new Map(updateBadges),
          activeEdges: [...activeEdges],
          activeDrops: [...activeDrops]
        },
        620
      );

      for (let lv = target.height - 1; lv >= 0; lv--) {
        const predId = update[lv];
        const nextAfter = getNode(this.state, targetId).next[lv];
        this._setNext(predId, lv, nextAfter);
        this._emit(
          rec,
          `L${lv}: bypassed ${val} (update[${lv}].next[${lv}] → ${nextAfter ? getNode(this.state, nextAfter).value : 'null'}).`,
          {
            highlights: new Map([[targetId, 'DELETE']]),
            cellHighlights: new Map([[`${predId}:${lv}`, 'CHECK']]),
            activeEdges: nextAfter ? [{ fromId: predId, toId: nextAfter, level: lv }] : [],
            updateBadges: new Map(updateBadges)
          },
          480
        );
      }

      const nextNodes = { ...this.state.nodes };
      delete nextNodes[targetId];
      let nextLevel = this.state.level;
      while (nextLevel > 0 && this.state.head.next[nextLevel] === null) nextLevel--;
      const levelDropped = nextLevel < this.state.level;

      this.state = Object.freeze({
        ...this.state,
        level: nextLevel,
        size: Object.keys(nextNodes).length,
        nodes: Object.freeze(nextNodes)
      });

      this._emit(
        rec,
        levelDropped
          ? `Deleted ${val}. Empty top level(s) collapsed — active level is now L${nextLevel}.`
          : `Deleted ${val}.`,
        {},
        420
      );
      return true;
    }

    findMin(rec = null) {
      const firstId = this.state.head.next[0];
      if (!firstId) {
        this._emit(rec, 'Skip List is empty.', {}, 440);
        return null;
      }
      const first = getNode(this.state, firstId);
      this._emit(
        rec,
        `Minimum element is ${first.value} (head.next[0] in O(1)).`,
        {
          cellHighlights: new Map([[`${firstId}:0`, 'FOUND']]),
          activeEdges: [{ fromId: 'head', toId: firstId, level: 0 }]
        },
        560
      );
      this._emit(
        rec,
        `Minimum element is ${first.value}.`,
        { cellHighlights: new Map([[`${firstId}:0`, 'FOUND']]) },
        560
      );
      this._emit(rec, `Minimum search complete (${first.value}).`, {}, 420);
      return first.value;
    }

    findMax(rec = null) {
      if (this.state.size === 0) {
        this._emit(rec, 'Skip List is empty.', {}, 440);
        return null;
      }
      const activeEdges = [];
      const activeDrops = [];
      let currId = 'head';
      for (let lv = this.state.level; lv >= 0; lv--) {
        let curr = getNode(this.state, currId);
        while (curr.next[lv] !== null) {
          const nextNode = getNode(this.state, curr.next[lv]);
          activeEdges.push({ fromId: currId, toId: nextNode.id, level: lv });
          this._emit(
            rec,
            `L${lv}: advancing to ${nextNode.value}.`,
            {
              cellHighlights: new Map([[`${nextNode.id}:${lv}`, 'VISIT']]),
              activeEdges: [...activeEdges],
              activeDrops: [...activeDrops]
            },
            400
          );
          currId = nextNode.id;
          curr = nextNode;
        }
        if (lv > 0) activeDrops.push({ nodeId: currId, fromLevel: lv, toLevel: lv - 1 });
      }
      const maxVal = getNode(this.state, currId).value;
      this._emit(
        rec,
        `Maximum element is ${maxVal} (tail of L0).`,
        {
          cellHighlights: new Map([[`${currId}:0`, 'FOUND']]),
          activeEdges: [...activeEdges],
          activeDrops: [...activeDrops]
        },
        560
      );
      this._emit(
        rec,
        `Maximum element is ${maxVal}.`,
        { cellHighlights: new Map([[`${currId}:0`, 'FOUND']]) },
        560
      );
      this._emit(rec, `Maximum search complete (${maxVal}).`, {}, 420);
      return maxVal;
    }

    iterator(rec = null) {
      if (this.state.size === 0) {
        this._emit(rec, 'Skip List is empty.', {}, 440);
        return [];
      }
      const seq = [];
      const activeEdges = [];
      let prevId = 'head';
      let currId = this.state.head.next[0];

      while (currId !== null) {
        const node = getNode(this.state, currId);
        if (!node) break;
        activeEdges.push({ fromId: prevId, toId: currId, level: 0 });
        seq.push(node.value);
        this._emit(
          rec,
          `Iterator visiting ${node.value} at L0.`,
          {
            cellHighlights: new Map([[`${currId}:0`, 'FOUND']]),
            activeEdges: [...activeEdges],
            sequence: [...seq],
            sequenceLabel: 'Iterator:',
            sequenceHighlightLast: true
          },
          440
        );
        prevId = currId;
        currId = node.next[0];
      }

      this._emit(
        rec,
        `Iterator yielded ${seq.length} element${seq.length === 1 ? '' : 's'} along L0.`,
        {
          sequence: [...seq],
          sequenceLabel: 'Iterator:',
          sequenceHighlightLast: false
        },
        620
      );
      this._emit(rec, `Iterator complete (${seq.length} element${seq.length === 1 ? '' : 's'}).`, {}, 420);
      return seq;
    }

    rangeSearch(lo, hi, rec = null) {
      if (this.state.size === 0) {
        this._emit(rec, 'Skip List is empty.', {}, 440);
        return [];
      }
      if (this.compare(lo, hi) > 0) {
        this._emit(rec, `Invalid range [${lo}, ${hi}]: lower bound must be ≤ upper bound.`, {}, 520);
        return [];
      }
      const activeEdges = [];
      const activeDrops = [];
      let currId = 'head';

      for (let lv = this.state.level; lv >= 0; lv--) {
        let curr = getNode(this.state, currId);
        while (curr.next[lv] !== null) {
          const nextNode = getNode(this.state, curr.next[lv]);
          if (this.compare(nextNode.value, lo) < 0) {
            activeEdges.push({ fromId: currId, toId: nextNode.id, level: lv });
            this._emit(
              rec,
              `L${lv}: skipping ${nextNode.value} (< ${lo}).`,
              {
                cellHighlights: new Map([[`${nextNode.id}:${lv}`, 'VISIT']]),
                activeEdges: [...activeEdges],
                activeDrops: [...activeDrops]
              },
              380
            );
            currId = nextNode.id;
            curr = nextNode;
          } else {
            break;
          }
        }
        if (lv > 0) activeDrops.push({ nodeId: currId, fromLevel: lv, toLevel: lv - 1 });
      }

      const seq = [];
      let scanId = getNode(this.state, currId).next[0];
      let prevId = currId;
      while (scanId !== null) {
        const node = getNode(this.state, scanId);
        if (!node || this.compare(node.value, hi) > 0) break;
        activeEdges.push({ fromId: prevId, toId: scanId, level: 0 });
        seq.push(node.value);
        this._emit(
          rec,
          `Range [${lo}..${hi}] matched ${node.value} at L0.`,
          {
            cellHighlights: new Map([[`${scanId}:0`, 'FOUND']]),
            activeEdges: [...activeEdges],
            activeDrops: [...activeDrops],
            sequence: [...seq],
            sequenceLabel: `Range [${lo}..${hi}]:`,
            sequenceHighlightLast: true
          },
          440
        );
        prevId = scanId;
        scanId = node.next[0];
      }

      if (seq.length > 0) {
        this._emit(
          rec,
          `Range [${lo}, ${hi}] → [${seq.join(', ')}] (${seq.length} match${seq.length === 1 ? '' : 'es'}).`,
          {
            sequence: [...seq],
            sequenceLabel: `Range [${lo}..${hi}]:`,
            sequenceHighlightLast: false
          },
          620
        );
      }
      this._emit(rec, `Range [${lo}, ${hi}] complete (${seq.length} match${seq.length === 1 ? '' : 'es'}).`, {}, 420);
      return seq;
    }
  }

  function buildFromSpecs(specs, maxLevel = MAX_LEVEL, p = DEFAULT_P) {
    const slInstance = new SkipList(createEmptyState(maxLevel, p));
    for (const [val, h] of specs) {
      slInstance.insert(val, null, { forcedHeight: h });
    }
    return slInstance._snap();
  }

  const PRESETS = Object.freeze({
    initial: {
      specs: [
        [5, 2],
        [12, 1],
        [18, 3],
        [25, 1],
        [34, 2],
        [42, 4],
        [55, 1],
        [68, 2]
      ]
    },
    express: {
      specs: [
        [5, 2], [12, 1], [18, 3], [25, 1], [34, 2], [42, 4], [55, 1], [68, 2]
      ],
      op: 'search',
      val: 55,
      msg: 'Express Search for 55: jumps across L3 → L2 → L0!',
      log: 'Demo Express Search (55)'
    },
    promote: {
      specs: [
        [5, 2], [12, 1], [18, 3], [25, 1], [34, 2], [42, 4], [55, 1], [68, 2]
      ],
      op: 'insert',
      val: 30,
      forcedHeight: 5,
      msg: 'Insert 30 with promoted height 5 — raises active level to L4!',
      log: 'Demo Promote (insert 30, h=5)'
    },
    drop: {
      specs: [
        [5, 2], [12, 1], [18, 3], [25, 1], [34, 2], [42, 4], [55, 1], [68, 2]
      ],
      op: 'delete',
      val: 42,
      msg: 'Delete 42 (tallest tower) — collapses empty express lane L3!',
      log: 'Demo Level Drop (delete 42)'
    },
    range: {
      specs: [
        [5, 2], [12, 1], [18, 3], [25, 1], [34, 2], [42, 4], [55, 1], [68, 2]
      ],
      op: 'range',
      lo: 18,
      hi: 55,
      msg: 'Range [18..55]: skips directly to 18 via express lanes, then scans L0!',
      log: 'Demo Range [18..55]'
    }
  });

  sl.MAX_LEVEL = MAX_LEVEL;
  sl.DEFAULT_P = DEFAULT_P;
  sl.NATURAL_COMPARE = NATURAL_COMPARE;
  sl.createEmptyState = createEmptyState;
  sl.getOrderedNodes = getOrderedNodes;
  sl.getNode = getNode;
  sl.emptyMeta = emptyMeta;
  sl.randomHeight = randomHeight;
  sl.validate = validate;
  sl.collectStats = collectStats;
  sl.SkipList = SkipList;
  sl.buildFromSpecs = buildFromSpecs;
  sl.PRESETS = PRESETS;
})(globalThis);
