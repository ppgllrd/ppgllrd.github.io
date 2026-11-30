(function (root) {
  const core = root.AlgoStruct.core;

  core.configureCList = function configureCList(domain, isArray) {
    const { Renderer, VISUAL, THEMES } = domain;
    const renderer = new Renderer(null, null, THEMES.light);
    const maxScale = isArray ? 1.22 : 1.25;
    function camera(bounds, width, height) {
      const scale = Math.min(maxScale, Math.max(0.2, Math.min(
        width / (bounds.maxX - bounds.minX + 150),
        height / (bounds.maxY - bounds.minY + 150)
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
      baseMorphSpeed: 2.5,
      fitGlobalOnStart: true,
      resolve(snapshot) {
        const scene = { ...snapshot.meta };
        if (isArray) {
          for (const key of ['cells', 'ghosts', 'ptrs']) {
            if (scene[key]) scene[key] = scene[key].map(item => ({ ...item }));
          }
          renderer.layoutScene(scene);
        }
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
        const scene = snapB ? renderer.interp(a, snapB.resolved.scene, t) : a;
        const elements = isArray ? scene.cells || [] : scene.nodes || [];
        const cell = isArray ? VISUAL.cell : VISUAL.node.cell;
        const records = elements.map(item => ({
          id: String(item.id), entityId: item.id, interactive: true,
          x: item.x, y: item.y, w: isArray ? cell : VISUAL.node.width, h: cell, payload: item
        }));
        return {
          records,
          animated: renderer.hasActiveFlash(scene),
          drawWorld(ctx, camera, hoveredId) {
            const draw = new Renderer(ctx, camera, theme);
            const hovered = records.find(record => record.id === hoveredId)?.payload || null;
            if (isArray) draw.hoveredCell = hovered;
            else draw.hoveredNode = hovered;
            draw.renderScene(scene);
          }
        };
      }
    };
  };
})(globalThis);
