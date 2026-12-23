(function (root) {
  const AlgoStruct = (root.AlgoStruct = root.AlgoStruct || {});
  const domains = (AlgoStruct.domains = AlgoStruct.domains || {});
  const qt = (domains.quadtree = domains.quadtree || {});

  const WORLD_SIZE = 100;
  const MAX_DEPTH = 5;
  const QUAD_KEYS = Object.freeze(['nw', 'ne', 'sw', 'se']);
  const QUAD_LABELS = Object.freeze({ nw: 'NW', ne: 'NE', sw: 'SW', se: 'SE' });

  function cloneNode(node) {
    if (!node) return null;
    return {
      id: node.id,
      x: node.x,
      y: node.y,
      w: node.w,
      h: node.h,
      depth: node.depth,
      divided: Boolean(node.divided),
      points: (node.points || []).map(p => ({ ...p })),
      children: node.children
        ? {
            nw: cloneNode(node.children.nw),
            ne: cloneNode(node.children.ne),
            sw: cloneNode(node.children.sw),
            se: cloneNode(node.children.se)
          }
        : null
    };
  }

  function cloneState(state) {
    return {
      root: cloneNode(state?.root || null),
      capacity: state?.capacity ?? 1,
      nextNodeId: state?.nextNodeId ?? 2,
      nextPointId: state?.nextPointId ?? 1
    };
  }

  function emptyQTMeta(overrides = {}) {
    return {
      nodeStates: {},
      pointStates: {},
      activeEdges: [],
      selectedNodeIds: [],
      selectedPointIds: [],
      queryBox: null,
      activePoint: null,
      resultPill: null,
      isCleanup: false,
      ...overrides
    };
  }

  function emitQTSnapshot(recorder, state, options = {}) {
    const { text = '', pause = 0, speed = 1, ...metaOverrides } = options;
    const meta = emptyQTMeta({
      ...metaOverrides,
      nodeStates: metaOverrides.nodeStates ? { ...metaOverrides.nodeStates } : {},
      pointStates: metaOverrides.pointStates ? { ...metaOverrides.pointStates } : {},
      activeEdges: metaOverrides.activeEdges ? metaOverrides.activeEdges.map(e => ({ ...e })) : [],
      selectedNodeIds: metaOverrides.selectedNodeIds ? [...metaOverrides.selectedNodeIds] : [],
      selectedPointIds: metaOverrides.selectedPointIds ? [...metaOverrides.selectedPointIds] : [],
      queryBox: metaOverrides.queryBox ? { ...metaOverrides.queryBox } : null,
      activePoint: metaOverrides.activePoint ? { ...metaOverrides.activePoint } : null,
      resultPill: metaOverrides.resultPill ? { ...metaOverrides.resultPill } : null
    });
    recorder.emit(cloneState(state), { meta, text, pause, speed });
  }

  function containsPoint(node, px, py) {
    const rightEdge = node.x + node.w >= WORLD_SIZE ? px <= node.x + node.w : px < node.x + node.w;
    const bottomEdge = node.y + node.h >= WORLD_SIZE ? py <= node.y + node.h : py < node.y + node.h;
    return px >= node.x && rightEdge && py >= node.y && bottomEdge;
  }

  function pickQuadrant(node, px, py) {
    const mx = node.x + node.w / 2;
    const my = node.y + node.h / 2;
    const isEast = px >= mx;
    const isSouth = py >= my;
    if (!isEast && !isSouth) return 'nw';
    if (isEast && !isSouth) return 'ne';
    if (!isEast && isSouth) return 'sw';
    return 'se';
  }

  function boxesIntersect(a, b) {
    return !(a.x + a.w < b.x || b.x + b.w < a.x || a.y + a.h < b.y || b.y + b.h < a.y);
  }

  function boxContains(outer, inner) {
    return (
      inner.x >= outer.x &&
      inner.y >= outer.y &&
      inner.x + inner.w <= outer.x + outer.w &&
      inner.y + inner.h <= outer.y + outer.h
    );
  }

  function pointInBox(pt, box) {
    return pt.x >= box.x && pt.x <= box.x + box.w && pt.y >= box.y && pt.y <= box.y + box.h;
  }

  function collectPoints(node, out = []) {
    if (!node) return out;
    if (node.points && node.points.length) {
      for (const p of node.points) out.push(p);
    }
    if (node.divided && node.children) {
      for (const qk of QUAD_KEYS) collectPoints(node.children[qk], out);
    }
    return out;
  }

  function countNodes(node) {
    if (!node) return 0;
    let total = 1;
    if (node.divided && node.children) {
      for (const qk of QUAD_KEYS) total += countNodes(node.children[qk]);
    }
    return total;
  }

  function maxTreeDepth(node) {
    if (!node) return 0;
    if (!node.divided || !node.children) return node.depth;
    let m = node.depth;
    for (const qk of QUAD_KEYS) {
      const d = maxTreeDepth(node.children[qk]);
      if (d > m) m = d;
    }
    return m;
  }

  function createEmptyRoot() {
    return {
      id: 1,
      x: 0,
      y: 0,
      w: WORLD_SIZE,
      h: WORLD_SIZE,
      depth: 0,
      divided: false,
      points: [],
      children: null
    };
  }

  class QuadtreeModel {
    constructor(capacity = 1, prebuilt = null) {
      if (prebuilt) {
        const cloned = cloneState(prebuilt);
        this.root = cloned.root || createEmptyRoot();
        this.capacity = cloned.capacity;
        this.nextNodeId = cloned.nextNodeId;
        this.nextPointId = cloned.nextPointId;
      } else {
        this.capacity = Math.max(1, Math.min(4, capacity));
        this.root = createEmptyRoot();
        this.nextNodeId = 2;
        this.nextPointId = 1;
      }
    }

    getState() {
      return cloneState({
        root: this.root,
        capacity: this.capacity,
        nextNodeId: this.nextNodeId,
        nextPointId: this.nextPointId
      });
    }

    clear() {
      this.root = createEmptyRoot();
      this.nextNodeId = 2;
      this.nextPointId = 1;
    }

    _subdivide(node) {
      const hw = node.w / 2;
      const hh = node.h / 2;
      const d = node.depth + 1;
      node.children = {
        nw: { id: this.nextNodeId++, x: node.x, y: node.y, w: hw, h: hh, depth: d, divided: false, points: [], children: null },
        ne: { id: this.nextNodeId++, x: node.x + hw, y: node.y, w: hw, h: hh, depth: d, divided: false, points: [], children: null },
        sw: { id: this.nextNodeId++, x: node.x, y: node.y + hh, w: hw, h: hh, depth: d, divided: false, points: [], children: null },
        se: { id: this.nextNodeId++, x: node.x + hw, y: node.y + hh, w: hw, h: hh, depth: d, divided: false, points: [], children: null }
      };
      node.divided = true;
    }

    insert(x, y, recorder) {
      const px = Math.max(0, Math.min(WORLD_SIZE, Math.round(x)));
      const py = Math.max(0, Math.min(WORLD_SIZE, Math.round(y)));

      // Reject exact duplicates gracefully
      const existing = collectPoints(this.root).find(p => p.x === px && p.y === py);
      if (existing) {
        emitQTSnapshot(recorder, this.getState(), {
          text: `Point (${px}, ${py}) is already in the Quadtree.`,
          pointStates: { [existing.id]: 'found' },
          activePoint: { x: px, y: py },
          resultPill: { text: `Duplicate (${px}, ${py})`, tone: 'update' },
          pause: 0.45
        });
        emitQTSnapshot(recorder, this.getState(), { text: 'Ready.', isCleanup: true });
        return { inserted: false, duplicate: true, point: existing };
      }

      const pt = { id: this.nextPointId++, x: px, y: py };
      const nodeStates = {};
      const pointStates = {};
      const activeEdges = [];

      emitQTSnapshot(recorder, this.getState(), {
        text: `Inserting (${px}, ${py}) starting at root [0..100, 0..100].`,
        activePoint: { x: px, y: py },
        nodeStates,
        pointStates,
        activeEdges,
        resultPill: { text: `Insert (${px}, ${py})`, tone: 'info' },
        pause: 0.25
      });

      const insertInto = (node, parentId, quadKey) => {
        if (parentId !== null) activeEdges.push({ from: parentId, to: node.id, label: QUAD_LABELS[quadKey] });

        if (!node.divided) {
          if (node.points.length < this.capacity || node.depth >= MAX_DEPTH) {
            node.points.push(pt);
            nodeStates[node.id] = 'found';
            pointStates[pt.id] = 'updated';
            emitQTSnapshot(recorder, this.getState(), {
              text:
                node.depth >= MAX_DEPTH && node.points.length > this.capacity
                  ? `Leaf #${node.id} at max depth ${MAX_DEPTH}: stored (${px}, ${py}).`
                  : `Inserted (${px}, ${py}) into leaf #${node.id} (${node.points.length}/${this.capacity}).`,
              nodeStates,
              pointStates,
              activeEdges,
              resultPill: { text: `Placed (${px}, ${py}) in #${node.id}`, tone: 'found' },
              pause: 0.42
            });
            return;
          }

          // Bucket full: subdivide and redistribute existing points
          nodeStates[node.id] = 'updated';
          emitQTSnapshot(recorder, this.getState(), {
            text: `Leaf #${node.id} reached capacity (${this.capacity}) → subdividing into NW, NE, SW, SE!`,
            activePoint: { x: px, y: py },
            nodeStates,
            pointStates,
            activeEdges,
            resultPill: { text: `Subdivide #${node.id} → NW/NE/SW/SE`, tone: 'update' },
            pause: 0.45
          });

          const oldPoints = [...node.points];
          node.points = [];
          this._subdivide(node);
          for (const op of oldPoints) {
            const qk = pickQuadrant(node, op.x, op.y);
            node.children[qk].points.push(op);
            pointStates[op.id] = 'combining';
          }
          emitQTSnapshot(recorder, this.getState(), {
            text: `Redistributed ${oldPoints.length} point(s) into children of #${node.id}.`,
            activePoint: { x: px, y: py },
            nodeStates,
            pointStates,
            activeEdges,
            resultPill: { text: `Split #${node.id} (${oldPoints.length} moved)`, tone: 'combine' },
            pause: 0.36
          });
        } else {
          nodeStates[node.id] = 'visiting';
          const qk = pickQuadrant(node, px, py);
          emitQTSnapshot(recorder, this.getState(), {
            text: `Node #${node.id}: (${px}, ${py}) lies in quadrant ${QUAD_LABELS[qk]}.`,
            activePoint: { x: px, y: py },
            nodeStates,
            pointStates,
            activeEdges,
            resultPill: { text: `(${px}, ${py}) → ${QUAD_LABELS[qk]}`, tone: 'info' },
            pause: 0.24
          });
          insertInto(node.children[qk], node.id, qk);
          return;
        }

        const qk = pickQuadrant(node, px, py);
        insertInto(node.children[qk], node.id, qk);
      };

      insertInto(this.root, null, null);
      emitQTSnapshot(recorder, this.getState(), {
        text: `Inserted (${px}, ${py}). Total points: ${collectPoints(this.root).length}.`,
        isCleanup: true,
        pause: 0.1
      });
      return { inserted: true, duplicate: false, point: pt };
    }

    search(x, y, recorder) {
      const px = Math.round(x);
      const py = Math.round(y);
      const nodeStates = {};
      const pointStates = {};
      const activeEdges = [];
      let foundPt = null;

      emitQTSnapshot(recorder, this.getState(), {
        text: `Searching for point (${px}, ${py})...`,
        activePoint: { x: px, y: py },
        resultPill: { text: `Search (${px}, ${py})`, tone: 'info' },
        pause: 0.24
      });

      const descend = (node, parentId, quadKey) => {
        if (!node) return;
        if (parentId !== null) activeEdges.push({ from: parentId, to: node.id, label: QUAD_LABELS[quadKey] });

        if (!node.divided) {
          const hit = node.points.find(p => p.x === px && p.y === py);
          if (hit) {
            foundPt = hit;
            nodeStates[node.id] = 'found';
            pointStates[hit.id] = 'found';
            emitQTSnapshot(recorder, this.getState(), {
              text: `Found (${px}, ${py}) in leaf #${node.id}!`,
              nodeStates,
              pointStates,
              activeEdges,
              resultPill: { text: `Found (${px}, ${py})`, tone: 'found' },
              pause: 0.7
            });
          } else {
            nodeStates[node.id] = 'disjoint';
            emitQTSnapshot(recorder, this.getState(), {
              text: `Point (${px}, ${py}) not found in leaf #${node.id}.`,
              nodeStates,
              pointStates,
              activeEdges,
              activePoint: { x: px, y: py },
              resultPill: { text: `(${px}, ${py}) not found`, tone: 'muted' },
              pause: 0.6
            });
          }
          return;
        }

        nodeStates[node.id] = 'visiting';
        const qk = pickQuadrant(node, px, py);
        emitQTSnapshot(recorder, this.getState(), {
          text: `Node #${node.id} → descend into ${QUAD_LABELS[qk]}.`,
          nodeStates,
          pointStates,
          activeEdges,
          activePoint: { x: px, y: py },
          resultPill: { text: `Search → ${QUAD_LABELS[qk]}`, tone: 'info' },
          pause: 0.24
        });
        descend(node.children[qk], node.id, qk);
      };

      descend(this.root, null, null);
      emitQTSnapshot(recorder, this.getState(), {
        text: foundPt ? `Found (${px}, ${py}). Ready.` : `Point (${px}, ${py}) not found. Ready.`,
        isCleanup: true
      });
      return foundPt;
    }

    delete(x, y, recorder) {
      const px = Math.round(x);
      const py = Math.round(y);
      const nodeStates = {};
      const pointStates = {};
      const activeEdges = [];
      let removed = false;
      let mergedCount = 0;

      emitQTSnapshot(recorder, this.getState(), {
        text: `Deleting (${px}, ${py})...`,
        activePoint: { x: px, y: py },
        resultPill: { text: `Delete (${px}, ${py})`, tone: 'info' },
        pause: 0.24
      });

      const removeFrom = (node, parentId, quadKey) => {
        if (parentId !== null) activeEdges.push({ from: parentId, to: node.id, label: QUAD_LABELS[quadKey] });

        if (!node.divided) {
          const idx = node.points.findIndex(p => p.x === px && p.y === py);
          if (idx === -1) {
            nodeStates[node.id] = 'disjoint';
            emitQTSnapshot(recorder, this.getState(), {
              text: `Point (${px}, ${py}) not found in leaf #${node.id}.`,
              nodeStates,
              pointStates,
              activeEdges,
              resultPill: { text: `(${px}, ${py}) missing`, tone: 'muted' },
              pause: 0.5
            });
            return;
          }
          const victim = node.points[idx];
          pointStates[victim.id] = 'delete';
          nodeStates[node.id] = 'delete';
          emitQTSnapshot(recorder, this.getState(), {
            text: `Removing (${px}, ${py}) from leaf #${node.id}.`,
            nodeStates,
            pointStates,
            activeEdges,
            resultPill: { text: `Remove (${px}, ${py})`, tone: 'delete' },
            pause: 0.42
          });
          node.points.splice(idx, 1);
          delete pointStates[victim.id];
          nodeStates[node.id] = 'updated';
          removed = true;
          return;
        }

        nodeStates[node.id] = 'visiting';
        const qk = pickQuadrant(node, px, py);
        emitQTSnapshot(recorder, this.getState(), {
          text: `Node #${node.id} → descend into ${QUAD_LABELS[qk]}.`,
          nodeStates,
          pointStates,
          activeEdges,
          activePoint: { x: px, y: py },
          resultPill: { text: `Delete → ${QUAD_LABELS[qk]}`, tone: 'info' },
          pause: 0.22
        });
        removeFrom(node.children[qk], node.id, qk);

        // Collapse 4 leaf children back into parent when total points <= capacity
        if (removed && node.divided && node.children) {
          const kids = QUAD_KEYS.map(k => node.children[k]);
          if (kids.every(k => !k.divided)) {
            const totalPts = kids.reduce((acc, k) => acc + k.points.length, 0);
            if (totalPts <= this.capacity) {
              const collected = [];
              for (const k of kids) collected.push(...k.points);
              node.points = collected;
              node.children = null;
              node.divided = false;
              nodeStates[node.id] = 'updated';
              mergedCount++;
              emitQTSnapshot(recorder, this.getState(), {
                text: `Merged 4 leaves back into #${node.id} (${totalPts}/${this.capacity} points).`,
                nodeStates,
                pointStates,
                activeEdges,
                resultPill: { text: `Merge #${node.id} (${totalPts} pts)`, tone: 'update' },
                pause: 0.42
              });
            }
          }
        }
      };

      removeFrom(this.root, null, null);
      emitQTSnapshot(recorder, this.getState(), {
        text: removed
          ? mergedCount > 0
            ? `Deleted (${px}, ${py}) and merged ${mergedCount} node(s). Ready.`
            : `Deleted (${px}, ${py}). Ready.`
          : `Point (${px}, ${py}) not found. Ready.`,
        isCleanup: true
      });
      return removed;
    }

    rangeQuery(x1, y1, x2, y2, recorder) {
      const bx = Math.min(x1, x2);
      const by = Math.min(y1, y2);
      const bw = Math.abs(x2 - x1);
      const bh = Math.abs(y2 - y1);
      const queryBox = { x: bx, y: by, w: bw, h: bh };

      const nodeStates = {};
      const pointStates = {};
      const activeEdges = [];
      const found = [];

      emitQTSnapshot(recorder, this.getState(), {
        text: `Range query [${bx}, ${by}]..[${bx + bw}, ${by + bh}] starting at root.`,
        queryBox,
        nodeStates,
        pointStates,
        activeEdges,
        resultPill: { text: `Query [${bx},${by}]..[${bx + bw},${by + bh}]`, tone: 'info' },
        pause: 0.3
      });

      const recurse = (node, parentId, quadKey) => {
        if (parentId !== null) activeEdges.push({ from: parentId, to: node.id, label: QUAD_LABELS[quadKey] });

        if (!boxesIntersect(node, queryBox)) {
          nodeStates[node.id] = 'disjoint';
          emitQTSnapshot(recorder, this.getState(), {
            text: `Node #${node.id} disjoint from query box → prune.`,
            queryBox,
            nodeStates,
            pointStates,
            activeEdges,
            resultPill: { text: `Prune #${node.id} (disjoint)`, tone: 'muted' },
            pause: 0.24
          });
          return;
        }

        if (boxContains(queryBox, node)) {
          const allPts = collectPoints(node);
          nodeStates[node.id] = 'found';
          for (const p of allPts) {
            pointStates[p.id] = 'found';
            found.push(p);
          }
          emitQTSnapshot(recorder, this.getState(), {
            text: `Node #${node.id} completely inside query box → include all ${allPts.length} point(s)!`,
            queryBox,
            nodeStates,
            pointStates,
            activeEdges,
            resultPill: { text: `Covered #${node.id} (+${allPts.length} pts)`, tone: 'found' },
            pause: 0.36
          });
          return;
        }

        if (!node.divided) {
          nodeStates[node.id] = 'visiting';
          let hits = 0;
          for (const p of node.points) {
            if (pointInBox(p, queryBox)) {
              pointStates[p.id] = 'found';
              found.push(p);
              hits++;
            } else {
              pointStates[p.id] = 'disjoint';
            }
          }
          emitQTSnapshot(recorder, this.getState(), {
            text: `Checked leaf #${node.id}: ${hits}/${node.points.length} point(s) inside query box.`,
            queryBox,
            nodeStates,
            pointStates,
            activeEdges,
            resultPill: { text: `Leaf #${node.id}: ${hits} match${hits === 1 ? '' : 'es'}`, tone: hits > 0 ? 'found' : 'muted' },
            pause: 0.32
          });
          return;
        }

        nodeStates[node.id] = 'visiting';
        emitQTSnapshot(recorder, this.getState(), {
          text: `Node #${node.id} partially overlaps query box → inspect children.`,
          queryBox,
          nodeStates,
          pointStates,
          activeEdges,
          resultPill: { text: `Split query at #${node.id}`, tone: 'info' },
          pause: 0.22
        });
        for (const qk of QUAD_KEYS) {
          recurse(node.children[qk], node.id, qk);
        }
      };

      recurse(this.root, null, null);
      emitQTSnapshot(recorder, this.getState(), {
        text: `Found ${found.length} point(s) in [${bx}, ${by}]..[${bx + bw}, ${by + bh}].`,
        queryBox,
        nodeStates,
        pointStates,
        activeEdges: [],
        resultPill: { text: `Found ${found.length} point${found.length === 1 ? '' : 's'}`, tone: found.length > 0 ? 'found' : 'muted' },
        pause: 0.85
      });
      return found;
    }
  }

  function formatSummary(state) {
    const rootNode = state?.root;
    const pts = collectPoints(rootNode);
    const totalNodes = countNodes(rootNode);
    const depth = maxTreeDepth(rootNode);
    const cap = state?.capacity ?? 1;
    return {
      summary: `${pts.length} points · ${totalNodes} nodes · cap = ${cap}`,
      pointsText: pts.length ? pts.map(p => `(${p.x},${p.y})`).join(' ') : '∅',
      treeStats: `${totalNodes} nodes · max depth ${depth}`,
      capacityText: `${cap} point${cap === 1 ? '' : 's'} per leaf (max depth ${MAX_DEPTH})`
    };
  }

  qt.WORLD_SIZE = WORLD_SIZE;
  qt.MAX_DEPTH = MAX_DEPTH;
  qt.QUAD_KEYS = QUAD_KEYS;
  qt.QUAD_LABELS = QUAD_LABELS;
  qt.cloneNode = cloneNode;
  qt.cloneState = cloneState;
  qt.emptyQTMeta = emptyQTMeta;
  qt.emitQTSnapshot = emitQTSnapshot;
  qt.collectPoints = collectPoints;
  qt.countNodes = countNodes;
  qt.maxTreeDepth = maxTreeDepth;
  qt.QuadtreeModel = QuadtreeModel;
  qt.formatSummary = formatSummary;
})(globalThis);
