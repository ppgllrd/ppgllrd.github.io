(function (root) {
  const AlgoStruct = (root.AlgoStruct = root.AlgoStruct || {});
  const core = (AlgoStruct.core = AlgoStruct.core || {});

  // Global flag controlling whether assigning null to an existing pointer
  // interpolates (retracts) its existing arrow toward the pointer circle dot.
  core.INTERPOLATE_NULL_POINTER_ARROWS = true;

  function shouldInterpolateNullPointerArrows() {
    return Boolean(core.INTERPOLATE_NULL_POINTER_ARROWS);
  }

  function setInterpolateNullPointerArrows(enabled) {
    core.INTERPOLATE_NULL_POINTER_ARROWS = Boolean(enabled);
    return core.INTERPOLATE_NULL_POINTER_ARROWS;
  }

  function interpolatePointerTip(tipA, tipB, dotA, dotB, t, options = {}) {
    const cutoff = options.nullCutoff ?? 0.96;
    const allowGrow = options.interpolateFromNull !== false;
    const allowRetract = shouldInterpolateNullPointerArrows();

    let from = tipA;
    let to = tipB;
    if (!from && to && allowGrow && dotA) {
      from = dotA;
    } else if (from && !to && allowRetract && dotB && t < cutoff) {
      to = dotB;
    }
    if (!from || !to) return null;
    return {
      x: lerp(from.x, to.x, t),
      y: lerp(from.y, to.y, t)
    };
  }

  function clamp01(t) {
    if (t <= 0) return 0;
    if (t >= 1) return 1;
    return t;
  }

  function easeInOut(t) {
    return t < 0.5 ? 2 * t * t : -1 + (4 - 2 * t) * t;
  }

  function easeOutCubic(t) {
    const x = 1 - clamp01(t);
    return 1 - x * x * x;
  }

  function lerp(a, b, t) {
    return a + (b - a) * t;
  }

  function quadPoint(p0, p1, p2, u) {
    const k = 1 - u;
    if (typeof p0 === 'number') {
      return k * k * p0 + 2 * k * u * p1 + u * u * p2;
    }
    return {
      x: k * k * p0.x + 2 * k * u * p1.x + u * u * p2.x,
      y: k * k * p0.y + 2 * k * u * p1.y + u * u * p2.y
    };
  }

  function mergeBounds(a, b) {
    if (!a || a.hasNodes === false) return b || { minX: -200, maxX: 200, minY: 0, maxY: 300, hasNodes: false };
    if (!b || b.hasNodes === false) return a;
    const merged = {
      minX: Math.min(a.minX, b.minX),
      maxX: Math.max(a.maxX, b.maxX),
      minY: Math.min(a.minY, b.minY),
      maxY: Math.max(a.maxY, b.maxY),
      hasNodes: true
    };
    if (a.centerVertically !== undefined || b.centerVertically !== undefined) {
      merged.centerVertically = Boolean(a.centerVertically || b.centerVertically);
    }
    return merged;
  }

  /**
   * Declarative camera framing profiles consumed by SceneEngine.
   * - `centered`: free-centering profile for trees and heaps.
   * - `horizontalFlow`: horizontal flow with fixed top margin and legend-safe clearance
   *   for lists, arrays, and hash tables.
   */
  const CAMERA_PROFILES = Object.freeze({
    centered: Object.freeze({
      profile: 'centered',
      verticalAlign: 'auto',
      topMargin: 48,
      topAlignThreshold: 0.72,
      padX: null,
      padXRatio: 0.12,
      maxPadX: 120,
      padY: 104,
      safePadX: 24,
      minScale: 0.12,
      maxScale: 1.15,
      safeMaxScale: null,
      legendSafeLeft: 248,
      rightSafePad: 36,
      bottomSafePad: 36,
      legendBreakpoint: 880,
      emptyScale: 1,
      emptyAnchorY: 60,
      fitGlobalOnStart: false
    }),
    horizontalFlow: Object.freeze({
      profile: 'horizontalFlow',
      verticalAlign: 'top',
      topMargin: 48,
      topAlignThreshold: 0.72,
      padX: 120,
      padXRatio: null,
      maxPadX: null,
      padY: 100,
      safePadX: 40,
      minScale: 0.2,
      maxScale: 1.15,
      safeMaxScale: null,
      legendSafeLeft: 248,
      rightSafePad: 28,
      bottomSafePad: 32,
      legendBreakpoint: 880,
      emptyScale: 1,
      emptyAnchorY: 60,
      fitGlobalOnStart: true
    })
  });

  function resolveCameraPolicy(layoutOrPolicy) {
    const raw =
      layoutOrPolicy && typeof layoutOrPolicy === 'object' && layoutOrPolicy.cameraPolicy
        ? layoutOrPolicy.cameraPolicy
        : (layoutOrPolicy && typeof layoutOrPolicy === 'object' && 'profile' in layoutOrPolicy
            ? layoutOrPolicy
            : {});
    const profileKey = raw.profile && CAMERA_PROFILES[raw.profile] ? raw.profile : 'centered';
    const base = CAMERA_PROFILES[profileKey];
    const resolved = { ...base, ...raw, profile: profileKey };
    if (
      layoutOrPolicy &&
      typeof layoutOrPolicy === 'object' &&
      typeof layoutOrPolicy.fitGlobalOnStart === 'boolean' &&
      raw.fitGlobalOnStart === undefined
    ) {
      resolved.fitGlobalOnStart = layoutOrPolicy.fitGlobalOnStart;
    }
    return resolved;
  }

  function computeFittedCamera(layoutOrPolicy, bounds, viewWidth, viewHeight) {
    const policy = resolveCameraPolicy(layoutOrPolicy);
    if (!bounds || bounds.hasNodes === false) {
      return computeDefaultCamera(policy, viewWidth, viewHeight);
    }

    const padX =
      typeof policy.padX === 'number'
        ? policy.padX
        : Math.min(policy.maxPadX ?? 120, viewWidth * (policy.padXRatio ?? 0.12));
    const padY = policy.padY ?? 104;
    const rawW = Math.max(1, bounds.maxX - bounds.minX);
    const rawH = Math.max(1, bounds.maxY - bounds.minY);
    const sceneW = rawW + padX;
    const sceneH = rawH + padY;

    const minScale = policy.minScale ?? 0.12;
    const maxScale = policy.maxScale ?? 1.15;
    let scale = Math.min(maxScale, Math.max(minScale, Math.min(viewWidth / sceneW, viewHeight / sceneH)));
    const sceneCX = (bounds.minX + bounds.maxX) / 2;
    const sceneCY = (bounds.minY + bounds.maxY) / 2;
    let targetX = viewWidth / 2 - sceneCX * scale;

    const legendSafeLeft = policy.legendSafeLeft ?? 0;
    const rightSafePad = policy.rightSafePad ?? 36;
    const legendBreakpoint = policy.legendBreakpoint ?? 880;
    if (legendSafeLeft > 0 && viewWidth >= legendBreakpoint && bounds.minX * scale + targetX < legendSafeLeft) {
      const availW = Math.max(200, viewWidth - legendSafeLeft - rightSafePad);
      const safeW = rawW + (policy.safePadX ?? 24);
      const safeMax = typeof policy.safeMaxScale === 'number' ? policy.safeMaxScale : maxScale;
      scale = Math.min(safeMax, Math.max(minScale, Math.min(availW / safeW, viewHeight / sceneH)));
      const safeCenterX = legendSafeLeft + availW / 2;
      targetX = safeCenterX - sceneCX * scale;
    }

    // Safety clamp: prevent scene from overflowing past the right canvas edge
    if (bounds.maxX * scale + targetX > viewWidth - rightSafePad) {
      const adjustedX = viewWidth - rightSafePad - bounds.maxX * scale;
      const minAllowedX = (legendSafeLeft > 0 && viewWidth >= legendBreakpoint) ? legendSafeLeft : 12;
      if (bounds.minX * scale + adjustedX >= minAllowedX) {
        targetX = adjustedX;
      }
    }

    const topMargin = policy.topMargin ?? 48;
    let targetY;
    if (bounds.centerVertically) {
      targetY = viewHeight / 2 - sceneCY * scale;
    } else if (policy.verticalAlign === 'top') {
      targetY = topMargin - bounds.minY * scale;
    } else if (policy.verticalAlign === 'center') {
      targetY = viewHeight / 2 - sceneCY * scale;
    } else if (sceneH * scale < viewHeight * (policy.topAlignThreshold ?? 0.72)) {
      targetY = topMargin - bounds.minY * scale;
    } else {
      targetY = viewHeight / 2 - sceneCY * scale;
    }

    // Safety clamp: prevent scene from overflowing past the bottom canvas edge
    const bottomSafePad = policy.bottomSafePad ?? 36;
    if (bounds.maxY * scale + targetY > viewHeight - bottomSafePad) {
      const adjustedY = viewHeight - bottomSafePad - bounds.maxY * scale;
      if (bounds.minY * scale + adjustedY >= 12) {
        targetY = adjustedY;
      }
    }

    return { scale, x: targetX, y: targetY };
  }

  function computeDefaultCamera(layoutOrPolicy, viewWidth, viewHeight) {
    const policy = resolveCameraPolicy(layoutOrPolicy);
    if (policy.defaultBounds) {
      const rawBounds =
        typeof policy.defaultBounds === 'function' ? policy.defaultBounds() : policy.defaultBounds;
      if (
        rawBounds &&
        Number.isFinite(rawBounds.minX) &&
        Number.isFinite(rawBounds.maxX) &&
        Number.isFinite(rawBounds.minY) &&
        Number.isFinite(rawBounds.maxY)
      ) {
        return computeFittedCamera(policy, { ...rawBounds, hasNodes: true }, viewWidth, viewHeight);
      }
    }
    return {
      scale: policy.emptyScale ?? 1,
      x: viewWidth / 2,
      y: policy.emptyAnchorY ?? 60
    };
  }

  function indexById(arr) {
    return new Map((arr || []).map(item => [item.id, item]));
  }

  function findSourceDotPair(connector, dotsA, dotsB) {
    if (!connector || (!dotsA?.size && !dotsB?.size)) return null;
    const startPt = Array.isArray(connector.points) && connector.points.length > 0
      ? connector.points[0]
      : (Number.isFinite(connector.x1) && Number.isFinite(connector.y1)
          ? { x: connector.x1, y: connector.y1 }
          : null);
    if (!startPt) return null;

    let srcDotA = null;
    let bestDist = 2.5;
    for (const d of dotsA.values()) {
      const dist = Math.hypot(d.x - startPt.x, d.y - startPt.y);
      if (dist <= bestDist) {
        bestDist = dist;
        srcDotA = d;
      }
    }
    if (!srcDotA) return null;
    const srcDotB = srcDotA.id !== undefined ? dotsB.get(srcDotA.id) || null : null;
    return { dotA: srcDotA, dotB: srcDotB };
  }

  function buildRetractingConnector(x, targetOrigin, t) {
    const startPt = Array.isArray(x.points) && x.points.length > 0
      ? x.points[0]
      : { x: x.x1, y: x.y1 };
    const ox = lerp(startPt.x, targetOrigin.x, t);
    const oy = lerp(startPt.y, targetOrigin.y, t);

    if (x.route === 'polyline' && Array.isArray(x.points) && x.points.length > 0) {
      return {
        ...x,
        points: x.points.map(pt => ({
          ...pt,
          x: lerp(pt.x, targetOrigin.x, t),
          y: lerp(pt.y, targetOrigin.y, t)
        })),
        alpha: x.alpha ?? 1
      };
    }

    if (x.route === 'routed') {
      return {
        ...x,
        route: 'straight',
        x1: ox,
        y1: oy,
        x2: lerp(x.x2, targetOrigin.x, t),
        y2: lerp(x.y2, targetOrigin.y, t),
        alpha: x.alpha ?? 1
      };
    }

    if (Number.isFinite(x.x1) && Number.isFinite(x.y1) && Number.isFinite(x.x2) && Number.isFinite(x.y2)) {
      return {
        ...x,
        x1: ox,
        y1: oy,
        x2: lerp(x.x2, targetOrigin.x, t),
        y2: lerp(x.y2, targetOrigin.y, t),
        alpha: x.alpha ?? 1
      };
    }

    return null;
  }

  function interpolateConnectorList(listA, listB, t, dotsA = new Map(), dotsB = new Map()) {
    const mapA = indexById(listA);
    const mapB = indexById(listB);
    const result = [];
    const allowRetract = shouldInterpolateNullPointerArrows();

    for (const id of new Set([...mapA.keys(), ...mapB.keys()])) {
      const x = mapA.get(id);
      const y = mapB.get(id);

      if (x && y) {
        const interpolated = {
          ...y,
          alpha: 1
        };

        // Conectores definidos mediante x1, y1, x2, y2.
        if (Number.isFinite(x.x1) && Number.isFinite(y.x1)) {
          interpolated.x1 = lerp(x.x1, y.x1, t);
        }

        if (Number.isFinite(x.y1) && Number.isFinite(y.y1)) {
          interpolated.y1 = lerp(x.y1, y.y1, t);
        }

        if (Number.isFinite(x.x2) && Number.isFinite(y.x2)) {
          interpolated.x2 = lerp(x.x2, y.x2, t);
        }

        if (Number.isFinite(x.y2) && Number.isFinite(y.y2)) {
          interpolated.y2 = lerp(x.y2, y.y2, t);
        }

        if (Number.isFinite(x.x) && Number.isFinite(y.x)) {
          interpolated.x = lerp(x.x, y.x, t);
        }
        if (Number.isFinite(x.y) && Number.isFinite(y.y)) {
          interpolated.y = lerp(x.y, y.y, t);
        }
        if (Number.isFinite(x.r) && Number.isFinite(y.r)) {
          interpolated.r = lerp(x.r, y.r, t);
        }
        if (Number.isFinite(x.loopR) && Number.isFinite(y.loopR)) {
          interpolated.loopR = lerp(x.loopR, y.loopR, t);
        }
        if (Number.isFinite(x.loopOffset) && Number.isFinite(y.loopOffset)) {
          interpolated.loopOffset = lerp(x.loopOffset, y.loopOffset, t);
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
      } else if (x) {
        const dotPair = findSourceDotPair(x, dotsA, dotsB);
        if (dotPair && !dotPair.dotB) {
          // Source pointer/node itself left the scene: fade out cleanly with it.
          if (t < 0.85) {
            result.push({ ...x, alpha: Math.max(0, (x.alpha ?? 1) * (1 - t * 1.4)) });
          }
        } else if (allowRetract && t < 0.96) {
          const targetOrigin = dotPair?.dotB || {
            x: Array.isArray(x.points) && x.points.length > 0 ? x.points[0].x : x.x1,
            y: Array.isArray(x.points) && x.points.length > 0 ? x.points[0].y : x.y1
          };
          const retracted = buildRetractingConnector(x, targetOrigin, t);
          if (retracted) {
            result.push(retracted);
          } else {
            result.push({ ...x, alpha: Math.max(0, 1 - t * 1.2) });
          }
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

    const backConnectors = interpolateConnectorList(a.backConnectors, b.backConnectors, t, dotA, dotB);
    const connectors = interpolateConnectorList(a.connectors, b.connectors, t, dotA, dotB);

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

  core.clamp01 = clamp01;
  core.easeInOut = easeInOut;
  core.easeOutCubic = easeOutCubic;
  core.lerp = lerp;
  core.quadPoint = quadPoint;
  core.mergeBounds = mergeBounds;
  core.CAMERA_PROFILES = CAMERA_PROFILES;
  core.resolveCameraPolicy = resolveCameraPolicy;
  core.computeFittedCamera = computeFittedCamera;
  core.computeDefaultCamera = computeDefaultCamera;
  core.interpolateScenes = interpolateScenes;
  core.shouldInterpolateNullPointerArrows = shouldInterpolateNullPointerArrows;
  core.setInterpolateNullPointerArrows = setInterpolateNullPointerArrows;
  core.interpolatePointerTip = interpolatePointerTip;
})(globalThis);
