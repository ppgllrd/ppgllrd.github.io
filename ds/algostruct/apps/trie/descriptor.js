(function (root) {
  const AlgoStruct = (root.AlgoStruct = root.AlgoStruct || {});
  const domains = (AlgoStruct.domains = AlgoStruct.domains || {});
  const trie = (domains.trie = domains.trie || {});

  trie.descriptor = {
    id: 'trie',
    shortLabel: 'Trie',
    fullTitle: 'Trie · Prefix Tree',
    subtitle: 'Alphabetical prefix tree for lowercase words with animated character descent, end-of-word markers, prefix autocomplete, longest prefix match, pruning deletion, and struct view',
    drawerTitle: 'Trie Words',
    helpTitle: 'Trie (Prefix Tree)',
    defaultStatus: 'Ready. Enter lowercase word(s) or click a node to load its prefix.',
    getLegendItems(viewOpts) {
      return [
        viewOpts?.structView
          ? { id: 'struct', label: 'Node Struct [isEnd | children]', swatchKind: 'colorBox', colorKey: 'STRUCT_ELEM_PTR_BG' }
          : { id: 'prefix-node', label: 'Prefix Node (isEnd = false)', swatchKind: 'dot', colorKey: 'NODE_PTR_BG' },
        { id: 'word-node', label: 'End-of-Word Node (isEnd = true)', swatchKind: 'dot', colorKey: 'NODE_VAL_BG', borderColorKey: 'GREEN' },
        { id: 'new', label: 'Inserted / Marked End', swatchKind: 'dot', colorKey: 'NEW' },
        { id: 'visiting', label: 'Visiting', swatchKind: 'dot', colorKey: 'VISIT' },
        { id: 'found', label: 'Found / Match', swatchKind: 'dot', colorKey: 'FOUND' },
        { id: 'pivot', label: 'Prefix Only / Stop Prune', swatchKind: 'dot', colorKey: 'PIVOT' },
        { id: 'delete', label: 'Unmarking / Pruning', swatchKind: 'dot', colorKey: 'DELETE' },
        { id: 'processed', label: 'Collected Word', swatchKind: 'dot', colorKey: 'PROCESSED' },
        { id: 'active-path', label: 'Active Prefix Path', swatchKind: 'line', colorKey: 'PATH_EDGE' }
      ];
    },
    helpSections: [
      {
        title: 'Data Structure',
        paragraphs: [
          'A Trie (Prefix Tree) stores strings by sharing common prefixes from a single root node (∅). Every step down an edge appends one character, so all descendants of a node share the same prefix.',
          'Each node tracks a boolean end-of-word flag (isEnd) distinguishing complete stored words (such as "do" or "car") from intermediate prefixes (such as "ca" or "dov").'
        ]
      },
      {
        title: 'Operations & Complexity',
        bullets: [
          { lead: 'Insert(w) / Search(w):', text: 'Follows or allocates one edge per character of length m; Search requires isEnd = true at the final node.', complexity: 'O(m)' },
          { lead: 'StartsWith(p):', text: 'Descends along prefix p and runs an alphabetical DFS over its subtree to collect matching words.', complexity: 'O(|p| + k)' },
          { lead: 'LongestPrefix(w):', text: 'Walks along w tracking the deepest node with isEnd = true.', complexity: 'O(m)' },
          { lead: 'Delete(w):', text: 'Locates w without modifying the tree, unmarks isEnd = false, then prunes unused leaf nodes bottom-up until reaching a shared branch or another word.', complexity: 'O(m)' },
          { lead: 'Words (DFS):', text: 'Traverses children in alphabetical order to emit all stored words sorted lexicographically.', complexity: 'O(total chars)' }
        ]
      },
      {
        title: 'Memory Concepts',
        bullets: [
          { lead: 'Node layout:', text: 'In Implementation view each node holds its boolean isEnd cell (T/F) alongside child pointer slots indexed by character (a–z).' },
          { lead: 'Prefix compression & pruning (×):', text: 'Shared prefixes reuse the same chain of nodes, and deletion reclaims only dead suffix nodes that have no remaining children and are not words themselves.' }
        ]
      }
    ]
  };
})(globalThis);
