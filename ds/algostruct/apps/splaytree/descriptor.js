(function (root) {
  const AlgoStruct = (root.AlgoStruct = root.AlgoStruct || {});
  const domains = (AlgoStruct.domains = AlgoStruct.domains || {});
  const splaytree = (domains.splaytree = domains.splaytree || {});

  splaytree.descriptor = {
    id: 'splaytree',
    shortLabel: 'Splay Tree',
    fullTitle: 'Splay Tree<T> · Self-Adjusting Binary Search Tree',
    subtitle: 'Generic self-adjusting binary search tree that splays every accessed, inserted, or deleted node to the root via Zig, Zig-Zig, and Zig-Zag rotations for amortized O(log n) performance',
    drawerTitle: 'Tree Traversals',
    defaultStatus: 'Ready. Wheel or pinch to zoom, drag to pan, click a node to copy its value.',
    helpTitle: 'Splay Tree<T>',
    getLegendItems(viewOpts) {
      const structView = Boolean(viewOpts?.structView);
      return [
        { id: 'node', label: 'Node (BST Key)', swatchKind: 'dot', colorKey: 'NODE_VAL_BG' },
        { id: 'visiting', label: 'Visiting', swatchKind: 'dot', colorKey: 'VISIT' },
        { id: 'check', label: 'Comparing / Null Check', swatchKind: 'dot', colorKey: 'CHECK' },
        { id: 'new', label: 'New / Splayed Up', swatchKind: 'dot', colorKey: 'NEW' },
        { id: 'found', label: 'Found / New Root', swatchKind: 'dot', colorKey: 'FOUND' },
        { id: 'delete', label: 'Deleting', swatchKind: 'dot', colorKey: 'DELETE' },
        { id: 'pivot', label: 'Rotation Pivot', swatchKind: 'dot', colorKey: 'PIVOT' },
        { id: 'child', label: 'Child / Subtree', swatchKind: 'dot', colorKey: 'CHILD' },
        { id: 'processed', label: 'In-Order Visited', swatchKind: 'dot', colorKey: 'PROCESSED' },
        { id: 'active-path', label: 'Active Path', swatchKind: 'line', colorKey: 'PATH_EDGE' },
        { id: 'unbalanced', label: 'Splay Rotation Path', swatchKind: 'line', colorKey: 'UNBALANCED_EDGE', thick: true },
        { id: 'rot', label: 'Zig / Zig-Zig / Zig-Zag Rotation', swatchKind: 'symbol', symbol: '↻', colorKey: 'RED' },
        structView
          ? { id: 'null-ptr', label: 'Null Pointer', swatchKind: 'ptrNull' }
          : { id: 'null-link', label: 'Null Link', swatchKind: 'line', colorKey: 'PTR_BLUE' }
      ];
    },
    helpSections: [
      {
        title: 'Data Structure',
        paragraphs: [
          'A Splay Tree<T> is a self-adjusting Binary Search Tree that stores no height, balance factor, or color metadata. Every access splays the target node (or the last visited node on a miss) to the root using a sequence of Zig, Zig-Zig, and Zig-Zag rotations.',
          'Because Zig-Zig rotates the grandparent before the parent, long access paths roughly halve in depth, giving O(log n) amortized time per operation and strong temporal locality.'
        ]
      },
      {
        title: 'Operations & Complexity',
        bullets: [
          { lead: 'Insert(x):', text: 'Inserts x as a BST leaf (or locates duplicate x), then splays it to the root via Zig, Zig-Zig, and Zig-Zag steps.', complexity: 'O(log n) amort.' },
          { lead: 'Search(x):', text: 'Searches using BST ordering and splays the found node (or last accessed node if missing) to the root.', complexity: 'O(log n) amort.' },
          { lead: 'Delete(x):', text: 'Splays x to the root, removes it, splays the maximum of the left subtree to its root, and attaches the right subtree.', complexity: 'O(log n) amort.' },
          { lead: 'Min() / Max():', text: 'Walks the left or right spine and splays the extreme node to the root.', complexity: 'O(log n) amort.' },
          { lead: 'In-Order() / Clear():', text: 'Emits keys in sorted ascending order with a live sequence ribbon without mutating the tree (O(n)), or resets root = null (O(1)).', complexity: 'O(n) / O(1)' }
        ]
      },
      {
        title: 'Memory Concepts',
        bullets: [
          { lead: 'Minimal Node<T> layout:', text: 'Each node stores only its element reference and left/right child pointers — zero extra balancing metadata is required (O(n) space).' },
          { lead: 'Rotation rewiring & locality:', text: 'Zig, Zig-Zig (LL/RR), and Zig-Zag (LR/RL) rotations rewire child references while strictly preserving BST in-order ordering; recently accessed keys stay near the root.' }
        ]
      }
    ]
  };
})(globalThis);
