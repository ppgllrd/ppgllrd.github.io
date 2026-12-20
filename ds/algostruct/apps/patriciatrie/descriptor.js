(function (root) {
  const AlgoStruct = (root.AlgoStruct = root.AlgoStruct || {});
  const domains = (AlgoStruct.domains = AlgoStruct.domains || {});
  const pt = (domains.patriciatrie = domains.patriciatrie || {});

  pt.descriptor = {
    id: 'patriciatrie',
    shortLabel: 'Patricia Trie',
    fullTitle: 'Patricia Trie · Compressed Radix Prefix Tree',
    subtitle: 'Space-optimized compressed trie collapsing single-child chains into multi-character edges, with animated edge splits, merge-on-delete compression, prefix autocomplete, and struct view',
    drawerTitle: 'Dictionary Words',
    helpTitle: 'Patricia Trie (Radix Tree)',
    defaultStatus: 'Ready. Enter lowercase word(s) or click a node to copy its full prefix.',
    getLegendItems(viewOpts) {
      return [
        viewOpts?.structView
          ? { id: 'struct', label: 'Node Struct [isEnd | label | children]', swatchKind: 'colorBox', colorKey: 'STRUCT_ELEM_PTR_BG' }
          : { id: 'prefix-node', label: 'Compressed Prefix Node (isEnd = false)', swatchKind: 'dot', colorKey: 'NODE_PTR_BG' },
        { id: 'word-node', label: 'End-of-Word Node (isEnd = true)', swatchKind: 'dot', colorKey: 'NODE_VAL_BG', borderColorKey: 'GREEN' },
        { id: 'new', label: 'Inserted / Marked End', swatchKind: 'dot', colorKey: 'NEW' },
        { id: 'visiting', label: 'Visiting', swatchKind: 'dot', colorKey: 'VISIT' },
        { id: 'found', label: 'Found / Prefix Match', swatchKind: 'dot', colorKey: 'FOUND' },
        { id: 'pivot', label: 'Partial Match (Edge Split)', swatchKind: 'dot', colorKey: 'PIVOT' },
        { id: 'check', label: 'Split / Merged Edge', swatchKind: 'dot', colorKey: 'CHECK' },
        { id: 'delete', label: 'Unmarking / Pruning', swatchKind: 'dot', colorKey: 'DELETE' },
        { id: 'processed', label: 'Collected Word', swatchKind: 'dot', colorKey: 'PROCESSED' },
        { id: 'active-path', label: 'Active Prefix Path', swatchKind: 'line', colorKey: 'PATH_EDGE' }
      ];
    },
    helpSections: [
      {
        title: 'Data Structure',
        paragraphs: [
          'A Patricia Trie (compressed Radix Tree) is a space-optimized prefix tree that collapses every chain of non-word single-child nodes into a single multi-character edge label.',
          'Every non-root internal node that does not terminate a stored word (isEnd = false) has at least two outgoing branches, drastically reducing node count and pointer overhead compared to a standard Trie.'
        ]
      },
      {
        title: 'Operations & Complexity',
        bullets: [
          { lead: 'Insert(w):', text: 'Matches edge prefixes along w. On a partial mismatch inside an edge, splits that edge at the longest common prefix and branches for the new suffix.', complexity: 'O(|w|)' },
          { lead: 'Search(w):', text: 'Follows compressed edge labels matching w completely; succeeds only if the entire word is consumed at a node with isEnd = true.', complexity: 'O(|w|)' },
          { lead: 'StartsWith(p):', text: 'Descends along prefix p (even stopping mid-edge inside a compressed label) and collects all descendant words in alphabetical order.', complexity: 'O(|p| + k)' },
          { lead: 'LongestPrefix(w):', text: 'Walks matching edges along w while tracking the deepest stored word encountered.', complexity: 'O(|w|)' },
          { lead: 'Delete(w):', text: 'Unmarks isEnd = false, prunes empty leaf edges, and merges any resulting non-word node with a single remaining child back into one compressed edge.', complexity: 'O(|w|)' },
          { lead: 'Words (DFS):', text: 'Visits all children alphabetically, emitting each stored word one by one into the bottom ribbon.', complexity: 'O(total chars)' }
        ]
      },
      {
        title: 'Memory Concepts',
        bullets: [
          { lead: 'Node layout:', text: 'In Implementation view each node holds its boolean isEnd cell (T/F), its compressed substring label, and outgoing child pointers indexed by the label’s first character.' },
          { lead: 'Edge compression:', text: 'Unlike a plain Trie storing one node per letter, the total number of nodes in a Patricia Trie storing n words is strictly bounded by 2n − 1 (plus root), even for very long shared prefixes.' }
        ]
      }
    ]
  };
})(globalThis);
