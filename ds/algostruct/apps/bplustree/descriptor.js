(function (root) {
  const AlgoStruct = (root.AlgoStruct = root.AlgoStruct || {});
  const domains = (AlgoStruct.domains = AlgoStruct.domains || {});
  const domain = (domains.bplustree = domains.bplustree || {});

  const descriptor = {
    id: 'bplustree',
    title: 'B+ Tree<T>',
    shortLabel: 'B+ Tree',
    fullTitle: 'B+ Tree<T> · Balanced Multi-Way Index',
    subtitle: 'Generic B+ Tree<T> storing ordered unique comparable elements, with linked leaves, copy-up/push-up splits, sibling borrow/merge, and range scans',
    drawerTitle: 'Tree Traversals',
    defaultStatus: 'Ready. Click any key to copy it, or try Split, Cascade, Borrow, Merge & Range.',
    helpTitle: 'B+ Tree<T>',
    getLegendItems(viewOpts) {
      const structView = Boolean(viewOpts?.structView);
      return [
        { id: 'internal', label: structView ? 'IndexNode<T> (c0, e0, c1, ...)' : 'Internal Index Node (separators)', swatchKind: 'dot', colorKey: 'SECONDARY_FILL' },
        { id: 'leaf', label: structView ? 'LeafNode<T> (e0..ek, next)' : 'Leaf Node (stored elements)', swatchKind: 'dot', colorKey: 'NODE_VAL_BG' },
        { id: 'visit', label: 'Traversing / Comparing', swatchKind: 'dot', colorKey: 'VISIT' },
        { id: 'new', label: 'Inserted / Received Key', swatchKind: 'dot', colorKey: 'NEW' },
        { id: 'found', label: 'Found / Range Match', swatchKind: 'dot', colorKey: 'FOUND' },
        { id: 'overflow', label: 'Node Overflow (Split)', swatchKind: 'dot', colorKey: 'PIVOT' },
        { id: 'promoted', label: 'Copy-up / Push-up Separator', swatchKind: 'dot', colorKey: 'CHECK' },
        { id: 'split-child', label: 'Split / Merged Node', swatchKind: 'dot', colorKey: 'CHILD' },
        { id: 'underflow', label: 'Underflow / Deleting', swatchKind: 'dot', colorKey: 'DELETE' },
        { id: 'active-path', label: 'Active Search / Iterator Path', swatchKind: 'line', colorKey: 'PATH_EDGE' },
        { id: 'link', label: 'Child / Leaf Next Pointer', swatchKind: 'line', colorKey: 'PTR_BLUE' }
      ];
    },
    helpSections: [
      {
        title: 'Data Structure',
        paragraphs: [
          'A B+ Tree<T> is a self-balancing multi-way search tree storing generic ordered unique comparable elements.',
          'All actual records reside in the leaf level, linked left-to-right via next pointers for fast sequential scans. Internal nodes store separator (guide) keys only: keys in child i are < kᵢ, and keys in child i+1 are ≥ kᵢ.'
        ]
      },
      {
        title: 'Operations & Complexity',
        bullets: [
          {
            lead: 'Search(x):',
            text: 'Routes down internal index nodes comparing x against separator keys until reaching the single leaf that may contain x.',
            complexity: 'O(log_m n)'
          },
          {
            lead: 'Insert(x):',
            text: 'Inserts into the target leaf. On leaf overflow (keys > m−1), splits the leaf and copies the right leaf’s first key up into the parent (copy-up). Internal splits push the median key up without duplicating it (push-up).',
            complexity: 'O(log_m n)'
          },
          {
            lead: 'Delete(x):',
            text: 'Removes x from its leaf, refreshes internal separators if needed, and resolves underflow (< ⌈m/2⌉−1 keys) by borrowing from a sibling or merging siblings and relinking leaf next pointers.',
            complexity: 'O(log_m n)'
          },
          {
            lead: 'Range(lo, hi) / Iterator:',
            text: 'Descends to the leaf for lo (or the leftmost leaf for Iterator), then walks horizontal leaf next pointers emitting elements in ascending order.',
            complexity: 'O(log_m n + k)'
          },
          {
            lead: 'Order (m = 3 / 4 / 5) & Demos:',
            text: 'Switch tree order dynamically to observe different branching factors and node capacities, or run Split, Cascade, Borrow, Merge, and Range demos.',
            complexity: 'O(n log_m n)'
          }
        ]
      },
      {
        title: 'Memory Concepts',
        bullets: [
          {
            lead: 'Internal vs. Leaf struct layout:',
            text: 'In Implementation view, internal nodes store interleaved child pointers (cyan) and element references (purple) pointing to external separator boxes. Leaf nodes store element references plus a trailing cyan next pointer linking sequential leaves.'
          },
          {
            lead: 'Copy-up vs. Push-up:',
            text: 'Because every element must live at the leaf level, splitting a leaf copies the separator into the parent while keeping it in the right leaf. Splitting an internal node moves its median key strictly upward.'
          }
        ]
      }
    ]
  };

  domain.descriptor = descriptor;
})(globalThis);
