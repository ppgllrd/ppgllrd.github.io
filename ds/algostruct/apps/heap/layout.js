(function (root) {
  const AlgoStruct = (root.AlgoStruct = root.AlgoStruct || {});
  const core = (AlgoStruct.core = AlgoStruct.core || {});
  const domains = (AlgoStruct.domains = AlgoStruct.domains || {});
  const heap = (domains.heap = domains.heap || {});

  const std = core.VISUAL_STANDARD;
  const T = std.tree;

  const HEAP_GEOM = Object.freeze({
    radius: T.nodeRadius,
    levelH: T.bstLevelHeight,
    topY: T.topOffset,
    arrayBoxSize: std.cell,
    arrayGap: std.arrayGap,
    arrayPitch: std.arrayPitch
  });

  const HeapLayout = {
    cameraPolicy: {
      profile: 'centered',
      emptyAnchorY: T.topOffset,
      padY: 110,
      padX: 84,
      rightSafePad: 40,
      bottomSafePad: 40
    },

    resolve(snapshot) {
      const items = snapshot.state;
      const byId = new Map();
      const idxMap = new Map();

      if (!items || items.length === 0) {
        return {
          nodes: [],
          byId,
          idxMap,
          arrayY: 220,
          maxDepth: 0,
          bounds: { minX: -200, maxX: 200, minY: 0, maxY: 280, hasNodes: false }
        };
      }

      const maxDepth = Math.floor(Math.log2(items.length));
      const initialSpan = Math.pow(2, maxDepth) * 58;
      const nodes = new Array(items.length);

      const traverse = (idx, x, y, span, depth) => {
        if (idx >= items.length) return;
        const item = items[idx];
        const pos = { id: item.id, value: item.value, index: idx, x, y, depth };
        nodes[idx] = pos;
        byId.set(item.id, pos);
        idxMap.set(item.id, idx);
        const nextSpan = span / 2;
        traverse(2 * idx + 1, x - nextSpan, y + HEAP_GEOM.levelH, nextSpan, depth + 1);
        traverse(2 * idx + 2, x + nextSpan, y + HEAP_GEOM.levelH, nextSpan, depth + 1);
      };

      traverse(0, 0, HEAP_GEOM.topY, initialSpan, 0);
      const arrayY = HEAP_GEOM.topY + maxDepth * HEAP_GEOM.levelH + 115;

      let minX = Infinity;
      let maxX = -Infinity;
      let minY = Infinity;
      let maxY = -Infinity;

      for (const n of nodes) {
        minX = Math.min(minX, n.x - HEAP_GEOM.radius);
        maxX = Math.max(maxX, n.x + HEAP_GEOM.radius);
        minY = Math.min(minY, n.y - HEAP_GEOM.radius);
        maxY = Math.max(maxY, n.y + HEAP_GEOM.radius);
      }

      const totalArrW = items.length * HEAP_GEOM.arrayPitch - HEAP_GEOM.arrayGap;
      const arrHalfW = totalArrW / 2;
      minX = Math.min(minX, -arrHalfW - 24);
      maxX = Math.max(maxX, arrHalfW + 24);
      maxY = Math.max(maxY, arrayY + HEAP_GEOM.arrayBoxSize + 48);

      return {
        nodes,
        byId,
        idxMap,
        arrayY,
        maxDepth,
        bounds: { minX, maxX, minY, maxY, hasNodes: true }
      };
    },

    getBounds(resolved) {
      return resolved.bounds;
    }
  };

  heap.HEAP_GEOM = HEAP_GEOM;
  heap.HeapLayout = HeapLayout;
})(globalThis);
