(function (root) {
  const AlgoStruct = (root.AlgoStruct = root.AlgoStruct || {});
  const domains = (AlgoStruct.domains = AlgoStruct.domains || {});
  const sl = (domains.skiplist = domains.skiplist || {});

  sl.descriptor = {
    id: 'skiplist',
    title: 'Skip List<T>',
    shortLabel: 'Skip List',
    fullTitle: 'Skip List<T> · Probabilistic Express-Lane List',
    subtitle: 'Generic ordered Skip List<T> implemented in Java style with Node<T>[] next pointer arrays, animated coin-flip tower heights, update[] linking, range scans, and memory struct view',
    drawerTitle: 'Skip List Levels',
    defaultStatus: 'Ready. Click any element to copy it, or try Express Search, Promote, Drop & Range Demo.',
    helpTitle: 'Skip List<T>',
    getLegendItems(viewOpts) {
      const structView = Boolean(viewOpts?.structView);
      return [
        { id: 'head', label: structView ? 'head.next[] Sentinel Array' : 'HEAD Sentinel Tower', swatchKind: 'dot', colorKey: 'SECONDARY_FILL' },
        { id: 'node', label: structView ? 'Node<T> elem / next[]' : 'Node Tower Element', swatchKind: 'dot', colorKey: 'NODE_VAL_BG' },
        { id: 'visit', label: 'Comparing / Advancing', swatchKind: 'dot', colorKey: 'VISIT' },
        { id: 'new', label: 'Inserted Node / Link', swatchKind: 'dot', colorKey: 'NEW' },
        { id: 'found', label: 'Found / Range Match', swatchKind: 'dot', colorKey: 'FOUND' },
        { id: 'check', label: 'update[i] Predecessor / Relink', swatchKind: 'dot', colorKey: 'CHECK' },
        { id: 'pivot', label: 'Value > Target (Drop Down)', swatchKind: 'dot', colorKey: 'PIVOT' },
        { id: 'delete', label: 'Deleting / Unlinking', swatchKind: 'dot', colorKey: 'DELETE' },
        { id: 'active-path', label: 'Active Stair-Step Path', swatchKind: 'line', colorKey: 'PATH_EDGE' },
        { id: 'link', label: 'next[i] Pointer', swatchKind: 'line', colorKey: 'PTR_BLUE' }
      ];
    },
    helpSections: [
      {
        title: 'Data Structure',
        paragraphs: [
          'A Skip List<T> stores generic ordered unique comparable elements in a sorted base linked list (L0) augmented with probabilistic express lanes (L1, L2, ...).',
          'Each node holds its element reference alongside a Java-style pointer array Node<T>[] next whose length determines the node’s tower height. A sentinel head node spans all active levels.'
        ]
      },
      {
        title: 'Operations & Complexity',
        bullets: [
          { lead: 'Search(x):', text: 'Starts at the highest active level of head, advancing horizontally while next[i].elem < x and dropping one level otherwise.', complexity: 'O(log n) exp.' },
          { lead: 'Insert(x):', text: 'Records predecessor references in update[i] while descending, flips a biased coin (p = 0.5 or 0.25) to pick tower height (or uses Manual Height), and splices next[i] pointers.', complexity: 'O(log n) exp.' },
          { lead: 'Delete(x):', text: 'Locates x using update[i], bypasses x on each level from top to L0, and lowers the active level if upper lanes become empty.', complexity: 'O(log n) exp.' },
          { lead: 'Min / Max / Iterator:', text: 'Min reads head.next[0] in O(1); Max drops right to the tail; Iterator scans L0 directly emitting elements one by one.', complexity: 'O(1) / O(log n) / O(n)' },
          { lead: 'Range(lo, hi):', text: 'Uses express lanes to jump directly to lo, then scans base level L0 sequentially until exceeding hi.', complexity: 'O(log n + k) exp.' }
        ]
      },
      {
        title: 'Memory Concepts',
        bullets: [
          { lead: 'Java Node<T>[] next layout:', text: 'In Implementation view, each tower displays its vertical array of cyan next[i] pointer slots above an external green value box, plus a top header showing active level and size.' },
          { lead: 'Expected space:', text: 'With promotion probability p = 0.5, the expected number of forward pointers per node is 1 / (1 − p) = 2, providing balanced-tree speed without rotations.' }
        ]
      }
    ]
  };
})(globalThis);
