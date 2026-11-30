(function (root) {
  const AlgoStruct = (root.AlgoStruct = root.AlgoStruct || {});
  const domains = (AlgoStruct.domains = AlgoStruct.domains || {});
  const leftist = (domains.leftist = domains.leftist || {});

  leftist.descriptor = {
    id: 'leftist',
    shortLabel: 'Leftist Heap',
    fullTitle: 'Weight-Biased Leftist Min-Heap · Crane / Tarjan Mergeable Heap',
    subtitle: 'Right-spine recursive merge with weight-biased child swap, O(n) pairwise build & struct view',
    drawerTitle: 'Heap Traversals',
    defaultStatus: 'Ready. Wheel or pinch to zoom, drag to pan, hover node for weights.',
    helpTitle: 'Weight-Biased Leftist Min-Heap · Algorithms & Controls',
    getLegendItems(viewOpts) {
      const structView = Boolean(viewOpts?.structView);
      const items = [
        structView
          ? { id: 'sample-struct', label: 'Val / Elem / W / L / R', swatchKind: 'maxiphobicStruct' }
          : { id: 'sample-circle', label: 'Value / Weight', swatchKind: 'maxiphobicCircle' },
        { id: 'tree1', label: 'Tree 1 (Main)', swatchKind: 'dot', color: '#B0F9B0', borderColor: '#66BB6A' },
        { id: 'tree2', label: 'Tree 2 (Merging)', swatchKind: 'dot', color: '#80DEEA', borderColor: '#0097A7' },
        { id: 'compare', label: 'Comparing / Min', swatchKind: 'dot', color: '#CE93D8', borderColor: '#8E24AA' },
        { id: 'delete', label: 'Deleting Root', swatchKind: 'dot', color: '#E53935' },
        { id: 'right-spine', label: 'Right-Spine Merge Path', swatchKind: 'line', color: '#8E24AA' }
      ];

      if (!structView) {
        items.push({ id: 'empty-slot', label: 'Empty Subheap (∅, w=0)', swatchKind: 'emptySlot' });
      }

      items.push(
        { id: 'violation-weight', label: 'Heavy R / Violation Null', swatchKind: 'dot', color: '#E53935' },
        { id: 'swap-arrows', label: 'Swap Left ↔ Right', swatchKind: 'symbol', symbol: '⇄', color: '#F59E0B' },
        { id: 'queued', label: 'Outside Call / Queued', swatchKind: 'dot', color: '#E2E8F0', borderColor: '#94A3B8' },
        { id: 'unassigned', label: 'Unassigned Right Child', swatchKind: 'dashedLine', color: '#1976D2' },
        structView
          ? { id: 'null-ptr', label: 'Null Pointer / Empty', swatchKind: 'ptrNull' }
          : { id: 'null-link', label: 'Null Link', swatchKind: 'line', color: '#1976D2' }
      );

      return items;
    },
    helpSections: [
      {
        title: 'Weight-Biased Leftist Heap',
        paragraphs: [
          'A Weight-Biased Leftist Heap (WBLT) maintains the min-heap ordering plus the weight-biased leftist property: at every node, weight(left) >= weight(right). Because the heavier subtree always stays on the left, the right spine has at most log2(n + 1) nodes.'
        ]
      },
      {
        title: 'Operations & Merge Rule',
        bullets: [
          { lead: 'Minimum:', text: 'Returns the root element directly.', complexity: 'O(1)' },
          { lead: 'Insert:', text: 'Creates a single-node heap and merges it down the right spine.', complexity: 'O(log n)' },
          { lead: 'Delete Min:', text: 'Removes the root and merges its Left and Right subtrees.', complexity: 'O(log n)' },
          {
            lead: 'Merge(H1, H2):',
            text: 'Keeps the smaller root on top, recursively merges its Right child with the other heap along the right spine, then swaps Left ↔ Right whenever weight(left) < weight(right).',
            complexity: 'O(log n)'
          }
        ]
      },
      {
        title: 'Build Algorithms',
        bullets: [
          { lead: 'Build Random (Sequential):', text: 'Inserts random elements sequentially.', complexity: 'O(n log n)' },
          {
            lead: 'Build Bottom-Up (Pairwise):',
            text: 'Starts with 1-node heaps in a queue, repeatedly merges the front two, and re-enqueues the result.',
            complexity: 'O(n)'
          }
        ]
      },
      {
        title: 'Views & Interaction',
        bullets: [
          {
            lead: 'Implementation View:',
            text: 'Toggle Implementation to inspect the 4-cell memory strip (external value box, element pointer, yellow weight, cyan left/right pointers) and root pointer.'
          },
          {
            lead: 'Hover Subtree:',
            text: 'Hover any node when idle or paused to inspect its Left/Right weights, leftist check status, and depth.'
          }
        ]
      }
    ]
  };
})(globalThis);
