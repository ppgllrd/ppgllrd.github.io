(function (root) {
  const AlgoStruct = (root.AlgoStruct = root.AlgoStruct || {});
  const core = (AlgoStruct.core = AlgoStruct.core || {});
  const S = core.VISUAL_STANDARD;

  const V = Object.freeze({
    cell: S.cell,
    nodeW: S.nodeW,
    gap: S.linkedGap,
    step: S.singlyStep,
    originX: 360,
    originY: 250,
    upY: 90,
    downY: 410,
    elemOffsetY: S.elemOffsetY,
    structX: 205,
    structY: 250,
    ptrW: S.cell,
    ptrH: S.cell,
    detourOffset: S.stroke.detourOffset,
    auxYOffset: 190
  });

  const UNINITIALIZED = core.UNINITIALIZED || '__UNINITIALIZED__';

  function inferTransition(options, originalText) {
    if (options.kind === 'transition') return true;
    if (options.kind === 'step') return false;
    if (options.visualOnly !== undefined) return Boolean(options.visualOnly);
    return /^\s*Visualization only\b/i.test(originalText);
  }

  function resolveStatusMode(options, isTransition) {
    if (options.status === 'update' || options.status === 'keep' || options.status === 'clear') {
      return options.status;
    }
    if (isTransition) {
      return options.keepStatus ? 'keep' : 'clear';
    }
    return 'update';
  }

  /**
   * Shared 4-phase Java-style linked reference recorder factory (stack / queue / list).
   */
  function createLinkedJavaRecorder({ mode = 'list', defaultState = null, defaultPauseSec = core.DEFAULT_PAUSE_SEC } = {}) {
    const isStack = mode === 'stack';
    const hasIterator = mode === 'list';

    return class LinkedJavaSnapshotRecorder extends core.TraceRecorder {
      constructor(initialState = defaultState) {
        super(initialState, {}, '', 0, { empty: true, defaultPauseSec });
        this.defaultStats = initialState;
      }

      buildSnap(text, nodes, extra = {}) {
        const clonedNodes = (nodes || []).map(n => ({ ...n }));
        const originalText = String(text ?? '');
        const isTransition = inferTransition(extra, originalText);
        const status = resolveStatusMode(extra, isTransition);

        const statsState = extra.statsState !== undefined ? extra.statsState : this.defaultStats;
        if (extra.statsState !== undefined) this.defaultStats = extra.statsState;

        const readOnly = { ...extra };
        const greenPtrs = [...(extra.redPtrs || [])];
        const greenStruct = [...(extra.redStruct || [])];
        const greenNext = [...(extra.redNext || [])];
        const greenPrev = [...(extra.redPrev || [])];
        const greenElement = [...(extra.redElement || [])];
        const greenPNode = Boolean(extra.redPNode);
        const greenIterator = Boolean(extra.redIterator);
        delete readOnly.redPtrs;
        delete readOnly.redStruct;
        delete readOnly.redNext;
        delete readOnly.redPrev;
        delete readOnly.redElement;
        delete readOnly.redPNode;
        delete readOnly.redIterator;
        delete readOnly.visualOnly;
        delete readOnly.keepStatus;
        delete readOnly.speedScale;

        const base = {
          nodes: clonedNodes,
          ...(isStack
            ? { topId: readOnly.topId !== undefined ? readOnly.topId : clonedNodes[0]?.id ?? null }
            : {
                firstId: readOnly.firstId !== undefined ? readOnly.firstId : clonedNodes[0]?.id ?? null,
                lastId: readOnly.lastId !== undefined ? readOnly.lastId : clonedNodes.at(-1)?.id ?? null
              }),
          size: readOnly.size !== undefined ? readOnly.size : clonedNodes.length,
          ...(isStack ? {} : { ptrs: (readOnly.ptrs || []).map(p => ({ ...p })) }),
          pnode: readOnly.pnode ? { ...readOnly.pnode } : null,
          ...(hasIterator ? { iterator: readOnly.iterator ? { ...readOnly.iterator } : null } : {}),
          statsState,
          ...readOnly,
          ...(isStack ? {} : { redPtrs: [], greenPtrs }),
          redStruct: [],
          redNext: [],
          redPrev: [],
          redElement: [...(readOnly.writeElement || [])],
          greenStruct,
          greenNext,
          greenPrev,
          greenElement,
          greenPNode,
          ...(hasIterator ? { greenIterator } : {}),
          ...(isStack ? {} : { flashPtrs: [...(readOnly.flashPtrs || [])] }),
          flashStruct: [...(readOnly.flashStruct || [])],
          flashElement: [...(readOnly.flashElement || [])],
          flashNew: [...(readOnly.flashNew || [])],
          crossNodes: [...(readOnly.crossNodes || [])],
          ...(isStack
            ? {}
            : {
                crossPtrs: [...(readOnly.crossPtrs || [])],
                overArrowNodeIds: [...(readOnly.overArrowNodeIds || [])]
              }),
          kind: isTransition ? 'transition' : 'step',
          status,
          text: status === 'clear' ? '' : originalText,
          pause:
            isTransition && extra.pause === undefined
              ? 0
              : core.normalizePause(extra.pause, this.defaultPauseSec),
          speed: core.normalizeSpeed(extra.speed ?? extra.speedScale, 1)
        };
        return base;
      }

      emit(text, nodes, extra = {}) {
        const snap = this.buildSnap(text, nodes, extra);
        this.snapshots.push(snap);
        return snap;
      }

      cloneSnap(s) {
        return {
          ...s,
          nodes: (s.nodes || []).map(n => ({ ...n })),
          ...(isStack ? {} : { ptrs: (s.ptrs || []).map(p => ({ ...p })) }),
          pnode: s.pnode ? { ...s.pnode } : null,
          ...(hasIterator ? { iterator: s.iterator ? { ...s.iterator } : null } : {}),
          ...(isStack ? {} : { redPtrs: [...(s.redPtrs || [])], greenPtrs: [...(s.greenPtrs || [])] }),
          redStruct: [...(s.redStruct || [])],
          redNext: [...(s.redNext || [])],
          redPrev: [...(s.redPrev || [])],
          redElement: [...(s.redElement || [])],
          greenStruct: [...(s.greenStruct || [])],
          greenNext: [...(s.greenNext || [])],
          greenPrev: [...(s.greenPrev || [])],
          greenElement: [...(s.greenElement || [])],
          ...(isStack ? {} : { flashPtrs: [...(s.flashPtrs || [])] }),
          flashStruct: [...(s.flashStruct || [])],
          flashElement: [...(s.flashElement || [])],
          flashNew: [...(s.flashNew || [])],
          crossNodes: [...(s.crossNodes || [])],
          ...(isStack
            ? {}
            : {
                crossPtrs: [...(s.crossPtrs || [])],
                overArrowNodeIds: [...(s.overArrowNodeIds || [])]
              })
        };
      }

      clearHighlights(s) {
        const q = this.cloneSnap(s);
        if (!isStack) {
          q.redPtrs = [];
          q.greenPtrs = [];
          q.flashPtrs = [];
        }
        q.redStruct = [];
        q.redNext = [];
        q.redPrev = [];
        q.redElement = [];
        q.redPNode = false;
        q.greenStruct = [];
        q.greenNext = [];
        q.greenPrev = [];
        q.greenElement = [];
        q.greenPNode = false;
        if (hasIterator) {
          q.redIterator = false;
          q.greenIterator = false;
          q.flashIterator = false;
        }
        q.flashStruct = [];
        delete q.flashNext;
        delete q.flashPrev;
        q.flashPNode = false;
        q.flashElement = [];
        q.flashNew = [];
        return q;
      }

      applyColor(s, refOrRefs, color) {
        if (!refOrRefs) return s;
        const refs = Array.isArray(refOrRefs) ? refOrRefs : [refOrRefs];
        const g = color === 'green';
        const list = name => s[(g ? 'green' : 'red') + name];
        const add = (arr, key) => {
          if (arr && !arr.includes(key)) arr.push(key);
        };
        for (const ref of refs) {
          if (!ref) continue;
          if (ref.kind === 'ptr' && !isStack) add(list('Ptrs'), ref.key);
          else if (ref.kind === 'struct') add(list('Struct'), ref.key);
          else if (ref.kind === 'next' && ref.key != null) add(list('Next'), ref.key);
          else if (ref.kind === 'prev' && ref.key != null) add(list('Prev'), ref.key);
          else if (ref.kind === 'element' && ref.key != null) add(list('Element'), ref.key);
          else if (ref.kind === 'pnode') s[g ? 'greenPNode' : 'redPNode'] = true;
          else if (ref.kind === 'iterator' && hasIterator) s[g ? 'greenIterator' : 'redIterator'] = true;
        }
        return s;
      }

      findAccessRef(target, extra, _nodes, hint = '') {
        const id = target.key;
        if (!isStack) {
          const ptr = (extra.ptrs || []).find(p => p.target === id);
          if (ptr) return { kind: 'ptr', key: ptr.label };
        }
        if (extra.pnode && extra.pnode.target === id) return { kind: 'pnode' };
        if (isStack) {
          if (extra.topId === id) return { kind: 'struct', key: 'top' };
          return null;
        }
        const isFirst = extra.firstId === id;
        const isLast = extra.lastId === id;
        if (isFirst && isLast) return { kind: 'struct', key: /\blast\b/.test(hint) ? 'last' : 'first' };
        if (isLast) return { kind: 'struct', key: 'last' };
        if (isFirst) return { kind: 'struct', key: 'first' };
        return null;
      }

      applyFlash(s, ref) {
        if (!ref) return s;
        if (ref.kind === 'ptr' && !isStack) {
          if (!s.flashPtrs.includes(ref.key)) s.flashPtrs.push(ref.key);
        } else if (ref.kind === 'struct') {
          if (!s.flashStruct.includes(ref.key)) s.flashStruct.push(ref.key);
        } else if (ref.kind === 'next' && ref.key != null) {
          s.flashNext = ref.key;
        } else if (ref.kind === 'prev' && ref.key != null) {
          s.flashPrev = ref.key;
        } else if (ref.kind === 'pnode') {
          s.flashPNode = true;
        } else if (ref.kind === 'iterator' && hasIterator) {
          s.flashIterator = true;
        }
        return s;
      }

      emitAssignment({
        beforeNodes,
        beforeExtra = {},
        afterNodes,
        afterExtra = {},
        accessPtr,
        source,
        targets,
        phase1Text,
        phase2Text,
        phase3Text
      }) {
        const baseBefore = this.clearHighlights(
          this.buildSnap(phase1Text, beforeNodes, {
            ...beforeExtra,
            kind: 'step',
            pause: this.defaultPauseSec
          })
        );
        const baseAfter = this.clearHighlights(
          this.buildSnap(phase3Text, afterNodes, {
            ...afterExtra,
            kind: 'step',
            pause: this.defaultPauseSec
          })
        );
        const sources = source ? (Array.isArray(source) ? source : [source]) : [];
        const fieldTargets = targets.filter(t => t.kind === 'next' || t.kind === 'prev');
        const isCaseB = fieldTargets.length > 0;
        const access =
          accessPtr !== undefined
            ? accessPtr
            : isCaseB
              ? this.findAccessRef(fieldTargets[0], beforeExtra, beforeNodes || [], phase1Text)
              : null;
        const accessList = access ? (Array.isArray(access) ? access : [access]) : [];

        core.emitFourPhaseAssignment(this, {
          baseBefore,
          baseAfter,
          sources,
          targets,
          isCaseB,
          accessList,
          phase1Text,
          phase2Text,
          phase3Text,
          keepAccessOnPhase2: false,
          defaultPauseSec: this.defaultPauseSec,
          pushRaw: true
        });
      }
    };
  }

  function getSceneBounds(s) {
    let minX = 40;
    let maxX = 760;
    let minY = 50;
    let maxY = 510;
    if (s) {
      for (const n of s.nodes || []) {
        minX = Math.min(minX, n.x - 140);
        maxX = Math.max(maxX, n.x + V.nodeW + 140);
        minY = Math.min(minY, n.y + V.elemOffsetY - 60);
        maxY = Math.max(maxY, n.y + V.cell + 115);
      }
      for (const p of s.ptrs || []) {
        minX = Math.min(minX, p.x - 90);
        maxX = Math.max(maxX, p.x + V.ptrW + 90);
        minY = Math.min(minY, p.y - 50);
        maxY = Math.max(maxY, p.y + V.ptrH + 40);
      }
      if (s.pnode) {
        minX = Math.min(minX, s.pnode.x - 125);
        maxX = Math.max(maxX, s.pnode.x + V.ptrW + 90);
        minY = Math.min(minY, s.pnode.y - 55);
        maxY = Math.max(maxY, s.pnode.y + V.ptrH + 90);
      }
      if (s.iterator) {
        minX = Math.min(minX, s.iterator.x - 190);
        maxX = Math.max(maxX, s.iterator.x + V.ptrW + 90);
        minY = Math.min(minY, s.iterator.y - 90);
      }
    }
    return { minX, maxX, minY, maxY, hasNodes: true, centerVertically: false };
  }

  const LinkedJavaLayout = {
    cameraPolicy: {
      profile: 'horizontalFlow',
      padX: 80,
      padY: 80,
      minScale: 0.25,
      maxScale: 1.12,
      legendSafeLeft: 0,
      defaultBounds: () => getSceneBounds(null)
    },

    resolve(snapshot) {
      const st = snapshot?.state || {};
      const nodes = (st.nodes || []).map((n, i) => ({
        ...n,
        x: n.x ?? V.originX + i * V.step,
        y: n.y ?? V.originY
      }));
      return {
        ...st,
        nodes,
        bounds: getSceneBounds({ ...st, nodes })
      };
    },

    getBounds(resolved) {
      return resolved?.bounds || getSceneBounds(null);
    }
  };

  function hasMark(val, key) {
    return Array.isArray(val) ? val.includes(key) : val === key;
  }

  function refColor(theme, red, green) {
    if (red) return theme.RED;
    if (green) return theme.GREEN;
    return theme.PTR_BLUE;
  }

  function interpolateScene(a, b, t, mode) {
    const semantic = core.semanticScene;
    const lerp = (x, y) => x + (y - x) * t;
    const map = x => new Map((x.nodes || []).map(n => [n.id, n]));
    const A = map(a);
    const B = map(b);

    const nodes = semantic.interpolateLinkedNodes(a.nodes || [], b.nodes || [], t, {
      cell: V.cell,
      nodeW: V.nodeW,
      uninitializedValue: UNINITIALIZED,
      enterFadeSpeed: 1.6,
      exitFadeSpeed: 1.18,
      exitCutoff: 0.85,
      getDot: n => ({ x: n.x + V.cell + S.nodeGap + S.cellCenter, y: n.y + S.cellCenter })
    });

    const ptrs = semantic.interpolatePointerVars(
      a.ptrs || [],
      b.ptrs || [],
      t,
      (p, which) => {
        const nodeMap = which === 'a' ? A : B;
        const n = p.target != null ? nodeMap.get(p.target) : null;
        return n ? { x: n.x, y: n.y } : null;
      },
      {
        keyField: 'label',
        ptrW: V.ptrW,
        ptrH: V.ptrH,
        isExplicitNull: p => p.target == null,
        enterFadeSpeed: 1.6,
        exitFadeSpeed: 1.4,
        exitCutoff: 0.85
      }
    );

    const pnode = semantic.interpolateSinglePointerVar(
      a.pnode,
      b.pnode,
      t,
      (p, which) => {
        const nodeMap = which === 'a' ? A : B;
        const n = p.target != null && p.target !== UNINITIALIZED ? nodeMap.get(p.target) : null;
        return n ? { x: n.x, y: n.y + S.cellCenter } : null;
      },
      {
        ptrW: V.ptrW,
        ptrH: V.ptrH,
        allowGrow: p => p.target == null,
        isExplicitNull: p => p.target == null,
        enterFadeSpeed: 1.6,
        exitFadeSpeed: 1.4,
        exitCutoff: 0.85
      }
    );

    const iterator = semantic.interpolateSinglePointerVar(
      a.iterator,
      b.iterator,
      t,
      (it, which) => {
        const nodeMap = which === 'a' ? A : B;
        const n = it.target != null ? nodeMap.get(it.target) : null;
        return n ? { x: n.x, y: n.y } : null;
      },
      {
        ptrW: V.ptrW,
        ptrH: V.ptrH,
        isExplicitNull: it => it.target == null,
        enterFadeSpeed: 1.6,
        exitFadeSpeed: 1.4,
        exitCutoff: 0.85
      }
    );

    if (mode === 'stack') {
      const topDot = { x: V.structX + S.cellCenter, y: V.structY + S.cellCenter };
      const topTip = semantic.interpolateStructFieldTarget(a.topId, b.topId, A, B, topDot, t, {
        cell: V.cell
      });
      const tdA = a.topDetourAmount ?? (a.detourTop ? 1 : 0);
      const tdB = b.topDetourAmount ?? (b.detourTop ? 1 : 0);
      return {
        ...b,
        nodes,
        ptrs,
        pnode,
        iterator,
        topDetourAmount: lerp(tdA, tdB),
        ...(topTip ? { topTipX: topTip.x, topTipY: topTip.y } : {})
      };
    }

    const firstDot = { x: V.structX + S.cellCenter, y: V.structY + S.cellCenter };
    const firstTip = semantic.interpolateStructFieldTarget(a.firstId, b.firstId, A, B, firstDot, t, {
      cell: V.cell
    });

    const sx = V.structX + S.cellCenter;
    const sy = V.structY + S.struct.rowStep + S.cellCenter;
    const stLastPts = (s, m) => {
      if (s.lastId == null || !m.get(s.lastId)) return null;
      const nd = m.get(s.lastId);
      const ty = nd.y + V.cell * 0.75;
      const straight = ((s.nodes && s.nodes.length === 1) || s.straightLastArrow) && !s.keepCurvedLastArrow;
      return { mx: straight ? (sx + nd.x) / 2 : nd.x - 24, my: straight ? (sy + ty) / 2 : sy, tx: nd.x, ty };
    };
    let lA = stLastPts(a, A);
    let lB = stLastPts(b, B);
    if (!lA && lB) lA = { mx: sx, my: sy, tx: sx, ty: sy };
    else if (lA && !lB && b.lastId == null && core.shouldInterpolateNullPointerArrows() && t < 0.96) {
      lB = { mx: sx, my: sy, tx: sx, ty: sy };
    }

    const fdA = a.firstDetourAmount ?? (a.detourFirst ? 1 : 0);
    const fdB = b.firstDetourAmount ?? (b.detourFirst ? 1 : 0);

    return {
      ...b,
      nodes,
      ptrs,
      pnode,
      iterator,
      firstDetourAmount: lerp(fdA, fdB),
      ...(firstTip ? { firstTipX: firstTip.x, firstTipY: firstTip.y } : {}),
      ...(lA && lB
        ? { lastMidX: lerp(lA.mx, lB.mx), lastMidY: lerp(lA.my, lB.my), lastTipX: lerp(lA.tx, lB.tx), lastTipY: lerp(lA.ty, lB.ty) }
        : {})
    };
  }

  core.linkedJava = {
    V,
    UNINITIALIZED,
    createRecorder: createLinkedJavaRecorder,
    LinkedJavaLayout,
    getSceneBounds,
    hasMark,
    refColor,
    interpolateScene
  };
})(globalThis);
