(function (root) {
  const domain = root.AlgoStruct.domains.separatechaining;
  const core = root.AlgoStruct.core;
  const renderer = new domain.Renderer(null, false, 1, false, null);
  domain.themes = {
    light: { ...core.CORE_THEMES.light, chainingDark: false },
    dark: { ...core.CORE_THEMES.dark, chainingDark: true }
  };
  function camera(bounds, width, height) {
    const scale = Math.max(0.15, Math.min(1.8,
      width / (bounds.maxX - bounds.minX + 60),
      height / (bounds.maxY - bounds.minY + 60)));
    return {
      scale,
      x: width / 2 - (bounds.minX + bounds.maxX) / 2 * scale,
      y: height / 2 - (bounds.minY + bounds.maxY) / 2 * scale
    };
  }
  domain.layout = {
    fitGlobalOnStart: true,
    resolve(snap) {
      const scene = { tableData: snap.state, meta: snap.meta };
      return { scene, bounds: { ...renderer.getSnapshotBounds(scene), hasNodes: true } };
    },
    getBounds(resolved) { return resolved.bounds; },
    fitCamera: camera,
    defaultCamera(width, height) {
      const table = new domain.SeparateChainingHashTable();
      return camera(renderer.getSnapshotBounds({ tableData: table.getSnapshotData(), meta: {} }), width, height);
    }
  };
  domain.sceneCompiler = {
    handlesInterpolation: true,
    compile({ snapA, snapB, rawMorphProgress, theme }) {
      if (!snapA) return { records: [], hideGrid: true };
      const snap = (snapB || snapA).resolved.scene;
      const data = snap.tableData;
      const meta = snap.meta || {};
      const progress = snapB ? rawMorphProgress : 1;
      const L = renderer.layout;
      const startX = -(L.leftPanelW + data.capacity * L.arrayCellSize) / 2 + L.leftPanelW;
      const hash = new domain.SeparateChainingHashTable(data.capacity, data.maxLoadFactor);
      const records = meta.rehashMode ? [] : data.table.flatMap((list, i) => list.map((node, depth) => {
        const x = startX + i * L.arrayCellSize + L.arrayCellSize / 2 - L.nodeWidth / 2;
        const y = L.baseY + L.arrayCellSize + 20 + depth * L.nodeVerticalStep;
        const details = hash.hashDetails(node.key, data.capacity);
        return {
          id: String(node.id), interactive: true, x, y, w: L.nodeWidth, h: L.nodeBoxH + L.nodePtrH,
          payload: { ...node, bucket: i, depth, desc: details.desc }
        };
      }));
      return {
        records, hideGrid: true,
        drawWorld(ctx, camera, hoveredId) {
          const hovered = records.find(r => r.id === hoveredId);
          const draw = new domain.Renderer(ctx, theme.chainingDark, progress, Boolean(snapB), hovered?.payload || null);
          draw.drawScene(data, meta);
          if (hovered) {
            const text = `'${hovered.payload.key}' · ${hovered.payload.desc}`;
            const scale = 1 / camera.scale;
            ctx.save();
            ctx.translate(hovered.x + hovered.w / 2, hovered.y - 12 * scale);
            ctx.scale(scale, scale);
            ctx.font = '600 12px "Segoe UI", Arial, sans-serif';
            const width = ctx.measureText(text).width + 16;
            ctx.fillStyle = theme.PILL_BG;
            ctx.strokeStyle = theme.PILL_BORDER;
            ctx.beginPath();
            ctx.roundRect(-width / 2, -26, width, 26, 5);
            ctx.fill();
            ctx.stroke();
            ctx.fillStyle = theme.TEXT_DARK;
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText(text, 0, -13);
            ctx.restore();
          }
        }
      };
    }
  };
})(globalThis);
