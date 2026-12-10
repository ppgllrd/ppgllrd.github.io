(function (root) {
  const AlgoStruct = (root.AlgoStruct = root.AlgoStruct || {});
  const domains = (AlgoStruct.domains = AlgoStruct.domains || {});
  const domain = (domains.taskscheduler = domains.taskscheduler || {});
  const { V } = domain;

  function layoutScene(s) {
    (s.nodes || []).forEach((n, i) => {
      if (n.x == null) n.x = V.originX + i * V.step;
      if (n.y == null) n.y = V.originY;
    });
  }

  function resolveLastBox(s, map) {
    if (s.pLastBoxX != null && s.pLastBoxY != null) {
      return { x: s.pLastBoxX, y: s.pLastBoxY };
    }
    const lastNode = s.lastUid != null ? map.get(s.lastUid) : null;
    const anchor = lastNode || s.pLastAnchor || (s.nodes || []).at(-1) || null;
    return anchor
      ? { x: anchor.x - 100, y: anchor.y - 118 }
      : { x: V.pointerX, y: V.pointerY - 80 };
  }

  function getSceneBounds(s) {
    let minX = 20;
    let maxX = 780;
    let minY = -70;
    let maxY = 500;
    if (s) {
      const nodeMap = new Map((s.nodes || []).map(n => [n.uid, n]));
      const lb = resolveLastBox(s, nodeMap);
      minX = Math.min(minX, lb.x - 140);
      maxX = Math.max(maxX, lb.x + V.lastBoxW + 80);
      minY = Math.min(minY, lb.y - 50);
      maxY = Math.max(maxY, lb.y + V.lastBoxH + 80);

      (s.nodes || []).forEach(n => {
        minX = Math.min(minX, n.x - 180);
        maxX = Math.max(maxX, n.x + V.nodeW + 170);
        minY = Math.min(minY, n.y - 150);
        maxY = Math.max(maxY, n.y + V.nodeH + 135);
      });
      (s.ptrs || []).forEach(p => {
        minX = Math.min(minX, p.x - 150);
        maxX = Math.max(maxX, p.x + V.ptrBoxW + 100);
        minY = Math.min(minY, p.y - 50);
        maxY = Math.max(maxY, p.y + V.ptrBoxH + 80);
      });
      (s.scalars || []).forEach(sc => {
        minX = Math.min(minX, sc.x - 70);
        maxX = Math.max(maxX, sc.x + 120);
        maxY = Math.max(maxY, sc.y + 110);
      });
      if (s.copy) {
        minY = Math.min(minY, (s.copy.taskY ?? s.copy.y) - 60);
        maxX = Math.max(maxX, (s.copy.taskX ?? s.copy.x) + V.taskW + 140);
        maxY = Math.max(maxY, (s.copy.taskY ?? s.copy.y) + V.nodeH + 80);
      }
      if (s.message) {
        maxY = Math.max(maxY, V.originY + V.nodeH + 150);
      }
    }
    return { minX, maxX, minY, maxY };
  }

  const TaskSchedulerLayout = {
    cameraPolicy: {
      profile: 'horizontalFlow',
      padX: 120,
      padY: 100,
      safePadX: 40,
      maxScale: 1.15,
      defaultBounds: () => getSceneBounds(null)
    },
    baseMorphSpeed: 2.5,
    layoutScene,
    resolveLastBox,
    getSceneBounds,

    resolve(snapshot) {
      const meta = snapshot?.meta || {};
      const scene = {
        ...meta,
        nodes: (meta.nodes || []).map(n => ({ ...n })),
        ptrs: meta.ptrs ? meta.ptrs.map(p => ({ ...p })) : undefined,
        scalars: meta.scalars ? meta.scalars.map(sc => ({ ...sc })) : undefined,
        copy: meta.copy ? { ...meta.copy, task: meta.copy.task ? { ...meta.copy.task } : undefined } : undefined
      };
      layoutScene(scene);
      return {
        scene,
        bounds: { ...getSceneBounds(scene), hasNodes: true }
      };
    },

    getBounds(resolved) {
      return resolved?.bounds || { ...getSceneBounds(null), hasNodes: true };
    }
  };

  domain.TaskSchedulerLayout = TaskSchedulerLayout;
  domain.layout = TaskSchedulerLayout;
})(globalThis);
