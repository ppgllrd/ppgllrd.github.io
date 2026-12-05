(function (root) {
  const core = root.AlgoStruct.core;
  const { V, LinkedJavaLayout } = core.linkedJava;
  const themes = core.CORE_THEMES;

  /**
   * Shared model/view integration helpers for Java-style linked structures.
   * The port adapts layout, snapshots, idle states, random data, and undo operations to
   * domain-specific models and engines.
   */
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

  function layout(isQueue) {
    return {
      ...LinkedJavaLayout,
      cameraPolicy: {
        profile: 'horizontalFlow',
        padX: 120,
        padY: 100,
        minScale: 0.2,
        maxScale: 1.18,
        legendSafeLeft: 0,
        defaultBounds: () => bounds(null, isQueue)
      },
      resolve(snapshot) {
        const scene = LinkedJavaLayout.resolve({ state: snapshot.meta });
        return { ...scene, bounds: bounds(scene, isQueue) };
      },
      getBounds(scene) { return scene?.bounds || bounds(null, isQueue); }
    };
  }

  function snapshots(recorder) {
    return core.TraceRecorder.fromMetaSnapshots(recorder.snapshots, {
      getState: scene => scene.statsState
    });
  }

  function idle(domain, Model, state, text, isTransition = false) {
    const model = new Model();
    model.state = state;
    const recorder = new domain.SnapshotRecorder(state);
    recorder.emit(text, model.buildNodes(), {
      firstId: state.items[0]?.id ?? null,
      lastId: state.items.at(-1)?.id ?? null,
      size: state.items.length,
      statsState: state,
      kind: isTransition ? 'transition' : 'step',
      status: isTransition ? 'clear' : 'update'
    });
    return snapshots(recorder);
  }

  function randomState(Item, State, sortSometimes, rng = Math.random) {
    const count = 2 + Math.floor(rng() * 4);
    const values = core.pickUniqueInts(count, 1, 9, rng);
    if (sortSometimes && rng() < 0.33) values.sort((a, b) => a - b);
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
