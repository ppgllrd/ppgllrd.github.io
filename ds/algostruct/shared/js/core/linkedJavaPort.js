(function (root) {
  const core = root.AlgoStruct.core;
  const { V, LinkedJavaLayout } = core.linkedJava;
  const themes = {
    light: { ...core.CORE_THEMES.light, BG_DOT: 'rgba(31, 35, 40, 0.11)', RING_FOCUS: '#1565C0' },
    dark: { ...core.CORE_THEMES.dark, BG_DOT: 'rgba(230, 237, 243, 0.09)', NODE_VAL_BG: '#1B4D2E' }
  };

  function bounds(scene, isQueue) {
    let minX = 20, maxX = 760, minY = isQueue ? 35 : 20, maxY = 560;
    for (const n of scene?.nodes || []) {
      minX = Math.min(minX, n.x - 160);
      maxX = Math.max(maxX, n.x + V.nodeW + 170);
      minY = Math.min(minY, n.y + V.elemOffsetY - 80);
      maxY = Math.max(maxY, n.y + V.cell + 140);
    }
    for (const p of scene?.ptrs || []) {
      minX = Math.min(minX, p.x - 90);
      maxX = Math.max(maxX, p.x + V.ptrW + 90);
      minY = Math.min(minY, p.y - 50);
    }
    if (scene?.pnode) {
      minX = Math.min(minX, scene.pnode.x - 130);
      maxX = Math.max(maxX, scene.pnode.x + V.ptrW + 90);
      minY = Math.min(minY, scene.pnode.y - 60);
      maxY = Math.max(maxY, scene.pnode.y + V.ptrH + 100);
    }
    if (!isQueue && scene?.iterator) {
      minX = Math.min(minX, scene.iterator.x - 200);
      maxX = Math.max(maxX, scene.iterator.x + V.ptrW + 90);
      minY = Math.min(minY, scene.iterator.y - 100);
    }
    return { minX, maxX, minY, maxY, hasNodes: true, centerVertically: false };
  }

  function fitCamera(b, width, height) {
    const w = b.maxX - b.minX + 120;
    const h = b.maxY - b.minY + 100;
    const scale = Math.min(1.18, Math.max(0.2, Math.min(width / w, height / h)));
    return {
      scale,
      x: width / 2 - ((b.minX + b.maxX) / 2) * scale,
      y: height / 2 - ((b.minY + b.maxY) / 2) * scale
    };
  }

  function layout(isQueue) {
    return {
      ...LinkedJavaLayout,
      resolve(snapshot) {
        const scene = LinkedJavaLayout.resolve({ state: snapshot.meta });
        return { ...scene, bounds: bounds(scene, isQueue) };
      },
      getBounds(scene) { return scene?.bounds || bounds(null, isQueue); },
      fitCamera,
      defaultCamera(width, height) { return fitCamera(bounds(null, isQueue), width, height); }
    };
  }

  function snapshots(recorder) {
    return recorder.snapshots.map(scene => ({
      state: scene.statsState,
      meta: scene,
      text: scene.text,
      pause: scene.pause,
      visualOnly: scene.visualOnly,
      keepStatus: scene.keepStatus
    }));
  }

  function idle(domain, Model, state, text, visualOnly = false) {
    const model = new Model();
    model.state = state;
    const recorder = new domain.SnapshotRecorder(state);
    recorder.emit(text, model.buildNodes(), {
      firstId: state.items[0]?.id ?? null,
      lastId: state.items.at(-1)?.id ?? null,
      size: state.items.length,
      statsState: state,
      visualOnly
    });
    return snapshots(recorder);
  }

  function randomState(Item, State, sortSometimes) {
    const count = 2 + Math.floor(Math.random() * 4);
    const values = [];
    while (values.length < count) {
      const value = 1 + Math.floor(Math.random() * 9);
      if (!values.includes(value)) values.push(value);
    }
    if (sortSometimes && Math.random() < 0.33) values.sort((a, b) => a - b);
    return new State(values.map(value => new Item(value)));
  }

  function undo(domain, Model, engine) {
    if (engine.isBusy()) return;
    const state = engine.restoreHistory();
    if (state === undefined) return;
    engine.runOperation(idle(domain, Model, state, 'Undo successful.'), {
      instant: true, nextState: state, logText: 'Undo'
    });
  }

  core.linkedJavaPort = { layout, snapshots, idle, randomState, undo, themes };
})(globalThis);
