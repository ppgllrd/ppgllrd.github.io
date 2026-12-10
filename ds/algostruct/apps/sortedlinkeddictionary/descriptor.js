(function (root) {
  const AlgoStruct = (root.AlgoStruct = root.AlgoStruct || {});
  const domains = (AlgoStruct.domains = AlgoStruct.domains || {});
  const domain = (domains.sortedlinkeddictionary = domains.sortedlinkeddictionary || {});

  const descriptor = {
    id: 'sortedlinkeddictionary',
    title: 'SortedLinkedDictionary<K, V>',
    shortLabel: 'SortedLinkedDictionary',
    fullTitle: 'SortedLinkedDictionary<K, V> · Sorted Linked Dictionary',
    subtitle: 'Sorted linked dictionary with first & last pointers, external (key, value) Entry structs, Finder, and garbage collection',
    drawerTitle: 'Inspector',
    defaultStatus: 'Ready.',

    getLegendItems(_viewOpts, _theme) {
      return [
        {
          id: 'handle',
          swatchKind: 'colorBox',
          colorKey: 'HANDLE_BG',
          label: 'dict / Finder / iterator reference'
        },
        {
          id: 'ptr',
          swatchKind: 'colorBox',
          colorKey: 'NODE_PTR_BG',
          label: 'Pointer (first, last, next, newNode, key, val)'
        },
        {
          id: 'elem',
          swatchKind: 'colorBox',
          colorKey: 'STRUCT_ELEM_PTR_BG',
          label: 'Node.elem Pointer'
        },
        {
          id: 'key',
          swatchKind: 'colorBox',
          colorKey: 'NODE_VAL_BG',
          label: 'Key / size / Boolean (found)'
        },
        {
          id: 'val',
          swatchKind: 'colorBox',
          colorKey: 'DICT_VAL_BG',
          label: 'Value Object'
        },
        {
          id: 'pointer',
          swatchKind: 'line',
          colorKey: 'PTR_BLUE',
          label: 'Normal reference'
        },
        {
          id: 'read',
          swatchKind: 'line',
          colorKey: 'GREEN',
          label: 'Reference read / traversal'
        },
        {
          id: 'write',
          swatchKind: 'line',
          colorKey: 'RED',
          label: 'Modified reference'
        },
        {
          id: 'delete',
          swatchKind: 'symbol',
          symbol: '×',
          colorKey: 'RED',
          label: 'Garbage Collected'
        }
      ];
    },

    helpTitle: 'SortedLinkedDictionary<K, V>: Algorithms & Controls',
    helpSections: [
      {
        title: 'SortedLinkedDictionary Overview',
        paragraphs: [
          'SortedLinkedDictionary<K, V> implements an ordered key-value dictionary backed by a singly linked list kept strictly in ascending order of unique integer keys.',
          'The header struct dict maintains three fields: first (pointer to the smallest key node), last (pointer to the largest key node), and size (total number of stored entries).'
        ]
      },
      {
        title: 'Time & Space Complexity',
        bullets: [
          { lead: 'minimum() / maximum():', text: 'Follow dict.first or dict.last directly to return the extreme (key, value) pair', complexity: 'O(1)' },
          { lead: 'insert(key, value):', text: 'Locate position with Finder; update value in-place if key exists, or allocate and link newNode (updating first/last if at ends)', complexity: 'O(n)' },
          { lead: 'delete(key):', text: 'Locate node with Finder, bypass via first or previous.next (updating last if tail), then reclaim Finder and unlinked node via GC', complexity: 'O(n)' },
          { lead: 'valueOf(key) / isDefinedAt(key):', text: 'Linear search stopping early as soon as current.entry.key ≥ key', complexity: 'O(n)' },
          { lead: 'iterate():', text: 'Traverse every (key, value) pair in ascending key order using current.next', complexity: 'O(n)' },
          { lead: 'clear():', text: 'Reset first = null, last = null, size = 0 (GC reclaims unreachable nodes left to right)', complexity: 'O(1)' },
          { lead: 'Space Complexity:', text: 'One Node, one Entry, and external Key/Value boxes per entry', complexity: 'O(n)' }
        ]
      },
      {
        title: '3-Level Memory Architecture',
        bullets: [
          { lead: 'Level 1 — Node [elem | next]:', text: 'Borderless linked node with a purple elem pointer to its Entry and a cyan next pointer to the successor node (dot without arrow = null).' },
          { lead: 'Level 2 — Entry [key | val]:', text: 'Two cyan pointer cells referencing the external key and value objects.' },
          { lead: 'Level 3 — Key & Value Boxes:', text: 'Green box for the integer key (also used for dict.size and finder.found) and amber box for the mapped string value.' }
        ]
      },
      {
        title: 'Finder, newNode, Iterator & GC',
        bullets: [
          { lead: 'Finder (previous, current, found):', text: 'Created by insert, delete, valueOf, and isDefinedAt. Advances while current.entry.key < targetKey and keeps its pointers intact until reclaimed when the method returns.' },
          { lead: 'newNode pointer:', text: 'Local cyan reference shown during insert from node allocation until method exit, when both finder and newNode are crossed out by GC.' },
          { lead: 'Iterator (current):', text: 'Starts uninitialized, copies dict.first, yields each (key, value) pair in ascending order, advances via current.next until null, and is reclaimed at completion.' },
          { lead: 'Batch Insert:', text: 'Enter comma-separated key:value pairs in the Key input (e.g. 5:bee, 25:owl) and click Insert. Click any node to copy its key and value into the toolbar.' }
        ]
      }
    ]
  };

  domain.descriptor = descriptor;
})(globalThis);
