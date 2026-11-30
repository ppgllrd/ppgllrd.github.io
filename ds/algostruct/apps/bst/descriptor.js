(function (root) {
  const AlgoStruct = (root.AlgoStruct = root.AlgoStruct || {});
  const domains = (AlgoStruct.domains = AlgoStruct.domains || {});
  const bst = (domains.bst = domains.bst || {});

  bst.descriptor = {
    id: 'bst',
    shortLabel: 'BST',
    fullTitle: 'Binary Search Tree (BST)',
    subtitle: 'Unbalanced binary search tree with recursive search, successor deletion, In-Order ribbon & memory view',
    drawerTitle: 'BST Traversals',
    helpTitle: 'Binary Search Tree (BST) · Guide & Shortcuts',
    defaultStatus: 'Ready. Enter a value or click Random / Skewed O(n).',
    getLegendItems(viewOpts) {
      const items = [
        { id: 'default', label: 'Node', swatchKind: 'bstCircle', colorKey: 'DEFAULT', strokeKey: 'STROKE' },
        { id: 'visit', label: 'Comparing / Path', swatchKind: 'bstCircle', colorKey: 'VISIT', strokeKey: 'VISIT' },
        { id: 'pivot', label: 'Found / Pivot', swatchKind: 'bstCircle', colorKey: 'PIVOT', strokeKey: 'PIVOT' },
        { id: 'new', label: 'Inserted Node', swatchKind: 'bstCircle', colorKey: 'NEW', strokeKey: 'NEW' },
        { id: 'found', label: 'Found / Successor', swatchKind: 'bstCircle', colorKey: 'FOUND', strokeKey: 'FOUND' },
        { id: 'processed', label: 'In-Order Visited', swatchKind: 'bstCircle', colorKey: 'PROCESSED', strokeKey: 'PROCESSED' },
        { id: 'delete', label: 'Deleted Node', swatchKind: 'bstCircle', colorKey: 'DELETE', strokeKey: 'DELETE' }
      ];
      if (viewOpts?.showDepthHeight) {
        items.push({ id: 'dh', label: 'Depth (d) / Height (h)', swatchKind: 'depthHeight' });
      }
      if (viewOpts?.structView) {
        items.push({ id: 'struct', label: 'Node Struct [elem|left|right]', swatchKind: 'bstStruct' });
      }
      return items;
    },
    helpSections: [
      {
        title: 'BST Invariant',
        bullets: [
          'For every node x, all keys in x.left are strictly less than x.value, and all keys in x.right are strictly greater than x.value.',
          'Unlike AVL trees, a standard BST performs no rotations—sorted insertions degenerate into a Skewed O(n) linked chain.'
        ]
      },
      {
        title: 'Operations & Complexity',
        bullets: [
          'Insert / Search / Delete / Min / Max: O(h), where h is the tree height (O(log n) when balanced, O(n) when skewed).',
          'Two-child deletion replaces the removed key with its In-Order Successor (minimum of the right subtree).',
          'In-Order Traversal visits Left -> Node -> Right, producing keys in sorted ascending order with a live sequence ribbon.'
        ]
      },
      {
        title: 'Interactive Controls & Shortcuts',
        bullets: [
          'Hover any node to highlight its subtree and inspect Depth (d) and Height (h); click a node to copy its value.',
          'Shortcuts: Space = Pause/Resume, Left/Right Arrows = Step Backward/Forward, Ctrl/Cmd+Z = Undo.'
        ]
      }
    ]
  };
})(globalThis);
