(function (root) {
  const AlgoStruct = (root.AlgoStruct = root.AlgoStruct || {});
  const domains = (AlgoStruct.domains = AlgoStruct.domains || {});
  const st = (domains.segmenttree = domains.segmenttree || {});

  st.descriptor = {
    id: 'segmenttree',
    shortLabel: 'Segment Tree',
    fullTitle: 'Segment Tree · Range Query & Point Update',
    subtitle: 'Array-backed binary segment tree supporting Sum, Min, and Max range queries over [L, R], O(log n) point updates, recursive interval decomposition, and synchronized tree + A[] / tree[] mapping',
    drawerTitle: 'Segment Tree Inspector',
    defaultStatus: 'Ready. Click any A[i] cell or tree node to fill Index/Range, drag to pan, scroll to zoom.',
    helpTitle: 'Segment Tree',
    getLegendItems() {
      return [
        { id: 'default', label: 'Node / A[i] Value', swatchKind: 'colorBox', colorKey: 'NODE_VAL_BG' },
        { id: 'visiting', label: 'Partial Overlap (Split)', swatchKind: 'colorBox', colorKey: 'SECONDARY_FILL' },
        { id: 'covered', label: 'Totally Covered (Included)', swatchKind: 'colorBox', colorKey: 'FOUND' },
        { id: 'combining', label: 'Combining Children', swatchKind: 'colorBox', colorKey: 'CHECK' },
        { id: 'updated', label: 'Updated / Recomputed', swatchKind: 'colorBox', colorKey: 'UPDATE_BG' },
        { id: 'disjoint', label: 'Disjoint (Pruned)', swatchKind: 'colorBox', colorKey: 'INACTIVE_FILL' },
        { id: 'in-range', label: 'Queried A[L..R] Slot', swatchKind: 'colorBox', colorKey: 'WARM_CELL_BG' },
        { id: 'op-tag', label: 'Aggregate Operation Pill', swatchKind: 'colorBox', colorKey: 'HANDLE_BG' },
        { id: 'edge-active', label: 'Active Recursion Path', swatchKind: 'line', colorKey: 'PATH_EDGE' },
        { id: 'edge', label: 'Parent → Child Link', swatchKind: 'line', colorKey: 'PTR_BLUE' }
      ];
    },
    helpSections: [
      {
        title: 'Data Structure',
        paragraphs: [
          'A Segment Tree stores a binary decomposition of an array A[0..n−1] where each node covers a contiguous interval [l, r] and caches an associative aggregate (Sum, Min, or Max) over that range.',
          'Internal node p splits [l, r] at mid = ⌊(l + r) / 2⌋ into left child 2p covering [l, mid] and right child 2p + 1 covering [mid + 1, r], using at most 4n array slots (toggle tree[] to inspect the 1-based layout).'
        ]
      },
      {
        title: 'Operations & Complexity',
        bullets: [
          {
            lead: 'Build(A):',
            text: 'Fills leaves from A[i] and computes each internal node bottom-up from its two children.',
            complexity: 'O(n)'
          },
          {
            lead: 'Query(L, R):',
            text: 'Recursively prunes disjoint nodes (identity 0 / +∞ / −∞), takes totally covered nodes directly, and combines partial overlaps.',
            complexity: 'O(log n)'
          },
          {
            lead: 'Update(i, v):',
            text: 'Descends to leaf [i, i], writes A[i] = v, and recomputes every ancestor on the path back to the root.',
            complexity: 'O(log n)'
          },
          {
            lead: 'Op (Sum / Min / Max):',
            text: 'Switches the associative merge operation and rebuilds the tree in place.',
            complexity: 'O(n)'
          }
        ]
      },
      {
        title: 'Memory Concepts',
        bullets: [
          {
            lead: '1-based array indexing (tree[1..]):',
            text: 'Node p stores children at 2p and 2p + 1 without explicit child pointers; gaps can remain unused when n is not a power of 2.'
          },
          {
            lead: 'Space trade-off:',
            text: 'Requires O(n) contiguous memory (bounded by 2 · 2^⌈log₂ n⌉ ≤ 4n) to achieve logarithmic range queries and updates.'
          }
        ]
      }
    ]
  };
})(globalThis);
