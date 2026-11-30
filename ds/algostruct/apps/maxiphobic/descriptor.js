(function (root) {
  const AlgoStruct = (root.AlgoStruct = root.AlgoStruct || {});
  const domains = (AlgoStruct.domains = AlgoStruct.domains || {});
  const maxiphobic = (domains.maxiphobic = domains.maxiphobic || {});

  maxiphobic.descriptor = {
    id: 'maxiphobic',
    shortLabel: 'Maxiphobic Heap',
    fullTitle: 'Maxiphobic Min-Heap · Okasaki Mergeable Heap',
    subtitle: 'Mergeable min-heap placing heaviest subtree left, with pairwise O(n) build & struct view',
    drawerTitle: 'Heap Traversals',
    defaultStatus: 'Ready. Wheel or pinch to zoom, drag to pan, hover node for weights.',
    helpTitle: 'Maxiphobic Min-Heap Algorithms & Controls',
    getLegendItems(viewOpts) {
      const structView = Boolean(viewOpts?.structView);
      const items = [
        structView
          ? { id: 'sample-struct', label: 'Val / Elem / W / L / R', swatchKind: 'maxiphobicStruct' }
          : { id: 'sample-circle', label: 'Value / Weight', swatchKind: 'maxiphobicCircle' },
        { id: 'tree1', label: 'Tree 1 (Main)', swatchKind: 'dot', color: '#B0F9B0', borderColor: '#66BB6A' },
        { id: 'tree2', label: 'Tree 2 (Merging)', swatchKind: 'dot', color: '#80DEEA', borderColor: '#0097A7' },
        { id: 'compare', label: 'Comparing / Min', swatchKind: 'dot', color: '#CE93D8', borderColor: '#8E24AA' },
        { id: 'delete', label: 'Deleting Root', swatchKind: 'dot', color: '#E53935' }
      ];

      if (!structView) {
        items.push({ id: 'empty-slot', label: 'Empty Subheap (∅, w=0)', swatchKind: 'emptySlot' });
      }

      items.push(
        { id: 'max-weight', label: 'Max Weight (Winner)', swatchKind: 'dot', color: '#E53935' },
        { id: 'queued', label: 'Outside Call / Queued', swatchKind: 'dot', color: '#E2E8F0', borderColor: '#94A3B8' },
        { id: 'unassigned', label: 'Unassigned Child', swatchKind: 'dashedLine', color: '#1976D2' },
        structView
          ? { id: 'null-ptr', label: 'Null Pointer / Empty', swatchKind: 'ptrNull' }
          : { id: 'null-link', label: 'Null Link', swatchKind: 'line', color: '#1976D2' }
      );

      return items;
    },
    helpSections: [
      {
        title: 'Maxiphobic Heap',
        paragraphs: [
          'A Maxiphobic Heap (introduced by Chris Okasaki) is a mergeable min-heap designed to keep merge paths logarithmic without strict leftist balance constraints—it avoids merging into the heaviest subtree.'
        ]
      },
      {
        title: 'Operations & Merge Rule',
        bullets: [
          { lead: 'Minimum:', text: 'Always located at the root.', complexity: 'O(1)' },
          { lead: 'Insert:', text: 'Creates a 1-node heap and merges it with the existing heap.', complexity: 'O(log n)' },
          { lead: 'Delete Min:', text: 'Removes the root and merges its left and right subtrees.', complexity: 'O(log n)' },
          {
            lead: 'Merge(H1, H2):',
            text: 'Smaller root stays on top; among remaining subtrees (H1.left, H1.right, H2), the heaviest becomes the Left child and the other two merge recursively to form the Right child.',
            complexity: 'O(log n)'
          }
        ]
      },
      {
        title: 'Build Algorithms',
        bullets: [
          { lead: 'Build Random (Sequential):', text: 'Inserts random elements one by one.', complexity: 'O(n log n)' },
          {
            lead: 'Build Bottom-Up (Pairwise):',
            text: 'Enqueues single-node heaps, repeatedly merges the front two, and appends the result.',
            complexity: 'O(n)'
          }
        ]
      },
      {
        title: 'Views & Shortcuts',
        bullets: [
          {
            lead: 'Implementation View:',
            text: 'Toggle Implementation to inspect the 4-cell memory strip (external value box, element pointer, yellow weight, cyan left/right pointers) and root pointer.'
          },
          {
            lead: 'Hover Subtree:',
            text: 'Hover any node when idle or paused to inspect its subtree weights and depth while dimming unrelated nodes.'
          }
        ]
      }
    ]
  };
})(globalThis);
