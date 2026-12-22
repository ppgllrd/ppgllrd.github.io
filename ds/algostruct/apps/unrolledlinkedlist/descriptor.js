(function (root) {
  const AlgoStruct = (root.AlgoStruct = root.AlgoStruct || {});
  const domains = (AlgoStruct.domains = AlgoStruct.domains || {});
  const ul = (domains.unrolledlinkedlist = domains.unrolledlinkedlist || {});

  const descriptor = {
    id: 'unrolledlinkedlist',
    title: 'Unrolled Linked List',
    shortLabel: 'Unrolled Linked List',
    fullTitle: 'UnrolledLinkedList<T> · Array-Chunked Linked List',
    subtitle:
      'Java-style generic UnrolledLinkedList<T> where each linked node holds a fixed-capacity array chunk, improving CPU cache locality with animated node splits, borrows, merges, and pointer-hop tracking',
    drawerTitle: 'Inspector',
    defaultStatus: 'UnrolledLinkedList ready. Click any occupied slot to load its value and index.',

    getLegendItems(_viewOpts, _theme) {
      return [
        {
          id: 'occupied',
          swatchKind: 'colorBox',
          colorKey: 'NODE_VAL_BG',
          label: 'Value object (element, size, cap, count)'
        },
        {
          id: 'ptr',
          swatchKind: 'colorBox',
          colorKey: 'NODE_PTR_BG',
          label: 'Reference cell (circle = null, arrow = non-null)'
        },
        {
          id: 'handle',
          swatchKind: 'colorBox',
          colorKey: 'HANDLE_BG',
          label: 'List handle reference (list)'
        },
        {
          id: 'active',
          swatchKind: 'colorBox',
          colorKey: 'WARM_CELL_BG',
          label: 'Active / shifted / split slot'
        },
        {
          id: 'found',
          swatchKind: 'colorBox',
          colorKey: 'NODE_VAL_BG',
          borderColorKey: 'GREEN',
          label: 'Inserted or found element'
        },
        {
          id: 'delete',
          swatchKind: 'colorBox',
          colorKey: 'EMPTY_FILL',
          borderColorKey: 'RED',
          label: 'Removed element or merged chunk'
        }
      ];
    },

    helpTitle: 'UnrolledLinkedList<T>',
    helpSections: [
      {
        title: 'Data Structure',
        paragraphs: [
          'An UnrolledLinkedList<T> stores a sequence of elements in a singly linked chain of chunk nodes (Node<T>). Instead of holding a single value per heap allocation, each node stores a small fixed-capacity array T[] elements, a count field tracking how many slots are occupied, and a next reference to the following chunk.',
          'Because elements inside a chunk live contiguously in memory, CPU prefetching and cache lines read multiple elements per pointer chase, dramatically reducing cache misses and pointer overhead compared to a standard LinkedList<T>.'
        ]
      },
      {
        title: 'Operations & Complexity',
        bullets: [
          {
            lead: 'get(index):',
            text: 'Skips whole chunks by subtracting node.count until reaching the target node, then reads elements[localIndex] directly in O(1).',
            complexity: 'O(n / K)'
          },
          {
            lead: 'add(index, val) / prepend / append:',
            text: 'Shifts elements locally within the chunk when space exists. If the chunk is full (count == K), it splits at mid = ⌈K/2⌉ into two balanced half-full nodes and inserts into the appropriate half.',
            complexity: 'O(n / K + K)'
          },
          {
            lead: 'remove(index):',
            text: 'Removes the slot and shifts remaining items inside the chunk. If count falls below ⌈K/2⌉, it either borrows one element from an adjacent chunk or merges two adjacent chunks and frees the extra node for GC.',
            complexity: 'O(n / K + K)'
          },
          {
            lead: 'indexOf(val):',
            text: 'Scans chunks sequentially with contiguous inner array loops — far fewer pointer dereferences than node-by-node traversal.',
            complexity: 'O(n)'
          },
          {
            lead: 'iterator():',
            text: 'Yields elements in order across each contiguous chunk array, maximizing CPU cache locality.',
            complexity: 'O(n)'
          }
        ]
      },
      {
        title: 'Memory Concepts',
        bullets: [
          {
            lead: 'Chunk Capacity K:',
            text: 'Choosing K = 4 or K = 6 keeps this diagram readable. In production systems (e.g., B-tree-like ropes or V8/Rust chunked lists), K is typically sized so one Node<T> fits neatly inside a 64-byte CPU cache line (or a small multiple such as 256 bytes–4 KB).'
          },
          {
            lead: 'Half-Full Invariant:',
            text: 'Keeping every node (except a sole node) at least ⌈K/2⌉ full guarantees at least ~50% memory utilization and bounds the number of nodes to O(n / K), cutting per-element pointer overhead by up to K× compared to a classic linked list.'
          }
        ]
      }
    ]
  };

  ul.descriptor = descriptor;
})(globalThis);
