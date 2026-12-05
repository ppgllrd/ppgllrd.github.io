(function (root) {
  const AlgoStruct = (root.AlgoStruct = root.AlgoStruct || {});
  const domains = (AlgoStruct.domains = AlgoStruct.domains || {});
  const singly = (domains.singly = domains.singly || {});

  function getSinglySceneBounds(s) {
    const SINGLY_VISUAL = singly.SINGLY_VISUAL;
    const b = {
      minX: SINGLY_VISUAL.bounds.defaultMinX,
      minY: SINGLY_VISUAL.bounds.defaultMinY,
      maxX: SINGLY_VISUAL.bounds.defaultMaxX,
      maxY: SINGLY_VISUAL.bounds.defaultMaxY,
      hasNodes: true
    };
    if (!s) return b;

    (s.nodes || []).forEach(n => {
      b.minX = Math.min(b.minX, n.x - SINGLY_VISUAL.bounds.nodeLeftPadding);
      b.maxX = Math.max(b.maxX, n.x + SINGLY_VISUAL.bounds.nodeRightPadding);
      b.minY = Math.min(b.minY, n.y - SINGLY_VISUAL.bounds.nodeTopPadding);
      b.maxY = Math.max(b.maxY, n.y + SINGLY_VISUAL.bounds.nodeBottomPadding);
    });

    if (s.pnode) {
      b.minX = Math.min(b.minX, s.pnode.x - SINGLY_VISUAL.bounds.pnodeLeftPadding);
      b.maxX = Math.max(b.maxX, s.pnode.x + SINGLY_VISUAL.bounds.pnodeRightPadding);
      b.minY = Math.min(b.minY, s.pnode.y - SINGLY_VISUAL.bounds.pnodeTopPadding);
      b.maxY = Math.max(b.maxY, s.pnode.y + SINGLY_VISUAL.bounds.pnodeBottomPadding);
    }

    (s.ptrs || []).forEach(p => {
      b.minX = Math.min(b.minX, p.x - SINGLY_VISUAL.bounds.pointerLeftPadding);
      b.maxX = Math.max(b.maxX, p.x + SINGLY_VISUAL.bounds.pointerRightPadding);
      b.minY = Math.min(b.minY, p.y - SINGLY_VISUAL.bounds.pointerTopPadding);
      b.maxY = Math.max(b.maxY, p.y + SINGLY_VISUAL.bounds.pointerBottomPadding);
    });

    return b;
  }

  const SinglyLayout = {
    cameraPolicy: {
      profile: 'horizontalFlow',
      fitGlobalOnStart: true,
      verticalAlign: 'auto',
      padX: null,
      padXRatio: 0.1,
      maxPadX: 96,
      padY: 84,
      safePadX: 0,
      minScale: 0.12,
      maxScale: 1.15
    },
    resolve(snapshot) {
      return snapshot.meta;
    },
    getBounds(resolved) {
      return getSinglySceneBounds(resolved);
    }
  };

  singly.getSinglySceneBounds = getSinglySceneBounds;
  singly.SinglyLayout = SinglyLayout;
})(globalThis);
