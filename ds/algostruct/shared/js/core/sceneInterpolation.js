(function (root) {
  const AlgoStruct = (root.AlgoStruct = root.AlgoStruct || {});
  const core = (AlgoStruct.core = AlgoStruct.core || {});

  function easeInOut(t) {
    return t < 0.5 ? 2 * t * t : -1 + (4 - 2 * t) * t;
  }

  function lerp(a, b, t) {
    return a + (b - a) * t;
  }

  function mergeBounds(a, b) {
    if (!a || a.hasNodes === false) return b || { minX: -200, maxX: 200, minY: 0, maxY: 300, hasNodes: false };
    if (!b || b.hasNodes === false) return a;
    return {
      minX: Math.min(a.minX, b.minX),
      maxX: Math.max(a.maxX, b.maxX),
      minY: Math.min(a.minY, b.minY),
      maxY: Math.max(a.maxY, b.maxY),
      hasNodes: true
    };
  }

  function indexById(arr) {
    return new Map((arr || []).map(item => [item.id, item]));
  }

  function interpolateConnectorList(listA, listB, t) {
    const mapA = indexById(listA);
    const mapB = indexById(listB);
    const result = [];

    for (const id of new Set([...mapA.keys(), ...mapB.keys()])) {
      const x = mapA.get(id);
      const y = mapB.get(id);

      if (x && y) {
        const interpolated = {
          ...y,
          alpha: 1
        };

        // Conectores definidos mediante x1, y1, x2, y2.
        if (
          Number.isFinite(x.x1) &&
          Number.isFinite(y.x1)
        ) {
          interpolated.x1 = lerp(x.x1, y.x1, t);
        }

        if (
          Number.isFinite(x.y1) &&
          Number.isFinite(y.y1)
        ) {
          interpolated.y1 = lerp(x.y1, y.y1, t);
        }

        if (
          Number.isFinite(x.x2) &&
          Number.isFinite(y.x2)
        ) {
          interpolated.x2 = lerp(x.x2, y.x2, t);
        }

        if (
          Number.isFinite(x.y2) &&
          Number.isFinite(y.y2)
        ) {
          interpolated.y2 = lerp(x.y2, y.y2, t);
        }

        if (
          Array.isArray(x.points) &&
          Array.isArray(y.points) &&
          x.points.length === y.points.length
        ) {
          interpolated.points = y.points.map((pointY, index) => {
            const pointX = x.points[index];

            return {
              ...pointY,
              x: lerp(pointX.x, pointY.x, t),
              y: lerp(pointX.y, pointY.y, t)
            };
          });
        }

        result.push(interpolated);
      } else if (y) {
        if (y.route === 'straight' || y.route === 'line' || y.route === 'nullTick') {
          result.push({
            ...y,
            x2: lerp(y.x1, y.x2, t),
            y2: lerp(y.y1, y.y2, t),
            alpha: Math.min(1, t * 1.4)
          });
        } else {
          result.push({ ...y, alpha: Math.min(1, t * 1.4) });
        }
      } else if (x && t < 0.96) {
        if (x.route === 'straight' || x.route === 'line' || x.route === 'nullTick') {
          result.push({
            ...x,
            x2: lerp(x.x2, x.x1, t),
            y2: lerp(x.y2, x.y1, t),
            alpha: Math.max(0, 1 - t)
          });
        } else {
          result.push({ ...x, alpha: Math.max(0, 1 - t * 1.2) });
        }
      }
    }

    return result;
  }

  function interpolateScenes(a, b, t) {
    const recA = indexById(a.records);
    const recB = indexById(b.records);
    const records = [];

    for (const id of new Set([...recA.keys(), ...recB.keys()])) {
      const x = recA.get(id);
      const y = recB.get(id);
      if (x && y) {
        records.push({
          ...y,
          x: lerp(x.x, y.x, t),
          y: lerp(x.y, y.y, t),
          scale: lerp(x.scale ?? 1, y.scale ?? 1, t),
          alpha: 1
        });
      } else if (y) {
        records.push({ ...y, alpha: Math.min(1, t * 1.6) });
      } else if (x && t < 0.85) {
        records.push({ ...x, alpha: Math.max(0, 1 - t * 1.15) });
      }
    }

    const ptrA = indexById(a.pointers);
    const ptrB = indexById(b.pointers);
    const pointers = [];

    for (const id of new Set([...ptrA.keys(), ...ptrB.keys()])) {
      const x = ptrA.get(id);
      const y = ptrB.get(id);
      if (x && y) {
        pointers.push({ ...y, x: lerp(x.x, y.x, t), y: lerp(x.y, y.y, t), alpha: 1 });
      } else if (y) {
        pointers.push({ ...y, alpha: Math.min(1, t * 1.6) });
      } else if (x && t < 0.85) {
        pointers.push({ ...x, alpha: Math.max(0, 1 - t * 1.4) });
      }
    }

    const dotA = indexById(a.dots);
    const dotB = indexById(b.dots);
    const dots = [];

    for (const id of new Set([...dotA.keys(), ...dotB.keys()])) {
      const x = dotA.get(id);
      const y = dotB.get(id);

      if (x && y) {
        dots.push({
          ...y,
          x: lerp(x.x, y.x, t),
          y: lerp(x.y, y.y, t),
          r: lerp(x.r ?? y.r, y.r, t),
          alpha: 1
        });
      } else if (y) {
        dots.push({
          ...y,
          alpha: Math.min(1, t * 1.6)
        });
      } else if (x && t < 0.85) {
        dots.push({
          ...x,
          alpha: Math.max(0, 1 - t * 1.4)
        });
      }
    }

    const backConnectors = interpolateConnectorList(a.backConnectors, b.backConnectors, t);
    const connectors = interpolateConnectorList(a.connectors, b.connectors, t);

    const overlays = (b.overlays || []).map(o =>
      o.kind === 'floatingText' ? { ...o, progress: t } : o
    );

    return {
      guides: b.guides || a.guides,
      backConnectors,
      records,
      pointers,
      connectors,
      dots,
      overlays,
      bounds: b.bounds || a.bounds
    };
  }

  core.easeInOut = easeInOut;
  core.lerp = lerp;
  core.mergeBounds = mergeBounds;
  core.interpolateScenes = interpolateScenes;
})(globalThis);
