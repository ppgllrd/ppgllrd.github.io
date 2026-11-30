(function (root) {
  const domain = root.AlgoStruct.domains.taskscheduler;
  const { V, SchedulerRenderer, THEMES } = domain;
  const core = root.AlgoStruct.core;
  const renderer = new SchedulerRenderer(null, null, THEMES.light);

  function camera(bounds, width, height) {
    const scale = Math.min(1.15, Math.max(0.2, Math.min(
      width / (bounds.maxX - bounds.minX + 120),
      height / (bounds.maxY - bounds.minY + 100)
    )));
    return {
      scale,
      x: width / 2 - (bounds.minX + bounds.maxX) / 2 * scale,
      y: height / 2 - (bounds.minY + bounds.maxY) / 2 * scale
    };
  }

  domain.themes = {
    light: { ...core.CORE_THEMES.light, ...THEMES.light },
    dark: { ...core.CORE_THEMES.dark, ...THEMES.dark }
  };
  domain.layout = {
    fitGlobalOnStart: true,
    baseMorphSpeed: 2.5,
    resolve(snapshot) {
      const scene = { ...snapshot.meta, nodes: snapshot.meta.nodes.map(n => ({ ...n })) };
      renderer.layoutScene(scene);
      return { scene, bounds: { ...renderer.getSceneBounds(scene), hasNodes: true } };
    },
    getBounds(resolved) { return resolved.bounds; },
    fitCamera: camera,
    defaultCamera(width, height) { return camera(renderer.getSceneBounds(null), width, height); }
  };
  domain.sceneCompiler = {
    handlesInterpolation: true,
    compile({ snapA, snapB, t, theme }) {
      if (!snapA) return { records: [] };
      const a = snapA.resolved.scene;
      const scene = snapB ? renderer.interpolate(a, snapB.resolved.scene, t) : a;
      const records = (scene.nodes || []).map(n => ({
        id: String(n.uid), entityId: n.uid, interactive: true,
        x: n.x, y: n.y, w: V.nodeW, h: V.nodeH, payload: n
      }));
      const animated = Boolean(scene.flashLast || scene.flashNext != null || scene.crossCopy ||
        ['flashPtrs', 'flashNodes', 'flashTaskFields', 'flashScalars', 'crossNodes', 'crossPtrs', 'crossScalars']
          .some(key => scene[key]?.length));
      return {
        records, animated,
        drawWorld(ctx, camera, hoveredId) {
          const draw = new SchedulerRenderer(ctx, camera, theme);
          const hovered = records.find(r => r.id === hoveredId);
          draw.hoveredNode = hovered?.payload || null;
          const nodeMap = new Map((scene.nodes || []).map(n => [n.uid, n]));
          const lastBox = draw.resolveLastBox(scene, nodeMap);
          draw.drawLastPointerBox(scene, lastBox);
          for (const n of scene.nodes || []) draw.drawNode(scene, n);
          for (const n of scene.nodes || []) draw.drawNodeLink(scene, n, nodeMap);
          draw.drawLastPointerArrow(scene, lastBox, nodeMap);
          for (const p of scene.ptrs || []) if (p.label !== 'p_current') draw.drawLocalPointer(scene, p, nodeMap);
          for (const scalar of scene.scalars || []) draw.drawScalar(scalar);
          for (const p of scene.ptrs || []) if (p.label === 'p_current') draw.drawLocalPointer(scene, p, nodeMap);
          if (scene.copy) draw.drawCopyTask(scene.copy);
          if (scene.message) draw.drawMessageBanner(scene);
          draw.drawOverlays(scene, lastBox);
          if (hovered) draw.drawNodeTooltip(hovered.payload, scene);
        }
      };
    }
  };
})(globalThis);
