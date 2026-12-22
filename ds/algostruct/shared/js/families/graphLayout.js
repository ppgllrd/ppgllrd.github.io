(function (root) {
  const AlgoStruct = (root.AlgoStruct = root.AlgoStruct || {});
  const families = (AlgoStruct.families = AlgoStruct.families || {});

  // Deterministic Mulberry32 PRNG for reproducible preset layouts
  function hashString(str) {
    let h = 2166136261 >>> 0;
    for (let i = 0; i < str.length; i++) {
      h ^= str.charCodeAt(i);
      h = Math.imul(h, 16777619) >>> 0;
    }
    return h >>> 0;
  }

  function createRng(seed) {
    let a = (seed >>> 0) || 1;
    return function next() {
      a = (a + 0x6d2b79f5) >>> 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function extractNodeIds(nodes) {
    const ids = [];
    const seen = new Set();
    for (const n of nodes || []) {
      const id = typeof n === 'string' ? n : n?.id;
      if (id !== undefined && id !== null && !seen.has(id)) {
        seen.add(id);
        ids.push(id);
      }
    }
    return ids;
  }

  function extractSimpleEdges(ids, edges) {
    const valid = new Set(ids);
    const seen = new Set();
    const out = [];
    for (const e of edges || []) {
      const u = Array.isArray(e) ? e[0] : e?.u;
      const v = Array.isArray(e) ? e[1] : e?.v;
      if (!u || !v || u === v || !valid.has(u) || !valid.has(v)) continue;
      const a = u < v ? u : v;
      const b = u < v ? v : u;
      const key = `${a}\0${b}`;
      if (seen.has(key)) continue;
      seen.add(key);
      out.push([a, b]);
    }
    return out;
  }

  function buildAdj(ids, simpleEdges) {
    const adj = Object.create(null);
    for (const id of ids) adj[id] = [];
    for (const [u, v] of simpleEdges) {
      adj[u].push(v);
      adj[v].push(u);
    }
    for (const id of ids) {
      adj[id].sort((a, b) => String(a).localeCompare(String(b)));
    }
    return adj;
  }

  function findComponents(ids, simpleEdges) {
    const adj = buildAdj(ids, simpleEdges);
    const visited = new Set();
    const comps = [];
    const sortedIds = ids.slice().sort((a, b) => String(a).localeCompare(String(b)));
    for (const start of sortedIds) {
      if (visited.has(start)) continue;
      const comp = [];
      const queue = [start];
      visited.add(start);
      while (queue.length > 0) {
        const u = queue.shift();
        comp.push(u);
        for (const v of adj[u]) {
          if (!visited.has(v)) {
            visited.add(v);
            queue.push(v);
          }
        }
      }
      comp.sort((a, b) => String(a).localeCompare(String(b)));
      comps.push(comp);
    }
    return comps;
  }

  // Geometry helpers operating in isotropic (aspect-scaled) coordinates
  function orient(ax, ay, bx, by, cx, cy) {
    return (bx - ax) * (cy - ay) - (by - ay) * (cx - ax);
  }

  function onSegment(ax, ay, bx, by, px, py) {
    return (
      px >= Math.min(ax, bx) - 1e-9 &&
      px <= Math.max(ax, bx) + 1e-9 &&
      py >= Math.min(ay, by) - 1e-9 &&
      py <= Math.max(ay, by) + 1e-9
    );
  }

  function segmentsProperlyIntersect(ax, ay, bx, by, cx, cy, dx, dy) {
    const o1 = orient(ax, ay, bx, by, cx, cy);
    const o2 = orient(ax, ay, bx, by, dx, dy);
    const o3 = orient(cx, cy, dx, dy, ax, ay);
    const o4 = orient(cx, cy, dx, dy, bx, by);
    const eps = 1e-7;
    if ((o1 > eps && o2 < -eps || o1 < -eps && o2 > eps) &&
        (o3 > eps && o4 < -eps || o3 < -eps && o4 > eps)) {
      return true;
    }
    // Treat collinear overlapping segments as crossings too
    if (Math.abs(o1) <= eps && onSegment(ax, ay, bx, by, cx, cy)) return true;
    if (Math.abs(o2) <= eps && onSegment(ax, ay, bx, by, dx, dy)) return true;
    if (Math.abs(o3) <= eps && onSegment(cx, cy, dx, dy, ax, ay)) return true;
    if (Math.abs(o4) <= eps && onSegment(cx, cy, dx, dy, bx, by)) return true;
    return false;
  }

  function distPointToSegment(px, py, ax, ay, bx, by) {
    const dx = bx - ax;
    const dy = by - ay;
    const lenSq = dx * dx + dy * dy;
    if (lenSq < 1e-10) return Math.hypot(px - ax, py - ay);
    const t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / lenSq));
    return Math.hypot(px - (ax + t * dx), py - (ay + t * dy));
  }

  function crossingSinAngle(ax, ay, bx, by, cx, cy, dx, dy) {
    const ux = bx - ax;
    const uy = by - ay;
    const vx = dx - cx;
    const vy = dy - cy;
    const lu = Math.hypot(ux, uy);
    const lv = Math.hypot(vx, vy);
    if (lu < 1e-9 || lv < 1e-9) return 0;
    return Math.abs(ux * vy - uy * vx) / (lu * lv);
  }

  function countCrossings(nodes, edges, positions, aspect = 1) {
    const ids = extractNodeIds(nodes);
    const simpleEdges = extractSimpleEdges(ids, edges);
    let crossings = 0;
    for (let i = 0; i < simpleEdges.length; i++) {
      const [u1, v1] = simpleEdges[i];
      const p1 = positions[u1];
      const p2 = positions[v1];
      if (!p1 || !p2) continue;
      for (let j = i + 1; j < simpleEdges.length; j++) {
        const [u2, v2] = simpleEdges[j];
        if (u1 === u2 || u1 === v2 || v1 === u2 || v1 === v2) continue;
        const p3 = positions[u2];
        const p4 = positions[v2];
        if (!p3 || !p4) continue;
        if (segmentsProperlyIntersect(
          p1.x * aspect, p1.y, p2.x * aspect, p2.y,
          p3.x * aspect, p3.y, p4.x * aspect, p4.y
        )) {
          crossings++;
        }
      }
    }
    return crossings;
  }

  function minVertexDistance(nodes, positions, aspect = 1) {
    const ids = extractNodeIds(nodes);
    if (ids.length < 2) return Infinity;
    let minD = Infinity;
    for (let i = 0; i < ids.length; i++) {
      const a = positions[ids[i]];
      if (!a) continue;
      for (let j = i + 1; j < ids.length; j++) {
        const b = positions[ids[j]];
        if (!b) continue;
        const d = Math.hypot((a.x - b.x) * aspect, a.y - b.y);
        if (d < minD) minD = d;
      }
    }
    return minD;
  }

  function minVertexEdgeDistance(nodes, edges, positions, aspect = 1) {
    const ids = extractNodeIds(nodes);
    const simpleEdges = extractSimpleEdges(ids, edges);
    let minD = Infinity;
    for (const [u, v] of simpleEdges) {
      const a = positions[u];
      const b = positions[v];
      if (!a || !b) continue;
      for (const w of ids) {
        if (w === u || w === v) continue;
        const p = positions[w];
        if (!p) continue;
        const d = distPointToSegment(p.x * aspect, p.y, a.x * aspect, a.y, b.x * aspect, b.y);
        if (d < minD) minD = d;
      }
    }
    return minD;
  }

  // BFS shortest-path distance matrix inside a connected component
  function computeAPSP(comp, adj) {
    const n = comp.length;
    const idxOf = Object.create(null);
    for (let i = 0; i < n; i++) idxOf[comp[i]] = i;
    const dist = Array.from({ length: n }, () => new Array(n).fill(Infinity));
    for (let s = 0; s < n; s++) {
      dist[s][s] = 0;
      const queue = [s];
      let head = 0;
      while (head < queue.length) {
        const uIdx = queue[head++];
        const u = comp[uIdx];
        const nextD = dist[s][uIdx] + 1;
        for (const v of adj[u]) {
          const vIdx = idxOf[v];
          if (vIdx !== undefined && dist[s][vIdx] === Infinity) {
            dist[s][vIdx] = nextD;
            queue.push(vIdx);
          }
        }
      }
    }
    return { dist, idxOf };
  }

  // Normalize an array of {x,y} points in-place into isotropic space centered at (0,0) with ideal radius/scale
  function normalizePoints(pts) {
    const n = pts.length;
    if (n === 0) return pts;
    let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
    for (let i = 0; i < n; i++) {
      if (pts[i].x < minX) minX = pts[i].x;
      if (pts[i].x > maxX) maxX = pts[i].x;
      if (pts[i].y < minY) minY = pts[i].y;
      if (pts[i].y > maxY) maxY = pts[i].y;
    }
    const w = maxX - minX;
    const h = maxY - minY;
    const span = Math.max(w, h, 1e-4);
    const cx = (minX + maxX) / 2;
    const cy = (minY + maxY) / 2;
    for (let i = 0; i < n; i++) {
      pts[i].x = (pts[i].x - cx) / span;
      pts[i].y = (pts[i].y - cy) / span;
    }
    return pts;
  }

  // Exact energy score for a single connected component in normalized isotropic coordinates
  // (Assumes typical diameter ~ 1.0)
  function evaluateComponent(pts, edgeIdx, nodeTargetDist, edgeTargetDist) {
    const n = pts.length;
    const m = edgeIdx.length;
    let crossings = 0;
    let anglePenalty = 0;
    for (let i = 0; i < m; i++) {
      const e1 = edgeIdx[i];
      const a = pts[e1[0]];
      const b = pts[e1[1]];
      for (let j = i + 1; j < m; j++) {
        const e2 = edgeIdx[j];
        if (e1[0] === e2[0] || e1[0] === e2[1] || e1[1] === e2[0] || e1[1] === e2[1]) continue;
        const c = pts[e2[0]];
        const d = pts[e2[1]];
        if (segmentsProperlyIntersect(a.x, a.y, b.x, b.y, c.x, c.y, d.x, d.y)) {
          crossings++;
          const sinA = crossingSinAngle(a.x, a.y, b.x, b.y, c.x, c.y, d.x, d.y);
          anglePenalty += (1 - sinA) * 60;
        }
      }
    }

    let nodePenalty = 0;
    let minD = Infinity;
    for (let i = 0; i < n; i++) {
      for (let j = i + 1; j < n; j++) {
        const d = Math.hypot(pts[i].x - pts[j].x, pts[i].y - pts[j].y);
        if (d < minD) minD = d;
        if (d < nodeTargetDist) {
          const ratio = (nodeTargetDist - d) / nodeTargetDist;
          nodePenalty += ratio * ratio * 900 + ratio * 150;
        }
      }
    }

    let edgeClearPenalty = 0;
    for (let i = 0; i < m; i++) {
      const u = edgeIdx[i][0];
      const v = edgeIdx[i][1];
      const a = pts[u];
      const b = pts[v];
      for (let w = 0; w < n; w++) {
        if (w === u || w === v) continue;
        const d = distPointToSegment(pts[w].x, pts[w].y, a.x, a.y, b.x, b.y);
        if (d < edgeTargetDist) {
          const ratio = (edgeTargetDist - d) / edgeTargetDist;
          edgeClearPenalty += ratio * ratio * 2800 + ratio * 420;
        }
      }
    }

    let sumLen = 0;
    let sumLenSq = 0;
    let shortEdgePenalty = 0;
    for (let i = 0; i < m; i++) {
      const l = Math.hypot(pts[edgeIdx[i][0]].x - pts[edgeIdx[i][1]].x, pts[edgeIdx[i][0]].y - pts[edgeIdx[i][1]].y);
      sumLen += l;
      sumLenSq += l * l;
      if (l < nodeTargetDist * 0.92) {
        const r = (nodeTargetDist * 0.92 - l) / (nodeTargetDist * 0.92);
        shortEdgePenalty += r * r * 300;
      }
    }
    const meanLen = m > 0 ? sumLen / m : 1;
    const varLen = m > 0 ? Math.max(0, sumLenSq / m - meanLen * meanLen) : 0;

    // Slight bonus for filling area cleanly & keeping edges similar length
    let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
    for (let i = 0; i < n; i++) {
      if (pts[i].x < minX) minX = pts[i].x;
      if (pts[i].x > maxX) maxX = pts[i].x;
      if (pts[i].y < minY) minY = pts[i].y;
      if (pts[i].y > maxY) maxY = pts[i].y;
    }
    const spreadBonus = Math.min(0.4, minD) * -40;
    const areaPenalty = (maxX - minX) * (maxY - minY) < 0.15 ? 80 : 0;

    return {
      crossings,
      score:
        crossings * 10000 +
        anglePenalty +
        nodePenalty +
        edgeClearPenalty +
        shortEdgePenalty +
        varLen * 95 +
        spreadBonus +
        areaPenalty
    };
  }

  // Exact crossing count for fast inner-loop checks
  function countEdgeCrossingsIdx(pts, edgeIdx) {
    const m = edgeIdx.length;
    let c = 0;
    for (let i = 0; i < m; i++) {
      const e1 = edgeIdx[i];
      const a = pts[e1[0]], b = pts[e1[1]];
      for (let j = i + 1; j < m; j++) {
        const e2 = edgeIdx[j];
        if (e1[0] === e2[0] || e1[0] === e2[1] || e1[1] === e2[0] || e1[1] === e2[1]) continue;
        const p = pts[e2[0]], q = pts[e2[1]];
        if (segmentsProperlyIntersect(a.x, a.y, b.x, b.y, p.x, p.y, q.x, q.y)) c++;
      }
    }
    return c;
  }

  // Kamada-Kawai stress minimization in isotropic coordinates
  function runKamadaKawai(pts, dist, maxIter = 120) {
    const n = pts.length;
    if (n <= 2) return pts;
    let maxD = 1;
    for (let i = 0; i < n; i++) {
      for (let j = i + 1; j < n; j++) {
        if (Number.isFinite(dist[i][j]) && dist[i][j] > maxD) maxD = dist[i][j];
      }
    }
    const L = 1.0 / maxD;
    const K = 1.0;

    // Precompute ideal lengths l_ij and stiffness k_ij
    const lMat = Array.from({ length: n }, () => new Array(n).fill(0));
    const kMat = Array.from({ length: n }, () => new Array(n).fill(0));
    for (let i = 0; i < n; i++) {
      for (let j = 0; j < n; j++) {
        if (i === j) continue;
        const d = Number.isFinite(dist[i][j]) ? dist[i][j] : maxD + 1;
        lMat[i][j] = L * d;
        kMat[i][j] = K / (d * d);
      }
    }

    for (let iter = 0; iter < maxIter; iter++) {
      // Find vertex with largest gradient
      let bestM = -1;
      let bestDelta = 0;
      let bestEx = 0;
      let bestEy = 0;
      for (let m = 0; m < n; m++) {
        let ex = 0, ey = 0;
        for (let i = 0; i < n; i++) {
          if (i === m) continue;
          const dx = pts[m].x - pts[i].x;
          const dy = pts[m].y - pts[i].y;
          const d = Math.hypot(dx, dy) || 1e-4;
          const f = kMat[m][i] * (1 - lMat[m][i] / d);
          ex += f * dx;
          ey += f * dy;
        }
        const delta = Math.hypot(ex, ey);
        if (delta > bestDelta) {
          bestDelta = delta;
          bestM = m;
          bestEx = ex;
          bestEy = ey;
        }
      }
      if (bestM === -1 || bestDelta < 1e-4) break;

      // Single Newton-Raphson step on vertex bestM
      let dxx = 0, dyy = 0, dxy = 0;
      for (let i = 0; i < n; i++) {
        if (i === bestM) continue;
        const dx = pts[bestM].x - pts[i].x;
        const dy = pts[bestM].y - pts[i].y;
        const d2 = dx * dx + dy * dy + 1e-6;
        const d3 = Math.pow(d2, 1.5);
        const k = kMat[bestM][i];
        const l = lMat[bestM][i];
        dxx += k * (1 - (l * dy * dy) / d3);
        dyy += k * (1 - (l * dx * dx) / d3);
        dxy += k * ((l * dx * dy) / d3);
      }
      const det = dxx * dyy - dxy * dxy;
      if (Math.abs(det) < 1e-8) {
        pts[bestM].x -= bestEx * 0.02;
        pts[bestM].y -= bestEy * 0.02;
      } else {
        const stepX = -(dyy * bestEx - dxy * bestEy) / det;
        const stepY = -(-dxy * bestEx + dxx * bestEy) / det;
        const mag = Math.hypot(stepX, stepY);
        const cap = 0.18;
        if (mag > cap) {
          pts[bestM].x += (stepX / mag) * cap;
          pts[bestM].y += (stepY / mag) * cap;
        } else {
          pts[bestM].x += stepX;
          pts[bestM].y += stepY;
        }
      }
    }
    return normalizePoints(pts);
  }

  // Fruchterman-Reingold + vertex-to-edge clearance push + gentle crossing unfolding
  function runRefinementForces(pts, edgeIdx, nodeTargetDist, edgeTargetDist, iterations = 80) {
    const n = pts.length;
    const m = edgeIdx.length;
    if (n <= 2) return pts;
    const dispX = new Array(n);
    const dispY = new Array(n);

    for (let iter = 0; iter < iterations; iter++) {
      for (let i = 0; i < n; i++) {
        dispX[i] = 0;
        dispY[i] = 0;
      }
      // 1. Pairwise node repulsion (strong when closer than nodeTargetDist)
      for (let i = 0; i < n; i++) {
        for (let j = i + 1; j < n; j++) {
          let dx = pts[j].x - pts[i].x;
          let dy = pts[j].y - pts[i].y;
          let d = Math.hypot(dx, dy);
          if (d < 1e-4) {
            dx = (i % 2 === 0 ? 1 : -1) * 0.01;
            dy = (j % 2 === 0 ? 1 : -1) * 0.01;
            d = Math.hypot(dx, dy);
          }
          const nx = dx / d;
          const ny = dy / d;
          let rep = (nodeTargetDist * nodeTargetDist * 0.06) / (d * d + 0.008);
          if (d < nodeTargetDist * 1.1) {
            rep += (nodeTargetDist * 1.1 - d) * 1.65;
          }
          dispX[i] -= nx * rep;
          dispY[i] -= ny * rep;
          dispX[j] += nx * rep;
          dispY[j] += ny * rep;
        }
      }
      // 2. Gentle edge springs keeping neighbors cohesive
      for (let i = 0; i < m; i++) {
        const u = edgeIdx[i][0];
        const v = edgeIdx[i][1];
        const dx = pts[v].x - pts[u].x;
        const dy = pts[v].y - pts[u].y;
        const d = Math.hypot(dx, dy) || 1e-4;
        const ideal = nodeTargetDist * 1.35;
        const pull = (d - ideal) * 0.42;
        const fx = (dx / d) * pull;
        const fy = (dy / d) * pull;
        dispX[u] += fx;
        dispY[u] += fy;
        dispX[v] -= fx;
        dispY[v] -= fy;
      }
      // 3. Vertex-to-edge clearance push
      for (let i = 0; i < m; i++) {
        const u = edgeIdx[i][0];
        const v = edgeIdx[i][1];
        const ax = pts[u].x, ay = pts[u].y;
        const bx = pts[v].x, by = pts[v].y;
        const ex = bx - ax, ey = by - ay;
        const lenSq = ex * ex + ey * ey;
        if (lenSq < 1e-8) continue;
        for (let w = 0; w < n; w++) {
          if (w === u || w === v) continue;
          const t = Math.max(0, Math.min(1, ((pts[w].x - ax) * ex + (pts[w].y - ay) * ey) / lenSq));
          const cx = ax + t * ex;
          const cy = ay + t * ey;
          const dx = pts[w].x - cx;
          const dy = pts[w].y - cy;
          const d = Math.hypot(dx, dy);
      if (d < edgeTargetDist * 1.4) {
            let nx, ny;
            if (d > 1e-4) {
              nx = dx / d;
              ny = dy / d;
            } else {
              const el = Math.sqrt(lenSq);
              const side = (w + i) % 2 === 0 ? 1 : -1;
              nx = (-ey / el) * side;
              ny = (ex / el) * side;
            }
            const push = (edgeTargetDist * 1.4 - d) * 2.1;
            dispX[w] += nx * push;
            dispY[w] += ny * push;
            dispX[u] -= nx * push * 0.25 * (1 - t);
            dispY[u] -= ny * push * 0.25 * (1 - t);
            dispX[v] -= nx * push * 0.25 * t;
            dispY[v] -= ny * push * t;
          }
        }
      }
      // 4. Crossing-repulsion: separate midpoints of crossing segments
      if (iter % 2 === 0) {
        for (let i = 0; i < m; i++) {
          const u1 = edgeIdx[i][0], v1 = edgeIdx[i][1];
          const a = pts[u1], b = pts[v1];
          for (let j = i + 1; j < m; j++) {
            const u2 = edgeIdx[j][0], v2 = edgeIdx[j][1];
            if (u1 === u2 || u1 === v2 || v1 === u2 || v1 === v2) continue;
            const c = pts[u2], d = pts[v2];
            if (!segmentsProperlyIntersect(a.x, a.y, b.x, b.y, c.x, c.y, d.x, d.y)) continue;
            const m1x = (a.x + b.x) / 2, m1y = (a.y + b.y) / 2;
            const m2x = (c.x + d.x) / 2, m2y = (c.y + d.y) / 2;
            const dx = m2x - m1x, dy = m2y - m1y;
            const md = Math.hypot(dx, dy) || 1e-3;
            const fx = (dx / md) * 0.04;
            const fy = (dy / md) * 0.04;
            dispX[u1] -= fx; dispY[u1] -= fy;
            dispX[v1] -= fx; dispY[v1] -= fy;
            dispX[u2] += fx; dispY[u2] += fy;
            dispX[v2] += fx; dispY[v2] += fy;
          }
        }
      }

      const step = 0.045 * (1 - iter / (iterations * 1.25));
      for (let i = 0; i < n; i++) {
        const mag = Math.hypot(dispX[i], dispY[i]);
        if (mag > 1e-5) {
          const capped = Math.min(step, mag * 0.28);
          pts[i].x += (dispX[i] / mag) * capped;
          pts[i].y += (dispY[i] / mag) * capped;
        }
      }
    }
    return normalizePoints(pts);
  }

  // Discrete 2-opt vertex swap + single-vertex relocation to eliminate stubborn crossings
  function refineDiscrete(pts, edgeIdx, nodeTargetDist, edgeTargetDist) {
    const n = pts.length;
    const m = edgeIdx.length;
    if (n <= 3 || m <= 1) return pts;

    let bestEval = evaluateComponent(pts, edgeIdx, nodeTargetDist, edgeTargetDist);

    // 1. Pairwise vertex swap (super effective at untangling planar embeddings & K5/K3,3!)
    if (n <= 18) {
      for (let pass = 0; pass < 4; pass++) {
        let improved = false;
        for (let i = 0; i < n; i++) {
          for (let j = i + 1; j < n; j++) {
            const tmp = pts[i];
            pts[i] = pts[j];
            pts[j] = tmp;
            const ev = evaluateComponent(pts, edgeIdx, nodeTargetDist, edgeTargetDist);
            if (ev.score + 1e-3 < bestEval.score) {
              bestEval = ev;
              improved = true;
            } else {
              pts[j] = pts[i];
              pts[i] = tmp;
            }
          }
        }
        if (!improved) break;
      }
    }

    // 2. If crossings remain (or a vertex is very close to an edge), try relocating offending vertices
    if (n <= 16 && (bestEval.crossings > 0 || bestEval.score > 200)) {
      const samplePts = [];
      for (let gx = -5; gx <= 5; gx += 2) {
        for (let gy = -5; gy <= 5; gy += 2) {
          samplePts.push({ x: gx / 10, y: gy / 10 });
        }
      }
      // Also add center and mid-ring points
      samplePts.push({ x: 0, y: 0 });
      for (let k = 0; k < 8; k++) {
        const a = (k * Math.PI * 2) / 8;
        samplePts.push({ x: Math.cos(a) * 0.25, y: Math.sin(a) * 0.25 });
        samplePts.push({ x: Math.cos(a) * 0.62, y: Math.sin(a) * 0.62 });
      }

      for (let pass = 0; pass < 2; pass++) {
        let improved = false;
        for (let i = 0; i < n; i++) {
          const origX = pts[i].x;
          const origY = pts[i].y;
          let bestX = origX;
          let bestY = origY;
          for (let s = 0; s < samplePts.length; s++) {
            pts[i].x = samplePts[s].x;
            pts[i].y = samplePts[s].y;
            const ev = evaluateComponent(pts, edgeIdx, nodeTargetDist, edgeTargetDist);
            if (ev.score + 1.0 < bestEval.score) {
              bestEval = ev;
              bestX = pts[i].x;
              bestY = pts[i].y;
              improved = true;
            }
          }
          pts[i].x = bestX;
          pts[i].y = bestY;
        }
        if (!improved) break;
      }
      normalizePoints(pts);
    }

    // 3. Crossing-preserving clearance polish (improves minV & minE without increasing crossings)
    if (n >= 4 && m >= 1) {
      const targetCross = bestEval.crossings;
      const polishPts = pts.map(p => ({ x: p.x, y: p.y }));
      runRefinementForces(polishPts, edgeIdx, nodeTargetDist * 1.15, edgeTargetDist * 1.45, 50);
      const pEval = evaluateComponent(polishPts, edgeIdx, nodeTargetDist, edgeTargetDist);
      if (pEval.crossings <= targetCross && pEval.score < bestEval.score) {
        for (let i = 0; i < n; i++) {
          pts[i].x = polishPts[i].x;
          pts[i].y = polishPts[i].y;
        }
        bestEval = pEval;
      }
      // Fine local nudge around each vertex (especially helpful for K5 / K3,3 / K3,4)
      if (n <= 12 && bestEval.score > 100) {
        const offsets = [
          [-0.08, 0], [0.08, 0], [0, -0.08], [0, 0.08],
          [-0.06, -0.06], [0.06, -0.06], [-0.06, 0.06], [0.06, 0.06],
          [-0.14, 0], [0.14, 0], [0, -0.14], [0, 0.14]
        ];
        for (let pass = 0; pass < 2; pass++) {
          let moved = false;
          for (let i = 0; i < n; i++) {
            const ox = pts[i].x, oy = pts[i].y;
            let bx = ox, by = oy;
            for (const [dx, dy] of offsets) {
              pts[i].x = ox + dx;
              pts[i].y = oy + dy;
              const ev = evaluateComponent(pts, edgeIdx, nodeTargetDist, edgeTargetDist);
              if (ev.crossings <= targetCross && ev.score + 0.5 < bestEval.score) {
                bestEval = ev;
                bx = pts[i].x;
                by = pts[i].y;
                moved = true;
              }
            }
            pts[i].x = bx;
            pts[i].y = by;
          }
          if (!moved) break;
        }
        normalizePoints(pts);
      }
    }

    return pts;
  }

  // Exact textbook layouts for canonical topologies
  function trySpecialTopology(comp, adj, compEdges) {
    const n = comp.length;
    const m = compEdges.length;
    if (n === 1) {
      return { [comp[0]]: { x: 0, y: 0 } };
    }
    if (n === 2) {
      return {
        [comp[0]]: { x: -0.5, y: -0.18 },
        [comp[1]]: { x: 0.5, y: 0.18 }
      };
    }
    if (n === 3) {
      if (m === 3) {
        // Triangle (0 crossings, equilateral)
        return {
          [comp[0]]: { x: 0, y: -0.50 },
          [comp[1]]: { x: 0.48, y: 0.36 },
          [comp[2]]: { x: -0.48, y: 0.36 }
        };
      }
      // Path of length 2: put degree-2 vertex in middle
      const mid = comp.find(u => adj[u].length === 2) || comp[1];
      const ends = comp.filter(u => u !== mid);
      return {
        [ends[0]]: { x: -0.55, y: 0.22 },
        [mid]: { x: 0, y: -0.22 },
        [ends[1]]: { x: 0.55, y: 0.22 }
      };
    }

    const degrees = comp.map(u => adj[u].length);
    const maxDeg = Math.max(...degrees);
    const minDeg = Math.min(...degrees);

    // 1. Pure Cycle: m === n && every degree === 2
    if (m === n && minDeg === 2 && maxDeg === 2) {
      const order = [];
      let prev = null;
      let cur = comp[0];
      for (let i = 0; i < n; i++) {
        order.push(cur);
        const nxt = adj[cur].find(v => v !== prev);
        prev = cur;
        cur = nxt;
      }
      const pos = {};
      for (let i = 0; i < n; i++) {
        const ang = -Math.PI / 2 + (i * Math.PI * 2) / n;
        pos[order[i]] = { x: Math.cos(ang) * 0.5, y: Math.sin(ang) * 0.5 };
      }
      return pos;
    }

    // 2. Star: 1 hub of degree n-1, all others degree 1
    if (m === n - 1 && maxDeg === n - 1 && minDeg === 1) {
      const hub = comp.find(u => adj[u].length === n - 1);
      const leaves = comp.filter(u => u !== hub);
      const pos = { [hub]: { x: 0, y: 0 } };
      for (let i = 0; i < leaves.length; i++) {
        const ang = -Math.PI / 2 + (i * Math.PI * 2) / leaves.length;
        pos[leaves[i]] = { x: Math.cos(ang) * 0.5, y: Math.sin(ang) * 0.5 };
      }
      return pos;
    }

    // 3. Wheel W_{n-1}: 1 hub of degree n-1, all others degree 3 (m === 2*(n-1))
    if (n >= 5 && m === 2 * (n - 1) && maxDeg === n - 1 && minDeg === 3) {
      const hub = comp.find(u => adj[u].length === n - 1);
      const rim = comp.filter(u => u !== hub);
      const rimSet = new Set(rim);
      const order = [];
      let prev = null;
      let cur = rim[0];
      for (let i = 0; i < rim.length; i++) {
        order.push(cur);
        const nxt = adj[cur].find(v => rimSet.has(v) && v !== prev);
        if (!nxt) break;
        prev = cur;
        cur = nxt;
      }
      if (order.length === rim.length) {
        const pos = { [hub]: { x: 0, y: 0 } };
        for (let i = 0; i < order.length; i++) {
          const ang = -Math.PI / 2 + (i * Math.PI * 2) / order.length;
          pos[order[i]] = { x: Math.cos(ang) * 0.5, y: Math.sin(ang) * 0.5 };
        }
        return pos;
      }
    }

    // 4. Tree (acyclic connected): m === n - 1 -> crisp BFS-layered tree (guaranteed 0 crossings!)
    if (m === n - 1) {
      // Pick center node (min eccentricity, tie-break highest degree, then alpha)
      const { dist, idxOf } = computeAPSP(comp, adj);
      let root = comp[0];
      let bestEcc = Infinity;
      let bestDeg = -1;
      for (let i = 0; i < n; i++) {
        let ecc = 0;
        for (let j = 0; j < n; j++) {
          if (dist[i][j] > ecc) ecc = dist[i][j];
        }
        const deg = adj[comp[i]].length;
        if (ecc < bestEcc || (ecc === bestEcc && deg > bestDeg)) {
          bestEcc = ecc;
          bestDeg = deg;
          root = comp[i];
        }
      }
      // Build rooted tree
      const children = Object.create(null);
      const depth = Object.create(null);
      const visited = new Set([root]);
      const q = [root];
      depth[root] = 0;
      let maxDepth = 0;
      while (q.length) {
        const u = q.shift();
        children[u] = [];
        for (const v of adj[u]) {
          if (!visited.has(v)) {
            visited.add(v);
            depth[v] = depth[u] + 1;
            if (depth[v] > maxDepth) maxDepth = depth[v];
            children[u].push(v);
            q.push(v);
          }
        }
      }
      // If it's a pure path (maxDeg <= 2), lay out neatly horizontally with gentle wave
      if (maxDeg <= 2) {
        const start = comp.find(u => adj[u].length === 1) || comp[0];
        const path = [];
        let prev = null, cur = start;
        while (cur) {
          path.push(cur);
          const nxt = adj[cur].find(v => v !== prev);
          prev = cur;
          cur = nxt;
        }
        const pos = {};
        for (let i = 0; i < path.length; i++) {
          const t = path.length > 1 ? i / (path.length - 1) - 0.5 : 0;
          pos[path[i]] = {
            x: t,
            y: path.length <= 4 ? (i % 2 === 0 ? -0.14 : 0.14) : Math.sin(i * 0.95) * 0.16
          };
        }
        return pos;
      }
      // Leaf-count subtree width assignment (strictly planar, zero crossings!)
      const weight = Object.create(null);
      const calcWeight = u => {
        if (children[u].length === 0) {
          weight[u] = 1;
          return 1;
        }
        let s = 0;
        for (const c of children[u]) s += calcWeight(c);
        weight[u] = s;
        return s;
      };
      calcWeight(root);
      const rawPos = {};
      const assign = (u, x0, x1) => {
        rawPos[u] = { x: (x0 + x1) / 2, y: maxDepth > 0 ? depth[u] / maxDepth : 0 };
        let cursor = x0;
        for (const c of children[u]) {
          const span = ((x1 - x0) * weight[c]) / weight[u];
          assign(c, cursor, cursor + span);
          cursor += span;
        }
      };
      assign(root, -0.6, 0.6);
      const pts = comp.map(id => rawPos[id]);
      normalizePoints(pts);
      return rawPos;
    }

    return null;
  }

  // Diverse initializations for general components
  function buildInitialCandidates(comp, adj, dist, idxOf, rng) {
    const n = comp.length;
    const candidates = [];

    // Candidate 1: Circular in sorted vertex order (great baseline for small graphs)
    candidates.push(comp.map((_, i) => {
      const a = -Math.PI / 2 + (i * Math.PI * 2) / n;
      return { x: Math.cos(a) * 0.5, y: Math.sin(a) * 0.5 };
    }));

    // Candidate 2: DFS-order circle (keeps cycles & paths near-adjacent on perimeter)
    {
      const visited = new Set();
      const order = [];
      const dfs = u => {
        visited.add(u);
        order.push(u);
        for (const v of adj[u]) if (!visited.has(v)) dfs(v);
      };
      dfs(comp[0]);
      const pts = new Array(n);
      order.forEach((id, i) => {
        const a = -Math.PI / 2 + (i * Math.PI * 2) / n;
        pts[idxOf[id]] = { x: Math.cos(a) * 0.5, y: Math.sin(a) * 0.5 };
      });
      candidates.push(pts);
    }

    // Candidate 3: BFS layered from a peripheral vertex (awesome for grids, bridges, bipartite & mazes!)
    {
      let startIdx = 0;
      let maxEcc = -1;
      for (let i = 0; i < n; i++) {
        let ecc = 0;
        for (let j = 0; j < n; j++) if (dist[i][j] > ecc) ecc = dist[i][j];
        if (ecc > maxEcc) { maxEcc = ecc; startIdx = i; }
      }
      const layers = [];
      for (let i = 0; i < n; i++) {
        const d = dist[startIdx][i];
        if (!layers[d]) layers[d] = [];
        layers[d].push(i);
      }
      // Barycenter ordering pass within each layer to reduce initial edge crossings
      const layerOrderPos = new Array(n).fill(0);
      for (let d = 0; d < layers.length; d++) {
        const L = layers[d];
        if (d > 0) {
          L.sort((ia, ib) => {
            const avg = idx => {
              const prevs = adj[comp[idx]].map(v => idxOf[v]).filter(j => dist[startIdx][j] === d - 1);
              if (prevs.length === 0) return 0;
              return prevs.reduce((s, j) => s + layerOrderPos[j], 0) / prevs.length;
            };
            return avg(ia) - avg(ib) || ia - ib;
          });
        }
        L.forEach((idx, k) => {
          layerOrderPos[idx] = L.length > 1 ? k / (L.length - 1) - 0.5 : 0;
        });
      }
      const maxD = Math.max(1, layers.length - 1);
      const pts = new Array(n);
      for (let d = 0; d < layers.length; d++) {
        const L = layers[d];
        const x = d / maxD - 0.5;
        L.forEach((idx, k) => {
          const y = L.length > 1 ? (k / (L.length - 1) - 0.5) * 0.85 : 0;
          pts[idx] = { x: x * 1.15, y };
        });
      }
      candidates.push(pts);
    }

    // Candidate 4: Highest-degree hub at center + neighbors around ring (great for K5 / wheels / dense)
    {
      let hubIdx = 0;
      for (let i = 1; i < n; i++) {
        if (adj[comp[i]].length > adj[comp[hubIdx]].length) hubIdx = i;
      }
      const pts = new Array(n);
      pts[hubIdx] = { x: 0, y: 0 };
      const rest = [];
      for (let i = 0; i < n; i++) if (i !== hubIdx) rest.push(i);
      rest.sort((a, b) => dist[hubIdx][a] - dist[hubIdx][b] || a - b);
      rest.forEach((idx, k) => {
        const ring = dist[hubIdx][idx] <= 1 ? 0.38 : 0.62;
        const a = -Math.PI / 2 + (k * Math.PI * 2) / rest.length;
        pts[idx] = { x: Math.cos(a) * ring, y: Math.sin(a) * ring };
      });
      candidates.push(pts);
    }

    // Candidate 5..7: Seeded golden-angle/random restarts for hard non-planar or tangled graphs
    const extraCount = n <= 10 ? 3 : 2;
    for (let r = 0; r < extraCount; r++) {
      const pts = new Array(n);
      const order = Array.from({ length: n }, (_, i) => i);
      for (let i = n - 1; i > 0; i--) {
        const j = Math.floor(rng() * (i + 1));
        const tmp = order[i]; order[i] = order[j]; order[j] = tmp;
      }
      order.forEach((idx, k) => {
        const rad = r === 0 && k === 0 ? 0.05 : 0.35 + rng() * 0.25;
        const a = (k * Math.PI * 2) / n + (rng() - 0.5) * 0.35;
        pts[idx] = { x: Math.cos(a) * rad, y: Math.sin(a) * rad };
      });
      candidates.push(pts);
    }

    return candidates;
  }

  function layoutComponent(comp, adj, compEdges, rng) {
    const special = trySpecialTopology(comp, adj, compEdges);
    if (special) return special;

    const n = comp.length;
    const { dist, idxOf } = computeAPSP(comp, adj);
    const edgeIdx = compEdges.map(([u, v]) => [idxOf[u], idxOf[v]]);

    const nodeTargetDist = Math.min(0.45, 1.12 / Math.sqrt(n));
    const edgeTargetDist = nodeTargetDist * 0.68;

    const candidates = buildInitialCandidates(comp, adj, dist, idxOf, rng);
    let bestPts = null;
    let bestEval = null;

    for (let c = 0; c < candidates.length; c++) {
      const pts = candidates[c].map(p => ({ x: p.x, y: p.y }));
      // Candidate 2 (layered BFS) is often already crossing-free for grids/mazes — test it before KK too
      if (c === 2 && countEdgeCrossingsIdx(pts, edgeIdx) === 0) {
        const refined = pts.map(p => ({ x: p.x, y: p.y }));
        runRefinementForces(refined, edgeIdx, nodeTargetDist, edgeTargetDist, 40);
        const ev = evaluateComponent(refined, edgeIdx, nodeTargetDist, edgeTargetDist);
        if (!bestEval || ev.score < bestEval.score) {
          bestPts = refined;
          bestEval = ev;
        }
      }
      runKamadaKawai(pts, dist, n <= 12 ? 120 : 80);
      runRefinementForces(pts, edgeIdx, nodeTargetDist, edgeTargetDist, n <= 12 ? 85 : 55);
      refineDiscrete(pts, edgeIdx, nodeTargetDist, edgeTargetDist);
      const ev = evaluateComponent(pts, edgeIdx, nodeTargetDist, edgeTargetDist);
      if (!bestEval || ev.score < bestEval.score) {
        bestPts = pts;
        bestEval = ev;
      }
      if (c >= 2 && bestEval.crossings === 0 && bestEval.score < -4) {
        break;
      }
    }

    // Rotate slightly so the component's widest spread is horizontal (natural landscape aspect)
    // Try 0°, 90°, and PCA-aligned angle when it has ≥ 4 nodes and still has balanced spread
    const bestSpan = computeBounds(bestPts);
    if (bestSpan.h > bestSpan.w * 1.25) {
      for (const p of bestPts) {
        const nx = p.y;
        const ny = -p.x;
        p.x = nx;
        p.y = ny;
      }
      normalizePoints(bestPts);
    }

    const pos = {};
    for (let i = 0; i < n; i++) {
      pos[comp[i]] = { x: bestPts[i].x, y: bestPts[i].y };
    }
    return pos;
  }

  function computeBounds(pts) {
    let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
    for (const p of pts) {
      if (p.x < minX) minX = p.x;
      if (p.x > maxX) maxX = p.x;
      if (p.y < minY) minY = p.y;
      if (p.y > maxY) maxY = p.y;
    }
    return {
      minX, maxX, minY, maxY,
      w: Math.max(1e-4, maxX - minX),
      h: Math.max(1e-4, maxY - minY)
    };
  }

  function layoutIsolatedBlock(isoIds) {
    const k = isoIds.length;
    const pos = {};
    if (k === 1) {
      pos[isoIds[0]] = { x: 0, y: 0 };
      return pos;
    }
    if (k === 2) {
      pos[isoIds[0]] = { x: 0, y: -0.35 };
      pos[isoIds[1]] = { x: 0, y: 0.35 };
      return pos;
    }
    const cols = Math.ceil(Math.sqrt(k));
    const rows = Math.ceil(k / cols);
    for (let i = 0; i < k; i++) {
      const r = Math.floor(i / cols);
      const c = i % cols;
      pos[isoIds[i]] = {
        x: cols > 1 ? c / (cols - 1) - 0.5 : 0,
        y: rows > 1 ? r / (rows - 1) - 0.5 : 0
      };
    }
    return pos;
  }

  // Pack component bounding boxes cleanly inside isotropic viewport box [0, availW] × [0, availH]
  // Also tests rotating individual components by 90° (when blocks.length <= 4) to maximize scale.
  function packComponents(blocks, availW, availH, gap) {
    if (blocks.length === 0) return [];
    if (blocks.length === 1) {
      const b = blocks[0];
      const scale = Math.min(availW / b.w, availH / b.h);
      const rw = b.w * scale;
      const rh = b.h * scale;
      return [{ x: (availW - rw) / 2, y: (availH - rh) / 2, scale, rotated: false }];
    }

    let bestPlacement = null;
    let bestScale = -1;

    const tryWithRotatedMask = mask => {
      const oriented = blocks.map((b, i) => {
        const rot = Boolean(mask & (1 << i)) && b.ids.length >= 2;
        return {
          ...b,
          w: rot ? b.h : b.w,
          h: rot ? b.w : b.h,
          rotated: rot
        };
      });

      const maxRows = Math.min(oriented.length, 3);
      const evaluateRows = rowGroups => {
        const rowWidths = rowGroups.map(g => g.reduce((s, b) => s + b.w, 0));
        const rowHeights = rowGroups.map(g => Math.max(...g.map(b => b.h)));
        const totalH = rowHeights.reduce((s, h) => s + h, 0);
        const maxCols = Math.max(...rowGroups.map(g => g.length));
        const maxRowW = Math.max(...rowWidths);

        const scaleX = maxRowW > 0 ? Math.max(0.01, availW - gap * (maxCols - 1)) / maxRowW : 1;
        const scaleY = totalH > 0 ? Math.max(0.01, availH - gap * (rowGroups.length - 1)) / totalH : 1;
        const scale = Math.min(scaleX, scaleY);
        if (scale <= bestScale) return;

        const placements = new Array(oriented.length);
        const usedH = totalH * scale + gap * (rowGroups.length - 1);
        let y = (availH - usedH) / 2;
        for (let r = 0; r < rowGroups.length; r++) {
          const g = rowGroups[r];
          const rh = rowHeights[r] * scale;
          const usedW = rowWidths[r] * scale + gap * (g.length - 1);
          let x = (availW - usedW) / 2;
          for (const b of g) {
            const bw = b.w * scale;
            const bh = b.h * scale;
            placements[b.idx] = { x, y: y + (rh - bh) / 2, scale, rotated: b.rotated };
            x += bw + gap;
          }
          y += rh + gap;
        }
        bestScale = scale;
        bestPlacement = placements;
      };

      evaluateRows([oriented]);
      if (maxRows >= 2) {
        for (let split = 1; split < oriented.length; split++) {
          evaluateRows([oriented.slice(0, split), oriented.slice(split)]);
        }
      }
      if (maxRows >= 3) {
        if (oriented.length === 3) {
          evaluateRows([[oriented[0]], [oriented[1]], [oriented[2]]]);
        } else {
          for (let s1 = 1; s1 < oriented.length - 1; s1++) {
            for (let s2 = s1 + 1; s2 < oriented.length; s2++) {
              evaluateRows([oriented.slice(0, s1), oriented.slice(s1, s2), oriented.slice(s2)]);
            }
          }
        }
      }
    };

    const maskCount = blocks.length <= 4 ? (1 << blocks.length) : 1;
    for (let mask = 0; mask < maskCount; mask++) {
      tryWithRotatedMask(mask);
    }

    return bestPlacement;
  }

  function clampNorm(v, min, max) {
    return Math.max(min, Math.min(max, v));
  }

  /**
   * Robust deterministic graph layout returning normalized { [id]: { x, y } } coordinates in [0, 1].
   * Groups connected components cleanly, minimizes edge crossings, keeps vertices well-spaced,
   * and keeps vertices clear of non-incident edges.
   */
  function computeGraphLayout(nodes, edges, opts = {}) {
    const ids = extractNodeIds(nodes);
    if (ids.length === 0) return {};

    const padX = opts.padX ?? 0.09;
    const padY = opts.padY ?? 0.11;
    const aspect = opts.aspect ?? 1.25;
    const gap = opts.componentGap ?? 0.14;

    const simpleEdges = extractSimpleEdges(ids, edges);
    const adj = buildAdj(ids, simpleEdges);
    const components = findComponents(ids, simpleEdges);

    // Separate connected components (size >= 2) from isolated vertices (size === 1)
    const activeComps = [];
    const isolated = [];
    for (const c of components) {
      if (c.length === 1) isolated.push(c[0]);
      else activeComps.push(c);
    }

    // If all vertices are isolated (0 edges), lay them out evenly across the whole viewport
    if (activeComps.length === 0) {
      const isoPos = layoutIsolatedBlock(isolated);
      const pts = isolated.map(id => isoPos[id]);
      const b = computeBounds(pts);
      const availW = 1 - padX * 2;
      const availH = 1 - padY * 2;
      const out = {};
      for (const id of isolated) {
        const nx = isolated.length === 1 ? 0.5 : padX + ((isoPos[id].x - b.minX) / b.w) * availW;
        const ny = isolated.length === 1 ? 0.5 : padY + ((isoPos[id].y - b.minY) / b.h) * availH;
        out[id] = { x: Number(nx.toFixed(3)), y: Number(ny.toFixed(3)) };
      }
      return out;
    }

    // Sort active components largest first, tie-break alphabetically
    activeComps.sort((a, b) => b.length - a.length || String(a[0]).localeCompare(String(b[0])));

    const seedBase =
      opts.seed !== undefined
        ? opts.seed >>> 0
        : hashString(ids.join(',') + '|' + simpleEdges.map(e => `${e[0]}-${e[1]}`).join(','));
    const rng = createRng(seedBase);

    const blocks = [];
    for (let i = 0; i < activeComps.length; i++) {
      const comp = activeComps[i];
      const compSet = new Set(comp);
      const compEdges = simpleEdges.filter(([u, v]) => compSet.has(u) && compSet.has(v));
      const localPos = layoutComponent(comp, adj, compEdges, createRng((seedBase + i * 2654435761) >>> 0));
      const pts = comp.map(id => localPos[id]);
      const b = computeBounds(pts);

      // Relative target box size grows gently with sqrt(n) so components stay balanced and spacious
      const weight = comp.length === 2 ? 0.52 : Math.sqrt(comp.length) * 0.62;
      // Preserve natural aspect ratio (without extreme flattening)
      const ratio = Math.max(0.58, Math.min(2.15, b.w / b.h));
      const boxW = weight * Math.sqrt(ratio);
      const boxH = weight / Math.sqrt(ratio);

      blocks.push({
        idx: blocks.length,
        ids: comp,
        localPos,
        bounds: b,
        w: boxW,
        h: boxH
      });
    }

    if (isolated.length > 0) {
      const localPos = layoutIsolatedBlock(isolated);
      const pts = isolated.map(id => localPos[id]);
      const b = computeBounds(pts);
      const isoW = isolated.length === 1 ? 0.12 : Math.max(0.30, Math.sqrt(isolated.length) * 0.30);
      const isoH = isolated.length === 1 ? 0.12 : isolated.length === 2 ? 0.56 : isoW;
      blocks.push({
        idx: blocks.length,
        ids: isolated,
        localPos,
        bounds: b,
        w: isoW,
        h: isoH
      });
    }

    const availW = (1 - padX * 2) * aspect;
    const availH = 1 - padY * 2;
    const placements = packComponents(blocks, availW, availH, gap * aspect * 0.85);

    const out = {};
    for (let i = 0; i < blocks.length; i++) {
      const blk = blocks[i];
      const pl = placements[i];
      const targetW = (pl.rotated ? blk.h : blk.w) * pl.scale;
      const targetH = (pl.rotated ? blk.w : blk.h) * pl.scale;
      for (const id of blk.ids) {
        const lp = blk.localPos[id];
        const rawRx = blk.ids.length === 1 ? 0.5 : (lp.x - blk.bounds.minX) / blk.bounds.w;
        const rawRy = blk.ids.length === 1 ? 0.5 : (lp.y - blk.bounds.minY) / blk.bounds.h;
        const rx = pl.rotated ? rawRy : rawRx;
        const ry = pl.rotated ? 1 - rawRx : rawRy;
        const xIso = pl.x + rx * targetW;
        const yIso = pl.y + ry * targetH;
        const nx = padX + xIso / aspect;
        const ny = padY + yIso;
        out[id] = {
          x: clampNorm(nx, padX, 1 - padX),
          y: clampNorm(ny, padY, 1 - padY)
        };
      }
    }

    // Final light non-overlap safety pass across the whole canvas (unrounded to avoid rounding drift)
    const minCrossSep = opts.minVertexDist ?? Math.min(0.148, 0.72 / Math.max(2, Math.sqrt(ids.length)));
    if (ids.length >= 2) {
      for (let iter = 0; iter < 18; iter++) {
        let moved = false;
        for (let i = 0; i < ids.length; i++) {
          for (let j = i + 1; j < ids.length; j++) {
            const a = out[ids[i]];
            const b = out[ids[j]];
            const dx = (b.x - a.x) * aspect;
            const dy = b.y - a.y;
            const d = Math.hypot(dx, dy);
            if (d < minCrossSep) {
              const nx = d > 1e-4 ? dx / d : 1;
              const ny = d > 1e-4 ? dy / d : 0;
              const push = (minCrossSep - d) * 0.54;
              a.x = clampNorm(a.x - (nx * push) / aspect, padX, 1 - padX);
              a.y = clampNorm(a.y - ny * push, padY, 1 - padY);
              b.x = clampNorm(b.x + (nx * push) / aspect, padX, 1 - padX);
              b.y = clampNorm(b.y + ny * push, padY, 1 - padY);
              moved = true;
            }
          }
        }
        if (!moved) break;
      }
    }

    for (const id of ids) {
      out[id] = {
        x: Number(out[id].x.toFixed(3)),
        y: Number(out[id].y.toFixed(3))
      };
    }

    return out;
  }

  /**
   * Returns a new node array with coordinates updated using computeGraphLayout.
   * Automatically preserves whether nodes use `{ x, y }` or `{ fx, fy }`.
   */
  function applyLayoutToNodes(nodes, edges, opts = {}) {
    if (!nodes || nodes.length === 0) return [];
    const positions = computeGraphLayout(nodes, edges, opts);
    return nodes.map(n => {
      const id = typeof n === 'string' ? n : n.id;
      const p = positions[id] || { x: 0.5, y: 0.5 };
      if (typeof n === 'string') return { id, x: p.x, y: p.y };
      if ('fx' in n || 'fy' in n) {
        return { ...n, fx: p.x, fy: p.y };
      }
      return { ...n, x: p.x, y: p.y };
    });
  }

  families.graphLayout = {
    computeGraphLayout,
    applyLayoutToNodes,
    countCrossings,
    minVertexDistance,
    minVertexEdgeDistance,
    findComponents
  };
})(globalThis);
