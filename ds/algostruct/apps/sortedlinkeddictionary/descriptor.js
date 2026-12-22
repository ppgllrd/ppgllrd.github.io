(function (root) {
  const AlgoStruct = (root.AlgoStruct = root.AlgoStruct || {});
  const domains = (AlgoStruct.domains = AlgoStruct.domains || {});
  const domain = (domains.sortedlinkeddictionary = domains.sortedlinkeddictionary || {});

  const descriptor = {
    id: 'sortedlinkeddictionary',
    title: 'SortedLinkedDictionary<K, V>',
    shortLabel: 'SortedLinkedDictionary',
    fullTitle: 'SortedLinkedDictionary<K, V> · Sorted Linked Dictionary',
    subtitle: 'Generic ordered key-value dictionary in an ascending linked chain with first/last extremes, Entry<K, V> structs, Finder, and Iterator',
    drawerTitle: 'Inspector',
    defaultStatus: 'Ready. Wheel or pinch to zoom, drag to pan, click a node to select its key and value.',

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

    helpTitle: 'SortedLinkedDictionary<K, V>',
    helpSections: [
      {
        title: 'Data Structure',
        paragraphs: [
          'SortedLinkedDictionary<K, V> is a generic ordered key-value dictionary mapping unique comparable keys of type K to values of type V along a singly linked list kept in ascending key order.',
          'The dict header stores first (smallest key node), last (largest key node), and size; each Node points to an Entry<K, V> holding references to its key and value objects (sample values shown are illustrative examples).'
        ]
      },
      {
        title: 'Operations & Complexity',
        bullets: [
          { lead: 'minimum() / maximum():', text: 'Follows dict.first or dict.last directly to read the extreme (key, value) pair.', complexity: 'O(1)' },
          { lead: 'valueOf(key) / isDefinedAt(key):', text: 'Linear search via Finder stopping early once current key >= target key.', complexity: 'O(n)' },
          { lead: 'insert(key, value):', text: 'Locates key with Finder; updates value in place if present, or links a new Node and Entry in order (updating first/last at ends).', complexity: 'O(n)' },
          { lead: 'delete(key):', text: 'Locates node with Finder, bypasses it via first or previous.next (updating last if tail), and decrements size.', complexity: 'O(n)' },
          { lead: 'iterate():', text: 'Traverses every (key, value) pair in ascending key order via current.next.', complexity: 'O(n)' },
          { lead: 'clear():', text: 'Resets first = null, last = null, and size = 0.', complexity: 'O(1)' }
        ]
      },
      {
        title: 'Memory Concepts',
        bullets: [
          { lead: '3-level object graph:', text: 'Nodes store [elem | next], where elem points to an Entry<K, V> [key | val] referencing separate K and V objects (O(n) total space).' },
          { lead: 'Finder, newNode & Iterator:', text: 'Temporary Finder (previous, current, found), newNode, and Iterator objects live only for the operation and become eligible for GC (×) on return.' },
          { lead: 'Garbage collection (×):', text: 'Unlinked nodes and replaced entries lose active references and are reclaimed by GC.' }
        ]
      }
    ]
  };

  domain.descriptor = descriptor;
})(globalThis);
