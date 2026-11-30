(function (root) {
  const domain = root.AlgoStruct.domains.sortedlinkedset;
  const core = root.AlgoStruct.core;
  domain.themes = {
    light: { ...core.CORE_THEMES.light, sortedLinkedSetDark: false },
    dark: { ...core.CORE_THEMES.dark, sortedLinkedSetDark: true }
  };
  domain.sceneCompiler = {
    handlesInterpolation: true,
    compile({ snapA, snapB, t, theme }) {
      if (!snapA) return { records: [], overlays: [], hideGrid: true };
      const isDark = theme.sortedLinkedSetDark;
      const view = domain.createView(isDark);
      const renderer = domain.createRenderer(null, null, null, isDark);
      const a = renderer.normalizeScene(view.scene(snapA.resolved.snapshot));
      const b = snapB ? renderer.normalizeScene(view.scene(snapB.resolved.snapshot)) : null;
      const scene = b ? renderer.interpolateScene(a, b, t) : a;
      const objects = renderer.sortObjects(scene.objects);
      const records = objects.filter(o => o.hit && o.kind === 'rect').map(o => ({
        id: o.id, entityId: o.hit.nodeId, interactive: true, x: o.x, y: o.y,
        w: o.w, h: o.h, shape: 'cells', payload: o.hit
      }));
      const animated = objects.some(o => ['flashRect', 'flashCircle', 'lFlash', 'cross'].includes(o.kind));
      return {
        records, overlays: [], hideGrid: true, animated,
        drawWorld(ctx, camera, hoveredId) {
          const hit = records.find(r => r.id === hoveredId)?.payload || null;
          const draw = domain.createRenderer(ctx, camera, hit, isDark);
          for (const object of objects) draw.drawObject(object);
          if (hit) draw.drawHoverTooltip(hit);
        }
      };
    }
  };
})(globalThis);
