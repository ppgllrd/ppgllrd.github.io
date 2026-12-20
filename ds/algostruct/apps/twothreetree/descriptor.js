(function (root) {
  const AlgoStruct = (root.AlgoStruct = root.AlgoStruct || {});
  const domains = (AlgoStruct.domains = AlgoStruct.domains || {});
  const domain = (domains.twothreetree = domains.twothreetree || {});

  const descriptor = {
    id: 'twothreetree',
    title: '2-3 Tree<T>',
    shortLabel: '2-3 Tree',
    fullTitle: '2-3 Tree<T> · Balanced Multi-Way Search Tree',
    subtitle: 'Generic perfectly balanced search tree with 2-nodes and 3-nodes, animated 4-node splits, sibling borrows, merges, and all leaves at identical depth',
    drawerTitle: 'Tree Traversals',
    defaultStatus: 'Ready. Click any key to copy it, or try Split, Cascade, Borrow, Merge & Collapse.',
    helpTitle: '2-3 Tree<T>',
    getLegendItems(viewOpts) {
      const structView = Boolean(viewOpts?.structView);
      return [
        { id: 'normal', label: structView ? 'Node23<T> (k0/k1, c0..c2)' : '2-node [k₀] / 3-node [k₀|k₁]', swatchKind: 'dot', colorKey: 'NODE_VAL_BG' },
        { id: 'visit', label: 'Traversing / Comparing', swatchKind: 'dot', colorKey: 'VISIT' },
        { id: 'new', label: 'Inserted / Received Key', swatchKind: 'dot', colorKey: 'NEW' },
        { id: 'found', label: 'Found Key', swatchKind: 'dot', colorKey: 'FOUND' },
        { id: 'overflow', label: '4-node Overflow (Split)', swatchKind: 'dot', colorKey: 'PIVOT' },
        { id: 'promoted', label: 'Promoted / Dropped Key', swatchKind: 'dot', colorKey: 'CHECK' },
        { id: 'split-child', label: 'Split / Merged Child', swatchKind: 'dot', colorKey: 'CHILD' },
        { id: 'underflow', label: 'Underflow / Deleting', swatchKind: 'dot', colorKey: 'DELETE' },
        { id: 'active-path', label: 'Active Search Path', swatchKind: 'line', colorKey: 'PATH_EDGE' },
        { id: 'link', label: 'Child Pointer Link', swatchKind: 'line', colorKey: 'PTR_BLUE' }
      ];
    },
    helpSections: [
      {
        title: 'Data Structure',
        paragraphs: [
          'A 2-3 Tree<T> is a perfectly balanced multi-way search tree storing sorted unique comparable keys. Every internal node is either a 2-node (1 key, 2 children) or a 3-node (2 keys, 3 children).',
          'All leaf nodes lie at the exact same depth, strictly guaranteeing logarithmic height h = O(log n) without needing rotation balance factors.'
        ]
      },
      {
        title: 'Operations & Complexity',
        bullets: [
          {
            lead: 'Search(x):',
            text: 'Compares x against k₀ (and k₁ in 3-nodes) to follow branch L, M, or R down to a leaf.',
            complexity: 'O(log n)'
          },
          {
            lead: 'Insert(x):',
            text: 'Inserts into the target leaf. If a temporary 4-node forms, splits it into two 2-nodes and promotes the median key upward (creating a new root if needed).',
            complexity: 'O(log n)'
          },
          {
            lead: 'Delete(x):',
            text: 'Swaps internal keys with their inorder successor in a leaf. Resolves empty-leaf underflow bottom-up via sibling borrow (3-node neighbor) or merge (2-node neighbor), collapsing the root if emptied.',
            complexity: 'O(log n)'
          },
          {
            lead: 'Min / Max / InOrder:',
            text: 'Follows leftmost or rightmost pointers to find extrema (O(log n)), or performs recursive multi-way in-order traversal displaying the sorted sequence ribbon (O(n)).',
            complexity: 'O(log n) / O(n)'
          },
          {
            lead: 'Presets / Build Random / Clear:',
            text: 'Demonstrates leaf split, cascading root split, sibling borrow, sibling merge, and root collapse, or generates a random 12-key 2-3 tree.',
            complexity: 'O(log n) / O(n log n) / O(1)'
          }
        ]
      },
      {
        title: 'Memory Concepts',
        bullets: [
          {
            lead: 'Node23<T> layout:',
            text: 'In Implementation view, each node stores 3 child pointers (c0, c1, c2 in cyan) interleaved with 2 purple element references (e0, e1) pointing down to external green value boxes with red text below the node; unused element references in 2-nodes show a purple null dot.'
          },
          {
            lead: 'Bottom-up height changes:',
            text: 'Unlike BST/AVL trees that grow at the leaves, a 2-3 tree grows and shrinks only at the root, keeping every leaf perfectly level across all mutations.'
          }
        ]
      }
    ]
  };

  domain.descriptor = descriptor;
})(globalThis);
